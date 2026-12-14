// Bande-annonce de la fiche (docs/lot1-textes.md, 6.1). Rien n'est chargé avant le toucher.
import { useEffect, useRef, useState } from 'preact/hooks';
import { flair, mesurer } from './globaux';
import './BandeAnnonce.css';
import { estNavigateurIntegre } from './install';
import {
  type ChoixVideo,
  choisirVideo,
  langueNavigateur,
  surveillerDepart,
  urlIntegration,
  urlYoutube,
  type VideoTmdb,
} from './videos';

type Etat = 'repos' | 'chargement' | 'lecture' | 'absente' | 'reseau';
const LEGENDES = { vo: 'Bande-annonce en VO sous-titrée', en: 'Bande-annonce en anglais' } as const;

export function BandeAnnonce(props: Record<string, string> = {}) {
  const media = props.media === 'tv' ? 'tv' : 'movie';
  const id = props.tmdb ?? '';
  const titre = props.titre ?? '';
  const vo = props.langueOriginale ?? '';
  const [etat, setEtat] = useState<Etat>('repos');
  const [choix, setChoix] = useState<ChoixVideo | null>(null);
  const [bloque, setBloque] = useState(false);
  const actif = useRef(true);
  useEffect(() => {
    actif.current = true;
    return () => {
      actif.current = false;
    };
  }, []);
  const racine = useRef<HTMLDivElement>(null);
  // Quitter (route, arrière-plan, autre titre, fiche fermée) retire l'iframe du DOM.
  useEffect(() => {
    setEtat('repos');
    setChoix(null);
    const arreter = () => {
      setEtat((e) => (e === 'lecture' ? 'repos' : e));
      setChoix(null);
    };
    const off = surveillerDepart(window, document, arreter);
    const obs =
      typeof IntersectionObserver === 'function' && racine.current
        ? new IntersectionObserver((l) => {
            if (l.some((x) => !x.isIntersecting)) arreter();
          })
        : null;
    if (obs && racine.current) obs.observe(racine.current);
    return () => {
      off();
      obs?.disconnect();
    };
  }, [id, media]);

  async function lancer() {
    if (etat === 'chargement') return;
    setEtat('chargement');
    const langue = langueNavigateur(navigator.language);
    try {
      const tmdb = flair().tmdb;
      if (!tmdb) throw new Error('indisponible');
      const rep = (await tmdb.get(`/${media}/${id}/videos`, {
        language: langue,
        include_video_language: [...new Set([langue, vo.slice(0, 2), 'en'])]
          .filter(Boolean)
          .join(','),
      })) as { results?: VideoTmdb[] } | null;
      if (!actif.current) return;
      const c = choisirVideo(rep?.results, langue, vo);
      if (!c) return setEtat('absente');
      setChoix(c);
      setBloque(estNavigateurIntegre(navigator.userAgent));
      setEtat('lecture');
      mesurer('bande_annonce', { langue: c.langue });
    } catch {
      if (actif.current) setEtat('reseau');
    }
  }

  const fond = (
    <div class="ba-titre" aria-hidden="true">
      {titre}
    </div>
  );
  if (etat === 'lecture' && choix) {
    return (
      <div class="ba" ref={racine}>
        <div class="ba-cadre">
          {bloque ? (
            <div class="ba-bloque">
              <p>La vidéo ne peut pas s'ouvrir ici.</p>
              <a href={urlYoutube(choix.cle)} target="_blank" rel="noopener noreferrer">
                Voir sur YouTube
              </a>
            </div>
          ) : (
            <iframe
              src={urlIntegration(choix.cle)}
              title={`Bande-annonce : ${titre}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
              referrerPolicy="strict-origin-when-cross-origin"
              onError={() => setBloque(true)}
            />
          )}
        </div>
        {choix.legende !== 'native' && <p class="ba-legende">{LEGENDES[choix.legende]}</p>}
        {!bloque && (
          <a class="ba-lien" href={urlYoutube(choix.cle)} target="_blank" rel="noopener noreferrer">
            Voir sur YouTube
          </a>
        )}
      </div>
    );
  }
  if (etat === 'absente') return <div class="ba ba-sans">{fond}</div>;
  return (
    <div class="ba" ref={racine}>
      <div class="ba-cadre ba-affiche">
        {fond}
        <button
          type="button"
          class="ba-play"
          aria-label="Voir la bande-annonce"
          disabled={etat === 'chargement'}
          onClick={lancer}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      </div>
      {etat === 'reseau' && (
        <p class="ba-erreur" role="status">
          Pas de connexion. Réessaie dans un instant.{' '}
          <button type="button" onClick={lancer}>
            Réessayer
          </button>
        </p>
      )}
    </div>
  );
}
