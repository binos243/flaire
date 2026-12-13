# Mise en ligne de Seriiz sur Cloudflare (à donner à Claude dans Chrome)

But : héberger le site sur Cloudflare Pages, sans nom de domaine (adresse gratuite `seriiz.pages.dev`).
Ne jamais afficher ni copier de mot de passe ou de clé secrète dans le chat.

## Partie 1 : Cloudflare Pages
1. Va sur https://dash.cloudflare.com . Si Aubin n'a pas de compte, il le crée lui-même (e-mail + mot de passe), puis tu continues.
2. Menu « Workers & Pages » → « Créer » → onglet « Pages » → « Se connecter à Git ».
3. Autorise GitHub, choisis le dépôt `binos243/flaire` uniquement.
4. Réglages de build :
   - Nom du projet : `seriiz` (si pris, prends `seriiz-app` et préviens Aubin)
   - Branche de production : `main`
   - Dossier racine (Root directory) : `app`
   - Commande de build : `npm ci && npm run build`
   - Dossier de sortie : `dist`
   - Variable d'environnement : `NODE_VERSION` = `20`
5. Enregistrer et déployer. Attendre « Réussi ».
6. Ouvrir `https://seriiz.pages.dev/` : l'accueil doit s'afficher. Ouvrir aussi `/admin/` : la page de connexion admin doit s'afficher.

## Partie 2 : Supabase (https://supabase.com/dashboard, projet `asiqgjhrxjzstkvlntsq`)
1. Authentication → URL Configuration.
2. Site URL : `https://seriiz.pages.dev`
3. Redirect URLs : ajouter `https://seriiz.pages.dev/**` (garder les anciennes 2 semaines).
4. Enregistrer.

## Partie 3 : vérifier
- Créer un compte test avec une adresse en `@example.com`, faire le questionnaire, voir les recommandations.
- Dire à Aubin : « c'est en ligne » avec l'adresse, et ce qui a échoué s'il y a un blocage.

Si le nom `seriiz` n'est pas disponible, donner à Claude Code le nom choisi : il l'ajoutera aux adresses autorisées du serveur.
