// Groupes (docs/lot4-parcours.md §3, textes §3) : créer, rejoindre par code, liste commune, « Pour le groupe ».
import { useCallback, useEffect, useState } from 'preact/hooks';
import type { Model } from '../../engine/engine';
import { type Carte, pagePourToi, prochains } from '../../engine/pourtoi';
import { actions } from '../actions';
import { mesurer } from '../globaux';
import { Feuille } from '../pourtoi/commun';
import { contexte, lireDonnees } from '../pourtoi/logique';
import { afficherToast } from '../pourtoi/toast';
import { ecrire, lire } from '../store';
import { useAnonyme } from '../verrou';
import { Erreur, SocialFerme, uneFois, useDroit, VerifieTonEmail } from './commun';
import { copier, partagerTexte } from './diffuser';
import { ExempleEnsemble } from './Exemple';
import { ecartesGroupe, messageGroupe, normaliserCode, note1 } from './logique';
import {
  type CodeErreur,
  ErreurSocial,
  type GroupeDonnees,
  groupeAjouterTitre,
  groupeContraintes,
  groupeCreer,
  groupeQuitter,
  groupeRejoindre,
  mesGroupes,
  messageErreur,
  type TitreEnvoye,
} from './serveur';

const codeDe = (e: unknown): CodeErreur => (e instanceof ErreurSocial ? e.code : 'inconnue');

function FeuilleInviter({
  g,
  onFermer,
}: {
  g: { nom: string; code: string };
  onFermer: () => void;
}) {
  const peut = typeof (navigator as { share?: unknown }).share === 'function';
  return (
    <Feuille titre="Invite les autres" nom="Inviter dans le groupe" onFermer={onFermer}>
      <button
        type="button"
        class="pt-btn pt-p"
        data-so="groupe-lien"
        onClick={() => partagerTexte(messageGroupe(g.nom, g.code))}
      >
        {peut ? 'Envoyer le lien' : 'Copier le message'}
      </button>
      <p class="pt-petit">
        Code du groupe : {g.code} ·{' '}
        <button type="button" class="pt-lien" onClick={() => copier(g.code, 'Code copié.')}>
          Copier
        </button>
      </p>
    </Feuille>
  );
}

function FeuilleCreer({
  onFermer,
  onCree,
  onFerme,
}: {
  onFermer: () => void;
  onCree: (g: { id: string; nom: string; code: string }) => void;
  onFerme: () => void;
}) {
  const [nom, setNom] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const creer = async () => {
    const n = nom.trim();
    if (!n || occupe) return;
    setOccupe(true);
    try {
      const r = await groupeCreer(n);
      mesurer('groupe_cree');
      onCree({ ...r, nom: n });
    } catch (e) {
      const c = codeDe(e);
      if (c === 'social_reserve') {
        mesurer('social_verrou_vu');
        onFerme();
      } else setErr(messageErreur(c));
      setOccupe(false);
    }
  };
  return (
    <Feuille titre="Nouveau groupe" nom="Nouveau groupe" onFermer={onFermer}>
      <div class="so-champ">
        <label for="so-gn">Nom du groupe</label>
        <input
          id="so-gn"
          value={nom}
          maxLength={40}
          placeholder="Soirée du jeudi"
          autocomplete="off"
          onInput={(e) => setNom((e.target as HTMLInputElement).value)}
        />
      </div>
      {err ? (
        <p class="so-err" role="alert">
          {err}
        </p>
      ) : null}
      <button type="button" class="pt-btn pt-p" disabled={!nom.trim() || occupe} onClick={creer}>
        Créer
      </button>
    </Feuille>
  );
}

