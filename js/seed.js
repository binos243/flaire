/* Flair, base de départ : les 81 titres notés du profil v1.1 (9 décembre 2026) et 3 titres repris de Bobine.
   Traits notés de 0 à 3 par Claude à l'aveugle (sans connaître les notes), pour que tes titres et les titres proposés soient décrits de la même façon. Ordre : eni ruse emp com ado act sat proc lent tot ryt real fin
   (voir Flair.engine.TRAITS). Les titres ajoutés ou modifiés dans l'appli sont enregistrés à part et priment sur cette base. */
(function () {
  'use strict';
  var F = window.Flair = window.Flair || {};
  var ORDER = ['eni', 'ruse', 'emp', 'com', 'ado', 'act', 'sat', 'proc', 'lent', 'tot', 'ryt', 'real', 'fin'];
  // [id, titre, original, annee, type, pays, note/10 (0 = aucune), étoiles 1-4, statut v|a|w, traits, genres, mots-clés, plateformes, saisons, raisons]
  var R = [
    ['dark-2017', 'Dark', 'Dark', 2017, 's', 'Allemagne', 10, 4, 'v', '3100200010103', 'science-fiction|mystère', 'voyage dans le temps|boucle temporelle|famille|disparition', 'Netflix', 3, ''],
    ['bodies-2023', 'Bodies', 'Bodies', 2023, 's', 'Royaume-Uni', 10, 4, 'v', '3000000000103', 'science-fiction|policier', 'voyage dans le temps|enquête|meurtre|complot', 'Netflix', 1, ''],
    ['das-signal-2024', 'The Signal', 'Das Signal', 2024, 's', 'Allemagne', 10, 4, 'v', '2000010010103', 'science-fiction|mystère|drame', 'disparition|espace|famille|complot', 'Netflix', 1, ''],
    ['manifest-2018', 'Manifest', 'Manifest', 2018, 's', 'États-Unis', 10, 4, 'v', '3000000020103', 'mystère|surnaturel|drame', 'avion|disparition|complot|famille', 'Netflix', 4, ''],
    ['3-body-problem-2024', '3 Body Problem', '3 Body Problem', 2024, 's', 'États-Unis', 10, 4, 'v', '3200010010100', 'science-fiction|mystère', 'extraterrestres|science|complot|jeu', 'Netflix', 1, ''],
    ['alice-in-borderland-2020', 'Alice in Borderland', 'Imawa no Kuni no Alice', 2020, 's', 'Japon', 10, 4, 'v', '3100020000302', 'survie|science-fiction|mystère', 'jeu mortel|survie|monde parallèle', 'Netflix', 3, ''],
    ['supacell-2024', 'Supacell', 'Supacell', 2024, 's', 'Royaume-Uni', 10, 4, 'v', '1000221000000', 'super-héros|drame', 'pouvoirs|londres|futur', 'Netflix', 1, ''],
    ['predestination-2014', 'Prédestination', 'Predestination', 2014, 'f', 'Australie', 10, 4, 'v', '3100000000003', 'science-fiction|thriller', 'voyage dans le temps|paradoxe|identité', '', 0, ''],
    ['inception-2010', 'Inception', 'Inception', 2010, 'f', 'États-Unis', 10, 4, 'v', '3200020000003', 'science-fiction|thriller', 'rêves|braquage|esprit', '', 0, ''],
    ['behind-her-eyes-2021', 'Mon amie Adèle', 'Behind Her Eyes', 2021, 's', 'Royaume-Uni', 10, 4, 'v', '2120100000013', 'thriller psychologique|surnaturel', 'manipulation|couple|obsession|secret', 'Netflix', 1, ''],
    ['el-refugio-atomico-2025', 'El Refugio Atómico', 'El refugio atómico', 2025, 's', 'Espagne', 10, 4, 'v', '2100001001102', 'thriller|huis clos', 'bunker|milliardaires|secret|manipulation', 'Netflix', 1, ''],
    ['the-queens-gambit-2020', 'Le Jeu de la dame', "The Queen's Gambit", 2020, 's', 'États-Unis', 10, 4, 'v', '2300000000003', 'drame', 'échecs|génie|ascension', 'Netflix', 1, ''],
    ['baby-reindeer-2024', 'Mon petit renne', 'Baby Reindeer', 2024, 's', 'Royaume-Uni', 10, 4, 'v', '0030000000003', 'drame|thriller psychologique', 'harceleur|obsession|histoire vraie', 'Netflix', 1, ''],
    ['you-2018', 'You', 'You', 2018, 's', 'États-Unis', 10, 4, 'v', '1230002010103', 'thriller psychologique', 'harceleur|obsession|narrateur|manipulation', 'Netflix', 5, ''],
    ['the-watcher-2022', 'The Watcher', 'The Watcher', 2022, 's', 'États-Unis', 10, 4, 'v', '2030000010000', 'thriller|horreur', 'maison|voisin|harceleur|histoire vraie', 'Netflix', 1, ''],
    ['carrie-2026', 'Carrie', 'Carrie', 2026, 's', 'États-Unis', 10, 4, 'v', '1010301000002', 'horreur|surnaturel', 'adolescence|pouvoirs|lycée|harcèlement', 'Prime Video', 1, ''],
    ['intouchables-2011', 'Intouchables', 'Intouchables', 2011, 'f', 'France', 10, 4, 'v', '0003001000003', 'comédie dramatique', 'amitié|duo improbable|histoire vraie', '', 0, ''],
    ['le-diner-de-cons-1998', 'Le Dîner de cons', 'Le Dîner de cons', 1998, 'f', 'France', 10, 4, 'v', '0102002000003', 'comédie', 'huis clos|duo improbable|quiproquo', '', 0, ''],
    ['durante-la-tormenta-2018', 'Mirage', 'Durante la tormenta', 2018, 'f', 'Espagne', 9, 4, 'v', '3010000000113', 'science-fiction|thriller', 'voyage dans le temps|orage|disparition', 'Netflix', 0, ''],
    ['the-body-2026', 'The Body', 'The Body', 2026, 's', 'États-Unis', 8, 4, 'v', '2010300000101', 'horreur|thriller psychologique|surnaturel', 'adolescence|lycée|pouvoirs', 'Netflix', 1, ''],
    ['liebes-kind-2023', 'Chère petite', 'Liebes Kind', 2023, 's', 'Allemagne', 8, 4, 'v', '3020000000113', 'thriller psychologique|policier', 'séquestration|enlèvement|enquête', 'Netflix', 1, ''],
    ['fool-me-once-2024', 'Double piège', 'Fool Me Once', 2024, 's', 'Royaume-Uni', 8, 4, 'v', '3000000010233', 'thriller|mystère', 'harlan coben|meurtre|secret', 'Netflix', 1, ''],
    ['clickbait-2021', 'Clickbait', 'Clickbait', 2021, 's', 'Australie', 8, 4, 'v', '3110001001223', 'thriller|mystère', 'disparition|réseaux sociaux|enquête', 'Netflix', 1, ''],
    ['shutter-island-2010', 'Shutter Island', 'Shutter Island', 2010, 'f', 'États-Unis', 8, 4, 'v', '3110000000023', 'thriller psychologique|mystère', 'asile|enquête|île', '', 0, ''],
    ['the-hangover-2009', 'Very Bad Trip', 'The Hangover', 2009, 'f', 'États-Unis', 8, 4, 'v', '2002000000103', 'comédie', 'amitié|las vegas|enquête|bande', '', 0, ''],
    ['from-2022', 'From', 'From', 2022, 's', 'États-Unis', 0, 4, 'v', '3020000020100', 'horreur|mystère|surnaturel', 'piège|ville|monstres|survie', 'Prime Video', 3, ''],
    ['silo-2023', 'Silo', 'Silo', 2023, 's', 'États-Unis', 0, 4, 'v', '3010001010100', 'science-fiction|post-apocalyptique|mystère', 'société fermée|complot|enquête', 'Apple TV+', 2, ''],
    ['yellowjackets-2021', 'Yellowjackets', 'Yellowjackets', 2021, 's', 'États-Unis', 0, 4, 'v', '3010310020101', 'drame|survie|horreur', 'adolescence|survie|crash|secte', 'Paramount+', 3, ''],
    ['squid-game-2021', 'Squid Game', 'Ojingeo Geim', 2021, 's', 'Corée du Sud', 0, 4, 'v', '2100013000203', 'survie|thriller', 'jeu mortel|dette|survie', 'Netflix', 3, ''],
    ['money-heist-2017', 'La Casa de Papel', 'La casa de papel', 2017, 's', 'Espagne', 0, 4, 'v', '1300020021203', 'thriller|braquage', 'braquage|cerveau|plan', 'Netflix', 5, ''],
    ['mobland-2025', 'MobLand', 'MobLand', 2025, 's', 'Royaume-Uni', 0, 4, 'v', '0200021000000', 'policier|drame', 'mafia|famille|stratège', 'Paramount+', 1, ''],
    ['sherlock-2010', 'Sherlock', 'Sherlock', 2010, 's', 'Royaume-Uni', 0, 4, 'v', '3301000100202', 'policier|mystère', 'détective|génie|enquête', '', 4, ''],
    ['the-mentalist-2008', 'Mentalist', 'The Mentalist', 2008, 's', 'États-Unis', 0, 4, 'v', '1301000312103', 'policier', 'mentaliste|manipulation|enquête|tueur en série', '', 7, ''],
    ['the-big-bang-theory-2007', 'The Big Bang Theory', 'The Big Bang Theory', 2007, 's', 'États-Unis', 0, 4, 'v', '0003000010003', 'comédie', 'amitié|génie|sitcom', '', 12, ''],
    ['young-sheldon-2017', 'Young Sheldon', 'Young Sheldon', 2017, 's', 'États-Unis', 0, 4, 'v', '0003000000003', 'comédie', 'famille|génie|enfance|sitcom', '', 7, ''],
    ['modern-family-2009', 'Modern Family', 'Modern Family', 2009, 's', 'États-Unis', 0, 4, 'v', '0003000000003', 'comédie', 'famille|sitcom', 'Disney+', 11, ''],
    ['how-i-met-your-mother-2005', 'How I Met Your Mother', 'How I Met Your Mother', 2005, 's', 'États-Unis', 0, 4, 'v', '1003000010003', 'comédie', 'amitié|new york|sitcom', 'Disney+', 9, ''],
    ['the-da-vinci-code-2006', 'Da Vinci Code', 'The Da Vinci Code', 2006, 'f', 'États-Unis', 0, 4, 'v', '3200020000103', 'thriller|mystère', 'énigme|codes|complot|religion', '', 0, ''],
    ['now-you-see-me-2013', 'Insaisissables', 'Now You See Me', 2013, 'f', 'États-Unis', 0, 4, 'v', '2301010000103', 'thriller|braquage', 'magiciens|braquage|illusion', '', 0, ''],
    ['now-you-see-me-now-you-dont-2025', 'Insaisissables 3', "Now You See Me: Now You Don't", 2025, 'f', 'États-Unis', 0, 4, 'v', '1301010000102', 'thriller|braquage', 'magiciens|braquage|illusion', '', 0, ''],
    ['the-hangover-part-ii-2011', 'Very Bad Trip 2', 'The Hangover Part II', 2011, 'f', 'États-Unis', 0, 4, 'v', '2002000000103', 'comédie', 'amitié|bangkok|enquête|bande', '', 0, ''],
    ['tag-2018', 'Tag', 'Tag', 2018, 'f', 'États-Unis', 0, 4, 'v', '0103010000003', 'comédie', 'amitié|jeu|histoire vraie', '', 0, ''],
    ['the-wolf-of-wall-street-2013', 'Le Loup de Wall Street', 'The Wolf of Wall Street', 2013, 'f', 'États-Unis', 0, 4, 'v', '0201003010003', 'biopic|comédie', 'arnaque|bourse|ascension|histoire vraie', '', 0, ''],
    ['harry-potter-1-2001', "Harry Potter à l'école des sorciers", "Harry Potter and the Philosopher's Stone", 2001, 'f', 'Royaume-Uni', 0, 4, 'v', '1001310000002', 'fantastique|aventure', 'magie|école|enfance', '', 0, ''],
    ['harry-potter-2-2002', 'Harry Potter et la Chambre des secrets', 'Harry Potter and the Chamber of Secrets', 2002, 'f', 'Royaume-Uni', 0, 4, 'v', '2001310000002', 'fantastique|aventure', 'magie|école|mystère', '', 0, ''],
    ['harry-potter-8-2011', 'Harry Potter et les Reliques de la mort 2', 'Harry Potter and the Deathly Hallows: Part 2', 2011, 'f', 'Royaume-Uni', 0, 4, 'v', '0000230000003', 'fantastique|aventure', 'magie|bataille|fin de saga', '', 0, ''],
    ['get-out-2017', 'Get Out', 'Get Out', 2017, 'f', 'États-Unis', 7, 3, 'v', '2130003000003', 'horreur|thriller', 'belle-famille|manipulation|satire', '', 0, ''],
    ['gone-girl-2014', 'Gone Girl', 'Gone Girl', 2014, 'f', 'États-Unis', 7, 3, 'v', '2330002000033', 'thriller psychologique', 'disparition|couple|manipulation', '', 0, ''],
    ['paradise-2025', 'Paradise', 'Paradise', 2025, 's', 'États-Unis', 7, 3, 'v', '3100001003200', 'thriller|science-fiction|huis clos', 'président|bunker|complot|enquête', 'Disney+', 1, ''],
    ['fringe-2008', 'Fringe', 'Fringe', 2008, 's', 'États-Unis', 7, 3, 'a', '3100010211203', 'science-fiction|mystère', 'fbi|phénomènes|mondes parallèles', '', 5, 'pas assez rythmée'],
    ['the-rain-2018', 'The Rain', 'The Rain', 2018, 's', 'Danemark', 6, 3, 'v', '2000210010003', 'science-fiction|post-apocalyptique', 'virus|survie|adolescence', 'Netflix', 3, ''],
    ['the-prestige-2006', 'Le Prestige', 'The Prestige', 2006, 'f', 'Royaume-Uni', 0, 3, 'v', '3300000000113', 'thriller|mystère', 'magiciens|rivalité|illusion', '', 0, ''],
    ['searching-2018', 'Searching', 'Searching', 2018, 'f', 'États-Unis', 0, 3, 'v', '3110000000123', 'thriller|mystère', 'disparition|écrans|enquête', '', 0, ''],
    ['suits-2011', 'Suits', 'Suits', 2011, 's', 'États-Unis', 0, 3, 'v', '0301000110003', 'drame|juridique', 'avocats|génie|imposture', 'Netflix', 9, ''],
    ['the-blacklist-2013', 'Blacklist', 'The Blacklist', 2013, 's', 'États-Unis', 0, 3, 'v', '2300020220103', 'policier|thriller', 'criminel|fbi|manipulation', 'Netflix', 10, ''],
    ['person-of-interest-2011', 'Person of Interest', 'Person of Interest', 2011, 's', 'États-Unis', 0, 3, 'v', '1200020201203', 'policier|science-fiction', 'surveillance|intelligence artificielle', '', 5, ''],
    ['mindhunter-2017', 'Mindhunter', 'Mindhunter', 2017, 's', 'États-Unis', 0, 3, 'v', '1220000020000', 'policier|drame', 'tueur en série|fbi|histoire vraie', 'Netflix', 2, ''],
    ['the-good-place-2016', 'The Good Place', 'The Good Place', 2016, 's', 'États-Unis', 0, 3, 'v', '3102002003303', 'comédie', 'au-delà|philosophie|retournement', 'Netflix', 4, ''],
    ['friends-1994', 'Friends', 'Friends', 1994, 's', 'États-Unis', 0, 3, 'v', '0003000000003', 'comédie', 'amitié|new york|sitcom', '', 10, ''],
    ['ted-2012', 'Ted', 'Ted', 2012, 'f', 'États-Unis', 0, 3, 'v', '0002001000003', 'comédie', 'ours en peluche|amitié', '', 0, ''],
    ['bad-boys-ii-2003', 'Bad Boys II', 'Bad Boys II', 2003, 'f', 'États-Unis', 0, 3, 'v', '0002031000003', 'action|comédie', 'flics|duo|explosions', '', 0, ''],
    ['meet-the-fockers-2004', 'Mon beau-père, mes parents et moi', 'Meet the Fockers', 2004, 'f', 'États-Unis', 0, 3, 'v', '0003001000003', 'comédie', 'belle-famille|famille', '', 0, ''],
    ['severance-2022', 'Severance', 'Severance', 2022, 's', 'États-Unis', 0, 2, 'v', '3120003020100', 'science-fiction|thriller psychologique|mystère', 'entreprise|mémoire|complot', 'Apple TV+', 2, 'trop long'],
    ['dark-matter-2024', 'Dark Matter', 'Dark Matter', 2024, 's', 'États-Unis', 5, 2, 'a', '2110000000103', 'science-fiction', 'mondes parallèles|identité', 'Apple TV+', 1, 'trop long'],
    ['titanic-1997', 'Titanic', 'Titanic', 1997, 'f', 'États-Unis', 5, 2, 'v', '0000010010003', 'romance|drame', 'naufrage|romance|spectacle', '', 0, ''],
    ['stranger-things-2016', 'Stranger Things', 'Stranger Things', 2016, 's', 'États-Unis', 0, 2, 'v', '2000320011003', 'science-fiction|horreur', 'adolescence|monstres|années 80', 'Netflix', 5, ''],
    ['dahmer-2022', 'Dahmer', 'Dahmer – Monster: The Jeffrey Dahmer Story', 2022, 's', 'États-Unis', 0, 2, 'v', '0020000010003', 'policier|drame', 'tueur en série|histoire vraie', 'Netflix', 1, ''],
    ['parasite-2019', 'Parasite', 'Gisaengchung', 2019, 'f', 'Corée du Sud', 0, 2, 'v', '0210003000003', 'thriller|drame', 'classes sociales|infiltration|satire', '', 0, ''],
    ['how-to-make-a-killing-2026', 'How to Make a Killing', 'How to Make a Killing', 2026, 'f', 'États-Unis', 0, 2, 'v', '0100002000003', 'comédie noire|thriller', 'héritage|meurtre|satire', '', 0, ''],
    ['avatar-2009', 'Avatar', 'Avatar', 2009, 'f', 'États-Unis', 0, 2, 'v', '0000030000003', 'science-fiction|action', 'planète|spectacle|guerre', 'Disney+', 0, ''],
    ['pirates-3-2007', "Pirates des Caraïbes : Jusqu'au bout du monde", "Pirates of the Caribbean: At World's End", 2007, 'f', 'États-Unis', 0, 2, 'v', '0101030010002', 'aventure|action', 'pirates|spectacle', 'Disney+', 0, ''],
    ['fast-and-furious-2009', 'Fast & Furious', 'Fast & Furious', 2009, 'f', 'États-Unis', 0, 2, 'v', '0000030000003', 'action', 'voitures|course-poursuite', '', 0, ''],
    ['the-fate-of-the-furious-2017', 'Fast & Furious 8', 'The Fate of the Furious', 2017, 'f', 'États-Unis', 0, 2, 'v', '0100030000003', 'action', 'voitures|course-poursuite', '', 0, ''],
    ['tokyo-drift-2006', 'Fast & Furious : Tokyo Drift', 'The Fast and the Furious: Tokyo Drift', 2006, 'f', 'États-Unis', 0, 2, 'v', '0000030000003', 'action', 'voitures|course', '', 0, ''],
    ['2-fast-2-furious-2003', '2 Fast 2 Furious', '2 Fast 2 Furious', 2003, 'f', 'États-Unis', 0, 2, 'v', '0001030000003', 'action', 'voitures|course-poursuite', '', 0, ''],
    ['ted-2-2015', 'Ted 2', 'Ted 2', 2015, 'f', 'États-Unis', 0, 2, 'v', '0002001000003', 'comédie', 'ours en peluche|procès', '', 0, ''],
    ['ted-serie-2024', 'ted (série)', 'ted', 2024, 's', 'États-Unis', 0, 2, 'v', '0002001000001', 'comédie', 'ours en peluche|famille', '', 1, ''],
    ['fight-club-1999', 'Fight Club', 'Fight Club', 1999, 'f', 'États-Unis', 2, 1, 'v', '1120013000003', 'drame|thriller psychologique', 'consumérisme|identité|satire', '', 0, ''],
    ['the-matrix-1999', 'Matrix', 'The Matrix', 1999, 'f', 'États-Unis', 2, 1, 'v', '2100030000002', 'science-fiction|action', 'réalité simulée|élu|combats', '', 0, ''],
    ['fast-five-2011', 'Fast & Furious 5', 'Fast Five', 2011, 'f', 'États-Unis', 0, 1, 'v', '0201030000003', 'action', 'braquage|voitures|muscles', '', 0, ''],
    ['the-dictator-2012', 'The Dictator', 'The Dictator', 2012, 'f', 'États-Unis', 0, 1, 'v', '0001003000003', 'comédie', 'dictateur|satire', '', 0, ''],
    ['the-institute-2025', "L'Institut", 'The Institute', 2025, 's', 'États-Unis', 0, 0, 'v', '2010300000101', 'science-fiction|thriller', 'enfants|pouvoirs|stephen king', '', 1, ''],
    ['wayward-2025', 'Wayward', 'Wayward', 2025, 's', 'Canada', 0, 0, 'w', '3130200000103', 'thriller psychologique|mystère', 'adolescence|internat|emprise|secte', 'Netflix', 1, ''],
    ['missing-2014', 'The Missing', 'The Missing', 2014, 's', 'Royaume-Uni', 0, 0, 'w', '3020000020122', 'drame|thriller|mystère', 'disparition|enfant|enquête', 'Prime Video', 2, '']
  ];
  var STATUT = { v: 'vu', a: 'abandon', w: 'a_voir' };
  var T0 = Date.UTC(2026, 11, 9);
  F.SEED = R.map(function (r, i) {
    var t = {};
    ORDER.forEach(function (k, j) { t[k] = +r[9].charAt(j) || 0; });
    var o = {
      id: r[0], titre: r[1], original: r[2], annee: r[3], type: r[4] === 's' ? 'serie' : 'film', pays: r[5],
      note: r[6] || null, etoiles: r[7] || null, statut: STATUT[r[8]], t: t,
      genres: r[10] ? r[10].split('|') : [], tags: r[11] ? r[11].split('|') : [], plateformes: r[12] ? r[12].split('|') : [],
      saisons: r[13] || null, raisons: r[14] ? r[14].split('|') : [], notoriete: 3, source: 'seed', ajoute: T0 - i, maj: T0 - i
    };
    if (o.type === 'film') o.duree = null;
    return o;
  });

  /* Texte du profil passé à Claude pour proposer et étiqueter des titres. */
  F.PROFILE_TEXT = [
    "Aubin vit en France et regarde sur plusieurs plateformes (Netflix, Prime Video, Disney+, Apple TV+, Canal+, Paramount+, HBO Max).",
    "Il ne choisit pas un genre mais une mécanique : une question qui l'obsède, un personnage qui gagne par la ruse, ou une emprise qui se resserre sur une vie ordinaire.",
    "Il rejette le grand spectacle d'action et la satire ironique presque à coup sûr.",
    "Entre bien et exceptionnel, le rythme tranche : il faut une réponse ou un retournement à chaque épisode. Une bonne idée qui traîne tombe à 7 ou moins (Severance, Dark Matter : « trop long »).",
    "Les enquêtes réalistes à retournement plafonnent à 8. Les 10 vont aux obsessions vues de l'intérieur (You, Mon petit renne) et aux énigmes qui avancent vite (Dark, Bodies, Alice in Borderland).",
    "Deuxième case : la comédie chaleureuse sans cynisme (Intouchables, Le Dîner de cons, Modern Family, Very Bad Trip).",
    "Veine secondaire : adolescentes, hystérie collective, surnaturel ambigu (Yellowjackets, Carrie, The Body).",
    "Les séries à une affaire par épisode plafonnent à « bien ». L'emprise marche en série, pas en film. La note des critiques ne prédit rien chez lui."
  ].join(' ');
})();
