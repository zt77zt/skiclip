/**
 * Wetter eines Segeltags bei Open-Meteo nachschlagen (optional, nur mit Netz).
 * Messpunkte: Abfahrt, dann alle 2/3/4 Stunden, zuletzt die Ankunft, jeweils an der
 * Position laut GPX. Gesendet werden nur Datum und auf 0,1° gerundete Positionen
 * (etwa 10 km), keine Namen, keine Route.
 */
import type { RouteData } from './route/gpx';
import { DIRS, type Weather, type WxSample } from './weather';

const DEG = Math.PI / 180;

function meters(a: [number, number], b: [number, number]): number {
  const dLat = (b[1] - a[1]) * DEG;
  const dLon = (b[0] - a[0]) * DEG;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * DEG) * Math.cos(b[1] * DEG) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Abfahrt und Ankunft: wann das Boot den 200-m-Kreis um den ersten bzw. letzten Punkt verlässt/erreicht. */
export function sailingPeriod(r: RouteData): { depMs: number; arrMs: number } | null {
  if (!r.tSec || r.startMs === undefined || r.points.length < 2) return null;
  const p = r.points;
  const first = p[0];
  const last = p[p.length - 1];
  let i0 = 0;
  while (i0 < p.length - 1 && meters(first, p[i0 + 1]) < 200) i0++;
  let i1 = p.length - 1;
  while (i1 > i0 && meters(last, p[i1 - 1]) < 200) i1--;
  const depMs = r.startMs + r.tSec[i0] * 1000;
  const arrMs = r.startMs + r.tSec[i1] * 1000;
  return arrMs > depMs ? { depMs, arrMs } : null;
}

/** Position (lon, lat) zur Zeit ms, zwischen zwei GPX-Punkten gemittelt. */
export function positionAt(r: RouteData, ms: number): [number, number] {
  const p = r.points;
  const t = r.tSec as number[];
  const s = (ms - (r.startMs as number)) / 1000;
  if (s <= t[0]) return p[0];
  for (let i = 1; i < p.length; i++) {
    if (t[i] >= s) {
      const k = t[i] === t[i - 1] ? 0 : (s - t[i - 1]) / (t[i] - t[i - 1]);
      return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k];
    }
  }
  return p[p.length - 1];
}

/** Messzeiten: Abfahrt, alle intervalH Stunden, Ankunft (ein Schritt kurz vor der Ankunft entfällt). */
export function sampleTimes(depMs: number, arrMs: number, intervalH: number): number[] {
  const step = intervalH * 3600_000;
  const out = [depMs];
  for (let t = depMs + step; t < arrMs - 30 * 60_000; t += step) out.push(t);
  out.push(arrMs);
  return out;
}

const BFT_KN = [1, 3.5, 6.5, 10.5, 16.5, 21.5, 27.5, 33.5, 40.5, 47.5, 55.5, 63.5];
export function knToBft(kn: number): number {
  let b = 0;
  while (b < BFT_KN.length && kn >= BFT_KN[b]) b++;
  return b;
}

