// Les 14 pages : textes du document lot5-parcours-textes.md, sélection calculée.

import { note, plateforme, pourquoi, pourquoiSeul } from './pourquoi.mjs';
import { commeX, enCouple, sansPriseDeTete, seriesBouclees } from './selection.mjs';

const SERIES = [
  ['black-mirror', 'Black Mirror', 'tv:42009'],
  ['mr-robot', 'Mr. Robot', 'tv:62560'],
  ['hannibal', 'Hannibal', 'tv:40008'],
  ['slow-horses', 'Slow Horses', 'tv:95480'],
  ['the-boys', 'The Boys', 'tv:76479'],
  ['the-leftovers', 'The Leftovers', 'tv:54344'],
  ['the-night-manager', 'The Night Manager', 'tv:61859'],
  ['adolescence', 'Adolescence', 'tv:249042'],
];
const FILMS = [
  ['seven', 'Seven', 'movie:807', 'Films comme Seven : 8 thrillers à voir ensuite'],
  ['interstellar', 'Interstellar', 'movie:157336'],
  ['dune', 'Dune', 'movie:438631'],
];

function parCle(catalogue, cle) {
  const x = catalogue.find((v) => v.cle === cle);
  if (!x) throw new Error(`titre absent du catalogue : ${cle}`);
  return x;
}

function carte(v, texte) {
  return {
    cle: v.cle,
    titre: v.titre,
    annee: v.annee,
    type: v.type === 'serie' ? 'Série' : 'Film',
    poster: v.poster,
    plateformes: v.plateformes || [],
    vote: note(v),
    pourquoi: texte,
  };
}

function pageComme(catalogue, [slug, nom, cle, h1], serie) {
  const x = parCle(catalogue, cle);
  const sel = commeX(catalogue, x, serie ? 'serie' : 'film');
  const cartes = sel.map((v) => carte(v, pourquoi(x, v)));
  const n1 = cartes[0];
  return {
    slug: `${serie ? 'series' : 'films'}-comme-${slug}`,
    vedette: x,
    h1: h1 || `${serie ? 'Séries' : 'Films'} comme ${nom} : 8 à voir ensuite`,
    meta: serie
      ? `Tu as aimé ${nom} ? Voici 8 séries qui lui ressemblent, avec la raison pour chacune et où les regarder.`
      : `Tu as aimé ${nom} ? Voici 8 films qui lui ressemblent, avec la raison pour chacun et où les voir.`,
    intro: serie
      ? `Tu as fini ${nom} et tu veux la même sensation. Chaque série ci-dessous est choisie parce qu'elle lui ressemble vraiment, et on te dit pourquoi.`
      : `${nom} t'a laissé sur ta faim. Voici des films qui jouent dans la même cour, avec la raison de chaque choix.`,
    cartes,
    faq: [
      [
        serie
          ? `Quelle série ressemble le plus à ${nom} ?`
          : `Quel film ressemble le plus à ${nom} ?`,
        `${n1.titre}, car ${n1.pourquoi.charAt(0).toLowerCase()}${n1.pourquoi.slice(1)}`,
      ],
      serie
        ? [
            'Où regarder ces séries ?',
            'Chaque carte indique la plateforme. Flair te dit où voir chaque titre, toutes plateformes confondues.',
          ]
        : [
            'Ces films sont-ils récents ?',
            "Chaque carte donne l'année. Flair privilégie les titres que tu peux voir maintenant.",
          ],
    ],
  };
}

function pageTheme(slug, h1, meta, intro, sel, faq) {
  const cartes = sel.map((v) => carte(v, pourquoiSeul(v)));
  return { slug, vedette: sel[0], h1, meta, intro, cartes, faq: faq(sel[0], cartes[0]) };
}

export function construirePages(catalogue) {
  const pages = [
    ...SERIES.map((d) => pageComme(catalogue, d, true)),
    ...FILMS.map((d) => pageComme(catalogue, d, false)),
  ];
  pages.push(
    pageTheme(
      'quoi-regarder-en-couple',
      'Quoi regarder en couple : 8 idées qui plaisent à deux',
      'Une soirée à deux sans dispute sur le choix : 8 films et séries bien notés, avec la raison de chaque idée et où les voir.',
      "Choisir à deux, c'est long. Voici 8 titres bien notés, sans horreur, qui marchent pour la plupart des couples.",
      enCouple(catalogue),
      (v) => [
        [
          'Quel film regarder en couple ce soir ?',
          `${v.titre}, noté ${note(v)}/10 par le public${plateforme(v) ? `, sur ${plateforme(v)}` : ''}.`,
        ],
        [
          "Comment choisir quand on n'aime pas les mêmes choses ?",
          "Dans Flair, chacun note quelques titres et l'appli propose ce qui plaît aux deux (fonction Ensemble).",
        ],
      ],
    ),
    pageTheme(
      'series-courtes-histoire-bouclee',
      'Séries qui se finissent vraiment : 8 histoires bouclées',
      'Des séries qui se terminent vraiment, sans attendre dix saisons : 8 histoires bouclées, avec la raison et la plateforme.',
      "Tu veux une fin, pas un cliffhanger. Voici des séries dont l'histoire est bouclée, au rythme sans longueurs.",
      seriesBouclees(catalogue),
      (v, c) => [
        [
          'Quelle série courte regarder en priorité ?',
          `${v.titre}, car ${c.pourquoi.charAt(0).toLowerCase()}${c.pourquoi.slice(1)} (une histoire bouclée).`,
        ],
        [
          'Comment savoir si une série a une vraie fin ?',
          'Flair le repère dans chaque fiche : le détail « histoire bouclée » est affiché.',
        ],
      ],
    ),
    pageTheme(
      'quoi-regarder-ce-soir-sans-prise-de-tete',
      'Quoi regarder ce soir sans prise de tête : 8 valeurs sûres',
      'Pas envie de réfléchir ? 8 valeurs sûres bien notées, qui se regardent facilement, avec la plateforme pour chacune.',
      "Ce soir, tu veux être sûr de ton choix. Voici 8 titres légers et bien notés où tu as peu de chances d'être déçu.",
      sansPriseDeTete(catalogue),
      () => [
        [
          "Qu'est-ce qu'une valeur sûre ?",
          "Un titre où tu as au plus 1 chance sur 10 d'être déçu, d'après tes notes.",
        ],
        [
          'Ces valeurs sûres sont-elles faites pour moi ?',
          'Ici, elles sont choisies pour tout le monde. Dans Flair, elles sont calculées pour toi après quelques notes.',
        ],
      ],
    ),
  );
  return pages;
}
