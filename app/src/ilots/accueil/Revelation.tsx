// Accueil : la révélation (phrase de profil, 3 titres avec leur note prévue, un seul appel à l'action).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { actions } from '../actions';
import { Affiche, Logo, useEtat } from './commun';
import { type EcranCompte, Garde } from './Garde';
import { compteOuvert, mesurer } from './legacy';
import { type Carte, fr1, phraseProfil, revelation } from './logique';
import { accueil, maj } from './store';
import { finir, synchro } from './sync';

function platDe(c: Carte, plats: string[]): string | null {
  const l = c.t.plateformes ?? [];
  return l.find((p) => plats.includes(p)) ?? l[0] ?? null;
}

function CarteTitre({
  c,
  plats,
  envie,
  onVu,
  onEnvie,
}: {
  c: Carte;
  plats: string[];
  envie: boolean;
  onVu: () => void;
  onEnvie: () => void;
}) {
  const plat = platDe(c, plats);
  return (
    <article class="ac-titre" data-titre={c.t.id}>
      <div class="aff">
        <Affiche t={c.t} />
      </div>
      <div class="corps">
        <h2>{c.t.titre}</h2>
        <div class="ac-note">
          <b aria-hidden="true">{fr1(c.m)}</b>
          <span aria-hidden="true">/10</span>
        </div>
        <p class="ac-petit" style={{ marginTop: '2px' }}>
          Tu lui mettrais {fr1(c.m)} sur 10
        </p>
        {c.raison ? (
          <p class="ac-petit" style={{ marginTop: '6px', color: 'var(--ac-tx)' }}>
            {c.raison}
          </p>
        ) : null}
        <div>
          {plat ? (
            <div style={{ marginTop: '8px' }}>
              <Logo nom={plat} />
            </div>
          ) : null}
          {c.hors ? <span class="ac-tag">Hors abonnement</span> : null}
        </div>
        <div class="ac-actions">
          <button type="button" class="ac-puce" data-act="deja-vu" onClick={onVu}>
            Déjà vu
          </button>
          <button
            type="button"
            class="ac-puce"
            data-act="envie"
            aria-pressed={envie}
            onClick={onEnvie}
          >
            À voir
          </button>
        </div>
      </div>
    </article>
  );
}

