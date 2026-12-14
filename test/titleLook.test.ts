import { describe, expect, it } from 'vitest';
import { DEFAULT_TITLE_LOOK, normalizeTitleLook, revealAt, snowCount } from '../src/render/titleLook';
import { OWN_KEY, pickSource, sourceKey } from '../src/ui/titleLookPanel';

const f = (name: string, size: number) => ({ file: { name, size } as File });

describe('Titelbild', () => {
  it('liest gespeicherte Einstellungen und fällt bei Unbekanntem auf den Standard zurück', () => {
    expect(normalizeTitleLook({ mood: 'alpen', snow: 'heavy', source: 'a.jpg|5' })).toEqual({ mood: 'alpen', snow: 'heavy', source: 'a.jpg|5' });
    expect(normalizeTitleLook({ mood: 'lila', snow: 3 })).toEqual(DEFAULT_TITLE_LOOK);
    expect(normalizeTitleLook(null)).toEqual(DEFAULT_TITLE_LOOK);
  });

  it('wählt das Titelfoto: gespeichert, sonst das erste, oder keins', () => {
    const list = [f('a.jpg', 1), f('b.jpg', 2)];
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: '' }, list)).toBe(list[0]);
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: sourceKey(list[1].file) }, list)).toBe(list[1]);
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: 'weg.jpg|9' }, list)).toBe(list[0]);
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: 'none' }, list)).toBeNull();
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: '' }, [])).toBeNull();
    const own = { key: OWN_KEY, ...f('titelbild.jpg', 3) };
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: OWN_KEY }, [...list, own])).toBe(own);
    // eigenes Titelbild gelöscht: zurück zur ersten Aufnahme
    expect(pickSource({ ...DEFAULT_TITLE_LOOK, source: OWN_KEY }, list)).toBe(list[0]);
  });

  it('Bild wird von dunkel zu hell, Schnee nimmt mit der Stärke zu', () => {
    expect(revealAt(0)).toBe(0);
    expect(revealAt(2.2)).toBe(1);
    expect(snowCount('off')).toBe(0);
    expect(snowCount('light')).toBeLessThan(snowCount('medium'));
    expect(snowCount('medium')).toBeLessThan(snowCount('heavy'));
  });
});
