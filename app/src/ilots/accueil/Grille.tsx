// Accueil : une page qui se déplie dans l'ordre (arrivée, coups de cœur, réglages, duels, déçu, bouton collé).
import { useEffect, useMemo, useState } from 'preact/hooks';
import { type ChoixDuel, choisirDuels, modeleAccueil, nombreDuels } from '../../engine/duels';
import type { Title } from '../../engine/engine';
import { Affiche, COCHE, COEUR, defiler, Jauge, Logo, OEIL, useEtat } from './commun';
import { L, mesurer } from './legacy';
import {
  coeurs,
  duelsFinis,
  etatDe,
  libelleBouton,
  pool,
  titreParId,
  titresGrille,
} from './logique';
import { ChampRecherche, MessageRecherche, useRecherche } from './Recherche';
import { accueil, type Format, maj } from './store';
import { completer, session, synchro, toutSauver, unefois } from './sync';

const PLATS = ['Netflix', 'Prime Video', 'Disney+', 'Canal+', 'Apple TV+'];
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

/* ---------- toucher une affiche : rien, puis cœur, puis « Vu, sans plus », puis rien ---------- */
function toucher(t: Title): void {
  const e = accueil.get();
  const cur = etatDe(e, t.id);
  const horsPool = !pool().some((x) => x.id === t.id);
  if (cur === null) {
    unefois('demo_debut');
    mesurer('coup_de_coeur', { origine: 'questionnaire', lien: e.lien?.id === t.id });
    maj({
      debut: e.debut || Date.now(),
      picks: [...e.picks, { id: t.id, e: 'coeur' }],
      titres: horsPool ? { ...e.titres, [t.id]: t } : e.titres,
    });
    if (!t.t && t.tmdb)
      void completer(t).then((plein) => {
        if (plein !== t) maj((x) => ({ titres: { ...x.titres, [t.id]: plein } }));
        void synchro();
      });
  } else if (cur === 'coeur') {
    maj({ picks: e.picks.map((p) => (p.id === t.id ? { ...p, e: 'vu' as const } : p)) });
  } else {
    maj({ picks: e.picks.filter((p) => p.id !== t.id) });
  }
  void session().then(() => synchro());
}

