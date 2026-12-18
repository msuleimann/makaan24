import { createHmac, randomUUID } from 'crypto';
import { bearer, cleanup, PASSWORD, createApp, Ctx, publishedListing, staffUser, verifiedUser } from './helpers';

describe('Reports, appeals, messages, favorites, payments (e2e)', () => {
  let ctx: Ctx;
  beforeAll(async () => {
    ctx = await createApp();
  });
  afterAll(() => cleanup(ctx));

  it('anyone can report content without an account and track the decision; owners can appeal', async () => {
    const owner = await verifiedUser(ctx, 'reported');
    const p = await publishedListing(ctx, owner.token);
    await ctx.http().post('/api/reports').send({ targetType: 'LISTING', targetId: p.id, category: 'fraud', explanation: 'zu kurz', goodFaith: true }).expect(400);
    await ctx.http().post('/api/reports').send({ targetType: 'LISTING', targetId: p.id, category: 'fraud', explanation: 'Verlangt Vorkasse vor der Besichtigung.', goodFaith: false }).expect(400);
    await ctx.http().post('/api/reports').send({ targetType: 'LISTING', targetId: randomUUID(), category: 'fraud', explanation: 'Verlangt Vorkasse vor der Besichtigung.', goodFaith: true }).expect(404);
    const r = await ctx.http().post('/api/reports').send({ targetType: 'LISTING', targetId: p.id, category: 'fraud', explanation: 'Verlangt Vorkasse vor der Besichtigung.', reporterEmail: `rep-${ctx.stamp}@test.local`, goodFaith: true }).expect(201);
    expect(r.body.trackingCode).toMatch(/^[0-9A-F]{12}$/);

    const admin = await staffUser(ctx, 'MODERATOR', 'moderator');
    const list = await ctx.http().get('/api/admin/reports').set(bearer(admin.token)).expect(200);
    const report = list.body.items.find((i: { trackingCode: string }) => i.trackingCode === r.body.trackingCode);
    await ctx.http().post(`/api/admin/reports/${report.id}/decide`).set(bearer(admin.token)).send({ action: 'delete_message', reason: 'Falsche Aktion für Inserat' }).expect(400);
    await ctx.http().post(`/api/admin/reports/${report.id}/decide`).set(bearer(admin.token)).send({ action: 'remove_listing', reason: 'Vorkasse-Betrug bestätigt' }).expect(200);
    await ctx.http().post(`/api/admin/reports/${report.id}/decide`).set(bearer(admin.token)).send({ action: 'dismiss', reason: 'zweimal' }).expect(400);

    const status = await ctx.http().get(`/api/reports/${r.body.trackingCode}`).expect(200);
    expect(status.body.status).toBe('ACTION_TAKEN');
    expect(status.body.decisionReason).toBe('Vorkasse-Betrug bestätigt');
    await ctx.http().get(`/api/properties/${p.id}`).expect(404);
    expect(ctx.mail.outbox.some((m) => m.to === owner.email && /Vorkasse-Betrug bestätigt/.test(m.text))).toBe(true);

    const stranger = await verifiedUser(ctx, 'stranger');
    await ctx.http().post('/api/appeals').set(bearer(stranger.token)).send({ targetType: 'LISTING', targetId: p.id, text: 'Ich widerspreche fremd.' }).expect(403);
    await ctx.http().post('/api/appeals').set(bearer(owner.token)).send({ targetType: 'LISTING', targetId: p.id, text: 'Das Inserat ist echt, ich bin der Eigentümer.' }).expect(201);
    const appeals = await ctx.http().get('/api/admin/appeals').set(bearer(admin.token)).expect(200);
    const appeal = appeals.body.find((a: { targetId: string }) => a.targetId === p.id);
    // The moderator who removed the listing may not decide the appeal against that decision.
    const same = await ctx.http().post(`/api/admin/appeals/${appeal.id}/decide`).set(bearer(admin.token)).send({ decision: 'UPHELD', reason: 'Ich bleibe dabei' }).expect(403);
    expect(same.body.code).toBe('SAME_REVIEWER');
    const second = await staffUser(ctx, 'MODERATOR', 'reviewer2');
    await ctx.http().post(`/api/admin/appeals/${appeal.id}/decide`).set(bearer(second.token)).send({ decision: 'REVERSED', reason: 'Eigentum nachgewiesen' }).expect(200);
    const log = await ctx.http().get('/api/admin/audit').set(bearer((await staffUser(ctx, 'ADMIN', 'auditor')).token)).expect(200);
    expect(JSON.stringify(log.body)).toContain('moderation.appeal_reversed');
    const row = await ctx.prisma.property.findUniqueOrThrow({ where: { id: p.id } });
    expect(row.status).toBe('PENDING_REVIEW');
  });

  it('private messages: no contact data needed, only participants can read, blocking works', async () => {
    const seller = await verifiedUser(ctx, 'seller');
    const buyer = await verifiedUser(ctx, 'buyer');
    const third = await verifiedUser(ctx, 'third');
    const p = await publishedListing(ctx, seller.token);
    await ctx.http().post(`/api/properties/${p.id}/conversations`).set(bearer(seller.token)).send({ body: 'Eigene Anfrage' }).expect(400);
    const c = await ctx.http().post(`/api/properties/${p.id}/conversations`).set(bearer(buyer.token)).send({ body: 'Ist die Wohnung noch frei?' }).expect(201);
    expect(JSON.stringify(c.body)).not.toContain(seller.email);
    await ctx.http().post(`/api/conversations/${c.body.id}/messages`).set(bearer(seller.token)).send({ body: 'Ja, gerne Besichtigung am Montag.' }).expect(201);
    await ctx.http().get(`/api/conversations/${c.body.id}`).set(bearer(third.token)).expect(404);
    await ctx.http().post(`/api/conversations/${c.body.id}/messages`).set(bearer(third.token)).send({ body: 'Hallo' }).expect(404);
    const mailToSeller = ctx.mail.outbox.filter((m) => m.to === seller.email).pop();
    expect(mailToSeller?.text).not.toContain('noch frei');

    await ctx.http().post(`/api/conversations/${c.body.id}/block`).set(bearer(seller.token)).expect(200);
    const blocked = await ctx.http().post(`/api/conversations/${c.body.id}/messages`).set(bearer(buyer.token)).send({ body: 'Hallo?' }).expect(403);
    expect(blocked.body.code).toBe('BLOCKED');

    const msg = await ctx.prisma.message.findFirstOrThrow({ where: { conversationId: c.body.id, senderId: buyer.id } });
    await ctx.http().post('/api/reports').set(bearer(third.token)).send({ targetType: 'MESSAGE', targetId: msg.id, category: 'spam', explanation: 'Ich kenne diese Nachricht nicht.', goodFaith: true }).expect(404);
    await ctx.http().post('/api/reports').set(bearer(seller.token)).send({ targetType: 'MESSAGE', targetId: msg.id, category: 'spam', explanation: 'Belästigende Nachricht erhalten.', goodFaith: true }).expect(201);
  });

  it('deleting an account keeps the conversation for the other person, without the deleted identity', async () => {
    const seller = await verifiedUser(ctx, 'keepseller');
    const buyer = await verifiedUser(ctx, 'keepbuyer');
    const p = await publishedListing(ctx, seller.token);
    const c = await ctx.http().post(`/api/properties/${p.id}/conversations`).set(bearer(buyer.token)).send({ body: 'Ist ein Stellplatz dabei?' }).expect(201);
    await ctx.http().post(`/api/conversations/${c.body.id}/messages`).set(bearer(seller.token)).send({ body: 'Ja, in der Tiefgarage.' }).expect(201);
    await ctx.http().post('/api/account/delete').set(bearer(buyer.token)).send({ password: PASSWORD }).expect(200);
    const view = await ctx.http().get(`/api/conversations/${c.body.id}`).set(bearer(seller.token)).expect(200);
    expect(view.body.otherDeleted).toBe(true);
    expect(view.body.buyer).toBeNull();
    expect(view.body.messages).toHaveLength(2);
    expect(view.body.messages[0].senderId).toBeNull();
    expect(JSON.stringify(view.body)).not.toContain(buyer.email);
    const reply = await ctx.http().post(`/api/conversations/${c.body.id}/messages`).set(bearer(seller.token)).send({ body: 'Hallo?' }).expect(400);
    expect(reply.body.code).toBe('PARTICIPANT_DELETED');
  });

  it('favorites and validated saved searches', async () => {
    const u = await verifiedUser(ctx, 'fav');
    const seller = await verifiedUser(ctx, 'favseller');
    const p = await publishedListing(ctx, seller.token);
    await ctx.http().put(`/api/favorites/${p.id}`).set(bearer(u.token)).expect(200);
    await ctx.http().put(`/api/favorites/${p.id}`).set(bearer(u.token)).expect(200);
    const favs = await ctx.http().get('/api/favorites').set(bearer(u.token)).expect(200);
    expect(favs.body).toHaveLength(1);
    await ctx.http().post('/api/saved-searches').set(bearer(u.token)).send({ name: 'Bad', params: { evil: 'x' } }).expect(400);
    await ctx.http().post('/api/saved-searches').set(bearer(u.token)).send({ name: 'Saarbrücken Miete', params: { city: 'Saarbrücken', purpose: 'RENT', currency: 'EUR', maxPrice: 900 }, alertsEnabled: true }).expect(201);
  });

  it('contact form accepts accessibility reports without an account; honeypot is ignored', async () => {
    await ctx.http().post('/api/contact').send({ topic: 'ACCESSIBILITY', email: `a11y-${ctx.stamp}@test.local`, message: 'Der Kontrast im Footer ist zu niedrig.' }).expect(202);
    await ctx.http().post('/api/contact').send({ topic: 'SUPPORT', email: `bot-${ctx.stamp}@test.local`, message: 'Buy cheap stuff now!!!', website: 'spam' }).expect(400);
    expect(await ctx.prisma.contactRequest.count({ where: { email: `a11y-${ctx.stamp}@test.local` } })).toBe(1);
  });

  it('staff change other people\'s listings only through moderation; only admins suspend accounts', async () => {
    const owner = await verifiedUser(ctx, 'staffbypass');
    const p = await publishedListing(ctx, owner.token);
    const mod = await staffUser(ctx, 'MODERATOR', 'modbypass');
    const admin = await staffUser(ctx, 'ADMIN', 'adminbypass');
    // Staff can look at the listing (incl. private fields) …
    const view = await ctx.http().get(`/api/properties/${p.id}`).set(bearer(admin.token)).expect(200);
    expect(view.body.canManage).toBe(true);
    expect(view.body.canEdit).toBe(false);
    // … but owner endpoints refuse changes by staff: no silent edits without reason and audit trail.
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(admin.token)).send({ title: 'Von Admin geändert ohne Begründung' }).expect(403);
    await ctx.http().post(`/api/properties/${p.id}/status`).set(bearer(mod.token)).send({ action: 'pause' }).expect(403);
    await ctx.http().delete(`/api/properties/${p.id}`).set(bearer(admin.token)).expect(403);
    // Suspending an account from a report needs an administrator.
    const r = await ctx.http().post('/api/reports').send({ targetType: 'LISTING', targetId: p.id, category: 'spam', explanation: 'Wiederholte Spam-Anzeige im Test.', goodFaith: true }).expect(201);
    const list = await ctx.http().get('/api/admin/reports').set(bearer(mod.token)).expect(200);
    const report = list.body.items.find((i: { trackingCode: string }) => i.trackingCode === r.body.trackingCode);
    const denied = await ctx.http().post(`/api/admin/reports/${report.id}/decide`).set(bearer(mod.token)).send({ action: 'suspend_user', reason: 'Spam wiederholt' }).expect(403);
    expect(denied.body.code).toBe('ADMIN_REQUIRED');
    await ctx.http().post(`/api/admin/users/${owner.id}/status`).set(bearer(mod.token)).send({ status: 'SUSPENDED', reason: 'Moderator darf nicht' }).expect(403);
    await ctx.http().post(`/api/admin/reports/${report.id}/decide`).set(bearer(admin.token)).send({ action: 'suspend_user', reason: 'Spam wiederholt bestätigt' }).expect(200);
    // Rejecting a listing needs a reason (statement of reasons).
    const other = await publishedListing(ctx, (await verifiedUser(ctx, 'needsreason')).token);
    await ctx.http().post(`/api/admin/listings/${other.id}/moderate`).set(bearer(mod.token)).send({ decision: 'reject' }).expect(400);
  });

  it('agency members edit agency listings; only the creator or the agency owner may delete them', async () => {
    const boss = await verifiedUser(ctx, 'agboss');
    const a = await ctx.http().post('/api/agencies').set(bearer(boss.token)).send({ name: 'Rechte Immobilien', legalName: 'Rechte Immobilien GmbH', address: 'Ring 2, 10115 Berlin', email: `rights-${ctx.stamp}@test.local` }).expect(201);
    const staff = await verifiedUser(ctx, 'agstaff');
    const outsider = await verifiedUser(ctx, 'agoutsider');
    await ctx.http().post(`/api/agencies/${a.body.id}/members`).set(bearer(boss.token)).send({ email: staff.email }).expect(201);
    const relog = async (email: string) => (await ctx.http().post('/api/auth/login').set('X-Client', 'app').send({ email, password: 'Sicheres-Passwort-123' }).expect(200)).body.accessToken as string;
    const bossToken = await relog(boss.email);
    const staffToken = await relog(staff.email);
    const p = await publishedListing(ctx, bossToken, { agencyId: a.body.id });
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(staffToken)).send({ price: 750 }).expect(200);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(outsider.token)).send({ price: 1 }).expect(403);
    const del = await ctx.http().delete(`/api/properties/${p.id}`).set(bearer(staffToken)).expect(403);
    expect(del.body.code).toBe('OWNER_REQUIRED');
    await ctx.http().post(`/api/properties/${p.id}/status`).set(bearer(staffToken)).send({ action: 'archive' }).expect(403);
    // A removed member loses access immediately, even with the listing id.
    const staffUserId = (await ctx.prisma.user.findUniqueOrThrow({ where: { email: staff.email } })).id;
    await ctx.http().delete(`/api/agencies/${a.body.id}/members/${staffUserId}`).set(bearer(bossToken)).expect(200);
    await ctx.http().patch(`/api/properties/${p.id}`).set(bearer(staffToken)).send({ price: 760 }).expect(403);
    await ctx.http().delete(`/api/properties/${p.id}`).set(bearer(bossToken)).expect(200);
  });

  it('agencies: verified badge only after staff review', async () => {
    const owner = await verifiedUser(ctx, 'agencyowner');
    const a = await ctx.http().post('/api/agencies').set(bearer(owner.token)).send({ name: 'Test Immobilien', legalName: 'Test Immobilien GmbH', address: 'Hauptstraße 1, 66111 Saarbrücken', email: `office-${ctx.stamp}@test.local`, licenseInfo: 'Erlaubnis nach §34c GewO (Test)' }).expect(201);
    expect(a.body.verificationStatus).toBe('UNVERIFIED');
    await ctx.http().post(`/api/agencies/${a.body.id}/verification`).set(bearer(owner.token)).expect(200);
    const relog = await ctx.http().post('/api/auth/login').set('X-Client', 'app').send({ email: owner.email, password: 'Sicheres-Passwort-123' }).expect(200);
    const p = await publishedListing(ctx, relog.body.accessToken, { agencyId: a.body.id });
    const pub = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(pub.body.advertiser.type).toBe('COMMERCIAL');
    expect(pub.body.advertiser.agency.legalName).toBe('Test Immobilien GmbH');
    expect(pub.body.advertiser.agency.verified).toBe(false);
    const admin = await staffUser(ctx, 'ADMIN', 'agencyadmin');
    await ctx.http().post(`/api/admin/agencies/${a.body.id}/decide`).set(bearer(admin.token)).send({ status: 'VERIFIED', note: 'Handelsregister geprüft' }).expect(200);
    const after = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(after.body.advertiser.agency.verified).toBe(true);
    // The badge carries the date of the check, so it can say what was checked and when.
    expect(new Date(after.body.advertiser.agency.verifiedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
    expect(pub.body.advertiser.agency.verifiedAt).toBeNull();
  });

  it('review queue: signals come with facts for the reviewer (matching listings, account age), never a verdict', async () => {
    const original = await verifiedUser(ctx, 'origowner');
    const copier = await verifiedUser(ctx, 'copier');
    const first = await publishedListing(ctx, original.token);
    const firstRow = await ctx.prisma.property.findUniqueOrThrow({ where: { id: first.id } });
    const copy = await publishedListing(ctx, copier.token);
    // Same text as the first listing (what the duplicate check compares), waiting for review.
    await ctx.prisma.property.update({ where: { id: copy.id }, data: { contentHash: firstRow.contentHash, status: 'PENDING_REVIEW', reviewFlags: ['duplicate_content'] } });
    const mod = await staffUser(ctx, 'MODERATOR', 'queuemod');
    const queue = await ctx.http().get('/api/admin/listings').set(bearer(mod.token)).expect(200);
    const item = queue.body.items.find((i: { id: string }) => i.id === copy.id);
    expect(item.reviewFlags).toEqual(['duplicate_content']);
    expect(item.review.duplicates).toEqual([expect.objectContaining({ id: first.id, status: 'PUBLISHED' })]);
    expect(item.review.ownerRejected).toBe(0);
    expect(item.review.accountCreatedAt).toBeTruthy();
    // Nothing was decided automatically: still waiting for a person.
    expect(item.status).toBe('PENDING_REVIEW');
  });

  it('sandbox payments: idempotent checkout, signed and de-duplicated webhooks, refund', async () => {
    const u = await verifiedUser(ctx, 'payer');
    const p = await publishedListing(ctx, u.token);
    await ctx.http().post('/api/payments/featured').set(bearer(u.token)).send({ propertyId: p.id, product: 'FEATURED_7D' }).expect(400);
    const key = `idem-${ctx.stamp}`;
    const o1 = await ctx.http().post('/api/payments/featured').set(bearer(u.token)).set('Idempotency-Key', key).send({ propertyId: p.id, product: 'FEATURED_7D' }).expect(201);
    const o2 = await ctx.http().post('/api/payments/featured').set(bearer(u.token)).set('Idempotency-Key', key).send({ propertyId: p.id, product: 'FEATURED_7D' }).expect(201);
    expect(o2.body.id).toBe(o1.body.id);
    expect(o1.body.amountCents).toBe(990);

    const forged = JSON.stringify({ id: 'evt_forged', type: 'payment.succeeded', orderId: o1.body.id, providerRef: 'x' });
    await ctx.http().post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-sandbox-signature', 'nope').send(forged).expect(403);

    await ctx.http().post(`/api/payments/sandbox/${o1.body.id}`).set(bearer(u.token)).send({ outcome: 'succeeded' }).expect(200);
    const featured = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(featured.body.featured).toBe(true);

    const event = JSON.stringify({ id: `evt_dup_${ctx.stamp}`, type: 'payment.succeeded', orderId: o1.body.id, providerRef: 'x' });
    const sig = createHmac('sha256', 'dev-only-key-change-me-dev-only-key-change-me').update(event).digest('base64url');
    await ctx.http().post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-sandbox-signature', sig).send(event).expect(200);
    const dup = await ctx.http().post('/api/payments/webhook').set('Content-Type', 'application/json').set('x-sandbox-signature', sig).send(event).expect(200);
    expect(dup.body.duplicate).toBe(true);

    const admin = await staffUser(ctx, 'ADMIN', 'refunder');
    await ctx.http().post(`/api/payments/${o1.body.id}/refund`).set(bearer(admin.token)).expect(200);
    const order = await ctx.prisma.order.findUniqueOrThrow({ where: { id: o1.body.id } });
    expect(order.status).toBe('REFUNDED');
    const after = await ctx.http().get(`/api/properties/${p.id}`).expect(200);
    expect(after.body.featured).toBe(false);
  });
});
