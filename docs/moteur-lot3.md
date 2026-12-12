# Moteur, lot 3 : Pour toi et Profil (mission M1)

Agent `moteur`. Modules purs `app/src/engine/pourtoi.ts` et `app/src/engine/profil.ts`. `engine.ts` et `engine-golden.json` ne changent pas.

## 1. Fixture partagé `app/tests/fixtures/recommandes.json`

Le même fichier sert au vitest (`app/tests/profil.test.ts`) et au test SQL de B1 (`supabase/tests/lot3_recommandes.sql`), pour que les deux « vu juste » donnent le même chiffre.

```
{
  "format": "…",
  "cas": [
    {
      "id": "r01",                 // id de la ligne public.titres
      "maj": 1765000000000,        // titres.maj de la ligne, en millisecondes (repli de « quand »)
      "doc": { … },                // titres.doc, tel quel (jsonb)
      "attendu": {                 // ce que public.flair_titres() doit rendre pour cette ligne
        "note": true,              // colonne note
        "recommande": true,        // colonne recommande
        "aime": true | null,       // colonne aime (null si pas noté)
        "decu": false | null       // colonne decu (null si pas noté)
      },
      "pourquoi": "…"              // la règle testée
    }
  ],
  "totaux": {
    "notes": 24, "recommandes": 15, "aimes": 9, "decus": 5,     // aimés et déçus parmi les recommandés
    "vuJuste":   { "v": 0.6,    "n": 15, "aimes": 9, "dernieres": ["r30", …] },  // 5 recommandés notés les plus récents (« quand » décroissant)
    "deception": { "v": 0.3333, "n": 15, "decus": 5 }
  }
}
```

- Tous les cas appartiennent à **une seule personne** (B1 les insère pour un compte `@example.com` de test, dans une transaction annulée).
- « quand » = `doc.maj` (ms) s'il existe, sinon `maj` de la ligne. Aucun ex aequo.
- Pièges couverts : note en texte (`"8.5"`), étoiles en texte (`"1"`), note 0 avec étoiles valides, note 11 ou illisible, étoiles 5, `prev` non objet, `origine` `null`, `aNoter` `"true"` en texte, sources `seed`, `questionnaire`, `demo`, `import`, statuts `je_regarde` et `pas_pour_moi`.
- `v` = aimés (ou déçus) / recommandés notés, entre 0 et 1 ; comparer à 0,0001 près.

## 2. Fonctions livrées

`app/src/engine/pourtoi.ts`
- `pagePourToi(ctx)` → `{ carrousel (5), rangees (4 au plus), voirPlus, sponsorise, elargir, fenetre, aSeptOuPlus }`. Contexte : `model`, `titres`, `plateformes`, `filtres`, `partenaire`, `jour`, `maintenant`, `minYear`, `toutAcces`, `garder` (Je regarde, rang 1 à 5), `exclure`, `sponsorises`, `abonne`, `consentement`, `moinsConnus` (débranché).
  - Carrousel : `rank` (lambda 0,6, sans exploration), après un tri préalable exact (un titre dont le score reste plus de 4(1-λ)/λ sous le n-ième ne peut pas entrer dans les n premiers). Au moins 3 sur 5 sur ses plateformes s'il en existe 3 prévus à 7 ou plus. « À deux » : ordre par la note la plus basse des deux (sans la diversité de `rank`, qui ne connaît qu'un modèle).
  - Rangées, dans l'ordre : Valeurs sûres (abonnements seulement ; absente sans abonnement connu), [carte sponsorisée], Nouveautés (5, puis 12, puis 24 mois ; « Sorties récentes pour toi » à 24 mois), 2 rangées ADN. Chaque titre une seule fois, carrousel d'abord ; une rangée de moins de 4 titres s'efface ; 15 titres au plus.
  - Voir plus : Choix audacieux, À regarder d'une traite, Comédie chaleureuse (absente si une rangée ADN Comédie est montrée), Pièges à éviter. Envie du moment et Abonnement du mois restent côté écran (`decouvrir`, `planner`).
