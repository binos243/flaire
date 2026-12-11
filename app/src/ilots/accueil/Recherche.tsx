// Accueil : champ de recherche à résultats en direct (catalogue local d'abord, puis TMDB sous la session anonyme).
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Title } from '../../engine/engine';
import { LOUPE } from './commun';
import { mesurer } from './legacy';
import { rechercheLocale } from './logique';
import { chercherTmdb, session } from './sync';

export interface Resultats {
  titres: Title[];
  /** La recherche réseau est finie. */
  fini: boolean;
  /** Réseau coupé : seuls les titres locaux sont montrés. */
  horsLigne: boolean;
}

export function useRecherche(q: string): Resultats {
  const [r, setR] = useState<Resultats>({ titres: [], fini: false, horsLigne: false });
  const seq = useRef(0);
  useEffect(() => {
    const n = ++seq.current;
    const local = rechercheLocale(q);
    const long = q.trim().length >= 2;
    setR({ titres: local, fini: !long, horsLigne: false });
    if (!long) return;
    const t = setTimeout(async () => {
      const web = await chercherTmdb(q.trim());
      if (n !== seq.current) return;
      const vus = new Set(local.map((x) => x.id));
      const cles = new Set(local.map((x) => (x.tmdb ? `${x.tmdb.media}-${x.tmdb.id}` : '')));
      const plus = (web ?? []).filter(
        (x) => !vus.has(x.id) && !(x.tmdb && cles.has(`${x.tmdb.media}-${x.tmdb.id}`)),
      );
      const titres = [...local, ...plus].slice(0, 15);
      setR({ titres, fini: true, horsLigne: web === null });
      mesurer('recherche', { origine: 'questionnaire', n_resultats: titres.length });
    }, 450);
    return () => clearTimeout(t);
  }, [q]);
  return r;
}

export function ChampRecherche({
  valeur,
  onChange,
  id,
}: {
  valeur: string;
  onChange: (v: string) => void;
  id: string;
}) {
  return (
    <div class="ac-recherche">
      {LOUPE}
      <input
        id={id}
        type="search"
        value={valeur}
        placeholder="Cherche un titre"
        aria-label="Cherche un titre"
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        enterkeyhint="search"
        onInput={(ev) => {
          const v = (ev.currentTarget as HTMLInputElement).value;
          if (v) void session();
          onChange(v);
        }}
      />
    </div>
  );
}

export function MessageRecherche({ q, r }: { q: string; r: Resultats }) {
  if (q.trim().length < 2) return null;
  if (r.horsLigne)
    return (
      <p class="ac-petit ac-vide" role="status">
        Pas de connexion. Tes choix sont gardés.
      </p>
    );
  if (r.fini && r.titres.length === 0)
    return (
      <p class="ac-petit ac-vide" role="status">
        Pas trouvé ? Essaie le titre original.
      </p>
    );
  return null;
}
