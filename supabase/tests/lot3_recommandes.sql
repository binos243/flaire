-- Tests du lot 3 (B1, transaction annulée) : public.flair_titres() rend, pour chaque cas du fixture partagé
-- app/tests/fixtures/recommandes.json (écrit par le moteur, lu aussi par app/tests/profil.test.ts), les colonnes note,
-- recommande, aime et decu attendues, et les mêmes totaux (notes, recommandés, aimés, déçus, « vu juste », déception,
-- 5 dernières prédictions). Un seul « vu juste » dans Flair : celui de l'appareil et celui de l'admin.
-- Le fixture est recopié tel quel entre les marqueurs $fixture$ ci-dessous (sha256 du fichier : 3a0f14a0317c1ec06365a19dc8b475119e10c13be072257865af8fb305706cba).
-- S'il change, recopier le fichier entier à la place (sha256sum app/tests/fixtures/recommandes.json pour comparer).
-- À exécuter d'un bloc, en tant que postgres. Résultat attendu : reussis = total, echecs = null.
-- Tous les cas appartiennent à un seul compte @example.com créé ici ; tout est annulé par le rollback final.
begin;
create temp table res (nom text, attendu text, obtenu text) on commit drop;
create temp table fx on commit drop as select $fixture${
  "format": "Voir docs/moteur-lot3.md, §1. Chaque cas est une ligne de public.titres (id, doc, maj de la ligne en ms) avec ce que public.flair_titres() doit en dire. Les totaux portent sur tous les cas.",
  "cas": [
    { "id": "r01", "maj": 1765000000000, "doc": { "titre": "A", "statut": "vu", "note": 8, "prev": { "m": 7.4 }, "origine": "pour_toi", "source": "tmdb", "maj": 1765400001000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "cas de base, aimé" },
    { "id": "r02", "maj": 1765000000000, "doc": { "titre": "B", "statut": "vu", "note": 7, "prev": { "m": 7 }, "origine": "pour_toi", "maj": 1765400002000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "7 est aimé (borne) ; source absente acceptée" },
    { "id": "r03", "maj": 1765000000000, "doc": { "titre": "C", "statut": "vu", "note": 6, "prev": { "m": 7.2 }, "origine": "ensemble", "maj": 1765400003000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": false }, "pourquoi": "6 : ni aimé ni déçu" },
    { "id": "r04", "maj": 1765000000000, "doc": { "titre": "D", "statut": "vu", "note": 5, "prev": { "m": 7.1 }, "origine": "ma_liste", "maj": 1765400004000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": true }, "pourquoi": "5 est déçu (borne)" },
    { "id": "r05", "maj": 1765000000000, "doc": { "titre": "E", "statut": "abandon", "note": 3, "prev": { "m": 6.8 }, "origine": "pour_toi", "maj": 1765400005000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": true }, "pourquoi": "abandon noté compte" },
    { "id": "r06", "maj": 1765000000000, "doc": { "titre": "F", "statut": "vu", "etoiles": 3, "prev": { "m": 7 }, "origine": "pour_toi", "maj": 1765400006000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "3 étoiles est aimé" },
    { "id": "r07", "maj": 1765000000000, "doc": { "titre": "G", "statut": "vu", "etoiles": 2, "prev": { "m": 7 }, "origine": "pour_toi", "maj": 1765400007000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": true }, "pourquoi": "2 étoiles est déçu" },
    { "id": "r08", "maj": 1765000000000, "doc": { "titre": "H", "statut": "vu", "note": 4, "etoiles": 4, "prev": { "m": 7 }, "origine": "pour_toi", "maj": 1765400008000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": true }, "pourquoi": "la note sur 10 passe avant les étoiles" },
    { "id": "r09", "maj": 1765000000000, "doc": { "titre": "I", "statut": "vu", "note": "8.5", "prev": { "m": 7.5, "sure": true }, "origine": "pour_toi", "maj": 1765400009000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "note en texte acceptée" },
    { "id": "r10", "maj": 1765000000000, "doc": { "titre": "J", "statut": "vu", "etoiles": "1", "prev": { "m": 6.9 }, "origine": "ensemble", "maj": 1765400010000 },
      "attendu": { "note": true, "recommande": true, "aime": false, "decu": true }, "pourquoi": "étoiles en texte acceptées" },
    { "id": "r11", "maj": 1765400011000, "doc": { "titre": "K", "statut": "vu", "note": 9, "prev": { "m": 8 }, "source": "tmdb" },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "repli : origine absente, source tmdb, pas aNoter ; quand = maj de la ligne" },
    { "id": "r12", "maj": 1765000000000, "doc": { "titre": "L", "statut": "vu", "note": 9, "prev": { "m": 8 }, "source": "tmdb", "origine": null, "aNoter": false, "maj": 1765400012000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "repli : origine null vaut absente" },
    { "id": "r13", "maj": 1765000000000, "doc": { "titre": "M", "statut": "vu", "note": 9, "prev": { "m": 8 }, "source": "tmdb", "aNoter": true, "maj": 1765400013000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "repli refusé : file Noter" },
    { "id": "r14", "maj": 1765000000000, "doc": { "titre": "N", "statut": "vu", "note": 9, "prev": { "m": 8 }, "source": "tmdb", "aNoter": "true", "maj": 1765400014000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "aNoter en texte « true » compte aussi" },
    { "id": "r15", "maj": 1765000000000, "doc": { "titre": "O", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "aNoter": true, "maj": 1765400015000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "aNoter ne joue que dans le repli" },
    { "id": "r16", "maj": 1765000000000, "doc": { "titre": "P", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "recherche", "source": "tmdb", "maj": 1765400016000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "origine hors liste" },
    { "id": "r17", "maj": 1765000000000, "doc": { "titre": "Q", "statut": "vu", "note": 8, "origine": "pour_toi", "maj": 1765400017000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "pas de prévision figée" },
    { "id": "r18", "maj": 1765000000000, "doc": { "titre": "R", "statut": "vu", "note": 8, "prev": 7.5, "origine": "pour_toi", "maj": 1765400018000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "prev n'est pas un objet" },
    { "id": "r19", "maj": 1765000000000, "doc": { "titre": "S", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "source": "seed", "maj": 1765400019000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "source seed exclue" },
    { "id": "r20", "maj": 1765000000000, "doc": { "titre": "T", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "source": "questionnaire", "maj": 1765400020000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "source questionnaire exclue" },
    { "id": "r21", "maj": 1765000000000, "doc": { "titre": "U", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "source": "demo", "maj": 1765400021000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "source demo exclue" },
    { "id": "r22", "maj": 1765000000000, "doc": { "titre": "V", "statut": "vu", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "source": "import", "maj": 1765400022000 },
      "attendu": { "note": true, "recommande": false, "aime": true, "decu": false }, "pourquoi": "source import exclue" },
    { "id": "r23", "maj": 1765000000000, "doc": { "titre": "W", "statut": "je_regarde", "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400023000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "je_regarde n'est pas noté" },
    { "id": "r24", "maj": 1765000000000, "doc": { "titre": "X", "statut": "a_voir", "note": 8, "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400024000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "statut hors vu et abandon" },
    { "id": "r25", "maj": 1765000000000, "doc": { "titre": "Y", "statut": "vu", "note": 11, "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400025000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "note hors échelle, sans étoiles" },
    { "id": "r26", "maj": 1765000000000, "doc": { "titre": "Z", "statut": "vu", "note": 0, "etoiles": 3, "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400026000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "note 0 invalide : les étoiles prennent le relais" },
    { "id": "r27", "maj": 1765000000000, "doc": { "titre": "AA", "statut": "vu", "note": "bof", "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400027000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "note illisible" },
    { "id": "r28", "maj": 1765000000000, "doc": { "titre": "AB", "statut": "vu", "etoiles": 5, "prev": { "m": 8 }, "origine": "pour_toi", "maj": 1765400028000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "étoiles hors échelle" },
    { "id": "r29", "maj": 1765000000000, "doc": { "titre": "AC", "statut": "pas_pour_moi", "prev": { "m": 6 }, "origine": "pour_toi", "maj": 1765400029000 },
      "attendu": { "note": false, "recommande": false, "aime": null, "decu": null }, "pourquoi": "pas_pour_moi n'est pas noté" },
    { "id": "r30", "maj": 1765000000000, "doc": { "titre": "AD", "statut": "vu", "note": 10, "prev": { "m": 9, "sure": true }, "origine": "pour_toi", "source": "catalogue", "maj": 1765400030000 },
      "attendu": { "note": true, "recommande": true, "aime": true, "decu": false }, "pourquoi": "10, source catalogue acceptée ; le plus récent" }
  ],
  "totaux": {
    "notes": 24,
    "recommandes": 15,
    "aimes": 9,
    "decus": 5,
    "vuJuste": { "v": 0.6, "n": 15, "aimes": 9, "dernieres": ["r30", "r26", "r15", "r12", "r11"] },
    "deception": { "v": 0.3333, "n": 15, "decus": 5 }
  }
}
$fixture$::jsonb as j;
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data, is_anonymous)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-4000-8000-0000000005e1', 'authenticated', 'authenticated',
        'reco-lot3@example.com', '', now(), now(), now(), '{}', '{"prenom":"TestReco"}', false);
insert into public.titres (user_id, id, doc, maj)
select '00000000-0000-4000-8000-0000000005e1', c->>'id', c->'doc', to_timestamp((c->>'maj')::numeric / 1000.0)
from fx, jsonb_array_elements(fx.j->'cas') c;
create temp table ft on commit drop as
  select f.* from public.flair_titres() f where f.user_id = '00000000-0000-4000-8000-0000000005e1';

insert into res select 'fixture : 30 cas insérés et relus', (select jsonb_array_length(j->'cas')::text from fx), (select count(*)::text from ft);

-- Chaque cas : note, recommande, aime, decu (null si pas noté). recommande est lu avec coalesce(…, false) :
-- flair_titres() le rend nul, et non faux, quand le repli est refusé (r13, r14 : origine absente et aNoter vrai,
-- « null or false » = null). Nul compte comme faux partout (where recommande, filter (where recommande)).
insert into res
select 'cas ' || (c->>'id') || ' : ' || (c->>'pourquoi'),
       concat_ws(',', c->'attendu'->>'note', c->'attendu'->>'recommande',
                      coalesce(c->'attendu'->>'aime', 'null'), coalesce(c->'attendu'->>'decu', 'null')),
       (select concat_ws(',', f.note::text, coalesce(f.recommande, false)::text, coalesce(f.aime::text, 'null'), coalesce(f.decu::text, 'null'))
        from ft f where f.id = c->>'id')
from fx, jsonb_array_elements(fx.j->'cas') c;

-- Totaux (aimés et déçus parmi les recommandés), comme admin_moteur().justesse et .deception.
insert into res select 'totaux : notes, recommandés, aimés, déçus',
  (select concat_ws(',', j->'totaux'->>'notes', j->'totaux'->>'recommandes', j->'totaux'->>'aimes', j->'totaux'->>'decus') from fx),
  (select concat_ws(',', count(*) filter (where note), count(*) filter (where recommande),
                         count(*) filter (where recommande and aime), count(*) filter (where recommande and decu)) from ft);
insert into res select 'vu juste : n et v (à 0,0001 près)', (select (j->'totaux'->'vuJuste'->>'n') || ',true' from fx),
  (select concat_ws(',', count(*), (abs(public.flair_part(count(*) filter (where aime), count(*))
                                        - (select (j->'totaux'->'vuJuste'->>'v')::numeric from fx)) <= 0.0001)::text)
   from ft where recommande);
insert into res select 'déception : n et v (à 0,0001 près)', (select (j->'totaux'->'deception'->>'n') || ',true' from fx),
  (select concat_ws(',', count(*), (abs(public.flair_part(count(*) filter (where decu), count(*))
                                        - (select (j->'totaux'->'deception'->>'v')::numeric from fx)) <= 0.0001)::text)
   from ft where recommande);
insert into res select 'vu juste : 5 dernières prédictions (quand décroissant)',
  (select string_agg(x, ',' order by o) from fx, jsonb_array_elements_text(fx.j->'totaux'->'vuJuste'->'dernieres') with ordinality d(x, o)),
  (select string_agg(id, ',' order by quand desc) from (select id, quand from ft where recommande order by quand desc limit 5) z);

select count(*) filter (where attendu = obtenu) as reussis, count(*) as total,
       jsonb_agg(jsonb_build_object('nom', nom, 'attendu', attendu, 'obtenu', obtenu)) filter (where attendu is distinct from obtenu) as echecs
from res;
rollback;
