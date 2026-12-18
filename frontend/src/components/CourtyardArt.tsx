/**
 * Original illustration for the home page: a Damascene courtyard seen through an arch, with a fountain
 * and lemon tree. Drawn with the brand palette only; no photo, no stock image. Decorative.
 */
export default function CourtyardArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 600" className={className} role="img" aria-hidden focusable="false">
      <defs>
        <clipPath id="ca-arch">
          <path d="M0 600V240A240 240 0 0 1 480 240V600Z" />
        </clipPath>
      </defs>
      <g clipPath="url(#ca-arch)">
        <rect width="480" height="600" className="fill-[#E9DFCC] dark:fill-[#2B302D]" />
        {/* ablaq: alternating stone courses */}
        {Array.from({ length: 10 }, (_, i) => (
          <rect key={i} y={150 + i * 34} width="480" height="17" className="fill-[#DED0B5] dark:fill-[#333935]" />
        ))}
        {/* iwan arches */}
        {[40, 180, 320].map((x) => (
          <path key={x} d={`M${x} 470V330a60 60 0 0 1 120 0V470z`} className="fill-brand-600 dark:fill-[#0E302C]" />
        ))}
        <path d="M180 330a60 60 0 0 1 120 0" fill="none" strokeWidth="6" className="stroke-copper-500" />
        {/* floor pattern */}
        <rect y="470" width="480" height="130" className="fill-[#D6C8AE] dark:fill-[#202421]" />
        <g fill="none" strokeWidth="4" className="stroke-copper-500" opacity=".7">
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M${i * 80 - 20} 600l60-60 60 60`} />
          ))}
        </g>
        {/* fountain */}
        <ellipse cx="240" cy="520" rx="96" ry="26" className="fill-brand-600 dark:fill-brand-500" />
        <ellipse cx="240" cy="514" rx="70" ry="15" className="fill-[#9CC4BA] dark:fill-[#4F877B]" />
        <path d="M240 512v-40" strokeWidth="5" strokeLinecap="round" className="stroke-[#9CC4BA] dark:stroke-[#86C2B4]" />
        {/* lemon tree */}
        <rect x="392" y="420" width="10" height="70" className="fill-[#7E5B3E]" />
        <circle cx="397" cy="405" r="42" className="fill-[#2E5E4E]" />
        {[[380, 392], [410, 384], [400, 420], [372, 418], [420, 410]].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="6" className="fill-[#E8C171]" />
        ))}
      </g>
      <path d="M2 600V240A238 238 0 0 1 478 240V600" fill="none" strokeWidth="4" className="stroke-brand-600 dark:stroke-brand-300" />
    </svg>
  );
}
