// Envoyer un titre à un ami avec un mot (textes §2.6) : texte brut, 80 signes, jamais lu comme du HTML.
import { useEffect, useState } from 'preact/hooks';
import { mesurer } from '../globaux';
import { Feuille } from '../pourtoi/commun';
import { afficherToast } from '../pourtoi/toast';
import { Av } from './commun';
import { partagerTexte } from './diffuser';
import { lienDe, MOT_MAX, motPropre, titreEnvoye } from './logique';
import { mesTitres } from './partage';
import {
  type AmiLigne,
  ErreurSocial,
  envoyerTitre,
  mesAmis,
  messageErreur,
  monCodeAmi,
  type TitreEnvoye,
} from './serveur';

export function Envoyer({
  ami,
  titre,
  onFermer,
}: {
  ami?: AmiLigne;
  titre?: TitreEnvoye;
  onFermer: () => void;
}) {
  const [amis, setAmis] = useState<AmiLigne[] | null>(ami ? [ami] : null);
  const [choisi, setChoisi] = useState<AmiLigne | null>(ami ?? null);
  const [t, setT] = useState<TitreEnvoye | null>(titre ?? null);
  const [mot, setMot] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  useEffect(() => {
    if (ami) return;
    mesAmis()
      .then((l) => {
        setAmis(l);
        if (l.length === 1) setChoisi(l[0] as AmiLigne);
      })
      .catch(() => setAmis([]));
  }, [ami]);
  const propositions = mesTitres()
    .filter((x) => x.statut === 'a_voir' || (x.statut === 'vu' && x.etoiles === 4))
    .slice(0, 8);

  const envoyer = async () => {
    if (!choisi || !t || occupe) return;
    setOccupe(true);
    setErr(null);
    try {
      await envoyerTitre(choisi.ami, t, motPropre(mot));
      mesurer('titre_envoye');
      afficherToast(`Envoyé à ${choisi.prenom}.`);
      onFermer();
    } catch (e) {
      const c = e instanceof ErreurSocial ? e.code : 'inconnue';
      setErr(c === 'inconnue' ? 'Pas pu envoyer. Réessaie.' : messageErreur(c));
      setOccupe(false);
    }
  };
  const ailleurs = async () => {
    try {
      await partagerTexte(
        `Je pense à toi pour ${t?.titre ?? 'un titre'}. Compare nos goûts sur Seriiz : ${lienDe('ami', await monCodeAmi())}`,
        'Message copié.',
      );
    } catch {
      /* sans code, rien à partager */
    }
  };
  return (
    <Feuille titre="Envoyer à un ami" nom="Envoyer à un ami" onFermer={onFermer}>
      {amis && amis.length === 0 ? <p>Ajoute d'abord un ami.</p> : null}
      {!ami && amis && amis.length > 1 ? (
        <div>
          {amis.map((a, i) => (
            <button
              type="button"
              key={a.ami}
              class="so-ligne"
              aria-pressed={choisi?.ami === a.ami}
              onClick={() => setChoisi(a)}
            >
              <Av nom={a.prenom} n={i} />
              <span class="so-t">
                <b>
                  {choisi?.ami === a.ami ? '✓ ' : ''}
                  {a.prenom}
                </b>
              </span>
            </button>
          ))}
        </div>
      ) : null}
      {!titre ? (
        <ul class="so-liste">
          {propositions.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                class="so-ligne"
                aria-pressed={t?.id === x.id}
                onClick={() => setT(titreEnvoye(x))}
              >
                <span class="so-t">
                  <b>
                    {t?.id === x.id ? '✓ ' : ''}
                    {x.titre}
                  </b>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p>
          <b>{titre.titre}</b>
        </p>
      )}
      <div class="so-champ">
        <label for="so-mot">{choisi ? `Un mot pour ${choisi.prenom}` : 'Un mot'}</label>
        <input
          id="so-mot"
          value={mot}
          maxLength={MOT_MAX}
          autocomplete="off"
          onInput={(e) => setMot((e.target as HTMLInputElement).value.slice(0, MOT_MAX))}
        />
        <span class="so-compteur">
          {mot.length} / {MOT_MAX}
        </span>
      </div>
      {err ? (
        <p class="so-err" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        class="pt-btn pt-p"
        disabled={!choisi || !t || occupe}
        onClick={envoyer}
      >
        Envoyer
      </button>
      {t ? (
        <button type="button" class="pt-lien pt-souligne" onClick={ailleurs}>
          Envoyer à quelqu'un d'autre
        </button>
      ) : null}
    </Feuille>
  );
}
