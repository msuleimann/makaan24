import Link from 'next/link';

export default function Logo({ label }: { label: string }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label={label}>
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V21h14V9.5" />
          <path d="M10 21v-6h4v6" />
        </svg>
      </span>
      <span className="text-lg font-bold tracking-tight">
        {label.replace(/24$/, '')}
        <span className="text-brand-600">24</span>
      </span>
    </Link>
  );
}
