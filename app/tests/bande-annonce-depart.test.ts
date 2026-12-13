import { describe, expect, it, vi } from 'vitest';
import { surveillerDepart } from '../src/ilots/videos';

describe('bande-annonce : arrêt au départ', () => {
  it('arrête sur hashchange, arrière-plan, et plus après désabonnement', () => {
    const fen = new EventTarget();
    const doc = Object.assign(new EventTarget(), { hidden: false });
    const arreter = vi.fn();
    const off = surveillerDepart(fen, doc, arreter);
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(arreter).not.toHaveBeenCalled();
    fen.dispatchEvent(new Event('hashchange'));
    expect(arreter).toHaveBeenCalledTimes(1);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(arreter).toHaveBeenCalledTimes(2);
    off();
    fen.dispatchEvent(new Event('hashchange'));
    expect(arreter).toHaveBeenCalledTimes(2);
  });
});
