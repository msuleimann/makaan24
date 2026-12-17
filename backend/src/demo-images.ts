/**
 * Original, generated illustrations for DEMO listings only (no photos of real properties).
 * Three motifs: facade (Damascene arched windows for Syria, sash windows for Germany),
 * inner courtyard, and a bright room. The interface labels them as illustrations.
 */
const PALETTES = {
  SY: { wall: ['#E9DCC6', '#DCCBB0', '#EFE6D6'], stone: '#C9B48F', accent: '#123B36', copper: '#B85C38' },
  DE: { wall: ['#E6E2DA', '#D9DEE0', '#EDE7DD'], stone: '#B8B3A8', accent: '#123B36', copper: '#B85C38' },
} as const;

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function facadeSvg(country: 'SY' | 'DE', seed: number) {
  const r = rng(seed + 7);
  const pal = PALETTES[country];
  const wall = pal.wall[seed % pal.wall.length];
  const floors = 3 + Math.floor(r() * 3);
  const cols = 4 + Math.floor(r() * 3);
  const W = 1200, H = 800, bx = 170, bw = 860, top = 120, fh = Math.min(130, 560 / floors);
  let win = '';
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < cols; c++) {
      const cw = bw / cols;
      const x = bx + c * cw + cw * 0.28, w = cw * 0.44, y = top + 40 + f * fh, h = fh * 0.6;
      const lit = r() > 0.7;
      const glass = lit ? '#F3D9A4' : '#2E4B47';
      if (country === 'SY') {
        win += `<path d="M${x} ${y + h}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y + h}z" fill="${glass}" stroke="${pal.stone}" stroke-width="6"/>`;
        win += `<line x1="${x + w / 2}" y1="${y + w / 2 - w / 2}" x2="${x + w / 2}" y2="${y + h}" stroke="${pal.stone}" stroke-width="4"/>`;
      } else {
        win += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${glass}" stroke="#F7F6F2" stroke-width="7"/>`;
        win += `<line x1="${x}" y1="${y + h * 0.35}" x2="${x + w}" y2="${y + h * 0.35}" stroke="#F7F6F2" stroke-width="4"/>`;
      }
      if (f > 0 && c % 2 === 0 && r() > 0.5) win += `<rect x="${x - 10}" y="${y + h}" width="${w + 20}" height="8" fill="${pal.accent}" opacity=".85"/>`;
    }
  }
  const bottom = top + 40 + floors * fh;
  const door = country === 'SY'
    ? `<path d="M570 ${bottom + 90}V${bottom + 20}a30 30 0 0 1 60 0V${bottom + 90}z" fill="${pal.copper}"/>`
    : `<rect x="565" y="${bottom + 10}" width="70" height="80" fill="${pal.accent}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="${W}" height="${H}" fill="#DCE6E3"/>
  <rect y="${bottom + 90}" width="${W}" height="${H}" fill="#CFC9BC"/>
  <rect x="${bx}" y="${top}" width="${bw}" height="${bottom + 90 - top}" fill="${wall}"/>
  <rect x="${bx - 14}" y="${top - 16}" width="${bw + 28}" height="18" fill="${pal.stone}"/>
  ${win}${door}
  </svg>`;
}

export function courtyardSvg(seed: number) {
  const r = rng(seed + 3);
  const arches = 3 + Math.floor(r() * 2);
  let a = '';
  for (let i = 0; i < arches; i++) {
    const w = 900 / arches, x = 150 + i * w + w * 0.12, aw = w * 0.76;
    a += `<path d="M${x} 640V${300 + aw / 2}a${aw / 2} ${aw / 2} 0 0 1 ${aw} 0V640z" fill="#2E4B47"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#EFE6D6"/>
  <g fill="#E3D4BB">${Array.from({ length: 9 }, (_, i) => `<rect y="${140 + i * 56}" width="1200" height="26"/>`).join('')}</g>
  ${a}
  <rect y="640" width="1200" height="160" fill="#D8CCB6"/>
  <g fill="none" stroke="#B85C38" stroke-width="5">${Array.from({ length: 8 }, (_, i) => `<path d="M${i * 160} 800l80-80 80 80"/>`).join('')}</g>
  <ellipse cx="600" cy="700" rx="120" ry="34" fill="#123B36" opacity=".9"/>
  <ellipse cx="600" cy="694" rx="84" ry="20" fill="#8FB3AC"/>
  </svg>`;
}

export function roomSvg(seed: number) {
  const r = rng(seed + 11);
  const wall = ['#F3EFE7', '#EEF1EF', '#F6F1EA'][seed % 3];
  const sofa = r() > 0.5 ? '#123B36' : '#B85C38';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="${wall}"/>
  <rect y="560" width="1200" height="240" fill="#D9CDB8"/>
  <rect x="700" y="120" width="340" height="380" fill="#CFE0DC" stroke="#FFFFFF" stroke-width="14"/>
  <line x1="870" y1="120" x2="870" y2="500" stroke="#FFFFFF" stroke-width="10"/>
  <polygon points="700,500 1040,500 1120,800 560,800" fill="#FFFFFF" opacity=".25"/>
  <rect x="150" y="440" width="420" height="120" rx="18" fill="${sofa}"/>
  <rect x="150" y="400" width="420" height="70" rx="18" fill="${sofa}" opacity=".85"/>
  <rect x="250" y="600" width="220" height="16" fill="#8A7660"/>
  <circle cx="380" cy="230" r="70" fill="none" stroke="#C9B48F" stroke-width="8"/>
  </svg>`;
}
