/**
 * Ski-Auswertung eines Tages aus den GPX-Punkten: Abfahrten, Höhenmeter, Höchsttempo, Zeit auf Ski.
 *
 * Die Punkte kommen bereinigt aus gpx.ts (GPS-Sprünge entfernt, zeitlich sortiert).
 * Ski-Apps pausieren oft im Lift oder dünnen dort aus: Lücken mit Ortswechsel zählen als Liftfahrt,
 * Lücken und Stillstand am selben Ort ab 10 Minuten als Pause.
 */

export interface SkiPoint {
  lon: number;
  lat: number;
  t: number | null;
  ele: number | null;
}

export interface SkiStats {
  /** Höhenmeter bergab (Summe aller Abwärtsstrecken, kleine Wellen unter 15 m geglättet) */
  descentM: number;
  /** Höhenmeter bergauf (meist Lift) */
  ascentM: number;
  /** Anzahl Abfahrten (zusammenhängend bergab, mindestens 50 Hm) */
  runs: number;
  /** Strecke auf den Abfahrten in km (ohne Lift) */
  runKm: number;
  /** Zeit in den Abfahrten in Sekunden */
  runSec: number;
  /** Abfahrten als [Start, Ende] in Sekunden ab dem ersten Punkt (für Karte und Höhenprofil) */
  runSpans: [number, number][];
  /** Höchsttempo in km/h, über 3–5 s gemittelt, nur in Abfahrten; null ohne Zeiten */
  maxKmh: number | null;
  /** Zeit auf Ski: erster bis letzter Punkt ohne Pausen ab 10 min; null ohne Zeiten */
  skiSec: number | null;
  eleMin: number | null;
  eleMax: number | null;
}

/** Mindestgefälle einer Abfahrt */
export const RUN_MIN_DROP_M = 50;
/** Wendepunkte im Höhenverlauf erst ab dieser Gegenbewegung (glättet Wellen und Messrauschen) */
const TURN_M = 15;
/** Abstände über diesem Wert gelten als Aufzeichnungslücke (Glättung der Höhe geht nicht darüber) */
const GAP_SEC = 60;
/**
 * Höhenverlust über eine Lücke zählt als Abfahrt nur bis zu dieser Dauer (die App pausiert auch mal
 * kurz beim Fahren); längere Lücken bergab sind eher eine Gondel mit pausierter App.
 */
const DESCENT_GAP_SEC = 180;
/** Langsamster Lift, mit dem eine Lücke mit Ortswechsel noch erklärt wird (m/s), plus Wartezeit */
const LIFT_MIN_MS = 1.5;
const LIFT_WAIT_SEC = 300;
/** Stillstand bzw. Lücke ohne Ortswechsel ab dieser Dauer ist eine Pause */
const PAUSE_SEC = 600;
/** Radius für Stillstand */
const PAUSE_RADIUS_M = 60;
/** Über 130 km/h ist auch auf Ski ein Messfehler */
export const MAX_PLAUSIBLE_KMH = 130;

const EARTH_R = 6371008.8;

function distM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLon = (b.lon - a.lon) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/**
 * Entfernt GPS-Sprünge: ein Punkt, der vom letzten guten Punkt aus schneller als 130 km/h
 * oder mehr als 20 m/s senkrecht erreicht würde, fällt weg. Bleibt das GPS woanders
 * (zehn Punkte hintereinander verworfen), gilt der neue Ort.
 */
export function dropOutliers<P extends SkiPoint>(points: P[]): P[] {
  if (points.length < 3) return points.slice();
  const out: P[] = [points[0]];
  let rejected = 0;
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    const last = out[out.length - 1];
    if (p.t === null || last.t === null) {
      out.push(p);
      continue;
    }
    const dt = (p.t - last.t) / 1000;
    if (dt <= 0) continue; // doppelte Zeit
    const kmh = (distM(last, p) / dt) * 3.6;
    const vz = p.ele !== null && last.ele !== null ? Math.abs(p.ele - last.ele) / dt : 0;
    if ((kmh > MAX_PLAUSIBLE_KMH || vz > 20) && rejected < 10) {
      rejected++;
      continue;
    }
    rejected = 0;
    out.push(p);
  }
  return out;
}

