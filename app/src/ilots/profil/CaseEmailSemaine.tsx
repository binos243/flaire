// Case « Recevoir l'e-mail de la semaine » (lot 5). Décochée par défaut ; le consentement est écrit par la RPC email_semaine_reglage.
// Texte : docs/lot5-parcours-textes.md, section 4 (intitulé de la case). Aucun autre texte : en cas d'échec, la case revient à son état.
import { useEffect, useState } from 'preact/hooks';
import { lireActif, reglerActif } from './emailSemaine';

export function CaseEmailSemaine({ uid }: { uid: string | null }) {
  const [actif, setActif] = useState(false);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    if (!uid) return;
    let vivant = true;
    lireActif(uid).then((v) => vivant && setActif(v));
    return () => {
      vivant = false;
    };
  }, [uid]);

  if (!uid) return null;
  const changer = async (v: boolean) => {
    setOccupe(true);
    setActif(v);
    try {
      setActif(await reglerActif(uid, v));
    } catch {
      setActif(!v);
    } finally {
      setOccupe(false);
    }
  };
  return (
    <section class="pf-carte" aria-label="E-mail de la semaine">
      <label class="pf-case" data-pf="email-semaine">
        <input
          type="checkbox"
          checked={actif}
          disabled={occupe}
          onChange={(e) => void changer((e.currentTarget as HTMLInputElement).checked)}
        />
        <span>Recevoir l'e-mail de la semaine</span>
      </label>
    </section>
  );
}
