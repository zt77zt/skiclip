/**
 * Story-Bild pro Tag (Variante B, von Tomek gewählt): Foto vollflächig im Hochformat 1080 × 1920,
 * oben Datum und „Start → Ziel“, unten links die Route als Kärtchen, rechts daneben die Zahlen.
 * Für WhatsApp-Status und Instagram-Story. Enthält nur Orte, Zahlen und das Foto, keine GPS-Punkte.
 */
import type { RouteData } from '../route/gpx';
import { avgKn } from '../route/gpx';
import type { DayInfo } from './cards';
import { drawRouteCard, prepareRouteMap, type MapStyle } from './routeCard';
import type { BoatKind } from './boat';
import { FilmText, type Lang } from '../i18n';
import { drawLogo } from '../brand/logo';
import { font } from './text';
import { coverRect } from '../media/photo';
import { weatherLine } from '../weather';

export const STORY_W = 1080;
export const STORY_H = 1920;

const ACCENT = '#ffb547';

const STR: Record<Lang, { day: string; distance: string; underway: string; avg: string; top: string; wind: string }> = {
  de: { day: 'Tag', distance: 'Strecke', underway: 'unterwegs', avg: 'Ø Tempo', top: 'max. Tempo', wind: 'Wetter' },
  pl: { day: 'Dzień', distance: 'Dystans', underway: 'w rejsie', avg: 'śr. prędkość', top: 'maks. prędkość', wind: 'Pogoda' },
  en: { day: 'Day', distance: 'Distance', underway: 'under way', avg: 'avg. speed', top: 'top speed', wind: 'Weather' },
};

export interface StoryInput {
  /** Foto oder Standbild aus einem Clip */
  photo: CanvasImageSource & { width: number; height: number };
  info: DayInfo;
  route: RouteData | null;
  mapStyle: MapStyle;
  boat: BoatKind;
  ft: FilmText;
  /** „Tag 3“ im Törn, null ohne Törn */
  dayNo: number | null;
  /** Fußzeile, z. B. „Amalfiküste 2026 · tomzimi.eu“ */
  footer: string;
}

