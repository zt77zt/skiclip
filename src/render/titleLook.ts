/**
 * Titelbild des Tagesfilms mit Wow-Effekt:
 * - Foto (oder Standbild aus einem Clip) hinter dem Titel, selbst wählbar
 * - Farbstimmung (Eisblau, Alpenglühen, Sonnig, Neutral), einmal vorab ins Bild gerechnet
 * - Bild startet dunkel und unscharf, wird scharf und hell, während der Text erscheint, dazu langsamer Zoom
 * - fallender Schnee in vier Stärken
 *
 * Alles Teure (Farbfilter, Weichzeichnen, Vignette) passiert einmal in prepareTitleBackdrop();
 * pro Bild werden nur fertige Ebenen gezeichnet, damit es auf dem Handy flüssig bleibt.
 */
import { VIDEO } from '../config';
import { coverRect } from '../media/photo';
import { smooth } from './timeline';

export type TitleMood = 'ice' | 'alpen' | 'sunny' | 'neutral';
export type SnowLevel = 'off' | 'light' | 'medium' | 'heavy';

export const TITLE_MOODS: { id: TitleMood; label: string }[] = [
  { id: 'ice', label: '❄️ Eisblau' },
  { id: 'alpen', label: '🌄 Alpenglühen' },
  { id: 'sunny', label: '☀️ Sonnig' },
  { id: 'neutral', label: '⚪ Neutral' },
];

export const SNOW_LEVELS: { id: SnowLevel; label: string }[] = [
  { id: 'off', label: 'Aus' },
  { id: 'light', label: 'Leicht' },
  { id: 'medium', label: 'Mittel' },
  { id: 'heavy', label: 'Stark' },
];

/** Gespeicherte Einstellung des Titelbilds (pro Tag). */
export interface TitleLookSettings {
  mood: TitleMood;
  snow: SnowLevel;
  /** '' = automatisch (erste Aufnahme), 'none' = ohne Foto, sonst Kennung der Aufnahme */
  source: string;
}

export const DEFAULT_TITLE_LOOK: TitleLookSettings = { mood: 'ice', snow: 'light', source: '' };

/** Liest eine gespeicherte Einstellung; Unbekanntes fällt auf den Standard zurück. */
export function normalizeTitleLook(raw: unknown, fallback: TitleLookSettings = DEFAULT_TITLE_LOOK): TitleLookSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mood = TITLE_MOODS.some((m) => m.id === o.mood) ? (o.mood as TitleMood) : fallback.mood;
  const snow = SNOW_LEVELS.some((s) => s.id === o.snow) ? (o.snow as SnowLevel) : fallback.snow;
  const source = typeof o.source === 'string' ? o.source : fallback.source;
  return { mood, snow, source };
}

/** Anzahl Schneeflocken je Stärke. */
export function snowCount(level: SnowLevel): number {
  return { off: 0, light: 70, medium: 160, heavy: 300 }[level];
}

interface MoodDef {
  /** Farbfilter fürs Foto (einmalig) */
  filter: string;
  /** Farbverlauf von oben nach unten, mit „soft-light“ übers Foto gelegt; leer = keine Tönung */
  tint: [number, string][];
  /** Stärke der Tönung 0..1 */
  tintAlpha: number;
  /** warmes Licht oben rechts (Sonne, Alpenglühen) */
  glow?: string;
  /** Himmel ohne Foto (oben → unten) */
  sky: [number, string][];
}

