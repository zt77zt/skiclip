import { describe, expect, it } from 'vitest';
import { analyzeSamples, type SongAnalysis } from '../src/media/beats';
import { advance, layOut, loopOf } from '../src/media/music';
import { toernPieces } from '../src/media/toernSound';
import { continueAfter, isToernSong, JOIN, planSong, TOERN_FADE, toernSongKey } from '../src/render/daySong';
import { photoTime, routeTime, titleTime } from '../src/render/scene';
import { buildTimeline, totalSeconds, type TimelineItem } from '../src/render/timeline';

const RATE = 22050;
const BPM = 104;
const FIRST = 0.37;
const STEP = 60 / BPM;

/** Künstliches Lied: Schlag alle 60/104 s, auf jedem vierten eine tiefe Trommel, dazu ein leiser Dauerton. */
function makeSong(seconds: number): Float32Array {
  const x = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < x.length; i++) x[i] = 0.02 * Math.sin((2 * Math.PI * 330 * i) / RATE);
  for (let k = 0; FIRST + k * STEP < seconds - 0.2; k++) {
    const at = Math.round((FIRST + k * STEP) * RATE);
    const bar = k % 4 === 0;
    for (let i = 0; i < 0.12 * RATE && at + i < x.length; i++) {
      const t = i / RATE;
      x[at + i] += (bar ? 0.7 : 0.15) * Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t * 25);
      x[at + i] += 0.25 * Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 60);
    }
  }
  return x;
}

const song: SongAnalysis = analyzeSamples(makeSong(60));
const toernSong = { key: toernSongKey('x'), analysis: song, start: null };
const end = { kind: 'still', duration: 4 } as const;
const cutMiddles = (items: TimelineItem[], plan: { durations: number[]; cutSeconds: number[] }) => {
  const segs = buildTimeline(items.map((it, i) => ({ ...it, duration: plan.durations[i] })), plan.cutSeconds);
  return { film: totalSeconds(segs), mids: segs.slice(1).map((s) => s.start + s.fadeIn / 2) };
};
const offBar = (t: number) => Math.min(...song.beats.filter((b) => b.bar).map((b) => Math.abs(b.t - t)));

describe('Schläge finden', () => {
  it('trifft Tempo, Schläge und Takt-Eins', () => {
    expect(song.rhythmic).toBe(true);
    expect(song.bpm).toBeCloseTo(BPM, 0);
    for (const b of song.beats) {
      const k = Math.round((b.t - FIRST) / STEP);
      expect(Math.abs(b.t - (FIRST + k * STEP))).toBeLessThan(0.012);
      if (b.bar) expect(k % 4).toBe(0);
    }
  });
});

describe('Schnitte auf Schläge', () => {
  const clip = { kind: 'clip', duration: 7.6 } as const;
  const items: TimelineItem[] = [titleTime(), routeTime(9), photoTime(), clip, photoTime(), photoTime(), end];
  const plan = planSong(toernSong, items, items.slice(1).map(() => 0.8), null);
  const { film, mids } = cutMiddles(items, plan);

  it('legt jede Übergangsmitte auf einen Schlag, Clips bleiben voll', () => {
    expect(plan.cuts.every((c) => c.beat)).toBe(true);
    mids.forEach((m, i) => expect(m).toBeCloseTo(plan.cuts[i].t, 3));
    expect(plan.durations[3]).toBe(clip.duration);
  });

  it('Fotos stehen 3 bis 5 s, Titel und Route nie kürzer', () => {
    const len = (i: number) => mids[i] - (mids[i - 1] ?? 0);
    expect(len(0)).toBeGreaterThanOrEqual(items[0].duration - 1e-6);
    expect(len(1)).toBeGreaterThanOrEqual(9 - 1e-6);
    for (const i of [2, 4, 5]) {
      expect(len(i)).toBeGreaterThanOrEqual(3 - 1e-6);
      expect(len(i)).toBeLessThanOrEqual(5 + 1e-6);
    }
  });

  it('Tageswechsel liegt auf einer Takt-Eins, der nächste Tag setzt dort fort', () => {
    const loop = loopOf(song.duration, song);
    expect(offBar(advance(loop, plan.start, film - JOIN))).toBeLessThan(0.03);
    const next = continueAfter(song, { id: 'a', start: plan.start }, film);
    expect(next).toBeCloseTo(advance(loop, plan.start, film - TOERN_FADE), 6);
  });
});

describe('Gesamtfilm', () => {
  const day = (start: number, len: number, pos: number) => ({ video: new Blob(), start, end: start + len, song: { id: 'a', start: pos } });
  const loop = loopOf(song.duration, song);

  it('läuft ohne Naht durch, wenn die Tage aneinander anschließen', () => {
    const a = day(3, 20, 10);
    const b = day(3 + 20 - TOERN_FADE, 12, advance(loop, 10, 20 - TOERN_FADE));
    const pieces = toernPieces([a, b], [], song, true, b.end);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toMatchObject({ at: 0, from: 7 });
  });

  it('kurzes Lied wird lückenlos von Takt-Eins zu Takt-Eins wiederholt', () => {
    const pieces = layOut(loop, 20, 0, 150);
    expect(pieces.length).toBeGreaterThan(2);
    pieces.slice(1).forEach((p, i) => {
      expect(p.at).toBeCloseTo(pieces[i].at + pieces[i].len, 6);
      expect(offBar(p.from)).toBeLessThan(0.001);
    });
    expect(offBar(loop.to)).toBeLessThan(0.001);
  });
});

it('Schlüssel unterscheiden Urlaub und Tag', () => {
  expect(toernSongKey(null)).toBe('urlaub:new');
  expect(isToernSong({ key: 'urlaub:abc' })).toBe(true);
  expect(isToernSong({ key: 'day:2027-01-04' })).toBe(false);
});
