// Amis (docs/lot4-parcours.md §2, textes §2) : liste, ajout par lien ou code, fiche, titres reçus.
import { useCallback, useEffect, useState } from 'preact/hooks';
import { actions } from '../actions';
import { mesurer } from '../globaux';
import { Feuille } from '../pourtoi/commun';
import { afficherToast } from '../pourtoi/toast';
import { ecrire, lire } from '../store';
import { useAnonyme } from '../verrou';
import { Av, SocialFerme, uneFois, useDroit, VerifieTonEmail } from './commun';
import { copier, partagerTexte } from './diffuser';
import { ExempleEnsemble } from './Exemple';
import { feuilleCarte, feuilleEnvoi, versionSocial } from './etat';
import { FicheAmi } from './FicheAmi';
import { messageAmi, normaliserCode, phraseGouts } from './logique';
import { etat, publierMonAdn } from './partage';
import {
  type AmiLigne,
  ajouterAmi,
  type CodeErreur,
  type Envoi,
  ErreurSocial,
  envoiLu,
  goutsCommuns,
  mesAmis,
  mesEnvois,
  messageErreur,
  monCodeAmi,
} from './serveur';
import { assurerTitre } from './titres';

function FeuilleAjouter({
  onFermer,
  onAjoute,
  onFerme,
}: {
  onFermer: () => void;
  onAjoute: () => void;
  onFerme: () => void;
}) {
  const [mien, setMien] = useState('');
  const [saisie, setSaisie] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const peutPartager = typeof (navigator as { share?: unknown }).share === 'function';
  useEffect(() => {
    monCodeAmi()
      .then(setMien)
      .catch(() => undefined);
  }, []);
  const envoyer = async () => {
    if (!mien) return;
    const r = await partagerTexte(messageAmi(mien));
    if (r !== 'rien') mesurer('ami_lien_copie');
  };
  const ajouter = async () => {
    const code = normaliserCode(saisie);
    if (code.length < 4 || occupe) return;
    if (code === mien) return setErr("C'est ton propre code.");
    setOccupe(true);
    setErr(null);
    mesurer('ami_code_saisi');
    try {
      const r = await ajouterAmi(code);
      if (!r) setErr('Ce code ne marche pas. Vérifie-le.');
      else if (r.deja) setErr('Vous êtes déjà amis.');
      else {
        mesurer('ami_ajoute', { via: 'code' });
        afficherToast(`${r.prenom} est ton ami.`);
        onAjoute();
      }
    } catch (e) {
      const c: CodeErreur = e instanceof ErreurSocial ? e.code : 'inconnue';
      if (c === 'social_reserve') {
        mesurer('social_verrou_vu');
        onFerme();
      } else setErr(messageErreur(c));
    }
    setOccupe(false);
  };
  return (
    <Feuille titre="Ajouter un ami" nom="Ajouter un ami" onFermer={onFermer}>
      <button
        type="button"
        class="pt-btn pt-p"
        data-so="envoyer-lien"
        disabled={!mien}
        onClick={envoyer}
      >
        {peutPartager ? 'Envoyer mon lien' : 'Copier le message'}
      </button>
      <p class="pt-petit">Ton ami verra ce que tu aimes et tes titres adorés.</p>
      <p class="so-sep">ou</p>
      <div class="so-champ">
        <label for="so-code">Son code</label>
        <input
          id="so-code"
          class="so-code"
          value={saisie}
          placeholder="Le code de ton ami"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck={false}
          onInput={(e) => setSaisie(normaliserCode((e.target as HTMLInputElement).value))}
        />
      </div>
      {err ? (
        <p class="so-err" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        class="pt-btn"
        data-so="ajouter-code"
        disabled={occupe || saisie.length < 4}
        onClick={ajouter}
      >
        Ajouter
      </button>
      {mien ? (
        <p class="pt-petit">
          Ton code : {mien} ·{' '}
          <button type="button" class="pt-lien" onClick={() => copier(mien, 'Code copié.')}>
            Copier
          </button>
        </p>
      ) : null}
    </Feuille>
  );
}

function TitreRecu({ e, onFait }: { e: Envoi; onFait: (id: number) => void }) {
  const [note, setNote] = useState<string | null>(null);
  const t = e.titre;
  useEffect(() => {
    mesurer('titre_recu_ouvert');
    let vivant = true;
    assurerTitre(t).then((r) => vivant && r && setNote(r.note));
    return () => {
      vivant = false;
    };
  }, [t]);
  const agir = async (a: 'regarde' | 'deja_vu' | 'pas_pour_moi') => {
    mesurer('titre_recu_action', { action: a });
    const r = await assurerTitre(t);
    const ac = actions();
    if (r && ac) {
      if (a === 'regarde') await ac.jeRegarde(r.id, { origine: 'ami', zone: 'titres_recus' });
      else if (a === 'deja_vu') {
        if (ac.vuNoter) {
          if ((await ac.vuNoter(r.id, 'ami')) === 'annule') return;
        } else await ac.marquer(r.id, 'deja_vu', 'ami');
      } else await ac.pasPourMoi(r.id, 'ami');
    }
    try {
      await envoiLu(e.id);
    } catch {
      /* déjà lu */
    }
    onFait(e.id);
  };
  return (
    <article class="so-carte" data-so="titre-recu">
      <p class="pt-petit">{e.de_prenom} t'envoie</p>
      <h3>{t.titre}</h3>
      {e.mot ? <p class="pt-petit">{e.mot}</p> : null}
      {note !== null ? <p class="so-note">Tu lui mettrais {note} sur 10</p> : null}
      <div class="so-3">
        <button type="button" class="pt-btn pt-p pt-sm" onClick={() => agir('regarde')}>
          Je regarde
        </button>
        <button type="button" class="pt-btn pt-sm" onClick={() => agir('deja_vu')}>
          Déjà vu
        </button>
        <button type="button" class="pt-btn pt-sm" onClick={() => agir('pas_pour_moi')}>
          Pas pour moi
        </button>
      </div>
    </article>
  );
}

export function Amis() {
  const { soc, erreur } = useDroit();
  const anonyme = useAnonyme();
  const [amis, setAmis] = useState<AmiLigne[] | null>(null);
  const [pcts, setPcts] = useState<Record<string, string | null>>({});
  const [recus, setRecus] = useState<Envoi[]>([]);
  const [fiche, setFiche] = useState<AmiLigne | null>(null);
  const [feuille, setFeuille] = useState<null | 'ajouter' | 'premier'>(null);
  const [ferme, setFerme] = useState(false);
  const [version, setVersion] = useState(versionSocial.get());
  useEffect(() => versionSocial.ecouter(setVersion), []);
  const moi = etat().compte?.userId ?? null;

  const charger = useCallback(async () => {
    try {
      const [l, envois] = await Promise.all([mesAmis(), mesEnvois()]);
      setAmis(l);
      setRecus(envois.filter((x) => x.a === moi && !x.lu));
      const r: Record<string, string | null> = {};
      await Promise.all(
        l.slice(0, 50).map(async (a) => {
          try {
            {
              const g = await goutsCommuns(a.ami);
              r[a.ami] = phraseGouts(g.pct, g.n);
            }
          } catch {
            r[a.ami] = null;
          }
        }),
      );
      setPcts(r);
    } catch {
      setAmis((x) => x ?? []);
    }
  }, [moi]);

  useEffect(() => {
    if (!soc?.verifie) return;
    mesurer('amis_vu');
    void publierMonAdn();
    void charger();
    if (soc.raison === 'premier_100' && !lire<boolean>('premier100_vu', false)) {
      ecrire('premier100_vu', true);
      mesurer('offre_100_prise');
      setFeuille('premier');
    }
  }, [soc?.verifie, version]);

  if (anonyme) {
    uneFois('offre_100_vue');
    return <ExempleEnsemble onglet="amis" sansEmail />;
  }
  if (erreur && !soc)
    return (
      <section class="so-carte">
        <p>{messageErreur(erreur)}</p>
      </section>
    );
  if (!soc) return <div aria-busy="true" />;
  if (!soc.verifie) {
    uneFois('offre_100_vue');
    return <VerifieTonEmail places={soc.places_restantes} />;
  }
  if (fiche)
    return (
      <FicheAmi
        ami={fiche}
        onRetour={() => setFiche(null)}
        onRetire={() => {
          setFiche(null);
          void charger();
        }}
      />
    );
  if ((ferme || !soc.droit) && (amis ?? []).length === 0) {
    uneFois('social_ferme_vu');
    return <SocialFerme onPlusTard={ferme ? () => setFerme(false) : undefined} />;
  }
  const ouvrir = () => (soc.droit && !ferme ? setFeuille('ajouter') : setFerme(true));
  return (
    <div data-so="amis">
      {recus.length ? (
        <section class="so-sec" aria-labelledby="so-recus">
          <h2 id="so-recus">Titres reçus</h2>
          {recus.map((e) => (
            <TitreRecu
              key={e.id}
              e={e}
              onFait={(id) => setRecus((l) => l.filter((x) => x.id !== id))}
            />
          ))}
        </section>
      ) : null}
      {amis && amis.length === 0 ? (
        <>
          <ExempleEnsemble onglet="amis" sansEmail={false} bouton={ouvrir} dataSo="ajouter" />
          <button type="button" class="pt-lien" onClick={ouvrir}>
            J'ai un code
          </button>
        </>
      ) : (
        <section class="so-sec" aria-labelledby="so-amis">
          <h2 id="so-amis">Amis</h2>
          <ul class="so-liste">
            {(amis ?? []).map((a, i) => (
              <li key={a.ami}>
                <button type="button" class="so-ligne" data-so="ami" onClick={() => setFiche(a)}>
                  <Av nom={a.prenom} n={i} />
                  <span class="so-t">
                    <b>{a.prenom}</b>
                    <span class="pt-petit">
                      {pcts[a.ami] ?? 'Pas encore assez de titres en commun.'}
                    </span>
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" class="pt-btn pt-p" data-so="ajouter" onClick={ouvrir}>
            Ajouter un ami
          </button>
        </section>
      )}
      <button type="button" class="pt-lien pt-souligne" onClick={() => feuilleCarte.set('adn')}>
        Partager ma carte
      </button>
      {feuille === 'ajouter' ? (
        <FeuilleAjouter
          onFermer={() => setFeuille(null)}
          onAjoute={() => {
            setFeuille(null);
            void charger();
          }}
          onFerme={() => {
            setFeuille(null);
            setFerme(true);
          }}
        />
      ) : null}
      {feuille === 'premier' ? (
        <Feuille
          titre="Un des 100 premiers"
          nom="Offre des 100 premiers"
          onFermer={() => setFeuille(null)}
        >
          <p>Les amis et les groupes sont gratuits pour toi, pour toujours.</p>
          <button type="button" class="pt-btn pt-p" onClick={() => setFeuille('ajouter')}>
            Ajouter un ami
          </button>
          <button type="button" class="pt-lien pt-souligne" onClick={() => setFeuille(null)}>
            Plus tard
          </button>
        </Feuille>
      ) : null}
    </div>
  );
}
export { feuilleEnvoi };
