import { brush, ink, oil, tear, watercolor } from './art';
import { fade, flash, pageTurn, polaroid, slideLeft, slideUp, tiles, zoom } from './classic';
import type { TransitionDef } from './types';
import { carve, frost, goggles, powder, snowstorm } from './winter';
import { cube, drop, flag, sand, shatter, whirlpool } from './wow';

export type { TransitionDef, TransitionFn } from './types';

/**
 * Alle Übergänge. Neuer Übergang: Funktion in classic.ts, winter.ts, wow.ts oder art.ts schreiben und hier eintragen,
 * danach bei Bedarf in STYLES einem Stil zuordnen.
 */
export const TRANSITIONS: TransitionDef[] = [
  fade,
  slideLeft,
  slideUp,
  zoom,
  pageTurn,
  polaroid,
  tiles,
  flash,
  snowstorm,
  powder,
  goggles,
  frost,
  carve,
  shatter,
  cube,
  whirlpool,
  drop,
  flag,
  sand,
  watercolor,
  ink,
  brush,
  tear,
  oil,
];

const byId = new Map(TRANSITIONS.map((t) => [t.id, t]));

export function getTransition(id: string): TransitionDef {
  return byId.get(id) ?? fade;
}

export type StyleId = 'mix' | 'ruhig' | 'winter' | 'dynamisch' | 'kunst';

export interface StyleDef {
  id: StyleId;
  name: string;
  /** Übergänge mit Gewicht (höher = häufiger). */
  pool: Record<string, number>;
  /** Faktor auf die Standarddauer. */
  speed: number;
}

export const STYLES: StyleDef[] = [
  { id: 'mix', name: 'Gemischt', pool: Object.fromEntries(TRANSITIONS.map((t) => [t.id, 1])), speed: 1 },
  { id: 'ruhig', name: 'Ruhig', pool: { fade: 3, zoom: 1, snowstorm: 1, frost: 1, 'page-turn': 1, polaroid: 1, watercolor: 1 }, speed: 1.2 },
  { id: 'winter', name: 'Winter', pool: { snowstorm: 2, powder: 2, goggles: 2, frost: 2, carve: 2, fade: 1, zoom: 1, flash: 1, watercolor: 1 }, speed: 1 },
  { id: 'dynamisch', name: 'Dynamisch', pool: { 'slide-left': 2, 'slide-up': 2, zoom: 2, powder: 1, goggles: 1, carve: 2, flash: 2, tiles: 1, shatter: 1, cube: 2, sand: 1, brush: 1, tear: 1 }, speed: 0.75 },
  { id: 'kunst', name: 'Künstlerisch', pool: { watercolor: 2, ink: 2, brush: 2, tear: 2, oil: 2, fade: 1 }, speed: 1 },
];

export function getStyle(id: string): StyleDef {
  return STYLES.find((s) => s.id === id) ?? STYLES[0];
}

export function transitionSeconds(id: string, style: StyleId): number {
  return getTransition(id).duration * getStyle(style).speed;
}