function Tuile({ t, etiquette }: { t: Title; etiquette?: boolean }) {
  const e = useEtat();
  const etat = etatDe(e, t.id);
  const libelle =
    etat === null
      ? `J’adore : ${t.titre}`
      : etat === 'coeur'
        ? `Vu, sans plus : ${t.titre}`
        : `Retirer ce choix : ${t.titre}`;
  return (
    <button
      type="button"
      class="ac-tuile"
      data-etat={etat ?? 'rien'}
      data-id={t.id}
      aria-label={libelle}
      aria-pressed={etat !== null}
      onClick={() => toucher(t)}
    >
      <span class="ac-aff-pos">
        <Affiche t={t} />
        {etat === 'coeur' ? <span class="ac-voile coeur">{COEUR}</span> : null}
        {etat === 'vu' ? (
          <span class="ac-voile vu">
            <span>
              {OEIL}
              Vu,
              <br />
              sans plus
            </span>
          </span>
        ) : null}
        {etiquette ? (
          <span class="ac-etiq">
            <span>Tu viens pour lui</span>
          </span>
        ) : null}
      </span>
      <span class="ac-nom" style={{ display: 'block' }}>
        {t.titre}
      </span>
    </button>
  );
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
      <h2>Tu regardes plutôt quoi comme époque ?</h2>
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
      <h2 style={{ marginTop: '28px' }}>Des films, des séries ?</h2>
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
      <h2 style={{ marginTop: '28px' }}>Tu as quoi comme abonnements ?</h2>
      <p class="ac-petit" style={{ marginTop: '2px' }}>
        Plusieurs choix possibles. Tu pourras changer.
      </p>
      <div class="ac-plats">
        {PLATS.map((p) => (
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
        <button
          type="button"
          class="ac-plat"
          aria-pressed={plats !== null && plats.length === 0}
          onClick={() => {
            maj({ plats: [] });
            mesurer('reponse_accueil', { bloc: 'plateformes', choix: 'aucun' });
          }}
        >
          <span class="ac-logo" style={{ background: '#2c2c34' }}>
            A
          </span>
          Aucun
        </button>
      </div>
      {plats !== null && plats.length === 0 ? (
        <p class="ac-petit" style={{ marginTop: '8px' }}>
          On te proposera tout de même des titres.
        </p>
      ) : null}
    </div>
  );
}

/* ---------- duels ---------- */
function Duels() {
  const e = useEtat();
  const [choisi, setChoisi] = useState<'a' | 'b' | null>(null);
  const info = useMemo(() => {
    const picks = coeurs(e)
      .map((p) => titreParId(p.id, e))
      .filter((t): t is Title => !!t && !!t.t);
    const modele = modeleAccueil(picks, e.duels);
    const total = e.duelsTotal ?? nombreDuels(modele);
    const liste = choisirDuels(modele, pool(), e.duels, {
      total,
      exclure: e.picks.map((p) => p.id),
    });
    return { total, duel: liste[0] ?? null };
    // biome-ignore lint/correctness/useExhaustiveDependencies: l'état complet suffit
  }, [e.picks, e.titres, e.duels, e.duelsTotal]);
  useEffect(() => {
    if (e.duelsTotal === null) maj({ duelsTotal: info.total });
    else if (!info.duel && e.duels.length < e.duelsTotal) maj({ duelsTotal: e.duels.length });
  }, [e.duelsTotal, e.duels.length, info]);
  const duel = info.duel;
  if (!duel || duelsFinis(e)) return null;
  const repondre = (choix: ChoixDuel) => {
    maj((x) => ({ duels: [...x.duels, { a: duel.a.k, b: duel.b.k, choix }] }));
    mesurer('reponse_accueil', { bloc: 'duel', choix });
    setChoisi(null);
  };
  const carte = (cote: 'a' | 'b') => {
    const amb = cote === 'a' ? duel.a : duel.b;
    const t = cote === 'a' ? duel.titreA : duel.titreB;
    const on = choisi === cote;
    return (
      <button
        type="button"
        class="ac-carte-duel"
        data-duel={cote}
        aria-pressed={on}
        onClick={() => {
          if (choisi) return;
          setChoisi(cote);
          setTimeout(() => repondre(cote), 220);
        }}
      >
        <p>{amb.texte}</p>
        <span class="bas">
          <span class="ac-petit">{t.titre}</span>
          {on ? <span style={{ color: 'var(--ac-rouge)' }}>{COCHE}</span> : null}
        </span>
      </button>
    );
  };
  return (
    <div class="ac-bloc" data-bloc="duels">
      <p class="ac-petit">
        Question {e.duels.length + 1} sur {info.total}
      </p>
      <h1 style={{ marginTop: '4px' }}>Plutôt l’un ou l’autre ?</h1>
      <p class="ac-petit" style={{ marginTop: '2px' }}>
        Pas besoin de connaître les titres.
      </p>
      <p style={{ marginTop: '10px', fontSize: '14px', fontWeight: 700 }}>
        Touche celui qui te ressemble
      </p>
      <div class="ac-duel">
        {carte('a')}
        {carte('b')}
      </div>
      <div class="ac-duel-btns">
        <button type="button" class="ac-btn" onClick={() => repondre('deux')}>
          Les deux
        </button>
        <button type="button" class="ac-btn" onClick={() => repondre('aucun')}>
          Aucun des deux
        </button>
      </div>
      <button type="button" class="ac-btn ac-discret" onClick={() => repondre('passe')}>
        Je ne connais pas
      </button>
      <p class="ac-petit" style={{ textAlign: 'center', marginTop: '6px' }}>
        On ne s’en sert pas pour te cerner.
      </p>
    </div>
  );
}

/* ---------- déçu ---------- */
function Decu() {
  const e = useEtat();
  const [q, setQ] = useState('');
  const r = useRecherche(q);
  const t = e.decu ? titreParId(e.decu, e) : null;
  if (!duelsFinis(e) || e.decuPasse) return null;
  const choisir = (x: Title) => {
    const horsPool = !pool().some((p) => p.id === x.id);
    maj((s) => ({ decu: x.id, titres: horsPool ? { ...s.titres, [x.id]: x } : s.titres }));
    mesurer('reponse_accueil', { bloc: 'decu', choix: 'titre' });
    setQ('');
    void session().then(() => synchro());
  };
  return (
    <div class="ac-bloc" data-bloc="decu">
      <h1>Qu’est-ce qui t’a déçu récemment ?</h1>
      <p class="ac-petit" style={{ marginTop: '4px' }}>
        Un film ou une série. On évitera ce genre de titres.
      </p>
      {t ? (
        <div class="ac-decu">
          <div class="mini">
            <Affiche t={t} />
          </div>
          <b>{t.titre}</b>
          <button type="button" class="ac-puce" onClick={() => maj({ decu: null })}>
            Retirer
          </button>
        </div>
      ) : (
        <>
          <div style={{ marginTop: '16px' }}>
            <ChampRecherche id="ac-decu-q" valeur={q} onChange={setQ} />
          </div>
          <MessageRecherche q={q} r={r} />
          <div class="ac-resultats-liste">
            {q.trim().length >= 1
              ? r.titres.slice(0, 6).map((x) => (
                  <button key={x.id} type="button" class="ac-resultat" onClick={() => choisir(x)}>
                    <span class="mini">
                      <Affiche t={x} />
                    </span>
                    <b>{x.titre}</b>
                  </button>
                ))
              : null}
          </div>
          <button
            type="button"
            class="ac-lien"
            style={{ marginTop: '14px' }}
            onClick={() => {
              maj({ decuPasse: true });
              mesurer('reponse_accueil', { bloc: 'decu', choix: 'passe' });
            }}
          >
            Passer
          </button>
        </>
      )}
    </div>
  );
}

/* ---------- la page ---------- */
export function Grille({ redo }: { redo: boolean }) {
  const e = useEtat();
  const [q, setQ] = useState('');
  const r = useRecherche(q);
  const n = coeurs(e).length;
  const lienTitre = e.lien?.id ? titreParId(e.lien.id, e) : null;
  const [max, setMax] = useState(18);
  const grille = useMemo(() => {
    const base = titresGrille(max);
    return (lienTitre ? [lienTitre, ...base.filter((t) => t.id !== lienTitre.id)] : base).slice(
      0,
      max,
    );
  }, [lienTitre, max]);
  const encore = (L().ONBOARD?.length ?? 0) > max;
  const court = (lienTitre?.titre ?? '').length <= 18;
  const titreH1 = lienTitre
    ? `Tu viens pour ${court ? lienTitre.titre : 'ce titre'} ? On part de là.`
    : 'L’IA qui prédit ta note avant que tu regardes.';
  const suite = n >= 3;
  const versRevelation = () => {
    if (n < 3) {
      defiler('ac-grille-h');
      return;
    }
    const duree = e.debut ? Math.round((Date.now() - e.debut) / 1000) : 0;
    maj({ etape: 'revelation', revoila: false });
    mesurer('demo_resultats', { n_coups: n, duree_s: duree });
    mesurer('questionnaire_fini');
    window.scrollTo(0, 0);
    void toutSauver();
  };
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
            ? 'Ajoute-en quelques autres. Flair devine la suite.'
            : 'Choisis quelques titres que tu aimes. Flair devine la suite.'}
        </p>
        <div class="act">
          <button
            type="button"
            class="ac-btn plein ac-depart"
            onClick={() => defiler('ac-grille-h')}
          >
            {lienTitre ? 'Je continue' : 'Je commence'}
          </button>
          <p class="ac-petit">Pas de compte à créer.</p>
        </div>
      </div>
      <div class="ac-pad" style={{ marginTop: '20px' }}>
        <ChampRecherche id="ac-q" valeur={q} onChange={setQ} />
        <h2 id="ac-grille-h" style={{ marginTop: '16px', scrollMarginTop: '130px' }}>
          Touche ce que tu adores
        </h2>
        <p class="ac-petit" style={{ marginTop: '2px' }}>
          Vu sans plus ? Touche encore : on l’écarte.
        </p>
      </div>
      <MessageRecherche q={q} r={r} />
      {q.trim().length >= 1 && r.titres.length > 0 ? (
        <div class="ac-grille">
          {r.titres.map((t) => (
            <Tuile key={t.id} t={t} />
          ))}
        </div>
      ) : null}
      <div class="ac-grille">
        {grille.map((t) => (
          <Tuile key={t.id} t={t} etiquette={!!lienTitre && t.id === lienTitre.id} />
        ))}
      </div>
      {encore ? (
        <div class="ac-pad" style={{ marginTop: '14px' }}>
          <button
            type="button"
            class="ac-btn petit"
            data-act="plus-de-titres"
            onClick={() => {
              setMax(max + 18);
              mesurer('reponse_accueil', { bloc: 'plus_de_titres', choix: String(max + 18) });
            }}
          >
            Plus de titres
          </button>
        </div>
      ) : null}
      {suite ? <Reglages /> : null}
      {suite ? <Duels /> : null}
      {suite ? <Decu /> : null}
      <div class="ac-colle">
        <button
          type="button"
          class={`ac-btn ${n >= 3 ? 'plein' : 'off'}`}
          aria-disabled={n < 3}
          data-act="voir-reco"
          onClick={versRevelation}
        >
          {libelleBouton(n)}
        </button>
      </div>
    </div>
  );
}
