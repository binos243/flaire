// Carte « Sortie à ne pas rater » (docs/lot3-textes.md, 1.10). Totalement absente quand `sponsorise_actif` est éteint
// ou que la personne est abonnée : le parent ne la monte pas et n'appelle pas le serveur.
import { useEffect, useState } from 'preact/hooks';
import type { CarteSponsorisee as DonneeSponsorisee } from '../../engine/pourtoi';
import { attendreChoix } from '../../pub';
import { mesure } from '../actions';
import { Affiche, Feuille, Logo } from './commun';
import { fr1, jourCourant, type LigneSponsorisee, memo, memoriser, plateformesDe } from './logique';

interface Rpc {
  rpc(nom: string): PromiseLike<{ data: unknown; error: unknown }>;
}
function client(): Rpc | null {
  const w = window as unknown as { Flair?: { cloud?: { client?: Rpc } } };
  return w.Flair?.cloud?.client ?? null;
}

/** Les campagnes du jour : un seul appel serveur par jour et par compte, gardé sur l'appareil. */
export async function chargerSponsorises(
  uid: string | null,
  maintenant: number,
): Promise<LigneSponsorisee[]> {
  const jour = jourCourant(maintenant);
  const gardees = memo<{ jour: string; lignes: LigneSponsorisee[] } | null>(
    'sponsorises',
    uid,
    null,
  );
  if (gardees && gardees.jour === jour && Array.isArray(gardees.lignes)) return gardees.lignes;
  const c = client();
  if (!c) return [];
  try {
    const r = await c.rpc('sponsorises_en_cours');
    if (r.error || !Array.isArray(r.data)) return [];
    const lignes = (r.data as LigneSponsorisee[]).slice(0, 20);
    memoriser('sponsorises', uid, { jour, lignes });
    return lignes;
  } catch {
    return [];
  }
}

/** Consentement publicitaire : seulement si la plateforme de choix (TCF) existe et répond oui. */
export async function consentementPub(): Promise<boolean> {
  const w = window as unknown as { __tcfapi?: unknown };
  if (typeof w.__tcfapi !== 'function') return false;
  return (await attendreChoix(1500)) === true;
}

type Vues = Record<string, { n: number; jour: string }>;
export function vuesParCampagne(uid: string | null): Record<string, number> {
  const v = memo<Vues>('sponsvues', uid, {});
  const out: Record<string, number> = {};
  for (const k of Object.keys(v)) out[k] = v[k]?.n ?? 0;
  return out;
}
/** Une vue par jour et par campagne. Rend vrai si c'est la première du jour. */
function compterVue(uid: string | null, campagne: string, maintenant: number): boolean {
  const v = memo<Vues>('sponsvues', uid, {});
  const jour = jourCourant(maintenant);
  if (v[campagne]?.jour === jour) return false;
  v[campagne] = { n: (v[campagne]?.n ?? 0) + 1, jour };
  memoriser('sponsvues', uid, v);
  return true;
}
export function campagnesRefusees(uid: string | null): string[] {
  return memo<string[]>('sponsrefus', uid, []);
}
export function refuserCampagne(uid: string | null, campagne: string): void {
  const l = campagnesRefusees(uid);
  if (!l.includes(campagne)) memoriser('sponsrefus', uid, [...l, campagne].slice(-50));
}

export function CarteSponsorisee({
  s,
  uid,
  siennes,
  onJeRegarde,
  onPasPourMoi,
}: {
  s: DonneeSponsorisee;
  uid: string | null;
  siennes: string[];
  onJeRegarde: () => void;
  onPasPourMoi: () => void;
}) {
  const [pourquoi, setPourquoi] = useState(false);
  const t = s.carte.t;
  const m = Math.round(s.carte.p.m * 10) / 10;
  useEffect(() => {
    if (compterVue(uid, s.campagne, Date.now()))
      mesure('sponsorise', { action: 'vue', campagne: s.campagne, m });
  }, [uid, s.campagne, m]);
  const pl = plateformesDe(t, siennes)[0];
  return (
    <section class="pt-spons" aria-label="Sortie à ne pas rater" data-campagne={s.campagne}>
      <p class="pt-etiq">Sponsorisé · par {s.annonceur}</p>
      <h2>Sortie à ne pas rater</h2>
      <div class="pt-spons-corps">
        <div class="pt-spons-aff">
          <Affiche t={t} texte={false} />
        </div>
        <div class="pt-spons-txt">
          <div>
            <h3>{t.titre}</h3>
            <p class="pt-note">Tu lui mettrais {fr1(m)} sur 10</p>
          </div>
          {pl ? <Logo nom={pl} /> : null}
        </div>
      </div>
      <div class="pt-deux pt-deux-spons">
        <button type="button" class="pt-btn pt-p pt-grand-b" onClick={onJeRegarde}>
          Je regarde
        </button>
        <button type="button" class="pt-btn pt-grand-b" onClick={onPasPourMoi}>
          Pas pour moi
        </button>
      </div>
      <button
        type="button"
        class="pt-lien pt-souligne"
        onClick={() => {
          mesure('sponsorise', { action: 'pourquoi', campagne: s.campagne, m });
          setPourquoi(true);
        }}
      >
        Pourquoi cette carte ?
      </button>
      {pourquoi ? (
        <Feuille
          titre="Pourquoi cette carte ?"
          nom="Pourquoi cette carte ?"
          onFermer={() => setPourquoi(false)}
        >
          <p>Un distributeur paie pour la montrer.</p>
          <p>Flair ne te la propose que s'il prévoit au moins 7 sur 10 pour toi.</p>
          <p>Le distributeur ne reçoit rien sur toi. Il voit seulement des totaux.</p>
          <p class="pt-petit">Tu peux changer ton choix dans Choix publicitaires.</p>
          <button type="button" class="pt-btn pt-p" onClick={() => setPourquoi(false)}>
            Compris
          </button>
        </Feuille>
      ) : null}
    </section>
  );
}
