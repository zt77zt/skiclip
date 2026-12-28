import { describe, expect, it } from 'vitest';
import { NavHistory, readState, type NavState } from '../src/ui/navHistory';

/** Browser-Verlauf wie in Chrome: go() wirkt erst später und meldet popstate. */
function browser(entries: unknown[] = [null]) {
  let at = entries.length - 1;
  let nav: NavHistory;
  let left = false;
  const h = {
    get state() {
      return entries[at];
    },
    pushState: (s: unknown) => {
      entries.splice(++at, Infinity, structuredClone(s));
    },
    replaceState: (s: unknown) => {
      entries[at] = structuredClone(s);
    },
    go: (d?: number) => {
      queueMicrotask(() => {
        if (at + d! < 0) left = true;
        else {
          at += d!;
          nav.popped(entries[at]);
        }
      });
    },
  };
  const shown: string[] = [];
  const name = (s: NavState) => (s.tab === 'heute' ? String(s.step) : s.tab) + (s.panel ? `/${s.panel}` : '');
  nav = new NavHistory(h, (s) => shown.push(name(s)));
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return {
    nav,
    shown,
    settle,
    now: () => name(nav.state),
    size: () => at + 1,
    left: () => left,
    /** Android-Zurück-Taste */
    async key() {
      h.go(-1);
      await settle();
      return left ? 'zu' : name(nav.state);
    },
  };
}

describe('Zurück-Taste', () => {
  it('geht nach einem Sprung Schritt für Schritt zurück und verlässt dann die App', async () => {
    const b = browser();
    b.nav.step(3);
    expect(b.now()).toBe('3');
    expect([await b.key(), await b.key(), await b.key(), await b.key()]).toEqual(['2', '1', '0', 'zu']);
  });

  it('springt oben auch rückwärts, ohne doppelte Einträge', async () => {
    const b = browser();
    b.nav.step(3);
    b.nav.step(1);
    await b.settle();
    expect([b.now(), b.size()]).toEqual(['1', 2]);
    b.nav.step(2);
    expect([await b.key(), await b.key()]).toEqual(['1', '0']);
  });

  it('kehrt aus Urlaub und Mehr zum letzten Schritt zurück', async () => {
    const b = browser();
    b.nav.step(2);
    b.nav.tab('toern');
    b.nav.tab('mehr');
    expect([b.now(), await b.key()]).toEqual(['mehr', '2']);
    b.nav.tab('toern');
    b.nav.panel('gesamt');
    expect([await b.key(), await b.key(), await b.key()]).toEqual(['toern', '2', '1']);
  });

  it('wechselt aus einer Unterseite in einen anderen Bereich oder Schritt', async () => {
    const b = browser();
    b.nav.step(1);
    b.nav.tab('toern');
    b.nav.panel('gesamt');
    b.nav.tab('mehr');
    await b.settle();
    expect([b.now(), b.size()]).toEqual(['mehr', 3]);
    b.nav.panel('ki');
    let done = false;
    b.nav.step(3, () => (done = true));
    await b.settle();
    expect([b.now(), b.size(), done]).toEqual(['3', 4, true]);
  });

  it('führt einen Wechsel während eines laufenden Sprungs danach aus', async () => {
    const b = browser();
    b.nav.step(3);
    b.nav.back();
    b.nav.back(); // zweiter schneller Tipp zählt nicht
    b.nav.step(3);
    await b.settle();
    expect([b.now(), b.size()]).toEqual(['3', 4]);
  });

  it('bleibt nach dem Neuladen im Schritt und liest Unbekanntes als Anfang', async () => {
    const at = (step: number): NavState => ({ tab: 'heute', panel: null, step });
    const b = browser([at(0), at(1), at(2)]);
    expect([b.now(), await b.key()]).toEqual(['2', '1']);
    for (const bad of [null, 'x', { tab: 'heute', step: 9 }, { tab: 'weg', step: 1 }, { tab: 'heute', panel: null, depth: 1 }]) {
      expect(readState(bad)).toEqual(at(0));
    }
  });
});
