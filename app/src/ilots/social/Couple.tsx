// Couple : l'écran du lot 1 (HTML de l'ancien code), puis avec un partenaire « Chacun balaie » et les titres communs.
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { Model, Title } from '../../engine/engine';
import { actions } from '../actions';
import { flair, mesurer } from '../globaux';
import { Affiche } from '../pourtoi/commun';
import { afficherToast } from '../pourtoi/toast';
import { useAnonyme } from '../verrou';
import {
  choisirTour,
  garderTour,
  lireTour,
  nbRepondus,
  type Reponse,
  TOUR,
  type Tour,
  tourFini,
} from './balayage';
import { partagerTexte } from './diffuser';
import { ExempleEnsemble } from './Exemple';
import { lienDe, note1, titreEnvoye } from './logique';
import { etat, mesTitres, notePrevue } from './partage';
import { coupleMatchs, type TitreEnvoye } from './serveur';
import { trouver } from './titres';

interface Client {
  from(t: string): {
    upsert(v: unknown, o?: unknown): PromiseLike<{ error: unknown }>;
    delete(): {
      eq(c: string, v: string): { eq(c: string, v: string): PromiseLike<{ error: unknown }> };
    };
  };
}
const client = (): Client | null =>
  ((flair() as unknown as { cloud?: { client?: Client } }).cloud?.client ?? null) as Client | null;

async function ecrireReponse(uid: string, t: Title, oui: boolean): Promise<boolean> {
  const c = client();
  if (!c) return false;
  try {
    const r = await c
      .from('couple_balayage')
      .upsert(
        { user_id: uid, titre_id: t.id, oui, titre: titreEnvoye(t) },
        { onConflict: 'user_id,titre_id' },
      );
    return !r.error;
  } catch {
    return false;
  }
}

/** Descriptif d'un titre en une ligne : nature, année, genres, durée ou saisons. */
function descriptif(t: Title): string {
  const serie = t.type === 'serie' || t.type === 'tv';
  const parts: string[] = [serie ? 'Série' : 'Film'];
  if (t.annee) parts.push(String(t.annee));
  if (t.genres?.length) parts.push(t.genres.slice(0, 2).join(', '));
  if (serie && t.saisons) parts.push(t.saisons === 1 ? '1 saison' : `${t.saisons} saisons`);
  else if (!serie && t.duree)
    parts.push(`${Math.floor(t.duree / 60)} h ${String(t.duree % 60).padStart(2, '0')}`);
  return parts.join(' · ');
}