export function Revelation() {
  const e = useEtat();
  const [ecran, setEcran] = useState<EcranCompte>('choix');
  const [annulable, setAnnulable] = useState<string | null>(null);
  const [charge, setCharge] = useState(true);
  const [echec, setEchec] = useState(false);
  const minuteur = useRef<number>(0);
  const cle = [
    e.picks.map((p) => `${p.id}:${p.e}`).join(','),
    e.decu,
    e.epoque,
    e.format,
    e.plats?.join(','),
    Object.keys(e.titres).length,
    JSON.stringify(e.reponses),
    e.duels.length,
  ].join('|');
  // biome-ignore lint/correctness/useExhaustiveDependencies: la clé résume l'état utile
  const { cartes, picks, aucuneSurPlats } = useMemo(() => revelation(e), [cle]);
  const visibles = cartes.filter((c) => !e.vus.includes(c.t.id)).slice(0, 3);
  const plats = e.plats ?? [];
  useEffect(() => {
    const t = setTimeout(() => setCharge(false), 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => () => clearTimeout(minuteur.current), []);
  const cleVisibles = visibles.map((c) => c.t.id).join(',');
  // Chaque titre montré est ajouté à la base de la personne (statut « candidat »), sans toucher à ses réponses.
  // biome-ignore lint/correctness/useExhaustiveDependencies: la clé résume les titres montrés
  useEffect(() => {
    if (charge || ecran !== 'choix' || e.email || !cleVisibles) return;
    const deja = new Set(e.recos ?? []);
    const neufs = cleVisibles.split(',').filter((id) => !deja.has(id));
    if (!neufs.length) return;
    maj({ recos: [...deja, ...neufs] });
    void synchro();
  }, [cleVisibles, charge]);
  if (charge)
    return (
      <div class="ac ac-charge" data-ecran="chargement" role="status">
        <p>On cherche ce qui te plaira.</p>
      </div>
    );

  const enCompte = ecran !== 'choix' || !!e.email;
  if (enCompte)
    return (
      <div class="ac" data-ecran="compte">
        <Garde ecran={ecran} setEcran={setEcran} />
      </div>
    );

  const ecarter = (c: Carte) => {
    maj({ vus: [...e.vus, c.t.id] });
    mesurer('deja_vu', { origine: 'demo' });
    setAnnulable(c.t.id);
    clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => setAnnulable(null), 3000);
    void synchro();
  };
  /** « Déjà vu » ouvre la note quand le titre est connu de l'appli ; sinon il est écarté comme avant. */
  const deja = (c: Carte) => {
    const a = actions();
    if (a?.vuNoter && a.titre?.(c.t.id)) {
      mesurer('deja_vu', { origine: 'demo' });
      void a.vuNoter(c.t.id, 'demo').then((r) => {
        if (r !== 'annule') {
          maj({ vus: [...accueil.get().vus, c.t.id] });
          void synchro();
        }
      });
      return;
    }
    ecarter(c);
  };
  const envie = (c: Carte) => {
    const on = e.envies.includes(c.t.id);
    maj({ envies: on ? e.envies.filter((x) => x !== c.t.id) : [...e.envies, c.t.id] });
    if (!on) mesurer('envie', { origine: 'demo' });
    void synchro();
  };
  const phrase = phraseProfil(e, picks);

  if (e.revoila)
    return (
      <div class="ac" data-ecran="revoila">
        <div class="ac-pad" style={{ paddingTop: '22px' }}>
          <h1>Te revoilà</h1>
          <p class="ac-mu" style={{ marginTop: '8px' }}>
            Tes résultats sont là. Rien à refaire.
          </p>
          {visibles.map((c) => (
            <div key={c.t.id} class="ac-titre" style={{ marginTop: '10px', padding: '12px' }}>
              <div class="aff" style={{ width: '72px' }}>
                <Affiche t={c.t} />
              </div>
              <div class="corps">
                <h2 style={{ fontSize: '18px' }}>{c.t.titre}</h2>
                <div class="ac-note">
                  <b style={{ fontSize: '34px' }}>{fr1(c.m)}</b>
                  <span>/10</span>
                </div>
                {c.raison ? (
                  <p class="ac-petit" style={{ marginTop: '4px', color: 'var(--ac-tx)' }}>
                    {c.raison}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        <div class="ac-colle">
          <button type="button" class="ac-btn plein" onClick={() => void finir()}>
            Voir mes résultats
          </button>
        </div>
      </div>
    );

  return (
    <div class="ac" data-ecran="revelation">
      <div class="ac-pad" style={{ paddingTop: '18px' }}>
        <h1>Tes premières recommandations</h1>
        {picks.length ? (
          <p class="ac-petit" data-info="parce-que" style={{ marginTop: '6px' }}>
            Parce que tu as adoré :{' '}
            {picks
              .slice(0, 3)
              .map((x) => x.titre)
              .join(' · ')}
          </p>
        ) : null}
        <div class="ac-profil">
          {phrase.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </div>
      </div>
      <div class="ac-pad">
        {aucuneSurPlats ? (
          <p class="ac-petit" data-info="aucune-plateforme" style={{ marginTop: '12px' }}>
            Aucun de ces titres n’est sur tes abonnements pour l’instant. Les notes prévues restent
            justes.
          </p>
        ) : null}
        {visibles.map((c) => (
          <CarteTitre
            key={c.t.id}
            c={c}
            plats={plats}
            envie={e.envies.includes(c.t.id)}
            onVu={() => deja(c)}
            onEnvie={() => envie(c)}
          />
        ))}
        {visibles.length === 0 ? (
          <p class="ac-petit" style={{ marginTop: '16px' }}>
            Rien pour l’instant. Reviens vite.
          </p>
        ) : null}
        {annulable ? (
          <div class="ac-annuler" role="status">
            <span>Remplacé.</span>
            <button
              type="button"
              onClick={() => {
                maj({ vus: e.vus.filter((x) => x !== annulable) });
                setAnnulable(null);
                void synchro();
              }}
            >
              Annuler
            </button>
          </div>
        ) : null}
        {echec ? (
          <p class="ac-err" role="alert">
            Pas pu enregistrer. Réessaie dans un instant.
          </p>
        ) : null}
        {e.confirme || compteOuvert() ? (
          <>
            {e.confirme ? (
              <div class="ac-confirme" role="status" style={{ marginTop: '16px' }}>
                <p style={{ fontWeight: 700 }}>Ton compte est confirmé.</p>
              </div>
            ) : null}
            <button
              type="button"
              class="ac-btn plein"
              style={{ marginTop: '16px' }}
              data-act="voir-toutes"
              onClick={() => {
                setEchec(false);
                void finir().then((ok) => setEchec(!ok));
              }}
            >
              Voir toutes mes recommandations
            </button>
          </>
        ) : (
          <Garde
            variante="revelation"
            ecran={ecran}
            setEcran={setEcran}
            onSans={() => {
              setEchec(false);
              void finir().then((ok) => setEchec(!ok));
            }}
          />
        )}
      </div>
    </div>
  );
}
