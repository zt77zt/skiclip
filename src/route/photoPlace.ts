import type { PhotoMeta } from '../media/exif';
import { distanceM, type RouteData } from './gpx';

/** Wo ein Foto auf der Tagesroute liegt: Index des Routenpunkts und woher wir das wissen. */
export interface PhotoPlace {
  index: number;
  how: 'gps' | 'time';
}

/** Spielraum vor dem ersten und nach dem letzten GPX-Punkt (Fotos im Hafen) */
const TIME_SLACK_SEC = 20 * 60;
/** GPS-Fotos weiter weg von der Spur gehören nicht zu diesem Tag */
const MAX_GPS_DIST_M = 3000;

export function placePhoto(route: RouteData, meta: PhotoMeta | null | undefined): PhotoPlace | null {
  if (!meta || route.points.length < 2) return null;
  if (meta.lat !== null && meta.lon !== null) {
    let best = -1;
    let bestD = Infinity;
    route.points.forEach(([lon, lat], i) => {
      const d = distanceM({ lat, lon }, { lat: meta.lat!, lon: meta.lon! });
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best >= 0 && bestD <= MAX_GPS_DIST_M) return { index: best, how: 'gps' };
  }
  const ts = route.tSec;
  if (meta.timeMs !== null && route.startMs !== undefined && ts && ts.length === route.points.length) {
    const t = (meta.timeMs - route.startMs) / 1000;
    const last = ts[ts.length - 1];
    if (t < -TIME_SLACK_SEC || t > last + TIME_SLACK_SEC) return null;
    // erster Punkt, der zur Aufnahmezeit oder danach liegt
    let lo = 0;
    let hi = ts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ts[mid] < t) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0 && t - ts[lo - 1] < ts[lo] - t) lo--;
    return { index: lo, how: 'time' };
  }
  return null;
}

export const MAP_PHOTOS_KEY = 'toernclip.mapPhotos';
export function mapPhotosOn(): boolean {
  return localStorage.getItem(MAP_PHOTOS_KEY) !== '0';
}

/** Die Routenkarte wird mit Fotos etwas länger, damit jedes Foto kurz zu sehen ist. */
export function routeExtraSec(placed: number): number {
  return placed > 0 ? Math.min(3, 0.6 + 0.3 * placed) : 0;
}

/** Kurzer Grund, warum ein Foto nicht auf der Karte liegt (für die Fotoliste). */
export function photoPlaceReason(route: RouteData, meta: PhotoMeta | null | undefined, file: File, manual = false): string {
  if (meta === undefined) return '';
  const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
  const hasGps = !!meta && meta.lat !== null && meta.lon !== null;
  if (!meta || (meta.timeMs === null && !hasGps)) {
    return heic
      ? 'Nicht auf der Karte: HEIC-Fotos kann die App noch nicht lesen.'
      : 'Nicht auf der Karte: keine Aufnahmezeit im Foto (z. B. über WhatsApp erhalten, Screenshot oder bearbeitet).';
  }
  if (meta.timeMs === null) return 'Nicht auf der Karte: Foto-Position liegt über 3 km von der Route entfernt.';
  if (route.startMs === undefined || !route.tSec?.length) {
    return 'Nicht auf der Karte: GPX bitte noch einmal laden (wurde vor dem Update geladen).';
  }
  const end = route.startMs + route.tSec[route.tSec.length - 1] * 1000;
  const hm = (ms: number) => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const day = (ms: number) => new Date(ms).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  const shot = day(meta.timeMs) !== day(route.startMs) ? `${day(meta.timeMs)} ${hm(meta.timeMs)}` : hm(meta.timeMs);
  return `Nicht auf der Karte: ${manual ? 'eingestellt' : 'aufgenommen'} ${shot} Uhr, GPX läuft ${day(route.startMs)} ${hm(route.startMs)} bis ${hm(end)} Uhr.`;
}

/** Von Hand gesetzte Uhrzeit „HH:MM“ am Tag der GPX (Zeitzone des Handys) als Foto-Zeit. */
export function manualMeta(route: RouteData, hhmm: string): PhotoMeta | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!m || route.startMs === undefined) return null;
  const d = new Date(route.startMs);
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Number(m[1]), Number(m[2])).getTime();
  return { timeMs: t, timeHasZone: false, lat: null, lon: null };
}

/** Aufnahmezeit als „HH:MM“ in der Zeitzone des Handys, oder '' */
export function metaHm(meta: PhotoMeta | null | undefined): string {
  if (!meta || meta.timeMs === null) return '';
  const d = new Date(meta.timeMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
