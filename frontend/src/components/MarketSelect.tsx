'use client';

import { useI18n } from '@/i18n';
import { MARKET_CODES, useMarket, type Market } from '@/lib/market';

/** Which country's listings to browse. A saved preference; links with an explicit country override it. */
export default function MarketSelect({ className = '' }: { className?: string }) {
  const { dict } = useI18n();
  const { market, setMarket } = useMarket();
  return (
    <label className={`relative inline-flex items-center ${className}`} title={dict.ux.market.hint}>
      <span className="sr-only">{dict.ux.market.label}</span>
      <select
        value={market}
        onChange={(e) => setMarket(e.target.value as Market)}
        className="min-h-[40px] rounded-xl border-slate-300 bg-white py-1.5 pe-8 ps-3 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <option value="ALL">{dict.ux.market.all}</option>
        {MARKET_CODES.map((m) => (
          <option key={m} value={m}>
            {dict.ux.market[m]}
          </option>
        ))}
      </select>
    </label>
  );
}
