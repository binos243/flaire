// @vitest-environment node
// Lot 2, F3 : phrase de profil, contenu d'une reprise, état gardé sur l'appareil.
import { beforeAll, describe, expect, it } from 'vitest';
import { TYPES_LIEN } from '../src/ilots/accueil/entree';
import {
  decoderReprise,
  libelleBouton,
  noterQuestionnaireVus,
  phraseProfil,
  questionnaireVus,
  repriseSure,
} from '../src/ilots/accueil/logique';
import { etatValide, neuf } from '../src/ilots/accueil/store';

beforeAll(() => {
  (globalThis as unknown as { window: unknown }).window = {
    Flair: {
      PLATFORMS: ['Netflix', 'Prime Video', 'Canal+'],
      demoPool: () => [],
      libraryTitle: (id: string) => (id === 'dark-2017' ? { id } : null),
    },
  };
});

describe('phrase de profil', () => {
  it('ne dit jamais « Tu fuis » à partir d’un duel', () => {
    const e = neuf();
    e.duels = [{ a: 'com', b: 'act', choix: 'b' }];
    const p = phraseProfil(e, []).join(' ');
    expect(p).not.toMatch(/Tu fuis/);
    expect(p).toContain('Tu préfères l’action à la comédie.');
  });
  it('ne redemande pas où la personne regarde quand des plateformes sont cochées', () => {
    const e = neuf();
    e.plats = ['Canal+'];
    e.duels = [{ a: 'com', b: 'act', choix: 'a' }];
    expect(phraseProfil(e, []).join(' ')).not.toMatch(/Dis-nous où tu regardes/);
    e.plats = [];
    expect(phraseProfil(e, []).join(' ')).toContain('Toutes les plateformes');
    e.plats = null;
    expect(phraseProfil(e, []).join(' ')).toContain('Dis-nous où tu regardes');
  });
  it('dit « Films et séries, depuis 2010. » ou « Surtout des séries, depuis 2010. »', () => {
    const e = neuf();
    e.format = 'les deux';
    e.epoque = 2010;
    expect(phraseProfil(e, []).join(' ')).toContain('Films et séries, depuis 2010.');
    e.format = 'series';
    expect(phraseProfil(e, []).join(' ')).toContain('Surtout des séries, depuis 2010.');
    expect(phraseProfil(e, []).join(' ')).not.toMatch(/Tu regardes surtout/);
  });
  it('le texte du bouton collé suit la charte', () => {
    expect(libelleBouton(0)).toBe('Encore 3 titres à choisir');
    expect(libelleBouton(2)).toBe('Encore 1 titre à choisir');
    expect(libelleBouton(3)).toBe('Voir mes recommandations');
  });
});

describe('titres du questionnaire', () => {
  it('sont gardés sans doublon dans flair2-questionnaire-vus', () => {
    const mem: Record<string, string> = {};
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => {
        mem[k] = v;
      },
    };
    expect(questionnaireVus()).toEqual([]);
    noterQuestionnaireVus(['a', 'b', null, undefined]);
    noterQuestionnaireVus(['b', 'c']);
    expect(questionnaireVus()).toEqual(['a', 'b', 'c']);
    expect(JSON.parse(mem['flair2-questionnaire-vus'] as string)).toEqual(['a', 'b', 'c']);
  });
});

describe('contenu d’une reprise', () => {
  it('ignore tout ce qui n’a pas la bonne forme', () => {
    const r = repriseSure({
      titres: ['c:dark-2017', 'c:inconnu', 'c:tmdb:movie-603', 'c:tmdb:movie-x', 'z:dark-2017', 12],
      epoque: 1999,
      format: 'tout',
      plateformes: ['Canal+', 'Pirate', {}],
      duels: ['com|act|a', 'com|zzz|a', 'com|act|oups', 'com|act|a|b'],
      src: '<script>',
      titre_lien: 'tv-70523; drop',
    });
    expect(r.titres).toEqual(['c:dark-2017', 'c:tmdb:movie-603']);
    expect(r.epoque).toBeNull();
    expect(r.format).toBeNull();
    expect(r.plateformes).toEqual(['Canal+']);
    expect(r.duels).toEqual(['com|act|a']);
    expect(r.src).toBeNull();
    expect(r.titre_lien).toBeNull();
  });
  it('accepte un contenu valide et décode sans planter sur un objet vide', () => {
    const r = repriseSure({
      epoque: 2010,
      format: 'films',
      plateformes: {},
      titre_lien: 'tv-70523',
    });
    expect(r.epoque).toBe(2010);
    expect(r.format).toBe('films');
    expect(r.plateformes).toBeNull();
    expect(r.titre_lien).toBe('tv-70523');
    expect(decoderReprise({ titres: 'oups' } as never).picks).toEqual([]);
  });
});

describe('état gardé sur l’appareil', () => {
  it('refuse un état abîmé', () => {
    expect(etatValide(neuf())).toBe(true);
    expect(etatValide({ ...neuf(), plats: {} })).toBe(false);
    expect(etatValide({ ...neuf(), picks: [{ id: 3, e: 'coeur' }] })).toBe(false);
    expect(etatValide({ ...neuf(), format: 'autre' })).toBe(false);
    expect(etatValide(null)).toBe(false);
  });
});

describe('lien d’e-mail', () => {
  it('n’applique que trois types', () => {
    expect(TYPES_LIEN).toEqual(['email_change', 'email', 'magiclink']);
  });
});
