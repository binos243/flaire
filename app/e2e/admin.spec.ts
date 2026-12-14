import { expect, type Page, test } from '@playwright/test';

const SUPA = 'https://asiqgjhrxjzstkvlntsq.supabase.co';
const OUT = 'e2e/captures';
const UID = '11111111-2222-4333-8444-555555555555';

test.use({ deviceScaleFactor: 2 });

const ind = (v: number | null, n: number, unite: string, fiable = true) => ({
  v,
  n,
  unite,
  fiable,
});
const indispo = (unite: string, phrase: string) => ({
  v: null,
  n: 0,
  unite,
  fiable: false,
  indispo: phrase,
});

const semaines = [
  '2026-10-19',
  '2026-10-26',
  '2026-11-02',
  '2026-11-09',
  '2026-11-16',
  '2026-11-23',
  '2026-11-30',
  '2026-12-07',
];

type Rpcs = Record<string, unknown>;

function base(): Rpcs {
  return {
    est_admin: true,
    admin_sante: {
      phare: {
        ...ind(14, 22, 'personnes'),
        serie: semaines.map((semaine, i) => ({ semaine, v: i * 2 + 1 })),
      },
      feux: [
        {
          cle: 'retention',
          libelle: 'Les gens reviennent',
          v: 31,
          unite: 'personnes',
          seuil: 25,
          etat: 'vert',
          n: 40,
          fiable: true,
        },
        {
          cle: 'justesse',
          libelle: 'Les prédictions sont justes',
          v: 0.6,
          unite: 'titres notés',
          seuil: 0.7,
          etat: 'orange',
          n: 120,
          fiable: true,
        },
        {
          cle: 'plantages',
          libelle: 'Pas de plantage',
          v: 3,
          unite: 'visites',
          seuil: 1,
          etat: 'rouge',
          n: 80,
          fiable: true,
        },
        {
          cle: 'avis',
          libelle: 'Les avis sont bons',
          v: null,
          unite: 'avis',
          seuil: 8,
          etat: 'gris',
          n: 2,
          fiable: false,
        },
        {
          cle: 'notes',
          libelle: 'Assez de notes',
          v: 12,
          unite: 'personnes',
          seuil: 10,
          etat: 'vert',
          n: 22,
          fiable: true,
        },
      ],
      revenus: {
        jour: indispo('euros', 'Pas encore de paiement branché.'),
        mois: indispo('euros', 'Pas encore de paiement branché.'),
      },
      alertes: [{ code: 'doublons', libelle: 'doublons de titres', nombre: 2 }],
      population: 22,
      depuis: '2026-10-01T08:00:00Z',
    },
    admin_acquisition: {
      sources: [
        { source: 'direct', visiteurs: 120, inscrits: 12 },
        { source: 'tiktok', visiteurs: 80, inscrits: 9 },
      ],
      entonnoir: [
        { etape: 'visite', libelle: 'Visite', n: 200 },
        { etape: 'inscription', libelle: 'Inscription', n: 21 },
      ],
      liens: [{ source: 'video1', visiteurs: 50, inscrits: 5 }],
      depuis: '2026-10-01T08:00:00Z',
    },
    admin_premier_contact: {
      duree_mediane: ind(95, 40, 'accueils'),
      taux_revelation: ind(0.7, 40, 'accueils'),
      comptes_gardes: ind(0.3, 28, 'révélations'),
      verifies_24h: ind(0.5, 10, 'inscrits'),
      visite_finie: ind(0.6, 20, 'visites'),
      visite_passee: ind(0.2, 20, 'visites'),
      integres: ind(0.4, 40, 'accueils'),
      ouvrir_navigateur: ind(0.1, 16, 'accueils'),
    },
    admin_retention: {
      cohortes: [
        { semaine: '2026-11-23', inscrits: 9, j1: 0.6, j7: 0.4, s2: 0.3, s4: null },
        { semaine: '2026-11-30', inscrits: 6, j1: 0.5, j7: null, s2: null, s4: null },
      ],
      collant: ind(0.42, 30, 'personnes'),
    },
    admin_moteur: {
      justesse: ind(0.72, 150, 'titres notés'),
      valeur_sure: ind(0.85, 40, 'titres notés'),
      deception: ind(0.08, 150, 'titres notés'),
      adn_claude: ind(0.9, 150, 'titres'),
      decouvertes: ind(0.3, 150, 'titres'),
      par_personne: [{ prenom: 'Camille', n: 60, justesse: 0.7 }],
    },
    admin_usage: {
      notes_semaine: semaines
        .slice(-3)
        .map((semaine, i) => ({ semaine, notes: 10 * (i + 1), personnes: 3 + i })),
      deja_vu: ind(12, 22, 'personnes'),
      couples: ind(2, 22, 'personnes'),
      invitations: indispo('invitations', "Les invitations n'existent pas encore."),
      inscrits_invitation: indispo('personnes', "Les invitations n'existent pas encore."),
      cartes: indispo('cartes', "Les cartes partagées n'existent pas encore."),
    },
    admin_revenus: Object.fromEntries(
      ['pub_jour', 'pub_rpm', 'conversion', 'essais_payants', 'desabonnements', 'mrr', 'arpu'].map(
        (k) => [k, indispo('euros', 'Pas encore de source.')],
      ),
    ),
    admin_pourtoi: {
      je_regarde_notes_7j: ind(0.5, 40, 'titres passés par Je regarde'),
      deja_vu_carrousel: ind(0.1, 100, 'cartes du carrousel vues'),
      pubs_au_bout: ind(0.6, 30, 'pubs volontaires commencées'),
      deblocages: ind(3, 3, 'déblocages'),
      refus_sponsorise: ind(0.2, 50, 'cartes sponsorisées vues'),
      essais: ind(5, 5, 'personnes'),
      essais_payants: ind(0.4, 30, 'essais terminés'),
    },
    admin_sponsorises: { campagnes: [], seuil_personnes: 20, interrupteur: false },
    admin_utilisateurs: [
      {
        user_id: UID,
        prenom: 'Camille',
        email: 'camille@example.com',
        inscrit: '2026-11-02T10:00:00Z',
        derniere_activite: '2026-12-10T10:00:00Z',
        notes: 42,
        verifiees: 30,
        justesse: 0.7,
        partenaire: null,
        avis: 8,
        abonnement: null,
      },
      {
        user_id: 'aaaaaaaa-2222-4333-8444-555555555555',
        prenom: 'Admin',
        email: 'admin@example.com',
        inscrit: '2026-10-01T10:00:00Z',
        derniere_activite: '2026-12-10T10:00:00Z',
        notes: 300,
        verifiees: 200,
        justesse: 0.8,
        partenaire: null,
        avis: null,
        abonnement: null,
        exclu: 'admin',
      },
    ],
    admin_fiche: {
      user_id: UID,
      prenom: 'Camille',
      email: 'camille@example.com',
      inscrit: '2026-11-02T10:00:00Z',
      derniere_activite: '2026-12-10T10:00:00Z',
      notes: 42,
      verifiees: 30,
      justesse: 0.7,
      partenaire: null,
      avis: 8,
      abonnement: null,
      predictions: [
        { titre: 'Un film', prevu: 7.5, reel: 8, sur: true, quand: '2026-12-09T10:00:00Z' },
      ],
    },
    admin_avis: [
      {
        prenom: 'Camille',
        note: 9,
        recommande: 1,
        texte: 'Très bien.',
        page: 'pour_toi',
        cree: '2026-12-09T10:00:00Z',
      },
    ],
    admin_controle: [
      {
        code: 'doublons',
        libelle: 'Titres en double',
        nombre: 2,
        exemples: [{ prenom: 'Camille', titre_id: 'tt1', detail: 'noté deux fois' }],
      },
      { code: 'pub_sans_consentement', libelle: 'Pub sans consentement', nombre: 0, exemples: [] },
      {
        code: 'ecart_abonnements',
        libelle: 'Écart abonnements',
        nombre: 0,
        indispo: 'Pas encore de paiement.',
        exemples: [],
      },
    ],
    admin_reglages: {
      reglages: [
        { cle: 'pub_active', valeur: false, maj: null },
        { cle: 'offre_100_premiers', valeur: true, maj: '2026-12-01T10:00:00Z' },
      ],
      journal: [
        {
          id: 1,
          admin: 'x',
          action: 'reglage',
          cible: 'offre_100_premiers',
          cree: '2026-12-01T10:00:00Z',
        },
      ],
      offre_100: { verifies: 7, limite: 100 },
    },
    admin_set_reglage: { ok: true },
  };
}

