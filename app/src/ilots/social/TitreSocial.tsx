// Sur la fiche d'un titre, à côté de Je regarde et Déjà vu : Envoyer à un ami, Ajouter à un groupe.

import { feuilleEnvoi, feuilleGroupe } from './etat';
import type { TitreEnvoye } from './serveur';
import './social.css';

interface Props {
  id?: string;
  titre?: string;
  annee?: string;
  type?: string;
  poster?: string;
  media?: string;
  tmdb?: string;
}
export function TitreSocial(p: Props) {
  if (!p.id || !p.titre) return null;
  const t: TitreEnvoye = { id: p.id, titre: p.titre };
  if (p.annee && /^\d{4}$/.test(p.annee)) t.annee = Number(p.annee);
  if (p.type) t.type = p.type;
  if (p.poster?.startsWith('https://')) t.poster = p.poster;
  if (p.media && /^\d+$/.test(p.tmdb ?? '')) t.tmdb = { media: p.media, id: Number(p.tmdb) };
  return (
    <div class="so-3" style={{ marginTop: '8px' }}>
      <button
        type="button"
        class="pt-btn pt-sm"
        aria-label="Envoyer ce titre à un ami"
        data-so="titre-envoyer"
        onClick={() => feuilleEnvoi.set(t)}
      >
        Envoyer
      </button>
      <button
        type="button"
        class="pt-btn pt-sm"
        data-so="titre-groupe"
        onClick={() => feuilleGroupe.set(t)}
      >
        Ajouter à un groupe
      </button>
    </div>
  );
}
