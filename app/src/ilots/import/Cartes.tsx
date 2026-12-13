// Portes d'entrée de l'import : carte du premier Pour toi (et carte « Reprendre »), ligne « Importer mon historique » du Profil.
import { useEffect, useState } from 'preact/hooks';
import { feuilleCarte, importOuvert } from '../social/etat';
import { donnees, ecrire, idCompte, lire } from '../store';
import '../social/social.css';
import { lireReprise } from './moteur';

const CHEV = (
  <svg class="pf-chev" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export function CarteImport() {
  const [, rafraichir] = useState(0);
  useEffect(() => donnees.ecouter((n) => rafraichir(n)), []);
  useEffect(() => importOuvert.ecouter((n) => rafraichir(+n + 100)), []);
  const uid = idCompte();
  const reprise = lireReprise(uid);
  if (reprise && reprise.restantes.length > 0)
    return (
      <section class="so-carte" data-so="carte-reprise">
        <p>Il reste {reprise.restantes.length} titres à importer.</p>
        <button type="button" class="pt-btn pt-p" onClick={() => importOuvert.set(true)}>
          Reprendre
        </button>
      </section>
    );
  const cle = `import_carte:${uid}`;
  if (!uid || lire<boolean>(cle, false)) return null;
  return (
    <section class="so-carte" data-so="carte-import">
      <h2>Importe ton historique</h2>
      <p>Netflix, Letterboxd ou Trakt : Seriiz marque ce que tu as déjà vu.</p>
      <button
        type="button"
        class="pt-btn pt-p"
        data-so="importer"
        onClick={() => importOuvert.set(true)}
      >
        Importer
      </button>
      <button
        type="button"
        class="pt-lien"
        onClick={() => {
          ecrire(cle, true);
          rafraichir((n) => n + 1);
        }}
      >
        Plus tard
      </button>
    </section>
  );
}

export function LignesProfil() {
  return (
    <>
      <button
        type="button"
        class="pf-ligne pf-ligne-act"
        data-so="ligne-import"
        onClick={() => importOuvert.set(true)}
      >
        <span class="pf-ligne-t">Importer mon historique</span>
        {CHEV}
      </button>
      <button
        type="button"
        class="pf-ligne pf-ligne-act"
        data-so="ligne-carte"
        onClick={() => feuilleCarte.set('adn')}
      >
        <span class="pf-ligne-t">Partager ma carte</span>
        {CHEV}
      </button>
    </>
  );
}
