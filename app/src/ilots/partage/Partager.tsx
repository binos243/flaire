// Feuille « Ta carte » : choisir le modèle et le format, partager l'image, l'enregistrer ou copier le lien.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Model, Title } from '../../engine/engine';
import { adn as calculerAdn, TRAITS_PROFIL } from '../../engine/profil';
import { mesurer } from '../globaux';
import { Feuille } from '../pourtoi/commun';
import { afficherToast } from '../pourtoi/toast';
import { copier } from '../social/diffuser';
import { feuilleCarte } from '../social/etat';
import { attire, comparerAdn, lienDe, pourcentage, ressemblance } from '../social/logique';
import { etat, monPortrait, type Portrait } from '../social/partage';
import { coupleMatchs, goutsCommuns, monCodeAmi } from '../social/serveur';
import '../social/social.css';
import {
  blobDe,
  dessiner,
  type Format,
  type Modele,
  messagePartage,
  type SpecCarte,
} from './cartes';

const MODELES: [Modele, string][] = [
  ['adn', 'Mon portrait'],
  ['compare', 'Compare-toi à moi'],
  ['couple', 'Nous deux'],
];

async function specDe(
  modele: Modele,
  format: Format,
  prenoms: boolean,
): Promise<SpecCarte | string> {
  const adresse = `${location.host}${location.pathname}`.replace(/\/$/, '');
  const spec: SpecCarte = { modele, format, adresse };
  if (modele === 'compare') return spec;
  const p: Portrait | null = await monPortrait();
  if (modele === 'adn') {
    if (!p || p.notes < 10) return 'Note 10 titres pour créer ta carte.';
    const forts = [...p.lignes].sort((a, b) => Math.abs(b.effet) - Math.abs(a.effet)).slice(0, 3);
    return {
      ...spec,
      archetype: p.nom,
      phrase: p.phrase ? `Ce qui t'attire : ${p.phrase}.` : null,
      traits: forts.map((l) => ({
        nom: TRAITS_PROFIL.find((t) => t.k === l.k)?.nom ?? l.nom,
        force: l.force === 'beaucoup' ? 'beaucoup' : 'un peu',
      })),
      teinte: (p.partage.avatar as { teinte?: number } | undefined)?.teinte ?? 350,
    };
  }
  const e = etat() as unknown as {
    partenaire?: {
      userId?: string;
      prenom?: string;
      titles?: Title[];
      alpha?: number;
      priors?: unknown;
    };
    profil?: { prenom?: string };
  };
  if (!e.partenaire?.userId) return 'Lie ton couple pour créer cette carte.';
  const g = await goutsCommuns(e.partenaire.userId).catch(() => null);
  if (!g) return 'Pas encore assez de titres en commun.';
  const pct = ressemblance(g.pct, g.n) ? pourcentage(g.pct) : null;
  const partM = (
    window as unknown as {
      Flair?: { engine?: { train(t: Title[], a?: number, p?: unknown): Model } };
    }
  ).Flair?.engine?.train(
    (e.partenaire.titles ?? []).filter((t) => t && t.statut !== 'retire'),
    e.partenaire.alpha,
    e.partenaire.priors,
  );
  const communs =
    partM && p
      ? comparerAdn(
          p.lignes,
          Object.fromEntries(
            calculerAdn(partM, e.partenaire.titles ?? []).lignes.map((l) => [l.k, l.effet]),
          ),
        ).communs
      : [];
  const matchs = await coupleMatchs().catch(() => []);
  return {
    ...spec,
    pct,
    attire: communs.length ? attire(communs) : null,
    titres: matchs.slice(0, 3).map((m) => m.titre.titre),
    prenoms: prenoms ? [e.profil?.prenom ?? 'Moi', e.partenaire.prenom ?? 'Toi'] : null,
    teinte: 350,
  };
}

export function Partager() {
  const [ouvert, setOuvert] = useState(feuilleCarte.get());
  useEffect(() => feuilleCarte.ecouter(setOuvert), []);
  if (!ouvert) return null;
  return <FeuilleCarte depart={ouvert} onFermer={() => feuilleCarte.set(null)} />;
}

