// Accueil : hero, réglages rapides, puis une seule question à la fois (J'adore, Bof, Pas vu).
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Title } from '../../engine/engine';
import { cibleAffichee, coeursDe, fini, prochaine, type Repondu } from '../../engine/questions';
import { PLATEFORMES_PRINCIPALES } from '../LogoPlateforme';
import { Affiche, defiler, Jauge, Logo, useEtat } from './commun';
import { L, mesurer } from './legacy';
import {
  coeurs,
  libelleBouton,
  noterQuestionnaireVus,
  pool,
  reponsesQuestions,
  titreParId,
} from './logique';
import { ChampRecherche, MessageRecherche, useRecherche } from './Recherche';
import { accueil, type Format, maj } from './store';
import { completer, session, synchro, toutSauver, unefois } from './sync';

const EPOQUES: [number, string][] = [
  [2015, 'Récent'],
  [2010, 'Depuis 2010'],
  [2000, 'Depuis 2000'],
  [0, 'Tout'],
];
const FORMATS: [Format, string][] = [
  ['films', 'Films'],
  ['series', 'Séries'],
  ['les deux', 'Les deux'],
];

/** Enregistre une réponse : J'adore = cœur, Bof = vu sans plus, Pas vu = juste noté pour ne pas le reproposer. */
function repondre(
  t: Title,
  r: 'adore' | 'bof' | 'pas_vu',
  origine: 'question' | 'recherche',
): void {
  const e = accueil.get();
  if (e.picks.some((p) => p.id === t.id) || (e.montres ?? []).includes(t.id)) return;
  unefois('demo_debut');
  mesurer('reponse_accueil', { bloc: origine, choix: r });
  const horsPool = !pool().some((x) => x.id === t.id);
  const titres = horsPool ? { ...e.titres, [t.id]: t } : e.titres;
  if (r === 'adore')
    mesurer('coup_de_coeur', { origine: 'questionnaire', lien: e.lien?.id === t.id });
  if (r === 'pas_vu')
    maj({ debut: e.debut || Date.now(), montres: [...(e.montres ?? []), t.id], titres });
  else
    maj({
      debut: e.debut || Date.now(),
      picks: [...e.picks, { id: t.id, e: r === 'adore' ? 'coeur' : 'vu' }],
      titres,
    });
  if (r !== 'pas_vu' && !t.t && t.tmdb)
    void completer(t).then((plein) => {
      if (plein !== t) maj((x) => ({ titres: { ...x.titres, [t.id]: plein } }));
      void synchro();
    });
  void session().then(() => synchro());
}

