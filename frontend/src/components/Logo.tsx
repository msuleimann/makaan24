import Link from 'next/link';

/** Paths of the Makaan24 mark: a Damascene arch window with the digits 2 and 4 (see docs/design/DESIGN-SYSTEM.md). */
export const MARK = {
  arch: 'M6 124V52A44 44 0 0 1 94 52V124Z',
  two: 'M22 73.5C22 65.5 28 60 35.5 60S49 65.5 49 73C49 82.5 39 90 23 107H50',
  four: 'M73.5 107V60L54 92H81',
};

/** The mark alone. `className` sets the size; colours follow the theme (or pass currentColor via `mono`). */
export function Mark({ className = 'h-8 w-auto', mono = false }: { className?: string; mono?: boolean }) {
  return (
    <svg viewBox="0 0 100 124" className={className} aria-hidden focusable="false">
      <path d={MARK.arch} className={mono ? 'fill-current' : 'fill-brand-600 dark:fill-brand-300'} />
      <g fill="none" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className={mono ? 'stroke-white dark:stroke-slate-950' : 'stroke-white dark:stroke-slate-950'}>
        <path d={MARK.two} />
        <path d={MARK.four} />
      </g>
    </svg>
  );
}

/** Mark + wordmark. The wordmark is the app name of the current language (مكان24 / Makaan24). */
export default function Logo({ label }: { label: string }) {
  return (
    <Link href="/" className="flex min-h-[44px] shrink-0 items-center gap-2 rounded-lg" aria-label={label}>
      <Mark className="h-8 w-auto" />
      <span className="text-lg font-semibold tracking-tight text-brand-600 dark:text-brand-300" aria-hidden>
        {label}
      </span>
    </Link>
  );
}
