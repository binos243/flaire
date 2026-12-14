// Trois pages d'information, sans carte ni bouton : « Comment ça marche », « Mentions légales » et « Confidentialité ».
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
<p>Le site est hébergé par Cloudflare Pages (Cloudflare, Inc., 101 Townsend Street, San Francisco, CA 94107, États-Unis). Les données des comptes sont stockées chez Supabase.</p>
<h2>Sources des données</h2>
<p>Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB. Les affiches et les informations sur les titres viennent de TMDB.</p>
<p>Les disponibilités sur les plateformes viennent de JustWatch.</p>`,
  },
  {
    slug: 'confidentialite',
    h1: 'Confidentialité',
    meta: 'Quelles données Seriiz garde, combien de temps, et comment tout supprimer en un geste.',
    intro:
      'Seriiz garde le strict nécessaire pour te conseiller. Voici quoi, pourquoi, combien de temps, et comment tout effacer.',
    corps: `<h2>Ce qu'on garde</h2>
<p>Ton adresse e-mail, uniquement pour garder ton compte et te renvoyer un code de connexion. Tes notes, tes envies et tes réglages, pour te prédire des notes. Rien d'autre n'est demandé : pas de mot de passe, pas de numéro de téléphone.</p>
<p>Tu peux commencer sans compte : tes choix restent alors sur ton téléphone, rattachés à un compte anonyme.</p>
<h2>Ce qu'on ne fait pas</h2>
<p>Ton adresse e-mail n'est ni vendue ni donnée à une régie publicitaire. Aucune publicité n'est affichée aujourd'hui.</p>
<h2>Combien de temps</h2>
<p>Tes données sont gardées tant que ton compte existe. Compte inactif : ${A("durée de conservation d'un compte inactif")}</p>
<h2>Tout supprimer</h2>
<p>Dans l'appli, ouvre Profil puis « Supprimer mon compte ». Ton e-mail, tes notes et ton profil sont alors effacés. Tu peux aussi écrire à ${A('adresse e-mail de contact')}.</p>
<h2>Prestataires</h2>
<p>Les comptes et les notes sont stockés chez Supabase. Le site est hébergé par Cloudflare Pages. Les affiches et les informations sur les titres viennent de TMDB.</p>`,
  },
];