/** Grad (woher der Wind kommt) → N, NE … */
export function degToDir(deg: number): string {
  return DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** WMO-Wettercode → sun, fair, cloud, rain, storm, haze */
export function codeToSky(code: number): string {
  if (code === 0) return 'sun';
  if (code === 1 || code === 2) return 'fair';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'haze';
  if (code >= 95) return 'storm';
  if (code >= 51) return 'rain';
  return '';
}
const SKY_RANK = ['sun', 'fair', 'cloud', 'haze', 'rain', 'storm'];

interface Hourly {
  time: number[];
  wind_speed_10m: (number | null)[];
  wind_direction_10m: (number | null)[];
  wind_gusts_10m: (number | null)[];
  pressure_msl: (number | null)[];
  weather_code: (number | null)[];
}

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function hhmm(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Wert zur Zeit s (Sekunden) linear zwischen den Stunden; Richtung über Windvektoren. */
function at(h: Hourly, s: number): { kn: number; gust: number | null; deg: number; hPa: number | null; code: number | null } | null {
  const i = h.time.findIndex((t, k) => t <= s && (h.time[k + 1] ?? Infinity) > s);
  if (i < 0) return null;
  const j = Math.min(i + 1, h.time.length - 1);
  const k = j === i ? 0 : (s - h.time[i]) / (h.time[j] - h.time[i]);
  const lin = (a: (number | null)[]): number | null => {
    const x = a[i], y = a[j];
    if (x == null) return y ?? null;
    if (y == null) return x;
    return x + (y - x) * k;
  };
  const sp = (n: number) => h.wind_speed_10m[n] ?? 0;
  const dr = (n: number) => (h.wind_direction_10m[n] ?? 0) * DEG;
  const u = sp(i) * Math.sin(dr(i)) * (1 - k) + sp(j) * Math.sin(dr(j)) * k;
  const v = sp(i) * Math.cos(dr(i)) * (1 - k) + sp(j) * Math.cos(dr(j)) * k;
  const kn = lin(h.wind_speed_10m);
  if (kn == null) return null;
  return {
    kn,
    gust: lin(h.wind_gusts_10m),
    deg: ((Math.atan2(u, v) / DEG) + 360) % 360,
    hPa: lin(h.pressure_msl),
    code: (k < 0.5 ? h.weather_code[i] : h.weather_code[j]) ?? null,
  };
}

/** Basisadresse: jüngere Tage über die Vorhersage-Schnittstelle, ältere aus dem Archiv. */
function endpoint(dateMs: number): string {
  const days = (Date.now() - dateMs) / 86400_000;
  return days > 85
    ? 'https://historical-forecast-api.open-meteo.com/v1/forecast'
    : 'https://api.open-meteo.com/v1/forecast';
}

export class WeatherFetchError extends Error {}

/** Holt die Messpunkte mit einer Anfrage und fasst den Tag zusammen. */
export async function fetchDayWeather(r: RouteData, intervalH: number): Promise<Weather> {
  const period = sailingPeriod(r);
  if (!period) throw new WeatherFetchError('Diese Route hat keine Uhrzeiten. Bitte die GPX-Datei neu laden.');
  const times = sampleTimes(period.depMs, period.arrMs, intervalH);
  const pos = times.map((t) => positionAt(r, t)).map(([lon, lat]) => [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10]);
  // gleiche gerundete Positionen nur einmal anfragen
  const keys = [...new Set(pos.map((p) => `${p[1]},${p[0]}`))];
  const locOf = pos.map((p) => keys.indexOf(`${p[1]},${p[0]}`));
  const q = new URLSearchParams({
    latitude: keys.map((k) => k.split(',')[0]).join(','),
    longitude: keys.map((k) => k.split(',')[1]).join(','),
    hourly: 'wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,weather_code',
    wind_speed_unit: 'kn',
    timeformat: 'unixtime',
    timezone: 'GMT',
    cell_selection: 'sea',
    start_date: isoDate(times[0] - 3600_000),
    end_date: isoDate(times[times.length - 1] + 3600_000),
  });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new WeatherFetchError('Kein Netz. Später nochmal versuchen oder die Werte von Hand eintragen.');
  }
  let res: Response;
  try {
    res = await fetch(`${endpoint(times[0])}?${q}`);
  } catch {
    throw new WeatherFetchError('Open-Meteo ist gerade nicht erreichbar. Später nochmal versuchen oder von Hand eintragen.');
  }
  const json = (await res.json().catch(() => null)) as unknown;
  if (!res.ok || !json) {
    const reason = (json as { reason?: string } | null)?.reason;
    throw new WeatherFetchError(`Open-Meteo hat abgelehnt${reason ? `: ${reason}` : ''}.`);
  }
  const list = (Array.isArray(json) ? json : [json]) as { hourly?: Hourly }[];

  const samples: WxSample[] = [];
  times.forEach((ms, n) => {
    const h = list[locOf[n]]?.hourly;
    const v = h ? at(h, Math.round(ms / 1000)) : null;
    if (!v) return;
    samples.push({
      ms,
      hm: hhmm(ms),
      kind: n === 0 ? 'dep' : n === times.length - 1 ? 'arr' : '',
      kn: Math.round(v.kn),
      gust: v.gust == null ? null : Math.round(v.gust),
      deg: Math.round(v.deg),
      bft: knToBft(v.kn),
      dir: degToDir(v.deg),
      hPa: v.hPa == null ? null : Math.round(v.hPa),
      sky: v.code == null ? '' : codeToSky(v.code),
    });
  });
  if (!samples.length) throw new WeatherFetchError('Open-Meteo hat für diesen Tag keine Werte geliefert.');
  return summarize(samples);
}

/** Tageswerte aus den Messpunkten: mittlerer Wind, mittlere Richtung, typisches Wetter, Druck mit Tendenz. */
export function summarize(samples: WxSample[]): Weather {
  const n = samples.length;
  const kn = samples.reduce((a, s) => a + s.kn, 0) / n;
  let u = 0, v = 0;
  for (const s of samples) {
    u += Math.max(s.kn, 0.1) * Math.sin(s.deg * DEG);
    v += Math.max(s.kn, 0.1) * Math.cos(s.deg * DEG);
  }
  const deg = ((Math.atan2(u, v) / DEG) + 360) % 360;
  // Gewitter zählt sofort, sonst das häufigste Wetter (bei Gleichstand das schlechtere)
  const skies = samples.map((s) => s.sky).filter(Boolean);
  let sky = '';
  if (skies.includes('storm')) sky = 'storm';
  else if (skies.length) {
    const count = (x: string) => skies.filter((y) => y === x).length;
    sky = [...new Set(skies)].sort((a, b) => count(b) - count(a) || SKY_RANK.indexOf(b) - SKY_RANK.indexOf(a))[0];
  }
  const p = samples.filter((s) => s.hPa != null).map((s) => s.hPa as number);
  const pressure = p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : null;
  const diff = p.length >= 2 ? p[p.length - 1] - p[0] : 0;
  return {
    bft: knToBft(kn),
    dir: kn < 1 ? '' : degToDir(deg),
    sky,
    pressure,
    trend: p.length >= 2 ? (diff >= 1 ? 'up' : diff <= -1 ? 'down' : 'steady') : '',
    samples,
    source: 'open-meteo',
  };
}
