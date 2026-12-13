/**
 * Wind und Wetter eines Tages, von Hand eingetragen oder auf Wunsch bei Open-Meteo geholt
 * (src/weatherFetch.ts, nur mit Netz).
 * Richtungen intern englisch (N, NE, E …), Anzeige je Sprache (deutsch mit O für Ost).
 */
import type { Lang } from './i18n';

export interface Weather {
  /** Windstärke in Beaufort, null = nicht angegeben */
  bft: number | null;
  /** Windrichtung N, NE, E, SE, S, SW, W, NW oder leer */
  dir: string;
  /** Himmel: sun, fair, cloud, rain, storm, haze oder leer */
  sky: string;
  /** Luftdruck auf Meereshöhe in hPa */
  pressure?: number | null;
  /** Tendenz über den Tag: up, steady, down oder leer */
  trend?: string;
  /** Messpunkte unterwegs (Abfahrt, alle paar Stunden, Ankunft), von Open-Meteo */
  samples?: WxSample[];
  source?: 'open-meteo';
}

export interface WxSample {
  /** Zeitpunkt (ms) und Uhrzeit wie auf dem Handy beim Holen */
  ms: number;
  hm: string;
  /** dep = Abfahrt, arr = Ankunft */
  kind: 'dep' | 'arr' | '';
  /** mittlerer Wind und Böen in Knoten, Richtung in Grad (woher) */
  kn: number;
  gust: number | null;
  deg: number;
  bft: number;
  dir: string;
  hPa: number | null;
  sky: string;
}

export const EMPTY_WEATHER: Weather = { bft: null, dir: '', sky: '' };

export const TRENDS: { id: string; arrow: string; de: string; pl: string; en: string }[] = [
  { id: 'up', arrow: '↗', de: 'steigend', pl: 'rośnie', en: 'rising' },
  { id: 'steady', arrow: '→', de: 'gleichbleibend', pl: 'stałe', en: 'steady' },
  { id: 'down', arrow: '↘', de: 'fallend', pl: 'spada', en: 'falling' },
];

/** „1016 hPa ↗“ – leer ohne Druck */
export function pressureText(w: Weather | null | undefined): string {
  if (!w || w.pressure == null) return '';
  const tr = TRENDS.find((x) => x.id === w.trend);
  return `${w.pressure} hPa${tr ? ` ${tr.arrow}` : ''}`;
}

export const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export const SKIES: { id: string; emoji: string; de: string; pl: string; en: string }[] = [
  { id: 'sun', emoji: '☀️', de: 'sonnig', pl: 'słonecznie', en: 'sunny' },
  { id: 'fair', emoji: '🌤️', de: 'heiter', pl: 'pogodnie', en: 'fair' },
  { id: 'cloud', emoji: '☁️', de: 'bewölkt', pl: 'pochmurno', en: 'cloudy' },
  { id: 'rain', emoji: '🌧️', de: 'Regen', pl: 'deszcz', en: 'rain' },
  { id: 'storm', emoji: '⛈️', de: 'Gewitter', pl: 'burza', en: 'thunderstorm' },
  { id: 'haze', emoji: '🌫️', de: 'diesig', pl: 'mgła', en: 'hazy' },
];

/** Richtung in der Sprache: deutsch „NO“, „O“, „SO“; sonst wie gespeichert */
export function dirLabel(dir: string, lang: Lang): string {
  if (lang !== 'de') return dir;
  return dir.replace(/E/g, 'O');
}

export function hasWeather(w: Weather | null | undefined): w is Weather {
  return !!w && (w.bft !== null || !!w.dir || !!w.sky || w.pressure != null);
}

/** „4 Bft NW“, „4°B NW“, „F4 NW“ – leer ohne Wind */
export function windText(w: Weather, lang: Lang): string {
  const dir = w.dir ? dirLabel(w.dir, lang) : '';
  if (w.bft === null) return dir;
  const b = lang === 'pl' ? `${w.bft}°B` : lang === 'en' ? `F${w.bft}` : `${w.bft} Bft`;
  return dir ? `${b} ${dir}` : b;
}

/** „☀️ 4 Bft NW“ für Film und PDF, mit withPressure „☀️ 4 Bft NW · 1016 hPa ↗“ */
export function weatherLine(w: Weather | null | undefined, lang: Lang, withPressure = false): string {
  if (!hasWeather(w)) return '';
  const sky = SKIES.find((s) => s.id === w.sky);
  const wind = windText(w, lang);
  // ohne Windangabe das Wetter in Worten, sonst steht nur ein Symbol da
  const line = [sky?.emoji ?? '', wind || (sky ? sky[lang] : '')].filter(Boolean).join(' ');
  const p = withPressure ? pressureText(w) : '';
  return [line, p].filter(Boolean).join(' · ');
}

/** Für die KI: „Wind 4 Bft aus NW, sonnig“ */
export function weatherForAi(w: Weather | null | undefined): string {
  if (!hasWeather(w)) return '';
  const parts: string[] = [];
  if (w.bft !== null) parts.push(`Wind ${w.bft} Bft${w.dir ? ` aus ${dirLabel(w.dir, 'de')}` : ''}`);
  else if (w.dir) parts.push(`Wind aus ${dirLabel(w.dir, 'de')}`);
  const sky = SKIES.find((s) => s.id === w.sky);
  if (sky) parts.push(sky.de);
  if (w.pressure != null) {
    const tr = TRENDS.find((x) => x.id === w.trend);
    parts.push(`Luftdruck ${w.pressure} hPa${tr ? ` ${tr.de}` : ''}`);
  }
  if (w.samples && w.samples.length > 1) {
    const kn = w.samples.map((s) => s.kn);
    parts.push(`Wind unterwegs ${Math.min(...kn)} bis ${Math.max(...kn)} kn`);
  }
  return parts.join(', ');
}