function Balayage({
  uid,
  prenom,
  onFermer,
}: {
  uid: string;
  prenom: string;
  onFermer: () => void;
}) {
  const [tour, setTour] = useState<Tour | null>(lireTour(uid));
  const [cartes, setCartes] = useState<Record<string, Title>>({});
  const [vide, setVide] = useState(false);
  const [matchs, setMatchs] = useState<{ titre_id: string; titre: TitreEnvoye }[] | null>(null);
  const [regardes, setRegardes] = useState<string[]>([]);
  const debut = useRef(Date.now());

  const nouveauTour = useCallback(() => {
    try {
      creerTour();
    } catch (e) {
      console.error('balayage', e);
      setVide(true);
    }
  }, [uid]);
  const creerTour = () => {
    const e = etat() as unknown as {
      partenaire?: { titles?: Title[]; alpha?: number; priors?: unknown };
    };
    const model = actions()?.modele() as Model | null;
    const ctxP = (
      window as unknown as {
        Flair?: { engine?: { train(t: Title[], a?: number, p?: unknown): Model } };
      }
    ).Flair?.engine;
    const pt = e.partenaire;
    if (!model || !pt || !ctxP) return setVide(true);
    const partM = ctxP.train(
      (pt.titles ?? []).filter((t) => t && t.statut !== 'retire'),
      pt.alpha,
      pt.priors,
    );
    const deja = new Set(Object.keys(lireTour(uid)?.reponses ?? {}));
    const liste = choisirTour(mesTitres(), pt.titles ?? [], model, partM, deja);
    if (liste.length === 0) return setVide(true);
    const t: Tour = { ids: liste.map((c) => c.id), reponses: {} };
    setCartes(Object.fromEntries(liste.map((c) => [c.id, c.t])));
    garderTour(uid, t);
    setTour(t);
    debut.current = Date.now();
    mesurer('couple_balayage_commence');
  };

  useEffect(() => {
    const t = lireTour(uid);
    if (t && !tourFini(t)) {
      const par = new Map(mesTitres().map((x) => [x.id, x]));
      setCartes(
        Object.fromEntries(
          t.ids.filter((id) => par.has(id)).map((id) => [id, par.get(id) as Title]),
        ),
      );
    } else nouveauTour();
    // biome-ignore lint/correctness/useExhaustiveDependencies: au montage
  }, []);

  const fini = !!tour && tourFini(tour);
  useEffect(() => {
    if (!fini || !tour) return;
    mesurer('couple_balayage_termine', {
      duree: Math.round((Date.now() - debut.current) / 1000),
      n: TOUR,
    });
    coupleMatchs()
      .then(setMatchs)
      .catch(() => setMatchs([]));
  }, [fini, tour]);

  /** « Déjà vu » ouvre la note : la réponse compte seulement si la personne a noté ou répondu « Je ne sais plus ». */
  const repondre = async (a: Reponse) => {
    if (!tour) return;
    const ac0 = actions();
    const idDv = tour.ids.find((x) => !tour.reponses[x]);
    if (a === 'deja_vu' && idDv && ac0?.vuNoter) {
      if ((await ac0.vuNoter(idDv, 'couple_balayage')) === 'annule') return;
      return repondreSuite(a, true);
    }
    return repondreSuite(a, false);
  };
  const repondreSuite = (a: Reponse, dejaTraite: boolean) => {
    if (!tour) return;
    const id = tour.ids.find((x) => !tour.reponses[x]);
    const t = id ? cartes[id] : undefined;
    if (!id) return;
    mesurer('couple_balayage_carte', { action: a });
    // la carte suivante s'affiche tout de suite ; l'écriture suit (les réponses sont gardées sur l'appareil)
    const n: Tour = { ...tour, reponses: { ...tour.reponses, [id]: a } };
    garderTour(uid, n);
    setTour(n);
    const ac = actions();
    const avant: Promise<unknown> =
      t && a === 'deja_vu' && !dejaTraite
        ? Promise.resolve(ac?.marquer(id, 'deja_vu', 'couple_balayage'))
        : Promise.resolve(undefined);
    if (t && a !== 'deja_vu')
      void ecrireReponse(uid, t, a === 'envie').then((ok) => {
        if (!ok) afficherToast('Hors connexion. Tes réponses sont gardées.');
      });
    afficherToast('Noté.', [
      {
        texte: 'Annuler',
        faire: () => {
          const { [id]: _, ...reste } = n.reponses;
          const m: Tour = { ...n, reponses: reste };
          garderTour(uid, m);
          setTour(m);
          if (t && a === 'deja_vu') void avant.then((av) => av && ac?.annuler(id, av));
        },
      },
    ]);
  };

  const courant = tour?.ids.find((x) => !tour.reponses[x]);
  const t = courant ? cartes[courant] : null;
  const note = courant ? notePrevue(courant) : null;
  const message = `J'ai fini mes ${TOUR} titres sur Seriiz. À ton tour : ${lienDe('couple', '').replace(/#.*/, '#ensemble')}`;
  return (
    <div class="so-pleine" role="dialog" aria-label="Choisir à deux" data-so="balayage">
      <button type="button" class="so-retour" onClick={onFermer}>
        ‹ Couple
      </button>
      {vide && !tour ? (
        <>
          <p>Vous avez fait le tour. Reviens quand vous aurez noté de nouveaux titres.</p>
          <button type="button" class="pt-btn" onClick={onFermer}>
            Retour
          </button>
        </>
      ) : null}
      {tour && !fini && t ? (
        <>
          <p class="so-compteur">
            {nbRepondus(tour) + 1} / {tour.ids.length}
          </p>
          <article class="so-bal" data-so="carte">
            <Affiche t={t} />
            <h2>{t.titre}</h2>
            <p class="pt-petit" data-so="descriptif">
              {descriptif(t)}
            </p>
            {note !== null ? <p class="so-note">Tu lui mettrais {note1(note)} sur 10</p> : null}
            <p class="pt-petit">{prenom} ne voit jamais tes refus.</p>
          </article>
          <div class="so-sw">
            <button
              type="button"
              class="pt-btn"
              data-so="pas-envie"
              onClick={() => repondre('pas_envie')}
            >
              Pas envie
            </button>
            <button
              type="button"
              class="pt-btn"
              data-so="deja-vu"
              onClick={() => repondre('deja_vu')}
            >
              Déjà vu
            </button>
            <button
              type="button"
              class="pt-btn pt-p"
              data-so="envie"
              onClick={() => repondre('envie')}
            >
              Envie
            </button>
          </div>
        </>
      ) : null}
      {tour && fini ? (
        <>
          <h2>Tu as fini</h2>
          <p>Il manque {prenom}. Tu verras vos titres communs à la fin.</p>
          <button type="button" class="pt-btn pt-p" onClick={() => partagerTexte(message)}>
            Prévenir {prenom}
          </button>
          <section aria-labelledby="so-vm">
            <h2 id="so-vm">Vous voulez tous les deux</h2>
            {matchs && matchs.length === 0 ? <p>Aucun titre en commun cette fois.</p> : null}
            {matchs && matchs.length ? (
              <p class="pt-petit">
                {matchs.length === 1 ? '1 titre en commun' : `${matchs.length} titres en commun`}
              </p>
            ) : null}
            <MatchsListe
              matchs={matchs ?? []}
              regardes={regardes}
              onRegarde={(id) => setRegardes((r) => [...r, id])}
            />
          </section>
          <button type="button" class="pt-lien pt-souligne" onClick={nouveauTour}>
            Encore 20 titres
          </button>
        </>
      ) : null}
    </div>
  );
}