/** Höhe geglättet: Mittel über ±5 s, nicht über Aufzeichnungslücken hinweg. Null, wo keine Höhe da ist. */
export function smoothEle(points: SkiPoint[]): (number | null)[] {
  const n = points.length;
  const out: (number | null)[] = new Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    if (p.ele === null) continue;
    if (p.t === null) {
      out[i] = p.ele;
      continue;
    }
    let sum = p.ele;
    let cnt = 1;
    for (let j = i - 1; j >= 0; j--) {
      const q = points[j];
      if (q.t === null || p.t - q.t > 5000 || points[j + 1].t! - q.t > GAP_SEC * 1000) break;
      if (q.ele !== null) (sum += q.ele), cnt++;
    }
    for (let j = i + 1; j < n; j++) {
      const q = points[j];
      if (q.t === null || q.t - p.t > 5000 || q.t - points[j - 1].t! > GAP_SEC * 1000) break;
      if (q.ele !== null) (sum += q.ele), cnt++;
    }
    out[i] = sum / cnt;
  }
  return out;
}

/** Wendepunkte (Indizes) des Höhenverlaufs: abwechselnd Gipfel und Tal, Gegenbewegung mindestens TURN_M. */
function turningPoints(ele: number[]): number[] {
  const n = ele.length;
  if (n < 2) return [0];
  const piv = [0];
  let dir = 0; // 1 bergauf, -1 bergab, 0 noch offen
  let ext = 0; // Index des laufenden Extrems
  let hi = 0;
  let lo = 0;
  for (let i = 1; i < n; i++) {
    const e = ele[i];
    if (dir === 0) {
      // erste eindeutige Bewegung vom Anfang aus
      if (e > ele[hi]) hi = i;
      if (e < ele[lo]) lo = i;
      if (ele[hi] - ele[lo] >= TURN_M) {
        if (lo < hi) {
          if (lo > 0) piv.push(lo);
          dir = 1;
          ext = hi;
        } else {
          if (hi > 0) piv.push(hi);
          dir = -1;
          ext = lo;
        }
      }
      continue;
    }
    if (dir === 1) {
      if (e >= ele[ext]) ext = i;
      else if (ele[ext] - e >= TURN_M) {
        piv.push(ext);
        dir = -1;
        ext = i;
      }
    } else {
      if (e <= ele[ext]) ext = i;
      else if (e - ele[ext] >= TURN_M) {
        piv.push(ext);
        dir = 1;
        ext = i;
      }
    }
  }
  if (dir !== 0 && piv[piv.length - 1] !== ext) piv.push(ext);
  if (piv[piv.length - 1] !== n - 1) piv.push(n - 1);
  return piv;
}

/** Höchsttempo zwischen den Indizes a..b: Luftlinie über ein Fenster von 3 bis 5 s (bei dünnen Daten bis 10 s). */
function maxSpeedKmh(points: SkiPoint[], a: number, b: number): number {
  let max = 0;
  let j = a;
  for (let i = a + 1; i <= b; i++) {
    const ti = points[i].t!;
    // j so weit nachziehen, dass das Fenster mindestens 3 s lang ist, aber so kurz wie möglich
    while (j + 1 < i && ti - points[j + 1].t! >= 3000) j++;
    const dt = (ti - points[j].t!) / 1000;
    if (dt < 3 || dt > 10) continue;
    const kmh = (distM(points[j], points[i]) / dt) * 3.6;
    if (kmh <= MAX_PLAUSIBLE_KMH) max = Math.max(max, kmh);
  }
  return max;
}

/**
 * Pausen in Sekunden: Stillstand im Umkreis von 60 m oder Lücke ohne Ortswechsel, jeweils ab 10 min.
 * Bei einer Lücke mit Ortswechsel (Lift bei pausierter App) zählt nur die Zeit als Pause,
 * die auch ein langsamer Lift mit Wartezeit nicht erklärt, etwa Mittagessen an der Bergstation.
 */
function pauseSeconds(points: SkiPoint[]): number {
  let pause = 0;
  for (let i = 1; i < points.length; i++) {
    const dt = (points[i].t! - points[i - 1].t!) / 1000;
    const d = distM(points[i - 1], points[i]);
    if (dt <= GAP_SEC || d <= PAUSE_RADIUS_M) continue;
    const excess = dt - (d / LIFT_MIN_MS + LIFT_WAIT_SEC);
    if (excess >= PAUSE_SEC) pause += excess;
  }
  let i = 0;
  const n = points.length;
  while (i < n - 1) {
    const a = points[i];
    let j = i + 1;
    while (j < n && distM(a, points[j]) <= PAUSE_RADIUS_M && Math.abs((points[j].ele ?? 0) - (a.ele ?? 0)) < 30) j++;
    // points[i .. j-1] liegen beisammen
    const dur = (points[j - 1].t! - a.t!) / 1000;
    if (j - 1 > i && dur >= PAUSE_SEC) {
      pause += dur;
      i = j - 1;
    } else i++;
  }
  return pause;
}

