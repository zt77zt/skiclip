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

/** Zeitspanne der GPX als „09:27“ bis „17:14“ (Zeitzone des Handys), oder null ohne Zeiten. */
export function gpxSpan(route: RouteData): { from: string; to: string } | null {
  if (route.startMs === undefined || !route.tSec?.length) return null;
  const hm = (ms: number) => {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  return { from: hm(route.startMs), to: hm(route.startMs + route.tSec[route.tSec.length - 1] * 1000) };
}

/** Kurzer Hinweis, wenn ein Foto nicht auf der Karte liegt: Grund in zwei, drei Wörtern und welche Uhrzeit passt. */
export function photoPlaceReason(route: RouteData, meta: PhotoMeta | null | undefined, file: File, manual = false): string {
  if (meta === undefined) return '';
  const span = gpxSpan(route);
  if (!span) return 'GPX bitte neu laden.';
  const ask = `Uhrzeit zwischen ${span.from} und ${span.to} eintragen.`;
  if (manual) return ask;
  const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
  if (!meta || meta.timeMs === null) return `${heic ? 'HEIC-Foto' : 'Keine Aufnahmezeit'}. ${ask}`;
  const d = new Date(meta.timeMs);
  const sameDay = new Date(route.startMs!).toDateString() === d.toDateString();
  return `${sameDay ? 'Passt zeitlich nicht' : 'Anderer Tag'}. ${ask}`;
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
