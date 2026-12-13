import { computeSkiStats, dropOutliers, smoothEle, sumSkiStats, type SkiStats } from './skiStats';

/** Ein Punkt der Route: Länge, Breite (Grad), Zeit in ms seit 1970 oder null, Höhe in m oder null. */
export interface GeoPoint {
  lon: number;
  lat: number;
  t: number | null;
  ele: number | null;
}

/** Ein Tag aus der GPX-Datei (bei Archivdateien gibt es mehrere). */
export interface GpxDay {
  /** Lokales Datum JJJJ-MM-TT, oder '' wenn die Datei keine Zeiten hat. */
  date: string;
  points: GeoPoint[];
}

export interface RouteData {
  date: string;
  /** Ausgedünnte Punkte [lon, lat]. */
  points: [number, number][];
  /** Geglättete Höhe in m pro Punkt (parallel zu points); fehlt ohne Höhe in der GPX. */
  ele?: number[];
  /** Strecke in km (mit Lift). */
  distanceKm: number;
  /** Dauer von erstem bis letztem Punkt in Sekunden, oder null ohne Zeiten. */
  durationSec: number | null;
  /** Ski-Auswertung: Abfahrten, Höhenmeter, Höchsttempo, Zeit auf Ski. Fehlt bei älteren Tagen. */
  ski?: SkiStats;
  /** Zeit des ersten Punkts (ms) und Sekunden ab dort pro Punkt; fehlt ohne Zeiten. */
  startMs?: number;
  tSec?: number[];
}

/**
 * Routen aus Schritt 1 (gespeichert noch in Seemeilen und Knoten) auf km umstellen.
 * Ändert das Objekt und gibt es zurück; neue Routen bleiben unverändert.
 */
export function normalizeRoute<R extends RouteData | null | undefined>(r: R): R {
  if (!r) return r;
  const old = r as unknown as { distanceNm?: number; maxKn?: number | null; nightSec?: unknown; movingSec?: unknown };
  if (typeof r.distanceKm !== 'number' && typeof old.distanceNm === 'number') {
    r.distanceKm = old.distanceNm * 1.852;
    delete old.distanceNm;
  }
  if (old.maxKn !== undefined) {
    if (!r.ski && old.maxKn != null) {
      r.ski = {
        descentM: 0, ascentM: 0, runs: 0, runKm: 0, runSec: 0, runSpans: [],
        maxKmh: Math.round(old.maxKn * 1.852 * 10) / 10, skiSec: null, eleMin: null, eleMax: null,
      };
    }
    delete old.maxKn;
  }
  delete old.nightSec;
  delete old.movingSec;
  if (typeof r.distanceKm !== 'number') r.distanceKm = 0;
  return r;
}

function localDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Liest eine GPX-Datei (Tracks, ersatzweise Routen) und teilt die Punkte nach lokalem Datum auf.
 * Exporte mancher Apps können mehrere Tage enthalten.
 */