/** Ski-Auswertung eines Tages. Ohne Höhe gibt es nur Höchsttempo und Zeit auf Ski. */
export function computeSkiStats(input: SkiPoint[]): SkiStats {
  const points = input.filter((p) => p.t !== null || p.ele !== null);
  const timed = points.length >= 2 && points.every((p) => p.t !== null);
  const smooth = smoothEle(points);
  const withEle = points.filter((_, i) => smooth[i] !== null);
  const eleOf = smooth.filter((e): e is number => e !== null);

  const stats: SkiStats = {
    descentM: 0,
    ascentM: 0,
    runs: 0,
    runKm: 0,
    runSec: 0,
    runSpans: [],
    maxKmh: null,
    skiSec: null,
    eleMin: eleOf.length ? Math.min(...eleOf) : null,
    eleMax: eleOf.length ? Math.max(...eleOf) : null,
  };

  if (timed) {
    const total = (points[points.length - 1].t! - points[0].t!) / 1000;
    stats.skiSec = Math.round(Math.max(0, total - pauseSeconds(points)));
  }

  if (eleOf.length < 2) {
    // ohne Höhe: Höchsttempo über den ganzen Tag
    if (timed) {
      const m = maxSpeedKmh(points, 0, points.length - 1);
      stats.maxKmh = m > 0 ? Math.round(m * 10) / 10 : null;
    }
    return stats;
  }

  const pts = withEle;
  const ele = eleOf;
  const t0 = pts[0].t;
  const piv = turningPoints(ele);
  let maxKmh = 0;
  for (let k = 1; k < piv.length; k++) {
    const a = piv[k - 1];
    const b = piv[k];
    if (ele[b] === ele[a]) continue;
    const down = ele[b] < ele[a];
    // Höhenänderung nicht über lange Lücken zählen (Gondel bergab mit pausierter App)
    let net = 0;
    let dist = 0;
    let sec = 0;
    for (let i = a + 1; i <= b; i++) {
      const dt = pts[i].t !== null && pts[i - 1].t !== null ? (pts[i].t! - pts[i - 1].t!) / 1000 : 0;
      if (dt > DESCENT_GAP_SEC) continue;
      net += ele[i - 1] - ele[i];
      dist += distM(pts[i - 1], pts[i]);
      sec += dt;
    }
    if (down) {
      if (net > 0) stats.descentM += net;
      if (net >= RUN_MIN_DROP_M && dist >= 200) {
        stats.runs++;
        stats.runKm += dist / 1000;
        stats.runSec += sec;
        if (timed && t0 !== null) {
          stats.runSpans.push([Math.round((pts[a].t! - t0) / 1000), Math.round((pts[b].t! - t0) / 1000)]);
          maxKmh = Math.max(maxKmh, maxSpeedKmh(pts, a, b));
        }
      }
    } else {
      // bergauf auch über Lücken zählen: der Lift ist oft nicht aufgezeichnet
      stats.ascentM += ele[b] - ele[a];
    }
  }
  stats.descentM = Math.round(stats.descentM);
  stats.ascentM = Math.round(stats.ascentM);
  stats.runKm = Math.round(stats.runKm * 100) / 100;
  stats.runSec = Math.round(stats.runSec);
  stats.maxKmh = maxKmh > 0 ? Math.round(maxKmh * 10) / 10 : null;
  if (stats.eleMin !== null) stats.eleMin = Math.round(stats.eleMin);
  if (stats.eleMax !== null) stats.eleMax = Math.round(stats.eleMax);
  return stats;
}

/**
 * Summen für den Gesamtfilm: Höhenmeter, Abfahrten und Strecken addiert, Höchsttempo und Höhe als
 * Maximum bzw. Minimum. Zeit auf Ski nur, wenn jeder Tag eine hat (sonst wäre die Summe zu klein).
 */
export function sumSkiStats(days: SkiStats[]): SkiStats {
  const tot: SkiStats = {
    descentM: 0, ascentM: 0, runs: 0, runKm: 0, runSec: 0, runSpans: [],
    maxKmh: null, skiSec: days.length ? 0 : null, eleMin: null, eleMax: null,
  };
  for (const d of days) {
    tot.descentM += d.descentM;
    tot.ascentM += d.ascentM;
    tot.runs += d.runs;
    tot.runKm += d.runKm;
    tot.runSec += d.runSec;
    if (d.maxKmh != null) tot.maxKmh = Math.max(tot.maxKmh ?? 0, d.maxKmh);
    if (d.eleMin != null) tot.eleMin = Math.min(tot.eleMin ?? Infinity, d.eleMin);
    if (d.eleMax != null) tot.eleMax = Math.max(tot.eleMax ?? -Infinity, d.eleMax);
    tot.skiSec = d.skiSec != null && tot.skiSec != null ? tot.skiSec + d.skiSec : null;
  }
  tot.runKm = Math.round(tot.runKm * 100) / 100;
  return tot;
}
