import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useState } from 'preact/hooks';
import { ErreurAdmin, rpc } from './api';
import { type Format, type Indic, surN, valeur } from './format';

export function Indicateur({
  nom,
  ind,
  format = 'nombre',
}: {
  nom: string;
  ind: Indic | undefined | null;
  format?: Format;
}) {
  if (!ind) return null;
  return (
    <div class="carte ind" data-indicateur={nom}>
      <div class="nom">{nom}</div>
      {ind.indispo ? (
        <div class="indispo">{ind.indispo}</div>
      ) : (
        <>
          <div class="val">{valeur(ind.v, format)}</div>
          <div class="sur">{surN(ind.n, ind.unite)}</div>
          {!ind.fiable && <span class="pastille">pas encore fiable</span>}
        </>
      )}
    </div>
  );
}

export function Barres({ lignes }: { lignes: { lib: string; n: number }[] }) {
  const max = Math.max(1, ...lignes.map((l) => l.n));
  return (
    <div>
      {lignes.map((l) => (
        <div class="bar-ligne" key={l.lib}>
          <span class="lib">{l.lib}</span>
          <span class="piste">
            <i style={{ width: `${(l.n / max) * 100}%` }} />
          </span>
          <span class="n">{l.n}</span>
        </div>
      ))}
    </div>
  );
}

export function Chargement() {
  return <div class="attente">Chargement…</div>;
}

export function Erreur({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div class="erreur" role="alert">
      {message}{' '}
      {onRetry && (
        <button type="button" class="lien" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}

export function messageErreur(e: unknown): string {
  if (e instanceof ErreurAdmin && e.code === 'admin_requis')
    return "Ce compte n'a pas accès à l'espace admin.";
  return "Impossible de charger ces chiffres pour l'instant.";
}

export function useRpc<T>(nom: string, args?: Record<string, unknown>) {
  const [etat, setEtat] = useState<{ data?: T; erreur?: string }>({});
  const [n, setN] = useState(0);
  const cle = JSON.stringify(args ?? {});
  // biome-ignore lint/correctness/useExhaustiveDependencies: args est suivi via cle
  useEffect(() => {
    let vivant = true;
    setEtat({});
    rpc<T>(nom, args).then(
      (data) => vivant && setEtat({ data }),
      (e) => vivant && setEtat({ erreur: messageErreur(e) }),
    );
    return () => {
      vivant = false;
    };
  }, [nom, cle, n]);
  const recharger = useCallback(() => setN((x) => x + 1), []);
  return { ...etat, recharger };
}

export function Vue<T>({
  nom,
  args,
  children,
}: {
  nom: string;
  args?: Record<string, unknown>;
  children: (data: T, recharger: () => void) => ComponentChildren;
}) {
  const { data, erreur, recharger } = useRpc<T>(nom, args);
  if (erreur) return <Erreur message={erreur} onRetry={recharger} />;
  if (!data) return <Chargement />;
  return <>{children(data, recharger)}</>;
}
