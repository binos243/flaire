import { useState } from 'preact/hooks';
import { action } from './api';
import { dateCourte, dateHeure, valeur } from './format';
import { Erreur, messageErreur, Vue } from './ui';

type Ligne = {
  user_id: string;
  prenom: string | null;
  email: string | null;
  inscrit: string | null;
  derniere_activite: string | null;
  notes: number;
  verifiees: number;
  justesse: number | null;
  partenaire: string | null;
  avis: number | null;
  abonnement: string | null;
  exclu?: 'test' | 'admin' | null;
};
type Fiche = Ligne & {
  predictions: {
    titre: string;
    prevu: number | null;
    reel: number | null;
    sur: boolean;
    quand: string;
  }[];
};
type Avis = {
  prenom: string | null;
  note: number | null;
  recommande: number | null;
  texte: string | null;
  page: string | null;
  cree: string;
};

function FicheVue({ ligne, retour }: { ligne: Ligne; retour: () => void }) {
  return (
    <Vue<Fiche> nom="admin_fiche" args={{ p_user: ligne.user_id }}>
      {(f) => <FicheContenu f={{ ...ligne, ...f }} retour={retour} />}
    </Vue>
  );
}

function FicheContenu({ f, retour }: { f: Fiche; retour: () => void }) {
  const [confirme, setConfirme] = useState<'' | 'reinitialiser' | 'supprimer_utilisateur'>('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  const [mdp, setMdp] = useState('');
  const [fait, setFait] = useState('');
  const protege = f.exclu === 'admin';
  const nom = f.prenom || f.email || 'cette personne';

  async function lancer(a: 'reinitialiser' | 'supprimer_utilisateur') {
    setOccupe(true);
    setErreur('');
    try {
      const r = await action(a, f.user_id);
      setConfirme('');
      if (a === 'reinitialiser') setMdp(r.mot_de_passe ?? '');
      else setFait('Le compte est supprimé.');
      if (a === 'reinitialiser' && !r.mot_de_passe) setFait('Mot de passe changé.');
    } catch (e) {
      setErreur(messageErreur(e).replace('charger ces chiffres', 'terminer cette action'));
    }
    setOccupe(false);
  }

  return (
    <>
      <button type="button" class="lien" onClick={retour}>
        ← Retour à la liste
      </button>
      <h2 style={{ marginTop: 6 }}>{nom}</h2>
      <div class="carte">
        <div class="mu">{f.email}</div>
        <p>
          Inscrit le {dateCourte(f.inscrit)} · dernière activité {dateCourte(f.derniere_activite)}
        </p>
        <p>
          {f.notes} notes dont {f.verifiees} vérifiées · justesse {valeur(f.justesse, 'sur10')}
        </p>
        <p class="mu">
          Partenaire : {f.partenaire || 'aucun'} · abonnement : {f.abonnement || 'aucun'}
          {f.exclu
            ? ` · compte ${f.exclu === 'admin' ? 'administrateur' : 'de test'} (hors statistiques)`
            : ''}
        </p>
      </div>
      <h3>Dernières prédictions</h3>
      <div class="carte">
        {f.predictions.length === 0 && <div class="mu">Aucune pour l'instant.</div>}
        {f.predictions.map((p) => (
          <div class="avis" key={`${p.titre}-${p.quand}`}>
            <strong>{p.titre}</strong>
            <div class="mu">
              prévu {p.prevu ?? '–'} · réel {p.reel ?? '–'}
              {p.sur ? ' · valeur sûre' : ''} · {dateCourte(p.quand)}
            </div>
          </div>
        ))}
      </div>
      {fait && <div class="carte">{fait}</div>}
      {mdp && (
        <div class="carte">
          Mot de passe provisoire pour {nom}. Note-le maintenant, il ne sera plus affiché.
          <div class="mdp" data-testid="mdp">
            {mdp}
          </div>
        </div>
      )}
      {erreur && <Erreur message={erreur} />}
      {!protege && !fait && (
        <div class="pile" style={{ marginTop: 10 }}>
          {confirme === '' && (
            <>
              <button type="button" class="sec" onClick={() => setConfirme('reinitialiser')}>
                Mot de passe provisoire
              </button>
              <button
                type="button"
                class="danger"
                onClick={() => setConfirme('supprimer_utilisateur')}
              >
                Supprimer le compte
              </button>
            </>
          )}
          {confirme === 'reinitialiser' && (
            <div class="confirmer">
              <p>
                Créer un mot de passe provisoire pour <strong>{nom}</strong> ? L'ancien mot de passe
                ne marchera plus.
              </p>
              <div class="pile">
                <button
                  type="button"
                  class="gros"
                  disabled={occupe}
                  onClick={() => lancer('reinitialiser')}
                >
                  Oui, créer le mot de passe
                </button>
                <button type="button" class="sec" onClick={() => setConfirme('')}>
                  Annuler
                </button>
              </div>
            </div>
          )}
          {confirme === 'supprimer_utilisateur' && (
            <div class="confirmer">
              <p>
                Supprimer définitivement le compte de <strong>{nom}</strong> avec tous ses titres
                notés ? Cela ne peut pas être annulé.
              </p>
              <div class="pile">
                <button
                  type="button"
                  class="danger"
                  disabled={occupe}
                  onClick={() => lancer('supprimer_utilisateur')}
                >
                  Oui, supprimer ce compte
                </button>
                <button type="button" class="sec" onClick={() => setConfirme('')}>
                  Annuler
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Tableau({
  liste,
  ouvrir,
  apres,
}: {
  liste: Ligne[];
  ouvrir: (l: Ligne) => void;
  apres: () => void;
}) {
  const [cible, setCible] = useState<string>('');
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState('');
  async function supprimer(u: Ligne) {
    setOccupe(true);
    setErreur('');
    try {
      await action('supprimer_utilisateur', u.user_id);
      setCible('');
      apres();
    } catch (e) {
      setErreur(messageErreur(e).replace('charger ces chiffres', 'terminer cette action'));
    }
    setOccupe(false);
  }
  const reels = liste.filter((u) => !u.exclu);
  const total = reels.reduce((n, u) => n + (u.notes || 0), 0);
  return (
    <>
      <div class="carte">
        {reels.length} comptes (hors tests et admin) · {total} notes au total
      </div>
      {erreur && <Erreur message={erreur} />}
      <div class="tableau-defile">
        <table class="tableau" data-testid="utilisateurs-tableau">
          <thead>
            <tr>
              <th>Personne</th>
              <th>Inscrit</th>
              <th>Vu</th>
              <th>Notes</th>
              <th>Vérifiées</th>
              <th>Justesse</th>
              <th>Abo.</th>
              <th>Avis</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {liste.map((u) => (
              <tr key={u.user_id} class={u.exclu ? 'exclu' : ''}>
                <td>
                  <button type="button" class="lien" onClick={() => ouvrir(u)}>
                    {u.prenom || u.email || 'Sans nom'}
                  </button>
                  <div class="sous">
                    {u.prenom && u.email ? u.email : ''}
                    {u.exclu ? ` ${u.exclu === 'admin' ? 'admin' : 'test'}` : ''}
                  </div>
                </td>
                <td>{dateCourte(u.inscrit)}</td>
                <td>{dateCourte(u.derniere_activite)}</td>
                <td>{u.notes}</td>
                <td>{u.verifiees}</td>
                <td>{valeur(u.justesse, 'sur10')}</td>
                <td>{u.abonnement || '–'}</td>
                <td>{u.avis ?? '–'}</td>
                <td>
                  {u.exclu === 'admin' ? null : cible === u.user_id ? (
                    <span class="pile">
                      <button
                        type="button"
                        class="danger"
                        disabled={occupe}
                        onClick={() => supprimer(u)}
                      >
                        Oui, supprimer
                      </button>
                      <button type="button" class="sec" onClick={() => setCible('')}>
                        Non
                      </button>
                    </span>
                  ) : (
                    <button type="button" class="sec" onClick={() => setCible(u.user_id)}>
                      Supprimer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function UtilisateursTab() {
  const [choisi, setChoisi] = useState<Ligne | null>(null);
  const [version, setVersion] = useState(0);
  if (choisi) return <FicheVue ligne={choisi} retour={() => setChoisi(null)} />;
  return (
    <>
      <Vue<Ligne[]> nom="admin_utilisateurs" key={version}>
        {(liste) =>
          liste.length === 0 ? (
            <div class="carte mu">Aucun compte pour l'instant.</div>
          ) : (
            <Tableau liste={liste} ouvrir={setChoisi} apres={() => setVersion((v) => v + 1)} />
          )
        }
      </Vue>
      <h2>Avis des testeurs</h2>
      <Vue<Avis[]> nom="admin_avis">
        {(liste) => (
          <div class="carte">
            {liste.length === 0 && <div class="mu">Pas encore d'avis.</div>}
            {liste.map((a) => (
              <div class="avis" key={`${a.cree}-${a.prenom}`}>
                <strong>{a.prenom || 'Anonyme'}</strong>
                {a.note !== null && a.note !== undefined ? ` · ${a.note}/10` : ''}
                <div>{a.texte}</div>
                <div class="mu">
                  {a.page ? `${a.page} · ` : ''}
                  {dateHeure(a.cree)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Vue>
    </>
  );
}
