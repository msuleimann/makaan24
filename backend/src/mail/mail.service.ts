import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

type Locale = 'ar' | 'de' | 'en';
export type MailTemplate = 'verify' | 'reset' | 'emailChange' | 'emailChanged' | 'setup' | 'passwordChanged' | 'decision' | 'savedSearch' | 'newMessage';

const T: Record<MailTemplate, Record<Locale, { subject: string; body: string }>> = {
  verify: {
    de: { subject: 'Bitte bestätigen Sie Ihre E-Mail-Adresse', body: 'Willkommen bei Makaan24. Bestätigen Sie Ihre E-Mail-Adresse über diesen Link (gültig 24 Stunden):\n{link}' },
    ar: { subject: 'يرجى تأكيد بريدك الإلكتروني', body: 'أهلاً بك في مكان24. أكّد بريدك الإلكتروني عبر هذا الرابط (صالح 24 ساعة):\n{link}' },
    en: { subject: 'Please confirm your email address', body: 'Welcome to Makaan24. Confirm your email address with this link (valid for 24 hours):\n{link}' },
  },
  reset: {
    de: { subject: 'Passwort zurücksetzen', body: 'Sie haben ein neues Passwort angefordert. Der Link ist 30 Minuten gültig und nur einmal nutzbar:\n{link}\nWenn Sie das nicht waren, ignorieren Sie diese E-Mail.' },
    ar: { subject: 'إعادة تعيين كلمة المرور', body: 'طلبت كلمة مرور جديدة. الرابط صالح 30 دقيقة ولمرة واحدة فقط:\n{link}\nإذا لم تطلب ذلك فتجاهل هذه الرسالة.' },
    en: { subject: 'Reset your password', body: 'You requested a new password. The link is valid for 30 minutes and can be used once:\n{link}\nIf this was not you, ignore this email.' },
  },
  emailChange: {
    de: { subject: 'Neue E-Mail-Adresse bestätigen', body: 'Bestätigen Sie Ihre neue E-Mail-Adresse für Makaan24 (gültig 24 Stunden):\n{link}' },
    ar: { subject: 'تأكيد البريد الإلكتروني الجديد', body: 'أكّد بريدك الإلكتروني الجديد في مكان24 (صالح 24 ساعة):\n{link}' },
    en: { subject: 'Confirm your new email address', body: 'Confirm your new email address for Makaan24 (valid for 24 hours):\n{link}' },
  },
  emailChanged: {
    de: { subject: 'Ihre E-Mail-Adresse wurde geändert', body: 'Die E-Mail-Adresse Ihres Makaan24-Kontos wurde geändert. Wenn Sie das nicht waren, kontaktieren Sie uns sofort.' },
    ar: { subject: 'تم تغيير بريدك الإلكتروني', body: 'تم تغيير البريد الإلكتروني لحسابك في مكان24. إذا لم تقم بذلك تواصل معنا فوراً.' },
    en: { subject: 'Your email address was changed', body: 'The email address of your Makaan24 account was changed. If this was not you, contact us immediately.' },
  },
  setup: {
    de: { subject: 'Ihr Makaan24-Zugang', body: 'Für Sie wurde ein Zugang angelegt. Legen Sie Ihr Passwort fest (gültig 24 Stunden):\n{link}' },
    ar: { subject: 'حسابك في مكان24', body: 'تم إنشاء حساب لك. عيّن كلمة المرور (صالح 24 ساعة):\n{link}' },
    en: { subject: 'Your Makaan24 account', body: 'An account was created for you. Set your password (valid for 24 hours):\n{link}' },
  },
  passwordChanged: {
    de: { subject: 'Ihr Passwort wurde geändert', body: 'Das Passwort Ihres Kontos wurde geändert und alle Geräte wurden abgemeldet. Wenn Sie das nicht waren, setzen Sie Ihr Passwort sofort zurück.' },
    ar: { subject: 'تم تغيير كلمة المرور', body: 'تم تغيير كلمة مرور حسابك وتسجيل الخروج من جميع الأجهزة. إذا لم تقم بذلك فأعد تعيين كلمة المرور فوراً.' },
    en: { subject: 'Your password was changed', body: 'Your password was changed and all devices were signed out. If this was not you, reset your password immediately.' },
  },
  decision: {
    de: { subject: 'Entscheidung zu Ihrem Inhalt', body: 'Wir haben eine Entscheidung zu Ihrem Inhalt getroffen.\n\nEntscheidung: {decision}\nBegründung: {reason}\n\nSie können in Ihrem Konto Widerspruch einlegen: {link}' },
    ar: { subject: 'قرار بخصوص المحتوى الخاص بك', body: 'اتخذنا قراراً بخصوص المحتوى الخاص بك.\n\nالقرار: {decision}\nالسبب: {reason}\n\nيمكنك الاعتراض من حسابك: {link}' },
    en: { subject: 'Decision about your content', body: 'We made a decision about your content.\n\nDecision: {decision}\nReason: {reason}\n\nYou can appeal from your account: {link}' },
  },
  savedSearch: {
    de: { subject: 'Neue Inserate für Ihre Suche', body: 'Für Ihre gespeicherte Suche „{name}“ gibt es {count} neue Inserate:\n{link}\n\nBenachrichtigungen abbestellen: {unsubscribe}' },
    ar: { subject: 'إعلانات جديدة لبحثك', body: 'يوجد {count} إعلان جديد لبحثك المحفوظ «{name}»:\n{link}\n\nإيقاف التنبيهات: {unsubscribe}' },
    en: { subject: 'New listings for your search', body: 'There are {count} new listings for your saved search “{name}”:\n{link}\n\nUnsubscribe: {unsubscribe}' },
  },
  newMessage: {
    de: { subject: 'Neue Nachricht auf Makaan24', body: 'Sie haben eine neue Nachricht zu einem Inserat erhalten:\n{link}' },
    ar: { subject: 'رسالة جديدة في مكان24', body: 'وصلتك رسالة جديدة بخصوص إعلان:\n{link}' },
    en: { subject: 'New message on Makaan24', body: 'You received a new message about a listing:\n{link}' },
  },
};

/**
 * Sends transactional emails. In development and tests the SMTP target is the local Mailpit catcher
 * (nothing reaches real inboxes). Production refuses to start without a real SMTP server.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter;
  private readonly from: string;
  private readonly isTest: boolean;
  /** In tests, sent mails are kept in memory so they can be asserted. */
  readonly outbox: { to: string; subject: string; text: string; headers?: Record<string, string> }[] = [];

  constructor(config: ConfigService) {
    this.isTest = config.get('APP_ENV') === 'test';
    this.from = config.getOrThrow<string>('MAIL_FROM');
    this.transport = this.isTest ? createTransport({ jsonTransport: true }) : createTransport(config.getOrThrow<string>('SMTP_URL'));
  }

  async send(to: string, template: MailTemplate, locale: string, vars: Record<string, string | number>, headers?: Record<string, string>) {
    const lang = (['ar', 'de', 'en'].includes(locale) ? locale : 'de') as Locale;
    const t = T[template][lang];
    const fill = (s: string) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
    const mail = { to, subject: fill(t.subject), text: `${fill(t.body)}\n\n— Makaan24`, ...(headers ? { headers } : {}) };
    if (this.isTest) this.outbox.push(mail);
    try {
      await this.transport.sendMail({ from: this.from, ...mail });
    } catch (err) {
      // Never log the recipient or the content (may contain tokens).
      this.logger.error(`Mail delivery failed (${template}): ${(err as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [MailService], exports: [MailService] })
export class MailModule {}