function FeuilleCode({ onFermer, onRejoint }: { onFermer: () => void; onRejoint: () => void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const rejoindre = async () => {
    if (code.length < 4 || occupe) return;
    setOccupe(true);
    try {
      const r = await groupeRejoindre(code);
      if (!r) setErr('Ce code ne marche pas. Vérifie-le.');
      else {
        mesurer('groupe_rejoint');
        afficherToast(`Tu as rejoint ${r.nom}.`);
        return onRejoint();
      }
    } catch (e) {
      const c = codeDe(e);
      setErr(
        c === 'email_non_verifie'
          ? 'Vérifie ton e-mail pour rejoindre ce groupe.'
          : messageErreur(c),
      );
    }
    setOccupe(false);
  };
  return (
    <Feuille titre="J'ai un code de groupe" nom="Rejoindre un groupe" onFermer={onFermer}>
      <div class="so-champ">
        <label for="so-gc">Code du groupe</label>
        <input
          id="so-gc"
          class="so-code"
          value={code}
          autocomplete="off"
          autocapitalize="characters"
          spellcheck={false}
          onInput={(e) => setCode(normaliserCode((e.target as HTMLInputElement).value))}
        />
      </div>
      {err ? (
        <p class="so-err" role="alert">
          {err}
        </p>
      ) : null}
      <button
        type="button"
        class="pt-btn pt-p"
        disabled={code.length < 4 || occupe}
        onClick={rejoindre}
      >
        Rejoindre
      </button>
    </Feuille>
  );
}

/** « Pour le groupe » : calculé sur l'appareil avec le moteur ; les titres que quelqu'un détesterait ou a vus sont écartés. */
function pourLeGroupe(exclure: string[]): Carte[] {
  const model = (actions()?.modele() ?? null) as Model | null;
  if (!model) return [];
  const ctx = contexte(lireDonnees(), model, {}, { exclure });
  const vus = new Set<string>();
  const out: Carte[] = [];
  for (const c of [...pagePourToi(ctx).carrousel, ...prochains(ctx, 12)]) {
    if (vus.has(c.id)) continue;
    vus.add(c.id);
    out.push(c);
  }
  return out.sort((a, b) => b.m - a.m).slice(0, 12);
}

function EcranGroupe({
  g,
  onRetour,
  onChange,
}: {
  g: GroupeDonnees;
  onRetour: () => void;
  onChange: () => void;
}) {
  const [cartes, setCartes] = useState<Carte[] | null>(null);
  const [ecart, setEcart] = useState({ evites: 0, vus: 0 });
  const [inviter, setInviter] = useState(false);
  const [quitter, setQuitter] = useState(false);
  const cle = `partants:${g.id}`;
  const [partants, setPartants] = useState<string[]>(lire<string[]>(cle, []));
  useEffect(() => {
    mesurer('groupe_pour_le_groupe_vu');
    groupeContraintes(g.id)
      .then((c) => {
        const d = lireDonnees();
        const e = ecartesGroupe(d.titres, c);
        setEcart({ evites: e.evites, vus: e.vus });
        setCartes(pourLeGroupe(e.ids));
      })
      .catch(() => setCartes([]));
  }, [g.id]);
  const partant = (id: string) => {
    const n = partants.includes(id) ? partants.filter((x) => x !== id) : [...partants, id];
    setPartants(n);
    ecrire(cle, n);
    if (n.includes(id)) mesurer('groupe_partant');
  };
  const sortir = async () => {
    try {
      await groupeQuitter(g.id);
      mesurer('groupe_quitte');
      onChange();
      onRetour();
    } catch (e) {
      afficherToast(messageErreur(codeDe(e)));
    }
  };
  return (
    <div data-so="groupe">
      <button type="button" class="so-retour" onClick={onRetour} aria-label="Groupes">
        ‹ Groupes
      </button>
      <div class="pt-hd-flex">
        <h2>{g.nom}</h2>
        <button
          type="button"
          class="pt-btn pt-sm"
          style={{ width: 'auto' }}
          onClick={() => setInviter(true)}
        >
          Inviter
        </button>
      </div>
      <p class="pt-petit">{g.membres.length} personnes</p>
      <section class="so-sec" aria-labelledby="so-plg">
        <h2 id="so-plg">Pour le groupe</h2>
        {cartes === null ? <p class="pt-petit">…</p> : null}
        {cartes && cartes.length === 0 ? (
          <p>
            Pas encore assez de titres pour le groupe.
            <br />
            <span class="pt-petit">Chacun doit noter quelques titres.</span>
          </p>
        ) : null}
        <ul class="so-liste">
          {(cartes ?? []).map((c) => (
            <li class="so-mini" key={c.id}>
              <span class="so-t">
                <button type="button" class="pt-lien" data-act="open" data-id={c.id}>
                  <b>{c.t.titre}</b>
                </button>
                <span class="pt-petit"> Sans mauvaise surprise</span>
              </span>
              <span class="so-note">{note1(c.m)}</span>
            </li>
          ))}
        </ul>
        {ecart.evites > 0 ? (
          <p class="pt-petit">
            {ecart.evites} titres écartés : quelqu'un du groupe ne les aimerait pas.
          </p>
        ) : null}
        {ecart.vus > 0 ? (
          <p class="pt-petit">{ecart.vus} titres masqués : déjà vus par plusieurs d'entre vous.</p>
        ) : null}
      </section>
      <section class="so-sec" aria-labelledby="so-nl">
        <h2 id="so-nl">Notre liste</h2>
        {g.titres.length === 0 ? <p>La liste est vide. Ajoute un titre depuis une fiche.</p> : null}
        <ul class="so-liste">
          {g.titres.map((t) => (
            <li class="so-mini" key={t.titre_id}>
              <span class="so-t">
                <b>{t.titre.titre}</b>
              </span>
              <button
                type="button"
                class="pt-btn pt-sm"
                style={{ width: 'auto' }}
                aria-pressed={partants.includes(t.titre_id)}
                onClick={() => partant(t.titre_id)}
              >
                {partants.includes(t.titre_id) ? '✓ Partant' : 'Partant'}
              </button>
            </li>
          ))}
        </ul>
        <a class="pt-btn" href="#chercher">
          Ajouter un titre
        </a>
      </section>
      <button type="button" class="pt-lien pt-souligne" onClick={() => setQuitter(true)}>
        Quitter le groupe
      </button>
      {inviter ? <FeuilleInviter g={g} onFermer={() => setInviter(false)} /> : null}
      {quitter ? (
        <Feuille
          titre="Quitter le groupe"
          nom="Quitter le groupe"
          onFermer={() => setQuitter(false)}
        >
          <p>Tu ne verras plus la liste du groupe.</p>
          <button type="button" class="pt-btn pt-p" onClick={sortir}>
            Quitter
          </button>
          <button type="button" class="pt-lien pt-souligne" onClick={() => setQuitter(false)}>
            Rester
          </button>
        </Feuille>
      ) : null}
    </div>
  );
}

export function Groupes() {
  const { soc, erreur } = useDroit();
  const anonyme = useAnonyme();
  const [liste, setListe] = useState<GroupeDonnees[] | null>(null);
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [feuille, setFeuille] = useState<null | 'creer' | 'code'>(null);
  const [invite, setInvite] = useState<{ nom: string; code: string } | null>(null);
  const [ferme, setFerme] = useState(false);
  const charger = useCallback(async () => {
    try {
      setListe(await mesGroupes());
    } catch {
      setListe((l) => l ?? []);
    }
  }, []);
  useEffect(() => {
    if (!soc?.verifie) return;
    mesurer('groupes_vu');
    void charger();
  }, [soc?.verifie, charger]);

  if (anonyme) return <ExempleEnsemble onglet="groupes" sansEmail />;
  if (erreur && !soc) return <Erreur code={erreur} />;
  if (!soc) return <div aria-busy="true" />;
  if (!soc.verifie) return <VerifieTonEmail places={soc.places_restantes} />;
  if (ferme || (!soc.droit && (liste ?? []).length === 0 && liste !== null)) {
    if (!feuille) {
      return (
        <>
          <SocialFerme onPlusTard={ferme ? () => setFerme(false) : undefined} />
          <button type="button" class="pt-lien pt-souligne" onClick={() => setFeuille('code')}>
            J'ai un code de groupe
          </button>
        </>
      );
    }
  }
  const g = (liste ?? []).find((x) => x.id === ouvert);
  if (g) return <EcranGroupe g={g} onRetour={() => setOuvert(null)} onChange={charger} />;
  const creer = () => (soc.droit ? setFeuille('creer') : setFerme(true));
  return (
    <div data-so="groupes">
      {liste && liste.length === 0 ? (
        <>
          <ExempleEnsemble
            onglet="groupes"
            sansEmail={false}
            bouton={creer}
            dataSo="creer-groupe"
          />
          <button type="button" class="pt-lien" onClick={() => setFeuille('code')}>
            J'ai un code de groupe
          </button>
        </>
      ) : (
        <section class="so-sec" aria-labelledby="so-gl">
          <h2 id="so-gl">Groupes</h2>
          <ul class="so-liste">
            {(liste ?? []).map((x) => (
              <li key={x.id}>
                <button
                  type="button"
                  class="so-ligne"
                  data-so="groupe-ligne"
                  onClick={() => setOuvert(x.id)}
                >
                  <span class="so-t">
                    <b>{x.nom}</b>
                    <span class="pt-petit">{x.membres.length} personnes</span>
                  </span>
                  <span aria-hidden="true">›</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" class="pt-btn pt-p" data-so="creer-groupe" onClick={creer}>
            Créer un groupe
          </button>
          <button type="button" class="pt-lien pt-souligne" onClick={() => setFeuille('code')}>
            J'ai un code de groupe
          </button>
        </section>
      )}
      {feuille === 'creer' ? (
        <FeuilleCreer
          onFermer={() => setFeuille(null)}
          onFerme={() => {
            setFeuille(null);
            setFerme(true);
          }}
          onCree={(r) => {
            setFeuille(null);
            setInvite({ nom: r.nom, code: r.code });
            void charger();
          }}
        />
      ) : null}
      {feuille === 'code' ? (
        <FeuilleCode
          onFermer={() => setFeuille(null)}
          onRejoint={() => {
            setFeuille(null);
            void charger();
          }}
        />
      ) : null}
      {invite ? <FeuilleInviter g={invite} onFermer={() => setInvite(null)} /> : null}
    </div>
  );
}

/** Depuis une fiche de titre : choisir le groupe qui reçoit le titre. */
export function FeuilleGroupe({ titre, onFermer }: { titre: TitreEnvoye; onFermer: () => void }) {
  const [liste, setListe] = useState<GroupeDonnees[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    mesGroupes()
      .then(setListe)
      .catch(() => setListe([]));
  }, []);
  const ajouter = async (g: GroupeDonnees) => {
    try {
      await groupeAjouterTitre(g.id, titre);
      mesurer('groupe_titre_ajoute');
      afficherToast(`Ajouté à ${g.nom}.`);
      onFermer();
    } catch (e) {
      setErr(messageErreur(codeDe(e)));
    }
  };
  return (
    <Feuille titre="Ajouter à un groupe" nom="Ajouter à un groupe" onFermer={onFermer}>
      {liste && liste.length === 0 ? <p>Crée d'abord un groupe, dans Ensemble.</p> : null}
      <ul class="so-liste">
        {(liste ?? []).map((g) => (
          <li key={g.id}>
            <button type="button" class="so-ligne" onClick={() => ajouter(g)}>
              <span class="so-t">
                <b>{g.nom}</b>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {err ? (
        <p class="so-err" role="alert">
          {err}
        </p>
      ) : null}
    </Feuille>
  );
}
