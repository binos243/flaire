import { useCallback, useEffect, useState } from 'preact/hooks';
import { onMfaRequise, rpc, supabase } from './api';
import {
  Acquisition,
  ControleTab,
  MoteurTab,
  ReglagesTab,
  RetentionTab,
  RevenusTab,
  Sante,
  UsageTab,
} from './tabs';
import { UtilisateursTab } from './utilisateurs';

type Ecran = 'chargement' | 'connexion' | 'pas_admin' | 'activation' | 'code' | 'ok' | 'erreur';

const LIEN_APPLI = import.meta.env.BASE_URL.replace(/preview\/$/, '');

const ONGLETS = [
  ['utilisateurs', 'Utilisateurs', UtilisateursTab],
  ['sante', 'Santé', Sante],
  ['acquisition', 'Acquisition', Acquisition],
  ['retention', 'Rétention', RetentionTab],
  ['moteur', 'Moteur', MoteurTab],
  ['usage', 'Usage', UsageTab],
  ['revenus', 'Revenus', RevenusTab],
  ['controle', 'Contrôle', ControleTab],
  ['reglages', 'Réglages', ReglagesTab],
] as const;

function Cadre({ children, sortie }: { children: preact.ComponentChildren; sortie?: boolean }) {
  return (
    <>
      <div class="entete">
        <h1>Seriiz · admin</h1>
        <a class="lien" href={LIEN_APPLI} data-testid="retour-appli">
          ← Mon compte Seriiz
        </a>
        {sortie && (
          <button
            type="button"
            class="lien"
            onClick={() => supabase.auth.signOut().then(() => location.reload())}
          >
            Me déconnecter
          </button>
        )}
      </div>
      {children}
    </>
  );
}

function Connexion({ apres }: { apres: () => void }) {
  // L'adresse du compte est gardée sur l'appareil par le bouton « Espace admin » du Profil : un champ de moins à remplir.
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('seriiz-admin-mail') ?? '';
    } catch {
      return '';
    }
  });
  const [mdp, setMdp] = useState('');
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);
  return (
    <form
      class="centre pile"
      onSubmit={async (e) => {
        e.preventDefault();
        setOccupe(true);
        setErreur('');
        const { error } = await supabase.auth.signInWithPassword({ email, password: mdp });
        setOccupe(false);
        if (error) setErreur('E-mail ou mot de passe incorrect.');
        else apres();
      }}
    >
      <p class="mu">Connecte-toi avec ton compte Seriiz.</p>
      <div>
        <label for="a-mail">Adresse e-mail</label>
        <input
          id="a-mail"
          type="email"
          autocomplete="username"
          value={email}
          onInput={(e) => setEmail(e.currentTarget.value)}
          required
        />
      </div>
      <div>
        <label for="a-mdp">Mot de passe</label>
        <input
          id="a-mdp"
          type="password"
          autocomplete="current-password"
          value={mdp}
          onInput={(e) => setMdp(e.currentTarget.value)}
          required
        />
      </div>
      {erreur && (
        <div class="erreur" role="alert">
          {erreur}
        </div>
      )}
      <button type="submit" class="gros" disabled={occupe}>
        Me connecter
      </button>
    </form>
  );
}

function SaisieCode({
  facteur,
  apres,
  titre,
}: {
  facteur: string;
  apres: () => void;
  titre: string;
}) {
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  const [occupe, setOccupe] = useState(false);
  return (
    <form
      class="pile"
      onSubmit={async (e) => {
        e.preventDefault();
        setOccupe(true);
        setErreur('');
        const { error } = await supabase.auth.mfa.challengeAndVerify({
          factorId: facteur,
          code: code.trim(),
        });
        setOccupe(false);
        if (error)
          setErreur(
            'Ce code ne marche pas. Vérifie le code affiché dans ton appli, puis réessaie.',
          );
        else apres();
      }}
    >
      <div>
        <label for="a-code">{titre}</label>
        <input
          id="a-code"
          type="text"
          inputMode="numeric"
          autocomplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          value={code}
          onInput={(e) => setCode(e.currentTarget.value.replace(/\D/g, ''))}
          required
        />
      </div>
      {erreur && (
        <div class="erreur" role="alert">
          {erreur}
        </div>
      )}
      <button type="submit" class="gros" disabled={occupe || code.length !== 6}>
        Valider
      </button>
    </form>
  );
}

