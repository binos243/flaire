# Modèles d'e-mail à coller dans Supabase (lot 2)

Où : Supabase → projet **flair** → **Authentication** → **Emails** (ou « Email Templates »). Copier chaque sujet et chaque corps tel quel. Les mots entre `{{ }}` sont remplis par Supabase : ne pas les changer.

Avant : **Authentication → URL Configuration → Redirect URLs** : ajouter `https://binos243.github.io/flaire/preview/**` (sinon le lien ramène au site en ligne).

## 1. « Change Email Address » (garder ses résultats par e-mail)

Sujet :

```
Confirme ton adresse pour garder tes résultats Flair
```

Corps :

```html
<h2>Garde tes résultats Flair</h2>
<p>Touche ce bouton pour confirmer ton adresse. Tes coups de cœur et tes recommandations seront gardés.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email_change">Confirmer mon adresse</a></p>
<p>Ou entre ce code dans Flair : <strong>{{ .Token }}</strong></p>
<p>Ce n'est pas toi ? Ignore ce message.</p>
```

## 2. « Magic Link » (se reconnecter quand l'adresse est déjà connue)

Sujet :

```
Ton lien pour retrouver Flair
```

Corps :

```html
<h2>Retrouve ton compte Flair</h2>
<p>Touche ce bouton pour te connecter.</p>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Me connecter</a></p>
<p>Ou entre ce code dans Flair : <strong>{{ .Token }}</strong></p>
<p>Ce n'est pas toi ? Ignore ce message.</p>
```

## 3. Réglages conseillés au même endroit

- **Durée de validité du code** (Email OTP Expiration) : 900 secondes (15 minutes) au lieu d'une heure.
- **Envoi d'e-mails (SMTP)** : tant qu'aucun service d'envoi (Brevo ou Resend) n'est branché, Supabase n'écrit qu'aux membres de l'équipe du projet. Les autres personnes voient « L'envoi d'e-mails n'est pas encore ouvert. Tes résultats restent gardés sur ce téléphone. »

Note technique : l'appli ajoute toujours `?lien=1` à l'adresse de retour, d'où le `&` devant `token_hash` dans les deux modèles.