function FeuilleCarte({ depart, onFermer }: { depart: Modele; onFermer: () => void }) {
  const [modele, setModele] = useState<Modele>(depart);
  const [format, setFormat] = useState<Format>('story');
  const [prenoms, setPrenoms] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pret, setPret] = useState<SpecCarte | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lien, setLien] = useState('');

  useEffect(() => {
    let vivant = true;
    setPret(null);
    setMsg(null);
    (async () => {
      const code = await monCodeAmi().catch(() => '');
      if (vivant && code) setLien(lienDe('compare', code));
      const s = await specDe(modele, format, prenoms);
      if (!vivant) return;
      if (typeof s === 'string') return setMsg(s);
      try {
        if (canvas.current) dessiner(canvas.current, s);
        setPret(s);
        mesurer('carte_creee', { modele, format });
      } catch {
        setMsg('Pas pu créer l’image. Copie le lien.');
      }
    })();
    return () => {
      vivant = false;
    };
  }, [modele, format, prenoms]);

  const fichier = async (): Promise<File | null> => {
    if (!canvas.current) return null;
    const b = await blobDe(canvas.current);
    return b ? new File([b], 'flair.png', { type: 'image/png' }) : null;
  };
  const telecharger = async () => {
    const f = await fichier();
    if (!f) return setMsg('Pas pu créer l’image. Copie le lien.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = 'flair.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    afficherToast('Image enregistrée.');
    return f;
  };
  const partager = async () => {
    if (!pret) return;
    const f = await fichier();
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    const texte = messagePartage(pret, lien);
    if (f && nav.canShare?.({ files: [f] })) {
      try {
        await nav.share({ files: [f], text: texte });
        mesurer('carte_partagee', { canal: 'natif', modele });
      } catch {
        /* partage annulé */
      }
      return;
    }
    await telecharger();
    mesurer('carte_partagee', { canal: 'telechargement', modele });
    setMsg('Garde l’image appuyée pour l’enregistrer.');
  };
  return (
    <Feuille titre="Ta carte" nom="Ta carte" onFermer={onFermer} classe="so-feuille-bas">
      <div class="so-3">
        {MODELES.map(([k, nom]) => (
          <button
            type="button"
            key={k}
            class="pt-btn pt-sm"
            aria-pressed={modele === k}
            data-so={`modele-${k}`}
            onClick={() => setModele(k)}
          >
            {modele === k ? '✓ ' : ''}
            {nom}
          </button>
        ))}
      </div>
      <div class="so-3">
        {(['story', 'carre'] as Format[]).map((f) => (
          <button
            type="button"
            key={f}
            class="pt-btn pt-sm"
            aria-pressed={format === f}
            onClick={() => setFormat(f)}
          >
            {format === f ? '✓ ' : ''}
            {f === 'story' ? 'Story' : 'Carré'}
          </button>
        ))}
      </div>
      {modele === 'couple' ? (
        <label
          class="pt-petit"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', minHeight: '44px' }}
        >
          <input
            type="checkbox"
            checked={prenoms}
            onChange={(e) => setPrenoms((e.target as HTMLInputElement).checked)}
          />
          Mettre nos prénoms
        </label>
      ) : null}
      <canvas ref={canvas} class="so-apercu" aria-label="Aperçu de la carte" hidden={!pret} />
      {msg ? (
        <p class="so-err" role="status" data-so="carte-msg">
          {msg}
        </p>
      ) : null}
      <button
        type="button"
        class="pt-btn pt-p"
        data-so="carte-partager"
        disabled={!pret}
        onClick={partager}
      >
        Partager
      </button>
      <button type="button" class="pt-btn" disabled={!pret} onClick={telecharger}>
        Enregistrer l’image
      </button>
      <button
        type="button"
        class="pt-btn"
        data-so="carte-lien"
        disabled={!lien}
        onClick={async () => {
          if (await copier(lien, 'Lien copié.')) mesurer('carte_lien_copie');
          else setMsg(lien);
        }}
      >
        Copier le lien
      </button>
    </Feuille>
  );
}
