// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  casBandeau,
  compterVisite,
  doitProposer,
  estNavigateurIntegre,
  estSafariIphone,
} from '../src/ilots/install';
import { choisirChiffre } from '../src/ilots/valeurSure';
import { choisirVideo, type VideoTmdb } from '../src/ilots/videos';

const v = (key: string, type: string, lang: string, extra: Partial<VideoTmdb> = {}): VideoTmdb => ({
  key,
  type,
  iso_639_1: lang,
  site: 'YouTube',
  ...extra,
});

describe('choix de la bande-annonce', () => {
  const tout = [
    v('enenenen1', 'Trailer', 'en'),
    v('dedededa1', 'Trailer', 'de'),
    v('frfrfrfr1', 'Trailer', 'fr'),
  ];
  it('langue du navigateur d’abord', () => {
    expect(choisirVideo(tout, 'fr-FR', 'de')).toMatchObject({
      cle: 'frfrfrfr1',
      langue: 'fr',
      legende: 'native',
    });
  });
  it('sinon langue originale (VO)', () => {
    expect(choisirVideo(tout.slice(0, 2), 'fr', 'de')).toMatchObject({
      cle: 'dedededa1',
      legende: 'vo',
    });
  });
  it('sinon anglais', () => {
    expect(choisirVideo(tout.slice(0, 1), 'fr', 'de')).toMatchObject({
      cle: 'enenenen1',
      legende: 'en',
    });
  });
  it('sinon un Teaser, selon le même ordre', () => {
    const t = [v('teaserEN01', 'Teaser', 'en'), v('teaserFR01', 'Teaser', 'fr')];
    expect(choisirVideo(t, 'fr', 'de')).toMatchObject({ cle: 'teaserFR01', type: 'Teaser' });
  });
  it('un Trailer en anglais passe avant un Teaser en français', () => {
    const t = [v('teaserFR01', 'Teaser', 'fr'), v('trailerEN1', 'Trailer', 'en')];
    expect(choisirVideo(t, 'fr', 'de')?.cle).toBe('trailerEN1');
  });
  it('aucune vidéo, ou hors YouTube : null', () => {
    expect(choisirVideo([], 'fr', 'fr')).toBeNull();
    expect(choisirVideo(undefined, 'fr', 'fr')).toBeNull();
    expect(
      choisirVideo([v('vimeovimeo', 'Trailer', 'fr', { site: 'Vimeo' })], 'fr', 'fr'),
    ).toBeNull();
    expect(choisirVideo([v('autre0001', 'Clip', 'fr')], 'fr', 'fr')).toBeNull();
  });
});

describe('chiffre Valeur sûre', () => {
  const col = { v: 0.8, n: 120, personnes: 12 };
  it('perso dès 10 prédictions vérifiées', () => {
    expect(choisirChiffre({ v: 0.8, n: 14 }, col)).toEqual({ source: 'perso', x: 8, n: 14 });
  });
  it('collectif si perso < 10 et n ≥ 30, personnes ≥ 5', () => {
    expect(choisirChiffre({ v: 1, n: 9 }, col)).toEqual({ source: 'collectif', x: 8, n: 120 });
  });
  it('aucun chiffre sinon', () => {
    expect(choisirChiffre({ v: 0.8, n: 3 }, { v: 0.8, n: 29, personnes: 12 }).source).toBe('aucun');
    expect(choisirChiffre({ v: 0.8, n: 3 }, { v: 0.8, n: 120, personnes: 4 }).source).toBe('aucun');
    expect(choisirChiffre(null, null).source).toBe('aucun');
    expect(choisirChiffre({ n: 20 }, { n: 100, personnes: 9 }).source).toBe('aucun');
  });
});

describe('navigateurs et bandeau', () => {
  const SAFARI =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const TIKTOK =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_30.0.0 BytedanceWebview/d8a21c6';
  const INSTA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0 (iPhone14,2)';
  const FB =
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0]';
  const CHROME_ANDROID =
    'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
  const CHROME_PC = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
  it('détecte les navigateurs intégrés', () => {
    for (const ua of [TIKTOK, INSTA, FB]) expect(estNavigateurIntegre(ua)).toBe(true);
    for (const ua of [SAFARI, CHROME_ANDROID, CHROME_PC])
      expect(estNavigateurIntegre(ua)).toBe(false);
  });
  it('Safari seulement dans le vrai Safari', () => {
    expect(estSafariIphone(SAFARI)).toBe(true);
    expect(estSafariIphone(TIKTOK)).toBe(false);
    expect(estSafariIphone(INSTA)).toBe(false);
  });
  it('cas du bandeau', () => {
    const e = (ua: string, p = false, d = false) =>
      casBandeau({ ua, promptDisponible: p, dejaInstallee: d });
    expect(e(SAFARI)).toBe('safari-iphone');
    expect(e(TIKTOK)).toBe('integre');
    expect(e(INSTA, true)).toBe('integre');
    expect(e(CHROME_ANDROID, true)).toBe('direct');
    expect(e(CHROME_ANDROID)).toBe('aucun');
    expect(e(CHROME_PC)).toBe('ordinateur');
    expect(e(SAFARI, false, true)).toBe('aucun');
  });
});

describe('compteur de visites et refus', () => {
  const memoire = () => {
    const m = new Map<string, unknown>();
    return {
      l: <T>(k: string, d: T) => (m.has(k) ? (m.get(k) as T) : d),
      e: (k: string, x: unknown) => void m.set(k, x),
    };
  };
  it('compte une visite par session et jamais deux fois', () => {
    const { l, e } = memoire();
    expect(compterVisite(false, l, e).visites).toBe(1);
    expect(compterVisite(true, l, e).visites).toBe(1);
    expect(compterVisite(false, l, e).visites).toBe(2);
    expect(compterVisite(false, l, e).visites).toBe(3);
  });
  it('proposé à la 3e visite seulement, ou avec les alertes', () => {
    const { l } = memoire();
    const t = 1_000_000_000_000;
    expect(doitProposer({ visites: 1, alertes: false, maintenant: t }, l)).toBe(false);
    expect(doitProposer({ visites: 2, alertes: false, maintenant: t }, l)).toBe(false);
    expect(doitProposer({ visites: 3, alertes: false, maintenant: t }, l)).toBe(true);
    expect(doitProposer({ visites: 1, alertes: true, maintenant: t }, l)).toBe(true);
  });
  it('un refus cache le bandeau 30 jours', () => {
    const t = 1_000_000_000_000;
    const l = <T>(k: string, d: T) => (k === 'install_refus' ? (t as unknown as T) : d);
    expect(doitProposer({ visites: 5, alertes: false, maintenant: t + 29 * 86_400_000 }, l)).toBe(
      false,
    );
    expect(doitProposer({ visites: 5, alertes: false, maintenant: t + 31 * 86_400_000 }, l)).toBe(
      true,
    );
  });
});