function num(n: number, lang: Lang): string {
  return n.toLocaleString(lang === 'de' ? 'de-DE' : lang === 'pl' ? 'pl-PL' : 'en-GB', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/** „7:47 h“ */
function hm(sec: number): string {
  const m = Math.round(sec / 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`;
}

/** Zahlen für die rechte Spalte (Wert, Beschriftung) */
export function storyStats(route: RouteData | null, info: DayInfo, ft: FilmText): [string, string][] {
  const lang = ft.langs.primary;
  const s = STR[lang];
  const out: [string, string][] = [];
  if (route) {
    out.push([ft.nm(route.distanceNm), s.distance]);
    if (route.durationSec) out.push([hm(route.durationSec), s.underway]);
    const avg = avgKn(route);
    if (avg !== null) out.push([`${num(avg, lang)} kn`, s.avg]);
  }
  const wx = weatherLine(info.weather, lang);
  if (wx) out.push([wx, s.wind]);
  else if (route?.maxKn) out.push([`${num(route.maxKn, lang)} kn`, s.top]);
  return out;
}

/** Ausschnitt der Routenkarte (wie im Film am Ende der Animation, mit Boot am Ziel) */
async function mapInset(input: StoryInput, w: number, h: number): Promise<HTMLCanvasElement | null> {
  const route = input.route;
  if (!route || route.points.length < 2) return null;
  await prepareRouteMap(route, input.mapStyle).catch(() => false);
  const full = Object.assign(document.createElement('canvas'), { width: STORY_W, height: STORY_H });
  const start = input.info.start.trim();
  const dest = input.info.dest.trim() || input.info.bay.trim();
  drawRouteCard(
    full.getContext('2d')!,
    route,
    { ...input.info, dayText: '' },
    99,
    { headline: ' ', startLabel: start, endLabel: dest, statsSub: [], boat: { kind: input.boat, view: 'top' }, mapStyle: input.mapStyle },
    input.ft,
  );
  // Kartenbereich der Routenkarte (ohne Kopfzeile und Zahlen) als Ausschnitt in w × h
  const sx = 40, sy = 280, sw = 1000, sh = 1180;
  const k = Math.max(w / sw, h / sh);
  const cw = w / k, ch = h / k;
  const out = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const o = out.getContext('2d')!;
  o.imageSmoothingQuality = 'high';
  o.drawImage(full, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, w, h);
  return out;
}

/** Text so verkleinern, dass er in maxW passt */
function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, min: number, maxW: number): number {
  let s = size;
  ctx.font = font(weight, s);
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 4;
    ctx.font = font(weight, s);
  }
  return s;
}

export async function drawStory(input: StoryInput): Promise<HTMLCanvasElement> {
  const W = STORY_W, H = STORY_H, M = 60;
  const lang = input.ft.langs.primary;
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Foto vollflächig
  ctx.fillStyle = '#0b1f33';
  ctx.fillRect(0, 0, W, H);
  const r = coverRect(input.photo.width, input.photo.height, W, H);
  ctx.drawImage(input.photo, r.x, r.y, r.w, r.h);

  // Abdunkeln oben und unten, damit die Schrift lesbar bleibt
  let g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 560);
  g = ctx.createLinearGradient(0, 1150, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.45, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0.8)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1150, W, H - 1150);

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 12;

  // Kopf: „TAG 1 · FREITAG, 9. OKTOBER 2026“
  const date = input.ft.date(input.info.date)[0] ?? '';
  const head = [input.dayNo ? `${STR[lang].day} ${input.dayNo}` : '', date].filter(Boolean).join(' · ').toLocaleUpperCase(lang);
  let y = 110;
  if (head) {
    ctx.fillStyle = ACCENT;
    fitFont(ctx, head, 700, 36, 26, W - 2 * M);
    ctx.fillText(head, M, y);
    y += 52;
  }

  // Titel: Start / → Ziel in zwei Zeilen (eine Zeile, wenn es nur einen Ort gibt)
  const start = input.info.start.trim();
  const dest = input.info.dest.trim() || input.info.bay.trim();
  const lines = start && dest && start !== dest ? [start, `→ ${dest}`] : [start || dest].filter(Boolean);
  if (lines.length) {
    ctx.fillStyle = '#fff';
    const size = Math.min(...lines.map((l) => fitFont(ctx, l, 800, 100, 56, W - 2 * M)));
    ctx.font = font(800, size);
    for (const l of lines) {
      ctx.fillText(l, M, y);
      y += size * 1.08;
    }
  }

  // Unten: Kärtchen links, Zahlen rechts
  const stats = storyStats(input.route, input.info, input.ft);
  const cardW = 400, cardH = 500, cardY = 1250;
  const map = await mapInset(input, cardW, cardH);
  ctx.shadowColor = 'transparent';
  let statX = M;
  if (map) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 30;
    ctx.beginPath();
    ctx.roundRect(M, cardY, cardW, cardH, 26);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(M, cardY, cardW, cardH, 26);
    ctx.clip();
    ctx.drawImage(map, M, cardY);
    ctx.restore();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(M, cardY, cardW, cardH, 26);
    ctx.stroke();
    statX = M + cardW + 50;
  }

  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  const statW = W - M - statX;
  // ohne Karte die Zahlen unten untereinander, mit Karte neben dem Kärtchen
  const rowH = map ? 124 : 130;
  let sy = map ? cardY + 12 : cardY + cardH - stats.length * rowH + 10;
  for (const [v, l] of stats) {
    ctx.fillStyle = '#fff';
    fitFont(ctx, v, 800, 58, 34, statW);
    ctx.fillText(v, statX, sy);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = font(500, 28);
    ctx.fillText(l, statX + 2, sy + 66, statW);
    sy += rowH;
  }

  // Fußzeile: Logo + Törn und Webseite
  ctx.shadowColor = 'transparent';
  const lh = drawLogo(ctx, true, M, 1790, 110);
  if (input.footer) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = font(500, 28);
    const fx = lh ? M + 140 : M;
    ctx.textBaseline = 'middle';
    ctx.fillText(input.footer, fx, 1790 + (lh || 60) / 2, W - M - fx);
  }
  return c;
}
