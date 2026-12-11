import { describe, expect, test } from 'vitest';
import { googlePermis, integre, plateforme } from '../src/premier/integre';
import { lireLien, titreLien } from '../src/premier/lien';

const UA = {
  tiktokIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_33.1.0 BytedanceWebview/d8a21c6',
  tiktokAndroid:
    'Mozilla/5.0 (Linux; Android 13; SM-S901B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 trill_2023 TikTok 33.1.0',
  instagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 320.0.0.12.108 (iPhone14,5)',
  facebook:
    'Mozilla/5.0 (Linux; Android 12; Pixel 6 Build/SD1A; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/440.0.0.0;]',
  messenger:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/MessengerForiOS;FBAV/450.0;]',
  snapchat:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Snapchat/12.80.0 (iPhone14,5)',
  linkedin:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 LinkedInApp',
  webview:
    'Mozilla/5.0 (Linux; Android 13; SM-A536B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36',
  safari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
  bureau:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
};

describe('integre', () => {
  test.each([
    ['tiktokIos', 'tiktok'],
    ['tiktokAndroid', 'tiktok'],
    ['instagram', 'instagram'],
    ['facebook', 'facebook'],
    ['messenger', 'messenger'],
    ['snapchat', 'snapchat'],
    ['linkedin', 'linkedin'],
    ['webview', 'autre'],
    ['safari', 'non'],
    ['chromeAndroid', 'non'],
    ['bureau', 'non'],
  ] as const)('%s -> %s', (k, v) => expect(integre(UA[k])).toBe(v));

  test('entrées absentes ou absurdes', () => {
    expect(integre(undefined)).toBe('non');
    expect(integre(null)).toBe('non');
    expect(integre('')).toBe('non');
    expect(integre(42 as unknown as string)).toBe('non');
  });
  test('plateforme', () => {
    expect(plateforme(UA.tiktokIos)).toBe('iphone');
    expect(plateforme(UA.tiktokAndroid)).toBe('android');
    expect(plateforme(UA.bureau)).toBe('autre');
    expect(plateforme(undefined)).toBe('autre');
  });
  test('Google refusé dans un navigateur intégré seulement', () => {
    expect(googlePermis(UA.tiktokIos)).toBe(false);
    expect(googlePermis(UA.webview)).toBe(false);
    expect(googlePermis(UA.safari)).toBe(true);
  });
});

describe('lireLien', () => {
  test('lien valide', () => {
    expect(lireLien('?src=tt-v12&titre=tv-1396')).toEqual({ src: 'tt-v12', titre: 'tv-1396' });
    expect(lireLien('?titre=movie-603')).toEqual({ src: null, titre: 'movie-603' });
    expect(lireLien('?src=Google')).toEqual({ src: 'google', titre: null });
  });
  test.each([
    ['titre texte', '?titre=Breaking%20Bad'],
    ['titre type inconnu', '?titre=person-12'],
    ['titre sans id', '?titre=tv-'],
    ['titre id trop long', '?titre=tv-1234567890'],
    ['injection', '?titre=tv-1%27%3Balert(1)'],
    ['script dans src', '?src=%3Cscript%3E'],
    ['src trop long', `?src=${'a'.repeat(40)}`],
    ['src doublé', '?src=a&src=b'],
    ['trop long', `?src=a&x=${'b'.repeat(600)}`],
    ['négatif', '?titre=tv--5'],
  ])('piège : %s ignoré', (_n, q) => {
    const r = lireLien(q);
    expect(r.titre).toBeNull();
    if (!q.startsWith('?src=a&x'))
      expect(q.includes('src=a&src') || r.src === null || r.src === 'a').toBe(true);
  });
  test('entrées non texte', () => {
    expect(lireLien(undefined)).toEqual({ src: null, titre: null });
    expect(lireLien('')).toEqual({ src: null, titre: null });
  });
  test('titreLien', () => {
    expect(titreLien('tv-1396')).toEqual({ type: 'tv', id: 1396 });
    expect(titreLien('x-1')).toBeNull();
    expect(titreLien(null)).toBeNull();
  });
});