function MatchsListe({
  matchs,
  regardes,
  onRegarde,
}: {
  matchs: { titre_id: string; titre: TitreEnvoye }[];
  regardes: string[];
  onRegarde: (id: string) => void;
}) {
  useEffect(() => {
    if (matchs.length) mesurer('couple_match_vu');
  }, [matchs.length]);
  return (
    <ul class="so-liste">
      {matchs.map((m) => {
        const local = trouver(m.titre);
        const id = local?.id ?? m.titre_id;
        const on = regardes.includes(id);
        return (
          <li class="so-mini" key={m.titre_id}>
            <span class="so-t">
              <b>{m.titre.titre}</b>
            </span>
            <button
              type="button"
              class="pt-btn pt-sm"
              style={{ width: 'auto' }}
              disabled={on || !local}
              data-so="on-regarde"
              onClick={async () => {
                await actions()?.jeRegarde(id, { origine: 'couple', zone: 'couple', aDeux: true });
                mesurer('couple_match_regarde');
                onRegarde(id);
              }}
            >
              {on ? 'Vous regardez' : 'On regarde ça'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ChacunBalaie({ prenom, uid }: { prenom: string; uid: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [matchs, setMatchs] = useState<{ titre_id: string; titre: TitreEnvoye }[]>([]);
  const [regardes, setRegardes] = useState<string[]>([]);
  const t = lireTour(uid);
  const reste = t && !tourFini(t) ? nbRepondus(t) : null;
  useEffect(() => {
    coupleMatchs()
      .then(setMatchs)
      .catch(() => undefined);
  }, []);
  return (
    <>
      <section class="so-carte" data-so="chacun-balaie">
        <h2>Choisir à deux</h2>
        <p>
          Réponds à 20 titres : envie, pas envie ou déjà vu. À la fin, on te montre ceux que vous
          avez envie de regarder tous les deux.
        </p>
        <button type="button" class="pt-btn pt-p" data-so="balayer" onClick={() => setOuvert(true)}>
          {reste !== null ? `Reprendre : ${reste} sur 20` : 'Commencer'}
        </button>
        <p class="pt-petit">{prenom} ne voit jamais tes refus.</p>
      </section>
      {matchs.length ? (
        <section class="so-carte" data-so="matchs" aria-labelledby="so-vt">
          <h2 id="so-vt">Vous voulez tous les deux</h2>
          <p class="pt-petit">
            {matchs.length === 1 ? '1 titre en commun' : `${matchs.length} titres en commun`}
          </p>
          <MatchsListe
            matchs={matchs}
            regardes={regardes}
            onRegarde={(id) => setRegardes((r) => [...r, id])}
          />
        </section>
      ) : null}
      {ouvert ? <Balayage uid={uid} prenom={prenom} onFermer={() => setOuvert(false)} /> : null}
    </>
  );
}

export function Couple() {
  const ref = useRef<HTMLDivElement>(null);
  const html =
    (flair() as unknown as { ensemble?: { couple?: () => string } }).ensemble?.couple?.() ?? '';
  useEffect(() => {
    const w = window as unknown as { Flair?: { ilots?: { monter?: (r: ParentNode) => void } } };
    if (ref.current) w.Flair?.ilots?.monter?.(ref.current);
  });
  const anonyme = useAnonyme();
  const e = etat();
  const prenom = e.partenaire?.prenom || 'ton ou ta partenaire';
  const uid = e.compte?.userId ?? null;
  return (
    <>
      {e.partenaire ? null : <ExempleEnsemble onglet="couple" sansEmail={anonyme} />}
      <div ref={ref} data-so="couple" dangerouslySetInnerHTML={{ __html: html }} />
      {e.partenaire && uid ? <ChacunBalaie prenom={prenom} uid={uid} /> : null}
    </>
  );
}