const MOODS: Record<TitleMood, MoodDef> = {
  ice: {
    filter: 'saturate(1.05) contrast(1.12) hue-rotate(-6deg)',
    tint: [[0, '#2f9bff'], [0.55, '#1f5fd0'], [1, '#06173f']],
    tintAlpha: 1,
    glow: 'rgba(120, 200, 255, 0.22)',
    sky: [[0, '#0e2440'], [0.65, '#1b3a5c'], [1, '#0a1a2e']],
  },
  alpen: {
    filter: 'saturate(1.25) contrast(1.1)',
    tint: [[0, '#ff6a2e'], [0.45, '#ff7fae'], [1, '#3e1a6e']],
    tintAlpha: 1,
    glow: 'rgba(255, 130, 80, 0.45)',
    sky: [[0, '#1c1838'], [0.5, '#7a3768'], [0.75, '#e07a5c'], [1, '#2a1630']],
  },
  sunny: {
    filter: 'saturate(1.45) contrast(1.15) brightness(1.08) sepia(0.12)',
    tint: [[0, '#ffbf3f'], [0.5, '#ffe2a0'], [1, '#3d8fe0']],
    tintAlpha: 0.9,
    glow: 'rgba(255, 220, 130, 0.55)',
    sky: [[0, '#0f4c8a'], [0.6, '#3d8fd6'], [1, '#8cc6ee']],
  },
  neutral: {
    filter: 'contrast(1.06)',
    tint: [],
    tintAlpha: 0,
    sky: [[0, '#1a1d22'], [0.65, '#3a3f47'], [1, '#111316']],
  },
};

/** Himmelfarben ohne Foto (für drawCardBackground). */
export function moodSky(mood: TitleMood): [number, string][] {
  return MOODS[mood].sky;
}

/** Wie weit das Bild über die Titeldauer hineinzoomt (10 %). */
const ZOOM = 0.1;

/** Vorbereitete Ebenen des Titelbilds. */
export interface TitleBackdrop {
  /** Foto mit Farbstimmung, etwas größer als das Video (für den Zoom) */
  sharp: HTMLCanvasElement;
  /** dieselbe Ebene stark weichgezeichnet, in 1/4-Auflösung */
  soft: HTMLCanvasElement;
  /** Vignette und dunkles Band hinter dem Text (fest, zoomt nicht mit) */
  shade: HTMLCanvasElement;
}

export interface TitleLook {
  mood: TitleMood;
  snow: SnowLevel;
  backdrop: TitleBackdrop | null;
}

function canvas(w: number, h: number): HTMLCanvasElement {
  return Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
}

/** Rechnet Farbstimmung, Weichzeichner und Schatten einmal vorab. */
export function prepareTitleBackdrop(src: CanvasImageSource & { width: number; height: number }, mood: TitleMood): TitleBackdrop {
  const W = VIDEO.width;
  const H = VIDEO.height;
  const def = MOODS[mood];
  const SW = W * (1 + ZOOM);
  const SH = H * (1 + ZOOM);

  const sharp = canvas(SW, SH);
  const g = sharp.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  const r = coverRect(src.width, src.height, sharp.width, sharp.height);
  g.filter = def.filter;
  g.drawImage(src, r.x, r.y, r.w, r.h);
  g.filter = 'none';
  if (def.tint.length) {
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = def.tintAlpha;
    const lg = g.createLinearGradient(0, 0, 0, sharp.height);
    for (const [at, c] of def.tint) lg.addColorStop(at, c);
    g.fillStyle = lg;
    g.fillRect(0, 0, sharp.width, sharp.height);
    g.restore();
  }
  if (def.glow) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const rg = g.createRadialGradient(sharp.width * 0.85, sharp.height * 0.08, 0, sharp.width * 0.85, sharp.height * 0.08, sharp.width * 0.9);
    rg.addColorStop(0, def.glow);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, sharp.width, sharp.height);
    g.restore();
  }

  // weichgezeichnet in kleiner Auflösung (billig), Ränder durch Überzeichnen ohne Transparenz
  const sw = Math.round(W / 4);
  const sh = Math.round(H / 4);
  const small = canvas(sw, sh);
  small.getContext('2d')!.drawImage(sharp, 0, 0, sw, sh);
  const soft = canvas(sw, sh);
  const sg = soft.getContext('2d')!;
  sg.filter = 'blur(9px)';
  sg.drawImage(small, -24, -24, sw + 48, sh + 48);
  sg.filter = 'none';

  // Vignette und ruhiges, dunkles Band hinter dem Text (Text liegt um 42 % der Höhe)
  const shade = canvas(W, H);
  const hg = shade.getContext('2d')!;
  const band = hg.createLinearGradient(0, 0, 0, H);
  band.addColorStop(0, 'rgba(0,0,0,0.30)');
  band.addColorStop(0.25, 'rgba(0,0,0,0.38)');
  band.addColorStop(0.42, 'rgba(0,0,0,0.55)');
  band.addColorStop(0.62, 'rgba(0,0,0,0.22)');
  band.addColorStop(1, 'rgba(0,0,0,0.45)');
  hg.fillStyle = band;
  hg.fillRect(0, 0, W, H);
  const vig = hg.createRadialGradient(W / 2, H * 0.45, W * 0.35, W / 2, H * 0.45, H * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.55)');
  hg.fillStyle = vig;
  hg.fillRect(0, 0, W, H);

  return { sharp, soft, shade };
}

