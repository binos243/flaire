import { useState } from 'preact/hooks';
import { rpc } from './api';
import { dateCourte, dateHeure, type Indic, pct, surN, valeur, valeurFeu } from './format';
import { Barres, Erreur, Indicateur, messageErreur, Vue } from './ui';

type Serie = { semaine: string; v: number }[];
type Feu = {
  cle: string;
  libelle: string;
  v: number | null;
  unite: string;
  seuil?: number | string | null;
  seuil_texte?: string;
  personnes?: number | null;
  etat: 'vert' | 'orange' | 'rouge' | 'gris';
  n: number;
  fiable: boolean;
};
type Sante = {
  phare: Indic & { serie?: Serie };
  serie?: Serie;
  feux: Feu[];
  revenus: { jour?: Indic; mois?: Indic };
  alertes: { code: string; libelle: string; nombre: number }[];
  population: number;
  depuis: string | null;
};

const ETAT: Record<Feu['etat'], string> = {
  vert: 'vert',
  orange: 'orange',
  rouge: 'rouge',
  gris: 'gris',
};
const ETAT_TXT: Record<Feu['etat'], string> = {
  vert: 'tout va bien',
  orange: 'à surveiller',
  rouge: 'à régler',
  gris: 'pas assez de données',
};

function GraphiqueSerie({ serie }: { serie: Serie }) {
  const max = Math.max(1, ...serie.map((s) => s.v ?? 0));
  const w = 300;
  const h = 90;
  const bw = w / Math.max(1, serie.length);
  return (
    <svg
      viewBox={`0 -6 ${w} ${h + 22}`}
      width="100%"
      role="img"
      aria-label="Visionnages réussis sur les 8 dernières semaines"
    >
      {serie.map((s, i) => {
        const bh = ((s.v ?? 0) / max) * h;
        const derniere = i === serie.length - 1;
        return (
          <g key={s.semaine}>
            <rect
              x={i * bw + 4}
              y={h - bh}
              width={bw - 8}
              height={Math.max(bh, 1)}
              rx="3"
              fill={derniere ? '#ff4f5e' : '#2c2c34'}
            />
            {derniere && (
              <text
                x={i * bw + bw / 2}
                y={Math.max(h - bh - 4, 9)}
                textAnchor="middle"
                fill="#f4f4f5"
                style={{ fontSize: '10px', fontWeight: 700 }}
              >
                {s.v ?? 0}
              </text>
            )}
            <text
              x={i * bw + bw / 2}
              y={h + 12}
              textAnchor="middle"
              fill="#a1a1aa"
              style={{ fontSize: '8px', letterSpacing: 0 }}
            >
              {s.semaine.slice(8, 10)}/{s.semaine.slice(5, 7)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Sante() {
  return (
    <Vue<Sante> nom="admin_sante">
      {(d) => {
        const serie = d.phare.serie ?? d.serie ?? [];
        return (
          <>
            <Indicateur nom="Visionnages réussis cette semaine" ind={d.phare} />
            {serie.length > 0 && (
              <div class="carte">
                <div class="mu">Les 8 dernières semaines</div>
                <GraphiqueSerie serie={serie} />
              </div>
            )}
            <h2>Les 5 feux</h2>
            {d.feux.map((f) => (
              <div class="carte feu" key={f.cle} data-feu={f.cle} data-etat={f.etat}>
                <span class={`pt ${ETAT[f.etat]}`} role="img" aria-label={ETAT_TXT[f.etat]} />
                <div class="txt">
                  <h3>{f.libelle}</h3>
                  <div class="mu">
                    {ETAT_TXT[f.etat]} · {surN(f.n, f.unite, f.personnes)}
                  </div>
                  {f.seuil_texte && <div class="mu">Objectif : {f.seuil_texte}</div>}
                  {!f.fiable && <span class="pastille">pas encore fiable</span>}
                </div>
                <div class="v">{valeurFeu(f.cle, f.v)}</div>
              </div>
            ))}
            <h2>Revenus</h2>
            <div class="grille">
              <Indicateur nom="Aujourd'hui" ind={d.revenus?.jour} />
              <Indicateur nom="Ce mois-ci" ind={d.revenus?.mois} />
            </div>
            <h2>Alertes</h2>
            {d.alertes.length === 0 ? (
              <div class="carte mu">Aucune alerte : les données sont propres.</div>
            ) : (
              d.alertes.map((a) => (
                <div class="carte" key={a.code}>
                  <strong>{a.nombre}</strong> {a.libelle}
                </div>
              ))
            )}
            <p class="mu">
              {d.population} vraies personnes comptées
              {d.depuis ? `, mesure depuis le ${dateCourte(d.depuis)}` : ''}
            </p>
          </>
        );
      }}
    </Vue>
  );
}

type Acq = {
  sources: { source: string; visiteurs: number; inscrits: number }[];
  entonnoir: { etape: string; libelle: string; n: number }[];
  liens: { source: string; visiteurs: number; inscrits: number }[];
  depuis: string | null;
};

type PremierContact = {
  duree_mediane: Indic;
  taux_revelation: Indic;
  comptes_gardes: Indic;
  verifies_24h: Indic;
  visite_finie: Indic;
  visite_passee: Indic;
  integres: Indic;
  ouvrir_navigateur: Indic;
};

function PremierContactBloc({ jours }: { jours: number }) {
  return (
    <Vue<PremierContact> nom="admin_premier_contact" args={{ p_jours: jours }}>
      {(d) => (
        <section data-bloc="premier-contact">
          <h2>Premier contact</h2>
          <Indicateur nom="Durée de l'accueil (médiane)" ind={d.duree_mediane} format="duree" />
          <Indicateur
            nom="Accueils allés jusqu'à la révélation"
            ind={d.taux_revelation}
            format="pct"
          />
          <Indicateur
            nom="Comptes gardés après la révélation"
            ind={d.comptes_gardes}
            format="pct"
          />
          <Indicateur nom="Inscrits vérifiés en moins de 24 h" ind={d.verifies_24h} format="pct" />
          <Indicateur nom="Visite guidée finie" ind={d.visite_finie} format="pct" />
          <Indicateur nom="Visite guidée passée" ind={d.visite_passee} format="pct" />
          <Indicateur nom="Arrivées depuis un navigateur intégré" ind={d.integres} format="pct" />
          <Indicateur
            nom="« Ouvrir dans ton navigateur » utilisé"
            ind={d.ouvrir_navigateur}
            format="pct"
          />
        </section>
      )}
    </Vue>
  );
}

export function Acquisition() {
  const [jours, setJours] = useState(30);
  return (
    <>
      <fieldset
        class="onglets"
        style={{ position: 'static', padding: '0 0 8px', border: 0, margin: 0, minWidth: 0 }}
        aria-label="Période"
      >
        {[7, 30, 90].map((j) => (
          <button type="button" key={j} aria-pressed={jours === j} onClick={() => setJours(j)}>
            {j} jours
          </button>
        ))}
      </fieldset>
      <Vue<Acq> nom="admin_acquisition" args={{ p_jours: jours }}>
        {(d) => (
          <>
            <h2>D'où viennent les visiteurs</h2>
            <div class="carte">
              <Barres lignes={d.sources.map((s) => ({ lib: s.source, n: s.visiteurs }))} />
              {d.sources.length === 0 && <div class="mu">Pas encore de visite.</div>}
            </div>
            <h2>Le parcours, étape par étape</h2>
            <div class="carte">
              <Barres lignes={d.entonnoir.map((e) => ({ lib: e.libelle, n: e.n }))} />
            </div>
            <h2>Liens de vidéos</h2>
            <div class="carte defile">
              {d.liens.length === 0 ? (
                <div class="mu">Aucun lien suivi pour l'instant.</div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Lien</th>
                      <th>Visiteurs</th>
                      <th>Inscrits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.liens.map((l) => (
                      <tr key={l.source}>
                        <td>{l.source}</td>
                        <td>{l.visiteurs}</td>
                        <td>{l.inscrits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </Vue>
      <PremierContactBloc jours={jours} />
    </>
  );
}

type Retention = {
  cohortes: {
    semaine: string;
    inscrits: number;
    j1: number | null;
    j7: number | null;
    s2: number | null;
    s4: number | null;
  }[];
  collant: Indic;
};

const part = (v: number | null) => (v === null || v === undefined ? '–' : pct(v));

export function RetentionTab() {
  return (
    <Vue<Retention> nom="admin_retention">
      {(d) => (
        <>
          <Indicateur nom="Actifs du mois revenus cette semaine" ind={d.collant} format="pct" />
          <h2>Retour par semaine d'inscription</h2>
          <div class="carte defile">
            <table>
              <thead>
                <tr>
                  <th>Semaine</th>
                  <th>Inscrits</th>
                  <th>J1</th>
                  <th>J7</th>
                  <th>Sem. 2</th>
                  <th>Sem. 4</th>
                </tr>
              </thead>
              <tbody>
                {d.cohortes.map((c) => (
                  <tr key={c.semaine}>
                    <td>{dateCourte(c.semaine)}</td>
                    <td>{c.inscrits}</td>
                    <td>{part(c.j1)}</td>
                    <td>{part(c.j7)}</td>
                    <td>{part(c.s2)}</td>
                    <td>{part(c.s4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.cohortes.length === 0 && <div class="mu">Pas encore de cohorte.</div>}
          </div>
        </>
      )}
    </Vue>
  );
}

type Moteur = {
  predictions: Indic;
  justesse: Indic;
  valeur_sure: Indic;
  deception: Indic;
  adn_claude: Indic;
  decouvertes: Indic;
  par_personne: { prenom: string; n: number; justesse: number | null }[];
};

export function MoteurTab() {
  return (
    <Vue<Moteur> nom="admin_moteur">
      {(d) => (
        <>
          <Indicateur
            nom="Justesse des prévisions : vu juste à 1,5 point près, sur chaque note"
            ind={d.predictions}
            format="sur10"
          />
          <Indicateur nom="Justesse : aimés sur regardés" ind={d.justesse} format="sur10" />
          <Indicateur nom="Valeur sûre : fiabilité" ind={d.valeur_sure} format="sur10" />
          <Indicateur nom="Déception" ind={d.deception} format="sur10" />
          <div class="grille">
            <Indicateur nom="ADN étiqueté par Claude" ind={d.adn_claude} format="pct" />
            <Indicateur nom="Découvertes" ind={d.decouvertes} format="pct" />
          </div>
          <h2>Justesse par personne</h2>
          <div class="carte">
            {d.par_personne.length === 0 && <div class="mu">Pas encore de données.</div>}
            {d.par_personne.map((p) => (
              <div class="bar-ligne" key={p.prenom}>
                <span class="lib">{p.prenom}</span>
                <span class="mu" style={{ flex: 1 }}>
                  sur {p.n} titres
                </span>
                <strong>{valeur(p.justesse, 'sur10')}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </Vue>
  );
}

type Usage = {
  notes_semaine: { semaine: string; notes: number; personnes: number }[];
  deja_vu: Indic;
  couples: Indic;
  invitations: Indic;
  inscrits_invitation: Indic;
  cartes: Indic;
};

export function UsageTab() {
  return (
    <Vue<Usage> nom="admin_usage">
      {(d) => (
        <>
          <h2>Notes par semaine</h2>
          <div class="carte">
            <Barres
              lignes={d.notes_semaine.map((s) => ({
                lib: `${dateCourte(s.semaine)} · ${s.personnes} pers.`,
                n: s.notes,
              }))}
            />
          </div>
          <div class="grille">
            <Indicateur nom="Déjà vu" ind={d.deja_vu} />
            <Indicateur nom="Couples liés" ind={d.couples} />
            <Indicateur nom="Invitations envoyées" ind={d.invitations} />
            <Indicateur nom="Inscrits par invitation" ind={d.inscrits_invitation} />
            <Indicateur nom="Cartes partagées" ind={d.cartes} />
          </div>
          <PourToiBloc />
        </>
      )}
    </Vue>
  );
}

type PourToi = Record<
  | 'je_regarde_notes_7j'
  | 'deja_vu_carrousel'
  | 'pubs_au_bout'
  | 'deblocages'
  | 'refus_sponsorise'
  | 'essais'
  | 'essais_payants',
  Indic
>;

/** Indicateurs de Pour toi, de Flair+ et des cartes sponsorisées (rpc admin_pourtoi, mêmes cartes que les autres). */
export function PourToiBloc() {
  return (
    <>
      <h2>Pour toi et Seriiz+</h2>
      <Vue<PourToi> nom="admin_pourtoi">
        {(d) => (
          <div class="grille">
            <Indicateur
              nom="Je regarde, noté sous 7 jours"
              ind={d.je_regarde_notes_7j}
              format="sur10"
            />
            <Indicateur nom="Déjà vu dans le carrousel" ind={d.deja_vu_carrousel} format="sur10" />
            <Indicateur
              nom="Pubs volontaires vues jusqu'au bout"
              ind={d.pubs_au_bout}
              format="sur10"
            />
            <Indicateur nom="Déblocages de 24 h" ind={d.deblocages} />
            <Indicateur
              nom="Cartes sponsorisées refusées"
              ind={d.refus_sponsorise}
              format="sur10"
            />
            <Indicateur nom="Essais Seriiz+" ind={d.essais} />
            <Indicateur nom="Essais devenus payants" ind={d.essais_payants} format="pct" />
          </div>
        )}
      </Vue>
    </>
  );
}

type Revenus = Record<
  'pub_jour' | 'pub_rpm' | 'conversion' | 'essais_payants' | 'desabonnements' | 'mrr' | 'arpu',
  Indic
>;

export function RevenusTab() {
  return (
    <Vue<Revenus> nom="admin_revenus">
      {(d) => (
        <div class="grille">
          <Indicateur nom="Pub par jour" ind={d.pub_jour} />
          <Indicateur nom="Pub pour 1 000 pages vues" ind={d.pub_rpm} />
          <Indicateur nom="Passage vers Seriiz+" ind={d.conversion} format="pct" />
          <Indicateur nom="Essais devenus payants" ind={d.essais_payants} format="pct" />
          <Indicateur nom="Désabonnements" ind={d.desabonnements} />
          <Indicateur nom="Revenu mensuel" ind={d.mrr} />
          <Indicateur nom="Revenu par utilisateur actif" ind={d.arpu} />
        </div>
      )}
    </Vue>
  );
}

type Anomalie = {
  code: string;
  libelle: string;
  nombre: number;
  indispo?: string;
  exemples: { prenom?: string | null; titre_id?: string | number | null; detail?: string | null }[];
};

export function ControleTab() {
  return (
    <Vue<Anomalie[]> nom="admin_controle">
      {(liste) => (
        <>
          {liste.map((a) => (
            <details key={a.code} data-anomalie={a.code}>
              <summary>
                <span>{a.libelle}</span>
                <strong style={{ color: a.nombre > 0 ? 'var(--warn)' : 'var(--ok)' }}>
                  {a.nombre}
                </strong>
              </summary>
              {a.indispo && <div class="mu">{a.indispo}</div>}
              {a.exemples.length === 0 && !a.indispo && <div class="mu">Rien à signaler.</div>}
              {a.exemples.length > 0 && (
                <ul>
                  {a.exemples.map((e, i) => (
                    <li key={`${e.prenom}-${e.titre_id}-${i}`}>
                      {[e.prenom, e.titre_id ? `titre ${e.titre_id}` : null, e.detail]
                        .filter(Boolean)
                        .join(' · ')}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          ))}
        </>
      )}
    </Vue>
  );
}

type Reglages = {
  reglages: { cle: string; valeur: boolean; maj: string | null }[];
  journal: { id: number; admin: string; action: string; cible: string | null; cree: string }[];
  offre_100: { verifies: number; limite: number };
};

const NOMS: Record<string, string> = {
  pub_active: 'Publicité',
  flairplus_actif: 'Seriiz+ (abonnement)',
  sponsorise_actif: 'Cartes sponsorisées dans Pour toi',
  affiliation_active: 'Liens partenaires',
  offre_100_premiers: 'Offre des 100 premiers',
};

/** Messages en français simple pour les refus du serveur sur l'abonnement (409 et 403). */
export const MESSAGES_REFUS: Record<string, string> = {
  abonnement_actif:
    "Cette personne a un abonnement Seriiz+ en cours. Il faut d'abord l'arrêter, puis recommencer.",
  essai_impossible:
    "L'essai gratuit n'est plus possible pour ce compte : il a déjà été utilisé ou un abonnement existe.",
};
export function messageRefus(code: string | null | undefined): string | null {
  return code && code in MESSAGES_REFUS ? (MESSAGES_REFUS[code] as string) : null;
}

export function ReglagesTab() {
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState('');
  return (
    <Vue<Reglages> nom="admin_reglages">
      {(d, recharger) => (
        <>
          {erreur && <Erreur message={erreur} />}
          <div class="carte">
            {d.reglages.map((r) => (
              <div class="inter" key={r.cle} style={{ padding: '8px 0' }}>
                <div>
                  <div>{NOMS[r.cle] ?? r.cle}</div>
                  <div class="mu">{r.valeur ? 'Activé' : 'Désactivé'}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={r.valeur}
                  aria-label={NOMS[r.cle] ?? r.cle}
                  disabled={occupe === r.cle}
                  onClick={async () => {
                    setOccupe(r.cle);
                    setErreur('');
                    try {
                      await rpc('admin_set_reglage', { p_cle: r.cle, p_valeur: !r.valeur });
                      recharger();
                    } catch (e) {
                      setErreur(messageRefus((e as { code?: string }).code) ?? messageErreur(e));
                    }
                    setOccupe('');
                  }}
                />
              </div>
            ))}
          </div>
          <Campagnes />
          <h2>Offre des 100 premiers</h2>
          <div class="carte">
            <strong>{d.offre_100.verifies}</strong> comptes vérifiés sur {d.offre_100.limite}
            <div class="mu">
              {d.offre_100.verifies >= d.offre_100.limite
                ? 'Offre épuisée.'
                : `Il reste ${d.offre_100.limite - d.offre_100.verifies} places.`}
            </div>
          </div>
          <h2>Journal des actions</h2>
          <div class="carte">
            {d.journal.length === 0 && <div class="mu">Aucune action pour l'instant.</div>}
            {d.journal.map((j) => (
              <div class="avis" key={j.id}>
                <strong>{j.action}</strong>
                {j.cible ? ` · ${j.cible}` : ''}
                <div class="mu">{dateHeure(j.cree)}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </Vue>
  );
}

type Campagne = {
  id: number;
  annonceur: string;
  titre: string;
  media: 'movie' | 'tv';
  tmdb_id: number;
  debut: string;
  fin: string;
  active: boolean;
  en_cours: boolean;
  totaux: { personnes: number; vues: number; je_regarde: number; refus: number } | null;
};
type Sponsorises = { campagnes: Campagne[]; seuil_personnes: number; interrupteur: boolean };
type Saisie = {
  id: number | null;
  annonceur: string;
  titre: string;
  media: 'movie' | 'tv';
  tmdb_id: string;
  debut: string;
  fin: string;
  active: boolean;
};
const VIDE: Saisie = {
  id: null,
  annonceur: '',
  titre: '',
  media: 'movie',
  tmdb_id: '',
  debut: '',
  fin: '',
  active: true,
};

/** Totaux montrés seulement à partir du seuil de personnes (« – » en dessous). */
export function totauxCampagne(c: Campagne): string {
  if (!c.totaux) return '–';
  const t = c.totaux;
  return `${t.personnes} personnes · ${t.vues} vues · ${t.je_regarde} Je regarde · ${t.refus} refus`;
}

const MESSAGES_CAMPAGNE: Record<string, string> = {
  sponsorise_invalide:
    'Campagne refusée : vérifie les champs (annonceur, titre, numéro du titre, dates de 366 jours au plus).',
  sponsorise_inconnu: 'Cette campagne n’existe plus.',
};

/** Campagnes sponsorisées : liste, création, modification, arrêt (rpc admin_sponsorises et admin_sponsorise_ecrire). */
export function Campagnes() {
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);
  async function ecrire(c: Saisie, recharger: () => void) {
    setOccupe(true);
    setErreur('');
    try {
      await rpc('admin_sponsorise_ecrire', {
        p_id: c.id,
        p_annonceur: c.annonceur,
        p_titre: c.titre,
        p_media: c.media,
        p_tmdb_id: Number(c.tmdb_id),
        p_debut: c.debut,
        p_fin: c.fin,
        p_active: c.active,
      });
      setSaisie(null);
      recharger();
    } catch (e) {
      const msg = String((e as { message?: string }).message ?? '');
      const code = Object.keys(MESSAGES_CAMPAGNE).find((k) => msg.includes(k));
      setErreur(code ? (MESSAGES_CAMPAGNE[code] as string) : messageErreur(e));
    }
    setOccupe(false);
  }
  return (
    <>
      <h2>Campagnes sponsorisées</h2>
      <Vue<Sponsorises> nom="admin_sponsorises">
        {(d, recharger) => (
          <div class="carte" data-campagnes>
            <div class="mu">
              Interrupteur : {d.interrupteur ? 'activé' : 'désactivé'}. Totaux affichés à partir de{' '}
              {d.seuil_personnes} personnes.
            </div>
            {erreur && <Erreur message={erreur} />}
            {d.campagnes.length === 0 && <div class="mu">Aucune campagne.</div>}
            {d.campagnes.map((c) => (
              <div class="avis" key={c.id} data-campagne={c.id}>
                <strong>{c.annonceur}</strong> · {c.titre}
                <div class="mu">
                  {dateCourte(c.debut)} au {dateCourte(c.fin)} ·{' '}
                  {c.active ? (c.en_cours ? 'en cours' : 'programmée') : 'arrêtée'}
                </div>
                <div class="mu">{totauxCampagne(c)}</div>
                <div class="pile" style={{ gridTemplateColumns: '1fr 1fr', marginTop: '8px' }}>
                  <button
                    type="button"
                    class="sec"
                    onClick={() =>
                      setSaisie({
                        id: c.id,
                        annonceur: c.annonceur,
                        titre: c.titre,
                        media: c.media,
                        tmdb_id: String(c.tmdb_id),
                        debut: c.debut,
                        fin: c.fin,
                        active: c.active,
                      })
                    }
                  >
                    Modifier
                  </button>
                  {c.active && (
                    <button
                      type="button"
                      class="sec"
                      disabled={occupe}
                      onClick={() =>
                        ecrire(
                          {
                            id: c.id,
                            annonceur: c.annonceur,
                            titre: c.titre,
                            media: c.media,
                            tmdb_id: String(c.tmdb_id),
                            debut: c.debut,
                            fin: c.fin,
                            active: false,
                          },
                          recharger,
                        )
                      }
                    >
                      Arrêter
                    </button>
                  )}
                </div>
              </div>
            ))}
            {saisie ? (
              <form
                class="pile"
                style={{ marginTop: '12px' }}
                onSubmit={(e) => {
                  e.preventDefault();
                  void ecrire(saisie, recharger);
                }}
              >
                <h3>{saisie.id === null ? 'Nouvelle campagne' : 'Modifier la campagne'}</h3>
                <div>
                  <label for="sp-annonceur">Annonceur</label>
                  <input
                    id="sp-annonceur"
                    type="text"
                    maxLength={60}
                    value={saisie.annonceur}
                    onInput={(e) => setSaisie({ ...saisie, annonceur: e.currentTarget.value })}
                  />
                </div>
                <div>
                  <label for="sp-titre">Titre du film ou de la série</label>
                  <input
                    id="sp-titre"
                    type="text"
                    maxLength={120}
                    value={saisie.titre}
                    onInput={(e) => setSaisie({ ...saisie, titre: e.currentTarget.value })}
                  />
                </div>
                <div>
                  <label for="sp-media">Type</label>
                  <select
                    id="sp-media"
                    value={saisie.media}
                    onChange={(e) =>
                      setSaisie({
                        ...saisie,
                        media: e.currentTarget.value === 'tv' ? 'tv' : 'movie',
                      })
                    }
                  >
                    <option value="movie">Film</option>
                    <option value="tv">Série</option>
                  </select>
                </div>
                <div>
                  <label for="sp-tmdb">Numéro du titre (TMDB)</label>
                  <input
                    id="sp-tmdb"
                    type="text"
                    inputMode="numeric"
                    value={saisie.tmdb_id}
                    onInput={(e) => setSaisie({ ...saisie, tmdb_id: e.currentTarget.value })}
                  />
                </div>
                <div>
                  <label for="sp-debut">Début (AAAA-MM-JJ)</label>
                  <input
                    id="sp-debut"
                    type="text"
                    placeholder="2026-12-20"
                    value={saisie.debut}
                    onInput={(e) => setSaisie({ ...saisie, debut: e.currentTarget.value })}
                  />
                </div>
                <div>
                  <label for="sp-fin">Fin (AAAA-MM-JJ)</label>
                  <input
                    id="sp-fin"
                    type="text"
                    placeholder="2027-01-20"
                    value={saisie.fin}
                    onInput={(e) => setSaisie({ ...saisie, fin: e.currentTarget.value })}
                  />
                </div>
                <label class="case">
                  <input
                    type="checkbox"
                    checked={saisie.active}
                    onChange={(e) => setSaisie({ ...saisie, active: e.currentTarget.checked })}
                  />{' '}
                  Campagne active
                </label>
                <button type="submit" class="bouton" disabled={occupe}>
                  Enregistrer
                </button>
                <button type="button" class="sec" onClick={() => setSaisie(null)}>
                  Annuler
                </button>
              </form>
            ) : (
              <button
                type="button"
                class="sec"
                style={{ marginTop: '12px' }}
                onClick={() => setSaisie({ ...VIDE })}
              >
                Nouvelle campagne
              </button>
            )}
          </div>
        )}
      </Vue>
    </>
  );
}
