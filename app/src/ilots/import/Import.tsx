// Importer mon historique (docs/lot4-parcours.md §7, textes §7) : Netflix, Letterboxd, Trakt.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LigneImport, SourceImport } from '../../import/types';
import { mesurer } from '../globaux';
import { afficherToast } from '../pourtoi/toast';
import { importOuvert } from '../social/etat';
import { etat } from '../social/partage';
import '../social/social.css';
import {
  type ErreurFichier,
  ecrireTitres,
  FICHIER_ATTENDU,
  garderReprise,
  lancer,
  lireFichiers,
  lireReprise,
  type Progression,
  type Reprise,
  rechercheTmdb,
} from './moteur';

const SOURCES: { k: SourceImport; nom: string; ligne: string }[] = [
  { k: 'netflix', nom: 'Netflix', ligne: 'Les titres que tu as regardés' },
  { k: 'letterboxd', nom: 'Letterboxd', ligne: 'Tes films vus et tes notes' },
  { k: 'trakt', nom: 'Trakt', ligne: 'Tes films et séries vus, avec notes' },
];

const GUIDES: Record<SourceImport, { titre: string; etapes: string[]; petit: string[] }> = {
  netflix: {
    titre: 'Importer depuis Netflix',
    etapes: [
      'Ouvre netflix.com dans ton navigateur, pas dans l’appli.',
      'Choisis ton profil, puis Compte, puis Activité de visionnage.',
      'Tout en bas, touche Tout télécharger.',
      'Reviens ici et choisis le fichier.',
    ],
    petit: ['Chaque profil Netflix a son historique.', 'Le fichier s’appelle ViewingActivity.csv.'],
  },
  letterboxd: {
    titre: 'Importer depuis Letterboxd',
    etapes: [
      'Sur letterboxd.com, ouvre Réglages, puis Données.',
      'Appuie sur Exporter tes données.',
      'Ouvre le dossier reçu, puis choisis ratings.csv.',
    ],
    petit: ['Pour tes films vus sans note, choisis aussi watched.csv.'],
  },
  trakt: {
    titre: 'Importer depuis Trakt',
    etapes: [
      'Sur trakt.tv, ouvre Réglages, puis Données.',
      'Exporte ton historique et tes notes.',
      'Reviens ici et choisis le fichier .json.',
    ],
    petit: [],
  },
};

const MESSAGES: Record<ErreurFichier, (s: SourceImport) => string> = {
  vide: () => 'Ce fichier est vide.',
  gros: () => 'Ce fichier est trop gros : 10 Mo au plus.',
  zip: () => 'C’est un dossier compressé. Ouvre-le, puis choisis le fichier dedans.',
  inconnu: (s) => `Ce fichier n’est pas reconnu. Choisis ${FICHIER_ATTENDU[s]}.`,
  rien: () => 'On n’a trouvé aucun titre dans ce fichier.',
};

type Ecran = 'source' | 'guide' | 'progression' | 'resultat' | 'verifier';