- `filtrer`, `moinsDeDeuxHeures`, `noteADeux`, `remplacer(ctx, carrousel, id)`, `prochains(ctx, 24)`, `sponsoriseEligible(model, campagne, {abonne, consentement}, position)`, `traitsQuiMontent`, `paireDuJour`, `moinsConnusDevant`, textes `TEXTES_RANGEES` et `TEXTES_ADN` (recopiés de `lot3-textes.md`).
- Prédictions mémorisées par modèle et `id|maj`.

`app/src/engine/profil.ts`
- `adn(model, titres)` : 13 lignes `{k, nom, ligne, sens, force, sur, effet, detail: {titres, adores, rates}}` et `forts` (3 traits sûrs les plus forts) ; `detailTrait`.
- `archetype(model, nNotes)` : 12 clés (`ARCHETYPES`, noms et phrases du §3.2), `null` sous 3 notes, `provisoire` sous 10. Un trait domine dès +0,5 point ; les paires du tableau passent avant le trait seul ; aucun trait dominant : « Curieux de tout ».
- `phrase(model, nNotes)` : les trois temps et leurs variantes (§3.3) ; décroche dès −0,5 point.
- `avatar(model)` : teinte, forme, motifs et graine tirés de l'ADN arrondi au demi-point.
- `classer(doc, majLigne)`, `vuJuste(titres)`, `deception(titres)`, `foisSur10(v)` : définitions de `public.flair_titres()` à la lettre ; acceptent les titres de l'appli ou des lignes `{id, doc, maj}`.

## 3. Mesure « les moins connus devant » (Sarah)

Variante : dans l'ordre du carrousel, un titre peu connu (notoriété 1) remonte de 6 places, moyennement connu (2) de 3.

Script : `MESURE=1 npx vitest run tests/pourtoi.test.ts --silent=false` (validation croisée, aucune donnée de compte). Données : les 81 notes de `js/seed.js` (notoriété tirée des votes, même règle que le catalogue) et le catalogue de test. Sarah est simulée en 5 plis × 10 tirages : Flair ne connaît qu'un pli de ses notes ; les 4 autres sont des titres qu'elle a déjà vus sans que Flair le sache.
- **Déjà vu dans le carrousel** : 0,4 carte sur 10 avant, 0,7 après (250 cartes chacune). La variante **en ajoute**.
- **Justesse** (carrousel tiré des seuls titres déjà vus, note connue) : 9 fois sur 10 avant (9,0), 9 fois sur 10 après (9,4).
- Notoriété des titres déjà vus : 12 peu connus, 27 moyens, 42 très connus ; catalogue : 229, 117, 112.

**Décision : débranchée** (`moinsConnus` faux par défaut). La justesse ne baisse pas, mais le but (moins de Déjà vu) n'est pas atteint : les titres que le moteur juge proches de ce qu'elle aime et qui sont peu connus sont justement ceux qu'elle a déjà vus. Limite : un seul historique (celui de la base de départ) ; à refaire avec de vrais Déjà vu quand l'événement `deja_vu` en aura assez.

## 4. Écarts au plan

- **Traits des rangées ADN** : « sûr » = effet moins un écart-type au-dessus de 0, pas l'intervalle à 95 % entier. Avec 82 notes, un seul trait qui monte la note passe l'intervalle à 95 % : les rangées ADN n'apparaîtraient pour personne. Sous 4 traits : « Dans ton style » et « Un peu d'audace ». Le Profil, lui, garde « sûr = intervalle sans 0 » (plan, §2).
- **Valeurs sûres** absente tant que la personne n'a déclaré aucun abonnement (« seulement sur ses abonnements »).
- **`elargir`** vaut vrai s'il reste moins de 10 Nouveautés même sur 24 mois (la découverte cherche alors plus loin).
- **Déçu** : note ≤ 5 (indicateurs.md). Le texte du Profil dit « moins de 6 sur 10 » : une note de 5,5 n'est pas comptée déçue. À aligner par `marketing` (« 5 sur 10 ou moins »).
- **Carte sponsorisée** : un titre déjà dans ses titres avec un autre statut (vu, Pas pour moi…) n'est jamais montré ; jamais sans carrousel (elle serait en place 1).

## 5. Vérifications

- `git diff --exit-code` sur `engine.ts` et `engine-golden.json` : aucun changement.
- vitest : `pourtoi.test.ts` 23 tests (+ la mesure), `profil.test.ts` 41 tests ; 1 500 titres : 81 ms.
- `npm run check` : vert.
