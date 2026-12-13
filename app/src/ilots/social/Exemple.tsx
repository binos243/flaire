// Ensemble n'est jamais vide : chaque onglet montre ce qu'on y trouve, avec un exemple fictif marqué « Exemple »
// (deux avatars, « 8 goûts sur 10 en commun », 3 affiches à regarder ensemble) et un seul bouton.
import { BlocVerrou } from '../verrou';
import { Av } from './commun';

export type Onglet = 'couple' | 'amis' | 'groupes';

const TEXTES: Record<
  Onglet,
  { titre: string; texte: string; duo: [string, string]; bouton: string }
> = {
  couple: {
    titre: 'Regarder à deux',
    texte: 'Invite ton ou ta partenaire : on te montre les titres que vous aimerez tous les deux.',
    duo: ['Léa', 'Tom'],
    bouton: 'Inviter',
  },
  amis: {
    titre: 'Compare tes goûts',
    texte: 'Ajoute un ami : on te dit ce que vous aimez tous les deux.',
    duo: ['Inès', 'Karim'],
    bouton: 'Ajouter un ami',
  },
  groupes: {
    titre: 'Choisir à plusieurs',
    texte: 'Crée un groupe : on propose des titres que personne ne détestera.',
    duo: ['Sam', 'Zoé'],
    bouton: 'Créer un groupe',
  },
};
/** Affiches fictives : des titres inventés, jamais de vrai film. */
const AFFICHES: [string, number][] = [
  ['Nuit de phare', 215],
  ['Les voisins du dessus', 35],
  ['Cap à l’ouest', 160],
];

export function ExempleEnsemble({
  onglet,
  sansEmail,
  bouton,
  dataSo = 'exemple-bouton',
}: {
  onglet: Onglet;
  /** Compte anonyme : le seul bouton est « Ajoute ton e-mail pour inviter quelqu’un ». */
  sansEmail: boolean;
  /** Avec e-mail : le bouton existant (invitation, ajout d'un ami, création d'un groupe). */
  bouton?: () => void;
  /** Attribut `data-so` du bouton (repère des tests). */
  dataSo?: string;
}) {
  const t = TEXTES[onglet];
  return (
    <section class="so-exemple" data-so="exemple" data-onglet={onglet} aria-label={t.titre}>
      <h2>{t.titre}</h2>
      <p>{t.texte}</p>
      <div class="so-ex-carte" aria-label="Exemple">
        <span class="so-ex-badge">Exemple</span>
        <div class="so-ex-duo">
          <Av nom={t.duo[0]} n={0} grand />
          <Av nom={t.duo[1]} n={1} grand />
        </div>
        <p class="so-grand">8 goûts sur 10 en commun</p>
        <p class="pt-petit">3 titres à regarder ensemble</p>
        <ul class="so-ex-affiches" aria-hidden="true">
          {AFFICHES.map(([nom, h]) => (
            <li
              key={nom}
              style={{
                background: `linear-gradient(160deg,hsl(${h} 45% 36%),hsl(${(h + 14) % 360} 50% 11%))`,
              }}
            >
              <span>{nom}</span>
            </li>
          ))}
        </ul>
      </div>
      {sansEmail ? (
        <BlocVerrou
          classe="so-ex-verrou"
          titre="Ajoute ton e-mail pour inviter quelqu’un"
          texte="Tu gardes tes notes et tu les retrouves sur tous tes appareils."
          raison="ensemble"
        />
      ) : bouton ? (
        <button type="button" class="pt-btn pt-p" data-so={dataSo} onClick={bouton}>
          {t.bouton}
        </button>
      ) : null}
    </section>
  );
}
