// Release gate: lists unfilled [placeholders] in the legal texts.
// `npm run check:legal` reports; `npm run check:legal -- --strict` fails (use before a public launch).
import { readFileSync } from 'node:fs';

const strict = process.argv.includes('--strict');
let total = 0;
for (const lang of ['de', 'en', 'ar']) {
  const src = readFileSync(new URL(`../src/legal/${lang}.ts`, import.meta.url), 'utf8');
  const code = src.split('\n').filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join('\n');
  const hits = [...code.matchAll(/\[(?!['"\s])([^\]\n'"]{3,120})\]/g)].map((m) => m[1]);
  total += hits.length;
  console.log(`${lang}: ${hits.length} open placeholder(s)`);
  for (const h of new Set(hits)) console.log(`  - [${h}]`);
}
if (strict && total > 0) {
  console.error(`\n${total} placeholder(s) left – legal texts are not ready for a public launch.`);
  process.exit(1);
}
