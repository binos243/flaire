// Vérifie que les fichiers js/ de la racine n'ont pas bougé depuis la copie dans src/legacy/.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = JSON.parse(readFileSync(join(app, 'legacy-base.json'), 'utf8'));
const ecarts = [];
for (const [nom, empreinte] of Object.entries(base)) {
  let actuelle = 'fichier absent';
  try {
    actuelle = createHash('sha256')
      .update(readFileSync(join(app, '..', 'js', nom)))
      .digest('hex');
  } catch {}
  if (actuelle !== empreinte) ecarts.push(nom);
}
if (ecarts.length > 0) {
  console.error(
    `Dérive détectée : js/${ecarts.join(', js/')} a changé à la racine depuis la copie.`,
  );
  console.error(
    'À faire : reporter la même modification dans app/src/legacy/ (sauf engine.js : app/src/engine/engine.ts), puis mettre à jour app/legacy-base.json avec les nouvelles empreintes sha256.',
  );
  process.exit(1);
}
console.log(`legacy-drift : ${Object.keys(base).length} fichiers js/ identiques à la base.`);