function Activation({ apres }: { apres: () => void }) {
  const [etat, setEtat] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [erreur, setErreur] = useState('');
  useEffect(() => {
    (async () => {
      // Un essai abandonné laisse un facteur non vérifié : on le retire pour pouvoir recommencer.
      const { data: liste } = await supabase.auth.mfa.listFactors();
      for (const f of liste?.all ?? []) {
        if (f.factor_type === 'totp' && f.status !== 'verified')
          await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
      if (error || !data) setErreur("Impossible de préparer l'activation. Recharge la page.");
      else setEtat({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
    })();
  }, []);
  return (
    <div class="centre">
      <h2 style={{ marginTop: 0 }}>Active la double sécurité</h2>
      <p>
        Installe une appli comme Google Authenticator sur ton téléphone, puis ajoute Seriiz avec le
        code ci-dessous. Entre ensuite le code à 6 chiffres qu'elle affiche.
      </p>
      {erreur && (
        <div class="erreur" role="alert">
          {erreur}
        </div>
      )}
      {etat && (
        <>
          <img class="qr" src={etat.qr} alt="QR code à scanner avec l'appli d'authentification" />
          <p class="mu">Si le scan ne marche pas, saisis cette clé à la main :</p>
          <div class="code">{etat.secret}</div>
          <div style={{ height: 14 }} />
          <SaisieCode facteur={etat.id} apres={apres} titre="Code à 6 chiffres" />
        </>
      )}
    </div>
  );
}

function CodeExistant({ apres }: { apres: () => void }) {
  const [facteur, setFacteur] = useState('');
  useEffect(() => {
    supabase.auth.mfa.listFactors().then(({ data }) => setFacteur(data?.totp?.[0]?.id ?? ''));
  }, []);
  return (
    <div class="centre">
      <h2 style={{ marginTop: 0 }}>Code de sécurité</h2>
      <p>Ouvre ton appli d'authentification et entre le code à 6 chiffres de Seriiz.</p>
      {facteur && <SaisieCode facteur={facteur} apres={apres} titre="Code à 6 chiffres" />}
    </div>
  );
}

function Onglets() {
  const [courant, setCourant] = useState<(typeof ONGLETS)[number][0]>('utilisateurs');
  const Vue = ONGLETS.find((o) => o[0] === courant)?.[2] ?? Sante;
  return (
    <>
      <div class="onglets" role="tablist">
        {ONGLETS.map(([id, nom]) => (
          <button
            type="button"
            role="tab"
            key={id}
            aria-selected={courant === id}
            onClick={() => setCourant(id)}
          >
            {nom}
          </button>
        ))}
      </div>
      <div class="page" role="tabpanel" data-onglet={courant} key={courant}>
        <Vue />
      </div>
    </>
  );
}

export function App() {
  const [ecran, setEcran] = useState<Ecran>('chargement');
  const verifier = useCallback(async () => {
    setEcran('chargement');
    try {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return setEcran('connexion');
      const admin = await rpc<boolean>('est_admin');
      if (!admin) return setEcran('pas_admin');
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel === 'aal2') return setEcran('ok');
      setEcran(aal?.nextLevel === 'aal2' ? 'code' : 'activation');
    } catch {
      setEcran('erreur');
    }
  }, []);
  useEffect(() => {
    onMfaRequise(() => setEcran('code'));
    verifier();
  }, [verifier]);

  if (ecran === 'chargement')
    return (
      <Cadre>
        <div class="attente">Chargement…</div>
      </Cadre>
    );
  if (ecran === 'connexion')
    return (
      <Cadre>
        <Connexion apres={verifier} />
      </Cadre>
    );
  if (ecran === 'pas_admin')
    return (
      <Cadre sortie>
        <div class="centre pile">
          <p>Ce compte n'a pas accès à l'espace administrateur.</p>
          <a
            class="bouton"
            href={LIEN_APPLI}
            style={{ textAlign: 'center', textDecoration: 'none' }}
          >
            Retourner à l'appli Seriiz
          </a>
        </div>
      </Cadre>
    );
  if (ecran === 'activation')
    return (
      <Cadre sortie>
        <Activation apres={verifier} />
      </Cadre>
    );
  if (ecran === 'code')
    return (
      <Cadre sortie>
        <CodeExistant apres={verifier} />
      </Cadre>
    );
  if (ecran === 'erreur')
    return (
      <Cadre>
        <div class="centre pile">
          <div class="erreur" role="alert">
            Impossible de joindre le serveur. Vérifie ta connexion.
          </div>
          <button type="button" class="sec" onClick={verifier}>
            Réessayer
          </button>
        </div>
      </Cadre>
    );
  return (
    <Cadre sortie>
      <Onglets />
    </Cadre>
  );
}
