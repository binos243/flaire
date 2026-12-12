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
