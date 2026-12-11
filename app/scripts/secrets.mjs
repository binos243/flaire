// Cherche des motifs de secrets dans le dépôt et dans les bundles construits.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAIL_HOSTS = 'gmail|hotmail|outlook|yahoo|icloud|live|orange|free|sfr|laposte|wanadoo';
const RULES = [
  ['jeton JWT', /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g],
  ['clé hexadécimale 32', /(?<![A-Za-z0-9_-])[0-9a-fA-F]{32}(?![A-Za-z0-9_-])/g],
  ['clé Stripe', /\b[sr]k_(?:live|test)_[A-Za-z0-9]+/g],
  ['secret webhook', /\bwhsec_[A-Za-z0-9]+/g],
  ['clé secrète Supabase', /\bsb_secret_[A-Za-z0-9_-]+/g],
  [
    'adresse e-mail personnelle',
    new RegExp(`[A-Za-z0-9._%+-]+@(?:${MAIL_HOSTS})\\.[A-Za-z.]{2,}`, 'gi'),
  ],
];

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
}

const files = new Set();
const listed = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  cwd: root,
  maxBuffer: 1 << 28,
})
  .toString()
  .split('\0')
  .filter(Boolean);
for (const f of listed) files.add(join(root, f));
for (const d of ['app/dist', 'preview']) {
  const p = join(root, d);
  if (existsSync(p)) {
    const acc = [];
    walk(p, acc);
    for (const f of acc) files.add(f);
  }
}

const mask = (s) => (s.length <= 8 ? '****' : `${s.slice(0, 4)}…(${s.length} car.)`);
let bad = 0;
for (const f of files) {
  if (!existsSync(f) || f.endsWith('.png') || f.endsWith('.ico')) continue;
  let text;
  try {
    text = readFileSync(f);
  } catch {
    continue;
  }
  if (text.includes(0)) continue;
  const lines = text.toString('utf8').split('\n');
  lines.forEach((line, i) => {
    for (const [label, re] of RULES) {
      re.lastIndex = 0;
      for (const m of line.matchAll(re)) {
        // Constantes sans entropie (ex. 32 zéros) : pas une clé.
        if (label.startsWith('clé hexa') && new Set(m[0].toLowerCase()).size <= 3) continue;
        bad++;
        console.error(`${f.slice(root.length + 1)}:${i + 1}  ${label}  ${mask(m[0])}`);
      }
    }
  });
}
if (bad) {
  console.error(`secrets : ${bad} motif(s) suspect(s)`);
  process.exit(1);
}
console.log(`secrets : rien trouvé (${files.size} fichiers)`);