/** Wie weit das Bild „aufgewacht“ ist: 0 dunkel und unscharf, 1 hell und scharf. */
export function revealAt(local: number): number {
  return smooth((local - 0.1) / 1.9);
}

/** Zeichnet das Foto des Titels mit Aufblenden, Schärfe und langsamem Zoom. */
export function drawTitleBackdrop(ctx: CanvasRenderingContext2D, b: TitleBackdrop, local: number, totalSec: number): void {
  const W = VIDEO.width;
  const H = VIDEO.height;
  const p = Math.min(1, Math.max(0, local / totalSec));
  // sanft hinein: schnell am Anfang, ruhig am Ende
  const z = 1 + ZOOM * (1 - Math.pow(1 - p, 2));
  const w = W * z;
  const h = H * z;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  const rev = revealAt(local);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = 1;
  ctx.drawImage(b.sharp, x, y, w, h);
  if (rev < 1) {
    ctx.globalAlpha = 1 - rev;
    ctx.drawImage(b.soft, x, y, w, h);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(b.shade, 0, 0, W, H);
  // dunkel starten, hell werden
  const dark = 0.75 * (1 - rev);
  if (dark > 0.002) {
    ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

let flake: HTMLCanvasElement | null = null;
/** Weiche Schneeflocke als kleines Bild (schneller als Kreise mit Verlauf). */
function flakeSprite(): HTMLCanvasElement {
  if (flake) return flake;
  const c = canvas(32, 32);
  const g = c.getContext('2d')!;
  const rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 32, 32);
  flake = c;
  return c;
}

function hash(k: number, s: number): number {
  const v = Math.sin(k * s) * 43758.5453;
  return v - Math.floor(v);
}

/**
 * Fallender Schnee in drei Tiefen: hinten klein und langsam, vorne groß, schnell und etwas unscharf.
 * Feste Verteilung, damit Vorschau und Video gleich aussehen.
 */
export function drawSnow(ctx: CanvasRenderingContext2D, level: SnowLevel, t: number, fadeIn = 1): void {
  const n = snowCount(level);
  if (!n) return;
  const W = VIDEO.width;
  const H = VIDEO.height;
  const sprite = flakeSprite();
  ctx.save();
  for (let k = 0; k < n; k++) {
    const depth = hash(k, 12.9898); // 0 hinten … 1 vorne
    const size = 6 + depth * depth * 26;
    const speed = 70 + depth * 260;
    const sway = 10 + depth * 30;
    const x = hash(k, 78.233) * (W + 80) - 40 + Math.sin(t * (0.6 + depth) + k) * sway;
    const y = ((hash(k, 39.425) * (H + 100) + t * speed) % (H + 100)) - 50;
    ctx.globalAlpha = fadeIn * (0.35 + depth * 0.55);
    ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
  }
  ctx.restore();
}