/* ---------- réglages ---------- */
function Reglages() {
  const e = useEtat();
  const epoque = e.epoque ?? 2010;
  const format = e.format ?? 'les deux';
  const plats = e.plats;
  const basculer = (p: string) => {
    const cur = plats ?? [];
    const suite = cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p];
    maj({ plats: suite });
    mesurer('reponse_accueil', { bloc: 'plateformes', choix: p });
  };
  return (
    <div class="ac-bloc" data-bloc="reglages">
      <h2>Quelle époque préfères-tu ?</h2>
      <div class="ac-puces">
        {EPOQUES.map(([v, l]) => (
          <button
            key={v}
            type="button"
            class="ac-puce"
            aria-pressed={epoque === v}
            onClick={() => {
              maj({ epoque: v });
              mesurer('reponse_accueil', { bloc: 'epoque', choix: String(v) });
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: '28px' }}>Films ou séries ?</h2>
      <div class="ac-puces">
        {FORMATS.map(([v, l]) => (
          <button
            key={v}
            type="button"
            class="ac-puce"
            aria-pressed={format === v}
            onClick={() => {
              maj({ format: v });
              mesurer('reponse_accueil', { bloc: 'format', choix: v });
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <h2 style={{ marginTop: '28px' }}>Où regardes-tu ?</h2>
      <p class="ac-petit" style={{ marginTop: '2px' }}>
        Choisis tes plateformes. Tu pourras changer.
      </p>
      <div class="ac-plats">
        <button
          type="button"
          class="ac-plat ac-plat-toutes"
          data-plat="toutes"
          aria-pressed={plats !== null && plats.length === 0}
          onClick={() => {
            maj({ plats: [] });
            mesurer('reponse_accueil', { bloc: 'plateformes', choix: 'toutes' });
          }}
        >
          Toutes les plateformes
        </button>
        {PLATEFORMES_PRINCIPALES.map((p) => (
          <button
            key={p}
            type="button"
            class="ac-plat"
            aria-pressed={!!plats?.includes(p)}
            onClick={() => basculer(p)}
          >
            <Logo nom={p} />
            {p}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------- la question ---------- */
function Question({ lienTitre }: { lienTitre: Title | null }) {
  const e = useEtat();
  const [q, setQ] = useState('');
  const r = useRecherche(q);
  const reps: Repondu[] = useMemo(() => reponsesQuestions(e), [e.picks, e.montres]);
  const suivante = useMemo(() => {
    const titres = reps.map((x) => titreParId(x.id, e)).filter((t): t is Title => !!t && !!t.t);
    return prochaine(
      pool(),
      titres,
      reps,
      { plats: e.plats, format: e.format, minYear: e.epoque, connus: L().ONBOARD ?? [] },
      lienTitre,
    );
    // biome-ignore lint/correctness/useExhaustiveDependencies: les réponses et réglages suffisent
  }, [reps, e.plats, e.format, e.epoque, lienTitre]);
  const t = suivante?.t ?? null;
  const id = t?.id;
  useEffect(() => {
    noterQuestionnaireVus([id]);
  }, [id]);
  const cible = cibleAffichee(reps);
  return (
    <div class="ac-bloc ac-pad" data-bloc="question">
      <ChampRecherche id="ac-q" valeur={q} onChange={setQ} />
      <MessageRecherche q={q} r={r} />
      <div class="ac-resultats-liste">
        {q.trim().length >= 1
          ? r.titres.slice(0, 6).map((x) => (
              <button
                key={x.id}
                type="button"
                class="ac-resultat"
                onClick={() => {
                  noterQuestionnaireVus([x.id]);
                  repondre(x, 'adore', 'recherche');
                  setQ('');
                }}
              >
                <span class="mini">
                  <Affiche t={x} />
                </span>
                <b>{x.titre}</b>
              </button>
            ))
          : null}
      </div>
      <h2 id="ac-grille-h" style={{ marginTop: '16px', scrollMarginTop: '130px' }}>
        {t ? 'Tu connais ce titre ?' : 'Merci, c’est noté.'}
      </h2>
      {t ? (
        <div class="ac-question" data-id={t.id}>
          <p class="ac-petit">
            Question {Math.min(reps.length + 1, cible)} sur {cible}
          </p>
          <div class="ac-q-aff">
            <Affiche t={t} />
          </div>
          <p class="ac-q-titre">{t.titre}</p>
          <div class="ac-q-btns">
            <button
              type="button"
              class="ac-btn plein"
              data-rep="adore"
              onClick={() => repondre(t, 'adore', 'question')}
            >
              J’adore
            </button>
            <button
              type="button"
              class="ac-btn"
              data-rep="bof"
              onClick={() => repondre(t, 'bof', 'question')}
            >
              Bof
            </button>
            <button
              type="button"
              class="ac-btn"
              data-rep="pas_vu"
              onClick={() => repondre(t, 'pas_vu', 'question')}
            >
              Pas vu
            </button>
          </div>
        </div>
      ) : (
        <p class="ac-petit">Tu as assez répondu : appuie sur le bouton en bas.</p>
      )}
    </div>
  );
}

/* ---------- la page ---------- */
export function Grille({ redo }: { redo: boolean }) {
  const e = useEtat();
  const n = coeurs(e).length;
  const lienTitre = e.lien?.id ? titreParId(e.lien.id, e) : null;
  const court = (lienTitre?.titre ?? '').length <= 18;
  const titreH1 = lienTitre
    ? `Tu viens pour ${court ? lienTitre.titre : 'ce titre'} ? On part de là.`
    : 'Note ce que tu as vu. Découvre ce que tu vas aimer.';
  const reps = reponsesQuestions(e);
  const termine = fini(reps);
  const prete = n >= 2;
  const versRevelation = () => {
    if (!prete && !termine) {
      defiler('ac-grille-h');
      return;
    }
    const duree = e.debut ? Math.round((Date.now() - e.debut) / 1000) : 0;
    maj({ etape: 'revelation', revoila: false });
    mesurer('demo_resultats', { n_coups: coeursDe(reps), duree_s: duree });
    mesurer('questionnaire_fini');
    window.scrollTo(0, 0);
    void toutSauver();
  };
  useEffect(() => {
    if (termine && e.etape === 'grille') versRevelation();
    // biome-ignore lint/correctness/useExhaustiveDependencies: déclenché seulement par la fin
  }, [termine]);
  return (
    <div class="ac" data-ecran="grille">
      <Jauge e={e} />
      {redo ? (
        <button
          type="button"
          class="ac-lien"
          style={{ justifyContent: 'flex-start', padding: '0 16px' }}
          onClick={() => {
            maj({ etape: 'fini' });
            window.dispatchEvent(new CustomEvent('flair:accueil-fini'));
          }}
        >
          Retour
        </button>
      ) : null}
      <div class="ac-hero">
        <h1>{titreH1}</h1>
        <p class="sous">
          {lienTitre
            ? 'Plus tu en choisis, plus tes recommandations sont justes.'
            : 'Chaque note rend tes recommandations plus justes. Films et séries, sur toutes tes plateformes.'}
        </p>
        <div class="act">
          <button
            type="button"
            class="ac-btn plein ac-depart"
            onClick={() => defiler('ac-grille-h')}
          >
            {lienTitre ? 'Je continue' : 'Je commence'}
          </button>
          <p class="ac-petit">Gratuit, sans inscription.</p>
        </div>
      </div>
      <Reglages />
      <Question lienTitre={lienTitre} />
      <div class="ac-colle">
        <button
          type="button"
          class={`ac-btn ${prete ? 'plein' : 'off'}`}
          aria-disabled={!prete}
          data-act="voir-reco"
          onClick={versRevelation}
        >
          {libelleBouton(n)}
        </button>
      </div>
    </div>
  );
}
