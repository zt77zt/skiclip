// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildRoute, mergeRoutes, normalizeRoute, parseGpx, type RouteData } from './gpx';

/** Echte Skitage (GPX: Tim Smith / MapTracks, CC BY 4.0, siehe test/gpx/QUELLE-LIZENZ.md) */
const load = (name: string): RouteData => {
  const days = parseGpx(readFileSync(`test/gpx/${name}`, 'utf8'));
  expect(days).toHaveLength(1);
  return buildRoute(days[0]);
};

describe('Ski-Auswertung der Test-GPX', () => {
  it('Grindelwald: Abfahrten, Höhenmeter, Höchsttempo ohne Sprung nach der Pause', () => {
    const r = load('ski-grindelwald-2021-12-11.gpx');
    const s = r.ski!;
    expect(r.date).toBe('2021-12-11');
    expect(r.distanceKm).toBeGreaterThan(28);
    expect(r.distanceKm).toBeLessThan(38);
    expect(s.runs).toBeGreaterThanOrEqual(9);
    expect(s.runs).toBeLessThanOrEqual(11);
    // Start 1642 m, Ende 2183 m: bergauf minus bergab ≈ Höhenunterschied
    expect(Math.abs(s.ascentM - s.descentM - 540)).toBeLessThan(80);
    expect(s.eleMin).toBe(1642);
    expect(s.eleMax).toBe(2478);
    // roh 76 km/h: ein 1-s-Sprung direkt nach einer Lücke; über 3–5 s gemittelt bleiben knapp 50
    expect(s.maxKmh).toBeGreaterThan(40);
    expect(s.maxKmh).toBeLessThan(60);
    expect(s.skiSec! / 3600).toBeGreaterThan(2.8);
    expect(r.ele).toHaveLength(r.points.length);
    expect(r.tSec).toHaveLength(r.points.length);
    expect(s.runSpans).toHaveLength(s.runs);
  });

  it('Verbier 28.11.2020: GPS-Sprung (1305 km/h) fliegt raus', () => {
    const s = load('ski-verbier-2020-11-28-mit-gps-ausreisser.gpx').ski!;
    expect(s.maxKmh).toBeGreaterThan(55);
    expect(s.maxKmh).toBeLessThan(80);
    expect(s.runs).toBeGreaterThanOrEqual(12);
    expect(s.runs).toBeLessThanOrEqual(16);
    // Start 2698 m, Ende 2198 m
    expect(Math.abs(s.descentM - s.ascentM - 500)).toBeLessThan(80);
  });

  it('Verbier 10.04.2021: Mittagspause zählt nicht als Zeit auf Ski', () => {
    const r = load('ski-verbier-2021-04-10.gpx');
    const s = r.ski!;
    expect(r.durationSec! / 3600).toBeGreaterThan(4);
    expect(s.skiSec! / 3600).toBeLessThan(3.3);
    expect(s.skiSec! / 3600).toBeGreaterThan(2.3);
    expect(s.runs).toBeGreaterThanOrEqual(6);
    expect(s.runs).toBeLessThanOrEqual(9);
    expect(s.eleMax).toBe(3268);
  });

  it('kurze Aufnahme im Stand (GPS-Zittern): keine Abfahrt, kein Tempo', () => {
    const pts = Array.from({ length: 20 }, (_, i) =>
      `<trkpt lat="${46.5 + (i % 3) * 0.000002}" lon="${7.9 - (i % 2) * 0.000003}"><ele>${1800 + (i % 4) * 0.4}</ele>` +
      `<time>2026-01-05T10:00:${String(i).padStart(2, '0')}Z</time></trkpt>`);
    const s = buildRoute(parseGpx(`<gpx><trk><trkseg>${pts.join('')}</trkseg></trk></gpx>`)[0]).ski!;
    expect(s.runs).toBe(0);
    expect(s.descentM).toBeLessThan(5);
    expect(s.maxKmh).toBeNull();
  });

  it('Gesamtfilm: Summen über mehrere Tage', () => {
    const a = load('ski-grindelwald-2021-12-11.gpx');
    const b = load('ski-verbier-2021-04-10.gpx');
    const m = mergeRoutes([a, b]).route;
    expect(m.distanceKm).toBeCloseTo(a.distanceKm + b.distanceKm, 5);
    expect(m.ski!.runs).toBe(a.ski!.runs + b.ski!.runs);
    expect(m.ski!.descentM).toBe(a.ski!.descentM + b.ski!.descentM);
    expect(m.ski!.maxKmh).toBe(Math.max(a.ski!.maxKmh!, b.ski!.maxKmh!));
    expect(m.ski!.skiSec).toBe(a.ski!.skiSec! + b.ski!.skiSec!);
  });
});

describe('GPX ohne Höhe und alte Routen', () => {
  it('ohne <ele>: Strecke und Zeit, aber keine Höhenmeter', () => {
    const xml = `<gpx><trk><trkseg>${Array.from({ length: 60 }, (_, i) =>
      `<trkpt lat="${46 + i * 0.0001}" lon="7"><time>2026-01-05T10:00:${String(i).padStart(2, '0')}Z</time></trkpt>`).join('')}</trkseg></trk></gpx>`;
    const r = buildRoute(parseGpx(xml)[0]);
    expect(r.ele).toBeUndefined();
    expect(r.ski!.eleMax).toBeNull();
    expect(r.ski!.runs).toBe(0);
    // 11,1 m/s = 40 km/h
    expect(r.ski!.maxKmh).toBeCloseTo(40, 0);
  });

  it('Route aus Schritt 1 (Seemeilen, Knoten) wird auf km umgestellt', () => {
    const old = { date: '2026-12-13', points: [[7, 46], [7.01, 46]], distanceNm: 10, durationSec: 100, maxKn: 30, nightSec: 0 };
    const r = normalizeRoute(old as unknown as RouteData);
    expect(r.distanceKm).toBeCloseTo(18.52, 2);
    expect(r.ski!.maxKmh).toBeCloseTo(55.6, 1);
    expect('distanceNm' in r).toBe(false);
  });
});