const b64 = (o: unknown) =>
  btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

async function installer(
  page: Page,
  opts: { aal: 'aal1' | 'aal2'; facteur?: boolean; rpcs?: Rpcs; session?: boolean },
) {
  const rpcs = { ...base(), ...opts.rpcs };
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = {
    id: UID,
    aud: 'authenticated',
    role: 'authenticated',
    email: 'admin@example.com',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-10-01T00:00:00Z',
    factors: opts.facteur
      ? [
          {
            id: 'f1',
            factor_type: 'totp',
            status: 'verified',
            friendly_name: 'x',
            created_at: '2026-10-01T00:00:00Z',
            updated_at: '2026-10-01T00:00:00Z',
          },
        ]
      : [],
  };
  // Jeton non signé construit à l'exécution (aucune chaîne de jeton dans le dépôt).
  const jeton = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: UID, aud: 'authenticated', role: 'authenticated', aal: opts.aal, exp, session_id: 's1' })}.sig`;
  if (opts.session !== false) {
    const session = {
      access_token: jeton,
      refresh_token: 'r',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      user,
    };
    await page.addInitScript(
      ([k, v]) => sessionStorage.setItem(k as string, v as string),
      ['flair-admin', JSON.stringify(session)],
    );
  }
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
  await page.route(`${SUPA}/**`, async (route) => {
    const req = route.request();
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname;
    const json = (body: unknown, status = 200) =>
      route.fulfill({
        status,
        headers: cors,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    const m = path.match(/\/rest\/v1\/rpc\/(\w+)/);
    if (m) {
      const nom = m[1] as string;
      if (!(nom in rpcs)) return json({ message: `rpc inconnue ${nom}` }, 404);
      if (nom === 'admin_fiche') {
        const demande = req.postDataJSON() as { p_user: string };
        const ligne = (rpcs.admin_utilisateurs as { user_id: string }[]).find(
          (u) => u.user_id === demande.p_user,
        );
        return json({ ...(rpcs.admin_fiche as object), ...ligne });
      }
      return json(rpcs[nom]);
    }
    if (path.endsWith('/auth/v1/user')) return json(user);
    if (path.endsWith('/auth/v1/factors') && req.method() === 'POST')
      return json({
        id: 'nouveau',
        type: 'totp',
        totp: {
          qr_code:
            'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
          secret: 'ABCDEFGHIJKLMNOP',
          uri: 'otpauth://totp/x',
        },
      });
    if (path.includes('/functions/v1/compte')) return json({ mot_de_passe: 'Provisoire-1234' });
    return json({ message: 'non prévu' }, 404);
  });
}

function surveiller(page: Page) {
  const erreurs: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') erreurs.push(`${m.text()} ${m.location().url}`);
  });
  page.on('pageerror', (e) => erreurs.push(e.message));
  return erreurs;
}

const ONGLETS: [string, string, string][] = [
  ['Santé', 'sante', 'Visionnages réussis'],
  ['Acquisition', 'acquisition', "D'où viennent"],
  ['Rétention', 'retention', 'Retour par semaine'],
  ['Moteur', 'moteur', '7 fois sur 10'],
  ['Usage', 'usage', 'Notes par semaine'],
  ['Revenus', 'revenus', 'Pas encore de source.'],
  ['Utilisateurs', 'utilisateurs', 'Avis des testeurs'],
  ['Contrôle', 'controle', 'Titres en double'],
  ['Réglages', 'reglages', 'Journal des actions'],
];

test('admin aal2 : chaque onglet s’affiche sans erreur', async ({ page }) => {
  const erreurs = surveiller(page);
  await installer(page, { aal: 'aal2', facteur: true });
  await page.goto('/admin.html');
  for (const [nom, id, texte] of ONGLETS) {
    await page.getByRole('tab', { name: nom }).click();
    const panneau = page.locator(`[data-onglet="${id}"]`);
    await expect(panneau).toContainText(texte);
    await expect(panneau).not.toContainText('Chargement');
    await expect(panneau.locator('[role="alert"]')).toHaveCount(0);
    await page.screenshot({ path: `${OUT}/admin-${id}.png`, fullPage: true });
  }
  expect(erreurs).toEqual([]);
});

test('admin aal1 sans facteur : écran d’activation', async ({ page }) => {
  const erreurs = surveiller(page);
  await installer(page, { aal: 'aal1', facteur: false });
  await page.goto('/admin.html');
  await expect(page.getByText('Active la double sécurité')).toBeVisible();
  await expect(page.getByAltText(/QR code/)).toBeVisible();
  await expect(page.getByLabel('Code à 6 chiffres')).toBeVisible();
  await page.screenshot({ path: `${OUT}/admin-activation.png`, fullPage: true });
  expect(erreurs).toEqual([]);
});

test('admin aal1 avec facteur : saisie du code', async ({ page }) => {
  await installer(page, { aal: 'aal1', facteur: true });
  await page.goto('/admin.html');
  await expect(page.getByText('Code de sécurité')).toBeVisible();
});

test('sans session : formulaire de connexion', async ({ page }) => {
  await installer(page, { aal: 'aal1', session: false });
  await page.goto('/admin.html');
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible();
  await expect(page.getByLabel('Mot de passe')).toBeVisible();
});

test('non-admin : message et lien vers l’appli', async ({ page }) => {
  const erreurs = surveiller(page);
  await installer(page, { aal: 'aal1', rpcs: { est_admin: false } });
  await page.goto('/admin.html');
  await expect(page.getByText("n'a pas accès à l'espace administrateur")).toBeVisible();
  await expect(page.getByRole('link', { name: /appli Seriiz/ })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test('indicateur non fiable : pastille visible', async ({ page }) => {
  await installer(page, {
    aal: 'aal2',
    facteur: true,
    rpcs: {
      admin_sante: {
        ...(base().admin_sante as object),
        phare: { ...ind(3, 5, 'personnes', false), serie: [] },
      },
    },
  });
  await page.goto('/admin.html');
  await page.getByRole('tab', { name: 'Santé' }).click();
  const carte = page.locator('[data-indicateur="Visionnages réussis cette semaine"]');
  await expect(carte).toContainText('sur 5 personnes');
  await expect(carte.getByText('pas encore fiable')).toBeVisible();
});

test('indicateur indisponible : phrase visible', async ({ page }) => {
  await installer(page, { aal: 'aal2', facteur: true });
  await page.goto('/admin.html');
  await page.getByRole('tab', { name: 'Santé' }).click();
  await expect(page.getByText('Pas encore de paiement branché.').first()).toBeVisible();
});

test('utilisateurs : confirmation avant mot de passe, rien pour un compte admin', async ({
  page,
}) => {
  await installer(page, { aal: 'aal2', facteur: true });
  await page.goto('/admin.html');
  await page.getByRole('tab', { name: 'Santé' }).click();
  await page.getByRole('tab', { name: 'Utilisateurs' }).click();
  await page.getByRole('button', { name: /Admin/ }).click();
  await expect(page.getByText('compte administrateur')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Supprimer le compte' })).toHaveCount(0);
  await page.getByRole('button', { name: /Retour/ }).click();
  await page.getByRole('button', { name: /Camille/ }).click();
  await page.getByRole('button', { name: 'Mot de passe provisoire' }).click();
  await page.getByRole('button', { name: /Oui, créer/ }).click();
  await expect(page.getByTestId('mdp')).toHaveText('Provisoire-1234');
});
