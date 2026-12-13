// Fiche d'un ami : accord, ADN commun, titres adorés, envoi d'un titre (textes §2.5).
import { useEffect, useState } from 'preact/hooks';
import { mesurer } from '../globaux';
import { Feuille } from '../pourtoi/commun';
import { afficherToast } from '../pourtoi/toast';
import { Av } from './commun';
import { Envoyer } from './Envoyer';
import { toucherSocial } from './etat';
import { attire, comparerAdn, note1, pourcentage, sur10 } from './logique';
import { mesTitres, monPortrait, notePrevue, type Portrait } from './partage';
import { type AmiLigne, amiFiche, type FicheAmiDonnees, retirerAmi } from './serveur';

export function FicheAmi({
  ami,
  onRetour,
  onRetire,
}: {
  ami: AmiLigne;
  onRetour: () => void;
  onRetire: () => void;
}) {
  const [f, setF] = useState<FicheAmiDonnees | null>(null);
  const [moi, setMoi] = useState<Portrait | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [confirme, setConfirme] = useState(false);
  const [ko, setKo] = useState(false);
  useEffect(() => {
    mesurer('ami_fiche_vue');
    amiFiche(ami.ami)
      .then(setF)
      .catch(() => setKo(true));
    void monPortrait().then(setMoi);
  }, [ami.ami]);

  if (ko)
    return (
      <div>
        <button type="button" class="so-retour" onClick={onRetour}>
          ‹ Amis
        </button>
        <p class="so-err">Ça n'a pas marché. Réessaie dans quelques minutes.</p>
      </div>
    );
  if (!f) return <div aria-busy="true" />;
  const pct = pourcentage(f.accord_pct);
  const a = pct === null ? 0 : Math.round((f.communs * (f.accord_pct as number)) / 100);
  const cmp = comparerAdn(moi?.lignes ?? [], f.partage?.adn);
  const retirer = async () => {
    try {
      await retirerAmi(ami.ami);
      mesurer('ami_retire');
      afficherToast(`${f.prenom} est retiré de tes amis.`);
      toucherSocial();
      onRetire();
    } catch {
      afficherToast('Ça n’a pas marché. Réessaie dans quelques minutes.');
    }
  };
  return (
    <div data-so="fiche">
      <button type="button" class="so-retour" onClick={onRetour} aria-label="Amis">
        ‹ Amis
      </button>
      <section class="so-carte" aria-labelledby="so-fn">
        <div class="so-ligne" style={{ border: 0, minHeight: 0 }}>
          <Av nom={f.prenom} grand />
          <span class="so-t">
            <h2 id="so-fn">{f.prenom}</h2>
            {f.partage?.archetype ? <p class="pt-petit">{f.partage.archetype}</p> : null}
          </span>
        </div>
        {pct !== null ? (
          <>
            <p class="so-grand">{sur10(f.accord_pct)} goûts sur 10 en commun</p>
            <p class="pt-petit">
              Calculé sur {f.communs} titres que vous avez tous les deux notés.
            </p>
            <p class="pt-petit">
              Même avis sur {a} titres. Avis opposés sur {f.communs - a}.
            </p>
          </>
        ) : (
          <>
            <p>
              <b>Pas encore assez de titres en commun.</b>
            </p>
            <p class="pt-petit">Plus vous notez, plus on trouve.</p>
            <a class="pt-btn" href="#noter">
              Noter 10 titres de plus
            </a>
          </>
        )}
      </section>
      <section class="so-carte">
        <h3>Ce que vous aimez tous les deux</h3>
        {cmp.communs.length ? (
          <p>Vous aimez tous les deux {attire(cmp.communs)}.</p>
        ) : (
          <p>Vous n'avez pas encore de trait en commun.</p>
        )}
        {cmp.separent.length ? (
          <>
            <h3>Ce qui vous sépare</h3>
            <p>
              {f.prenom} aime {attire(cmp.separent)}. Pas toi.
            </p>
          </>
        ) : null}
      </section>
      <section class="so-carte">
        <h3>Ses titres adorés</h3>
        {f.adores.length === 0 ? <p>{f.prenom} n'a pas encore adoré de titre.</p> : null}
        <ul class="so-liste">
          {f.adores.map((t) => {
            const connu = mesTitres().find((x) => x.id === t.id);
            const n = connu ? notePrevue(connu.id) : null;
            return (
              <li class="so-mini" key={t.id}>
                <span class="so-t">
                  {connu ? (
                    <button type="button" class="pt-lien" data-act="open" data-id={t.id}>
                      {t.titre}
                    </button>
                  ) : (
                    <b>{t.titre}</b>
                  )}
                  {t.annee ? <span class="pt-petit"> {t.annee}</span> : null}
                </span>
                {n !== null ? (
                  <span
                    class="pt-petit"
                    role="img"
                    aria-label={`Tu lui mettrais ${note1(n)} sur 10`}
                  >
                    Toi : {note1(n)}
                  </span>
                ) : null}
                {connu && connu.statut !== 'deja_vu' ? (
                  <button type="button" class="pt-lien" data-act="dejavu" data-id={t.id}>
                    Déjà vu
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
      <button type="button" class="pt-btn pt-p" data-so="envoyer" onClick={() => setEnvoi(true)}>
        Envoyer un titre
      </button>
      <button type="button" class="pt-lien pt-souligne" onClick={() => setConfirme(true)}>
        Retirer cet ami
      </button>
      {envoi ? <Envoyer ami={ami} onFermer={() => setEnvoi(false)} /> : null}
      {confirme ? (
        <Feuille
          titre={`Retirer ${f.prenom} ?`}
          nom="Retirer cet ami"
          onFermer={() => setConfirme(false)}
        >
          <p>Vous ne verrez plus ce que l’autre aime ni ses titres adorés.</p>
          <button type="button" class="pt-btn pt-p" onClick={retirer}>
            Retirer
          </button>
          <button type="button" class="pt-lien pt-souligne" onClick={() => setConfirme(false)}>
            Garder
          </button>
        </Feuille>
      ) : null}
    </div>
  );
}
