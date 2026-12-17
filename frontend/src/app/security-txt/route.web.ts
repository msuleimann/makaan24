import { SERVER_API, SITE_URL } from '@/lib/server/listing';

// Rendered per request (operator data can change without a rebuild); the API answer is cached for an hour.
export const dynamic = 'force-dynamic';

/** RFC 9116 security.txt, built from the operator data configured on the API (404 until it exists). */
export async function GET() {
  let email: string | undefined;
  try {
    const res = await fetch(`${SERVER_API}/config`, { next: { revalidate: 3600 } });
    if (res.ok) email = (await res.json())?.operator?.email;
  } catch {
    /* API unreachable */
  }
  if (!email) return new Response('Not found', { status: 404 });
  const expires = new Date(Date.now() + 180 * 86_400_000).toISOString();
  const body = [
    `Contact: mailto:${email}`,
    `Contact: ${SITE_URL}/kontakt/?topic=SECURITY`,
    `Expires: ${expires}`,
    'Preferred-Languages: de, en, ar',
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
