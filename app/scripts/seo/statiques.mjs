// Deux pages d'information, sans carte ni bouton : « Comment ça marche » et « Mentions légales ».
// Les champs « À compléter » sont à remplir par l'éditeur : rien n'est inventé ici.
const A = (champ) => `<strong class="todo">[À compléter : ${champ}]</strong>`;

export const PAGES_STATIQUES = [
  {
    slug: 'comment-ca-marche',
    h1: 'Comment ça marche',
    meta: 'En 4 étapes : tu notes quelques titres, Seriiz prédit ta note, explique pourquoi et dit où voir chaque titre.',
    intro:
      'Seriiz te dit si un film ou une série va te plaire avant que tu le regardes. Voici comment, en 4 étapes.',
    corps: `<ol class="etapes">
<li><h2>1. Tu notes quelques titres</h2><p>Tu choisis des films et des séries que tu connais et tu les notes. Quelques-uns suffisent pour démarrer.</p></li>
<li><h2>2. Seriiz prédit ta note</h2><p>Pour un titre que tu n'as pas vu, Seriiz te donne la note que tu lui donnerais, en « X fois sur 10 ».</p></li>
<li><h2>3. Seriiz explique pourquoi</h2><p>Chaque prédiction vient avec une raison simple, tirée de ce que tu as déjà aimé ou non.</p></li>
<li><h2>4. Tu vois où le regarder</h2><p>Seriiz indique où voir chaque titre, sur toutes les plateformes, sans te limiter à une seule.</p></li>
</ol>
<h2>Tes données, tu gardes la main</h2>
<p>Tes notes servent à te conseiller, toi. Tu peux les modifier ou les retirer quand tu veux.</p>`,
  },
  {
    slug: 'mentions-legales',
    h1: 'Mentions légales',
    meta: 'Éditeur, hébergement et sources des données de Seriiz : les informations légales du site.',
    intro:
      "Les informations ci-dessous sont à compléter par l'éditeur du site avant la mise en ligne définitive.",
    corps: `<h2>Éditeur du site</h2>
<p>Nom de l'éditeur : ${A("nom de l'éditeur")}</p>
<p>Adresse : ${A('adresse postale')}</p>
<p>Contact : ${A('adresse e-mail de contact')}</p>
<p>Directeur de publication : ${A('nom du directeur de publication')}</p>
<h2>Hébergement</h2>
<p>Le site est hébergé par GitHub Pages (GitHub, Inc.). Les données des comptes sont stockées chez Supabase.</p>
<p>Hébergeur, coordonnées complètes : ${A("coordonnées de l'hébergeur")}</p>
<h2>Sources des données</h2>
<p>Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB. Les affiches et les informations sur les titres viennent de TMDB.</p>
<p>Les disponibilités sur les plateformes viennent de JustWatch.</p>`,
  },
];