function Verifier({ items, onFini }: { items: LigneImport[]; onFini: (ajoutes: number) => void }) {
  const [liste, setListe] = useState(items);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [cands, setCands] = useState<Awaited<ReturnType<typeof rechercheTmdb>>>([]);
  const [ajoutes, setAjoutes] = useState(0);
  const cle = (l: LigneImport) => `${l.titre}:${l.annee ?? ''}`;
  const choisir = async (l: LigneImport) => {
    setOuvert(cle(l));
    setCands([]);
    try {
      setCands(
        (await rechercheTmdb({ titre: l.titre, annee: l.annee, media: l.media })).slice(0, 5),
      );
    } catch {
      setCands([]);
    }
  };
  const prendre = async (l: LigneImport, c: (typeof cands)[number]) => {
    await ecrireTitres([
      {
        id: `${c.media}-${c.id}`,
        titre: c.titre,
        annee: c.annee ?? null,
        type: c.media === 'tv' ? 'serie' : 'film',
        statut: l.etoiles ? 'vu' : 'deja_vu',
        etoiles: l.etoiles,
        tmdb: { id: c.id, media: c.media },
        poster: c.poster ?? undefined,
        source: 'import',
        origine: l.source,
      },
    ]);
    setAjoutes((n) => n + 1);
    passer(l);
  };
  const passer = (l: LigneImport) => {
    setOuvert(null);
    setListe((x) => x.filter((y) => y !== l));
  };
  const page = liste.slice(0, 20);
  useEffect(() => {
    if (liste.length === 0) onFini(ajoutes);
  }, [liste.length, ajoutes, onFini]);
  return (
    <div data-so="verifier">
      <h2>Les titres non reconnus</h2>
      <ul class="so-liste">
        {page.map((l) => (
          <li key={cle(l)} class="so-mini" style={{ flexWrap: 'wrap' }}>
            <span class="so-t">
              <b>{l.titre}</b>
            </span>
            <button
              type="button"
              class="pt-btn pt-sm"
              style={{ width: 'auto' }}
              onClick={() => choisir(l)}
            >
              Choisir
            </button>
            <button type="button" class="pt-lien" onClick={() => passer(l)}>
              Passer
            </button>
            {ouvert === cle(l) ? (
              <ul class="so-liste" style={{ width: '100%' }}>
                {cands.map((c) => (
                  <li key={`${c.media}${c.id}`}>
                    <button type="button" class="so-ligne" onClick={() => prendre(l, c)}>
                      <span class="so-t">
                        <b>{c.titre}</b>
                        <span class="pt-petit">{c.annee ?? ''}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Import() {
  const [ouvert, setOuvert] = useState(importOuvert.get());
  useEffect(() => importOuvert.ecouter(setOuvert), []);
  const uid = etat().compte?.userId ?? null;
  const [ecran, setEcran] = useState<Ecran>('source');
  const [source, setSource] = useState<SourceImport>('netflix');
  const [err, setErr] = useState<string | null>(null);
  const [prog, setProg] = useState<Progression>({ fait: 0, total: 0, minutes: null });
  const [bilan, setBilan] = useState<Reprise | null>(null);
  const [tronque, setTronque] = useState(false);
  const signal = useRef({ aborted: false });
  const fichier = useRef<HTMLInputElement>(null);

  // reprise d'un import interrompu (carte de Pour toi)
  useEffect(() => {
    if (!ouvert) return;
    const r = lireReprise(uid);
    if (r && r.restantes.length) {
      setSource(r.source);
      void demarrer(r.source, r.restantes, r);
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: à l'ouverture seulement
  }, [ouvert]);

  if (!ouvert) return null;
  const fermer = () => importOuvert.set(false);
  const versPourToi = () => {
    fermer();
    location.hash = '#pour-toi';
  };

  async function demarrer(s: SourceImport, lignes: LigneImport[], depart: Reprise | null = null) {
    setEcran('progression');
    signal.current = { aborted: false };
    mesurer('import_progression');
    try {
      const r = await lancer(s, lignes, uid, {
        signal: signal.current,
        depart,
        progres: setProg,
      });
      setBilan(r);
      if (signal.current.aborted) {
        mesurer('import_annule');
        afficherToast('Import arrêté. Ce qui est fait est gardé.');
        return fermer();
      }
      garderReprise(uid, null);
      mesurer('import_termine', {
        source: s,
        lus: r.lus,
        reconnus: r.total - r.nonReconnus.length,
        ajoutes: r.ajoutes,
      });
      setEcran('resultat');
    } catch {
      setErr('Ça n’a pas marché. Réessaie dans quelques minutes.');
      setEcran('guide');
    }
  }

  const choisi = async (fs: FileList | null) => {
    if (!fs || fs.length === 0) return;
    setErr(null);
    mesurer('import_fichier_choisi');
    const l = await lireFichiers(source, Array.from(fs));
    if (!l.ok) {
      mesurer('import_fichier_refuse', { raison: l.erreur });
      return setErr(MESSAGES[l.erreur](source));
    }
    setTronque(l.tronque);
    await demarrer(source, l.lignes, {
      source,
      restantes: l.lignes,
      lus: l.lus,
      total: l.lignes.length,
      ajoutes: 0,
      notes: 0,
      vus: 0,
      deja: 0,
      nonReconnus: [],
    });
  };

  return (
    <div class="so-pleine" role="dialog" aria-label="Importer mon historique" data-so="import">
      {ecran !== 'progression' ? (
        <button
          type="button"
          class="so-retour"
          onClick={ecran === 'guide' ? () => setEcran('source') : fermer}
        >
          ‹ {ecran === 'guide' ? 'Retour' : 'Fermer'}
        </button>
      ) : null}
      {ecran === 'source' ? (
        <>
          <h1 class="so-h1">Importer mon historique</h1>
          <p class="pt-petit">
            Ton fichier reste sur ton appareil. Seuls les titres sont cherchés.
          </p>
          {SOURCES.map((s) => (
            <button
              type="button"
              key={s.k}
              class="pt-btn so-import-carte"
              data-so={`source-${s.k}`}
              onClick={() => {
                setSource(s.k);
                setErr(null);
                setEcran('guide');
                mesurer('import_commence', { source: s.k });
              }}
            >
              <b>{s.nom}</b>
              <span class="pt-petit">{s.ligne}</span>
            </button>
          ))}
          <button type="button" class="pt-lien pt-souligne" onClick={versPourToi}>
            Pas de fichier ? Note directement ce que tu as vu.
          </button>
        </>
      ) : null}
      {ecran === 'guide' ? (
        <>
          <h1 class="so-h1">{GUIDES[source].titre}</h1>
          <ol>
            {GUIDES[source].etapes.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ol>
          {GUIDES[source].petit.map((p) => (
            <p class="pt-petit" key={p}>
              {p}
            </p>
          ))}
          {err ? (
            <p class="so-err" role="alert">
              {err}
            </p>
          ) : null}
          <input
            ref={fichier}
            type="file"
            hidden
            multiple={source !== 'netflix'}
            accept={source === 'trakt' ? '.json,application/json' : '.csv,text/csv,.zip'}
            data-so="fichier"
            onChange={(e) => {
              const el = e.target as HTMLInputElement;
              void choisi(el.files).then(() => {
                el.value = '';
              });
            }}
          />
          <button
            type="button"
            class="pt-btn pt-p"
            data-so="choisir"
            onClick={() => fichier.current?.click()}
          >
            Choisir le fichier
          </button>
        </>
      ) : null}
      {ecran === 'progression' ? (
        <>
          <h1 class="so-h1">On reconnaît tes titres</h1>
          <p role="status" data-so="compteur">
            {prog.fait} sur {prog.total || '…'}
          </p>
          <div class="so-barre" aria-hidden="true">
            <i
              style={{ width: `${prog.total ? Math.round((100 * prog.fait) / prog.total) : 0}%` }}
            />
          </div>
          {prog.minutes ? (
            <p class="pt-petit">On va doucement. Encore environ {prog.minutes} min.</p>
          ) : null}
          {prog.fait >= 100 ? <p class="pt-petit">Ton Pour toi se met déjà à jour.</p> : null}
          <p class="pt-petit">Garde cet écran ouvert.</p>
          <button
            type="button"
            class="pt-btn"
            onClick={() => {
              signal.current.aborted = true;
            }}
          >
            Annuler
          </button>
        </>
      ) : null}
      {ecran === 'resultat' && bilan ? (
        <>
          {source === 'netflix' || bilan.notes === 0 ? (
            <>
              <h1 class="so-h1" data-so="titre-resultat">
                {bilan.ajoutes === 1
                  ? '1 titre marqué Déjà vu'
                  : `${bilan.ajoutes} titres marqués Déjà vu`}
              </h1>
              <p>Ils ne reviendront plus dans Pour toi.</p>
            </>
          ) : (
            <>
              <h1 class="so-h1" data-so="titre-resultat">
                {bilan.ajoutes} titres ajoutés
              </h1>
              <p>
                {bilan.notes} notés, {bilan.vus} marqués Déjà vu.
              </p>
              <p class="pt-petit">Les notes importées ne comptent pas dans « On a vu juste ».</p>
            </>
          )}
          {bilan.deja > 0 ? (
            <p class="pt-petit">
              {bilan.deja} titres étaient déjà dans Seriiz. On n’a rien changé.
            </p>
          ) : null}
          {tronque ? <p class="pt-petit">On prend les 1 500 plus récents.</p> : null}
          {bilan.nonReconnus.length > 0 ? (
            <section class="so-carte">
              <h2>
                {bilan.nonReconnus.length === 1
                  ? '1 titre non reconnu'
                  : `${bilan.nonReconnus.length} titres non reconnus`}
              </h2>
              <button
                type="button"
                class="pt-btn"
                data-so="verifier-bouton"
                onClick={() => {
                  mesurer('import_a_verifier_ouvert');
                  setEcran('verifier');
                }}
              >
                Les vérifier
              </button>
            </section>
          ) : null}
          <button type="button" class="pt-btn pt-p" data-so="voir-pourtoi" onClick={versPourToi}>
            Voir mon Pour toi
          </button>
        </>
      ) : null}
      {ecran === 'verifier' && bilan ? (
        <Verifier
          items={bilan.nonReconnus.map((n) => n.ligne)}
          onFini={() => setEcran('resultat')}
        />
      ) : null}
    </div>
  );
}
