// Feuille « Valeur sûre » (docs/lot1-textes.md, section 3). Ouverte par `bulleValeurSure` (store).
import { useEffect, useState } from 'preact/hooks';
import { flair, mesurer } from './globaux';
import './BulleValeurSure.css';
import { bulleValeurSure } from './store';
import { type ChiffreValeurSure, choisirChiffre, perso } from './valeurSure';

export function BulleValeurSure(_props: Record<string, string> = {}) {
  const [ouverte, setOuverte] = useState(bulleValeurSure.get());
  const [chiffre, setChiffre] = useState<ChiffreValeurSure | null>(null);
  useEffect(() => bulleValeurSure.ecouter(setOuverte) as unknown as undefined, []);

  useEffect(() => {
    if (!ouverte) return;
    let vivant = true;
    setChiffre(null);
    (async () => {
      let p: { v: number; n: number } | null = null;
      try {
        p = flair().actions?.valeurSurePerso?.() ?? null;
      } catch {
        p = null;
      }
      let c: ChiffreValeurSure;
      if (perso(p)) c = choisirChiffre(p, null);
      else {
        let col: unknown = null;
        try {
          const r = await flair().cloud?.client?.rpc('valeur_sure_collectif');
          col = r && !r.error ? r.data : null;
        } catch {
          col = null;
        }
        c = choisirChiffre(p, col as Record<string, unknown> | null);
      }
      if (!vivant) return;
      setChiffre(c);
      mesurer('explication_ouverte', { ecran: ouverte.ecran, source_chiffre: c.source });
    })();
    return () => {
      vivant = false;
    };
  }, [ouverte]);

  useEffect(() => {
    if (!ouverte) return;
    const touche = (e: KeyboardEvent) => e.key === 'Escape' && bulleValeurSure.set(null);
    document.addEventListener('keydown', touche);
    return () => document.removeEventListener('keydown', touche);
  }, [ouverte]);

  if (!ouverte) return null;
  const fermer = () => bulleValeurSure.set(null);
  let phrase: preact.ComponentChildren = 'Seriiz est très confiant pour ce titre.';
  let base = 'On te donnera un chiffre quand on aura assez de titres vérifiés.';
  if (chiffre?.source === 'perso') {
    phrase = (
      <>
        Les titres avec ce badge, tu les as aimés <b>{chiffre.x} fois sur 10</b>.
      </>
    );
    base = `Sur tes ${chiffre.n} titres vérifiés.`;
  } else if (chiffre?.source === 'collectif') {
    phrase = (
      <>
        Les titres avec ce badge, les testeurs de Seriiz les ont aimés{' '}
        <b>{chiffre.x} fois sur 10</b>.
      </>
    );
    base = `Sur ${chiffre.n} titres. Le tien viendra avec tes notes.`;
  }
  return (
    <div class="bvs-fond" data-testid="bulle-valeur-sure">
      <button type="button" class="bvs-voile" aria-label="Fermer" tabIndex={-1} onClick={fermer} />
      <div class="bvs-feuille" role="dialog" aria-modal="true" aria-labelledby="bvs-titre">
        <div class="bvs-prise" />
        <button type="button" class="bvs-x" aria-label="Fermer" onClick={fermer}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <h3 id="bvs-titre">Valeur sûre</h3>
        {chiffre && (
          <>
            <p class="bvs-phrase" data-source={chiffre.source}>
              {phrase}
            </p>
            <p class="bvs-base">{base}</p>
          </>
        )}
        <button type="button" class="bvs-ok" onClick={fermer}>
          Compris
        </button>
      </div>
    </div>
  );
}