export function parseGpx(xml: string): GpxDay[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Die Datei ist keine gültige GPX-Datei.');
  let nodes = Array.from(doc.getElementsByTagName('trkpt'));
  if (nodes.length === 0) nodes = Array.from(doc.getElementsByTagName('rtept'));
  if (nodes.length === 0) throw new Error('Die GPX-Datei enthält keine Trackpunkte.');

  const pts: GeoPoint[] = [];
  for (const n of nodes) {
    const lat = Number(n.getAttribute('lat'));
    const lon = Number(n.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
    const timeEl = n.getElementsByTagName('time')[0];
    const t = timeEl ? Date.parse(timeEl.textContent ?? '') : NaN;
    const eleEl = n.getElementsByTagName('ele')[0];
    const ele = eleEl && eleEl.textContent?.trim() ? Number(eleEl.textContent) : NaN;
    pts.push({ lat, lon, t: Number.isFinite(t) ? t : null, ele: Number.isFinite(ele) ? ele : null });
  }
  if (pts.length === 0) throw new Error('Die GPX-Datei enthält keine gültigen Koordinaten.');

  const hasTimes = pts.some((p) => p.t !== null);
  if (!hasTimes) return [{ date: '', points: pts }];

  const byDay = new Map<string, GeoPoint[]>();
  for (const p of pts) {
    if (p.t === null) continue;
    const d = localDate(p.t);
    let arr = byDay.get(d);
    if (!arr) byDay.set(d, (arr = []));
    arr.push(p);
  }
  return [...byDay.entries()]
    .map(([date, points]) => ({ date, points: points.sort((a, b) => a.t! - b.t!) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

const EARTH_R = 6371008.8; // m

export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Entfernt GPS-Zittern: nur Punkte, die mindestens minM vom letzten behaltenen entfernt sind. */
function thin(points: GeoPoint[], minM: number): GeoPoint[] {
  if (points.length < 3) return points.slice();
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    if (distanceM(out[out.length - 1], points[i]) >= minM) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Douglas-Peucker in lokalen Metern. */
function simplify(points: GeoPoint[], tolM: number): GeoPoint[] {
  if (points.length < 3) return points.slice();
  const lat0 = (points[0].lat * Math.PI) / 180;
  const kx = ((Math.PI / 180) * EARTH_R) * Math.cos(lat0);
  const ky = (Math.PI / 180) * EARTH_R;
  const xy = points.map((p) => [p.lon * kx, p.lat * ky] as const);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    const [x1, y1] = xy[s];
    const [x2, y2] = xy[e];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1e-9;
    let maxD = -1;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const [x, y] = xy[i];
      const u = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
      const d = Math.hypot(x - (x1 + u * dx), y - (y1 + u * dy));
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (maxD > tolM && idx > 0) {
      keep[idx] = 1;
      stack.push([s, idx], [idx, e]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Baut die Route eines Tages: Strecke, Dauer, Ski-Auswertung und ausgedünnte Punkte für die Darstellung. */
export function buildRoute(day: GpxDay): RouteData {
  // GPS-Sprünge raus, Höhe glätten
  const clean = dropOutliers(day.points);
  const smooth = smoothEle(clean);
  const pts: GeoPoint[] = clean.map((p, i) => ({ ...p, ele: smooth[i] }));
  const ski = computeSkiStats(clean);

  // Strecke auf leicht ausgedünnten Punkten messen (sonst zählt das GPS-Zittern im Stand mit).
  const measured = thin(pts, 10);
  let dist = 0;
  for (let i = 1; i < measured.length; i++) dist += distanceM(measured[i - 1], measured[i]);

  // Darstellungspunkte: Toleranz relativ zur Ausdehnung, höchstens etwa 1500 Punkte.
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const p of measured) {
    minLat = Math.min(minLat, p.lat);
    maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon);
    maxLon = Math.max(maxLon, p.lon);
  }
  const extent = Math.max(
    distanceM({ lat: minLat, lon: minLon }, { lat: maxLat, lon: minLon }),
    distanceM({ lat: minLat, lon: minLon }, { lat: minLat, lon: maxLon }),
    1,
  );
  let tol = extent / 1500;
  let shown = simplify(measured, tol);
  while (shown.length > 1500) {
    tol *= 1.6;
    shown = simplify(measured, tol);
  }

  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const timed = t0 !== null && shown.every((p) => p.t !== null);
  const hasEle = shown.every((p) => p.ele !== null);
  return {
    date: day.date,
    points: shown.map((p) => [Math.round(p.lon * 1e6) / 1e6, Math.round(p.lat * 1e6) / 1e6]),
    ...(hasEle ? { ele: shown.map((p) => Math.round(p.ele as number)) } : {}),
    distanceKm: Math.round(dist) / 1000,
    durationSec: t0 !== null && t1 !== null ? Math.max(0, (t1 - t0) / 1000) : null,
    ski,
    ...(timed ? { startMs: t0, tSec: shown.map((p) => Math.round(((p.t as number) - t0) / 1000)) } : {}),
  };
}

/** Fügt die Routen mehrerer Tage chronologisch zusammen (für die Gesamtroute) und summiert die Ski-Zahlen. */
export function mergeRoutes(routes: RouteData[]): { route: RouteData; dayEnds: number[] } {
  const points: [number, number][] = [];
  const dayEnds: number[] = [];
  let dist = 0;
  let dur = 0;
  let hasDur = false;
  const skis: SkiStats[] = [];
  for (const r of routes) {
    if (r.points.length < 2) continue;
    points.push(...r.points);
    dayEnds.push(points.length - 1);
    dist += r.distanceKm;
    if (r.durationSec !== null) {
      dur += r.durationSec;
      hasDur = true;
    }
    if (r.ski) skis.push(r.ski);
  }
  return {
    route: {
      date: routes[0]?.date ?? '',
      points,
      distanceKm: dist,
      durationSec: hasDur ? dur : null,
      ...(skis.length ? { ski: sumSkiStats(skis) } : {}),
    },
    dayEnds,
  };
}

/** Strecke für die Oberfläche: „32,7 km“ */
export function formatKm(km: number): string {
  return `${km.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

export function formatDurationHm(sec: number): string {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}
