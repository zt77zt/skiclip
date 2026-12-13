import { VIDEO } from '../config';
import type { RouteData } from '../route/gpx';
import { FilmText } from '../i18n';
import { drawSkierSide, drawSkierTop, type SkierView } from './skier';
import { placesInBox } from '../route/places';
import type { DayInfo } from './cards';
import { drawCardBackground, routeLabel } from './cards';
import { font } from './text';
import { smooth } from './timeline';

export const ROUTE_SEC = 5.5;
/** Zeit, in der die Linie gezeichnet wird (nach kurzer Pause am Anfang). */
const DRAW_START = 0.5;
export const DRAW_SEC = 3.2;

const ACCENT = '#ffb547';
const MUTED = '#a9bdd0';

interface Prepared {
  pts: { x: number; y: number }[];
  cum: number[];
  total: number;
  /** Geo -> Bild */
  project: (lon: number, lat: number) => { x: number; y: number };
  /** Bild -> Geo */
  unproject: (x: number, y: number) => { lon: number; lat: number };
}

/** Kartenstil: heller Schnee-Stil (Standard) oder dunkler Nachtstil */
export type MapStyle = 'nacht' | 'schnee';

interface StyleDef {
  seaTop: string;
  seaBottom: string;
  /** Flachwasser an der Küste */
  shallow: string;
  land: string;
  landLight: string;
  beach: string;
  coast: string;
  grid: string;
  gridText: string;
  placeText: string;
  placeDot: string;
  placeHalo: string;
  route: string;
  routeGlow: string;
  ghost: string;
  shade: string;
  rose: string;
}

const STYLES: Record<MapStyle, StyleDef> = {
  nacht: {
    seaTop: '#0f2a45', seaBottom: '#081726', shallow: 'rgba(120, 170, 210, 0.25)',
    land: '#2b4a3b', landLight: '#3d6150', beach: 'rgba(214, 200, 160, 0.55)', coast: 'rgba(235, 240, 225, 0.75)',
    grid: 'rgba(169, 189, 208, 0.13)', gridText: 'rgba(169, 189, 208, 0.6)',
    placeText: '#d9e6ef', placeDot: '#d9e6ef', placeHalo: 'rgba(6, 18, 31, 0.85)',
    route: ACCENT, routeGlow: 'rgba(255, 181, 71, 0.55)', ghost: '#ffffff', shade: '6, 18, 31', rose: '#a9bdd0',
  },
  // Weiß und Eisblau, ohne Online-Karte und ohne Höhenmodell
  schnee: {
    seaTop: '#f4f8fc', seaBottom: '#d6e6f3', shallow: 'rgba(255, 255, 255, 0.9)',
    land: '#e9f1f8', landLight: '#ffffff', beach: 'rgba(190, 210, 230, 0.6)', coast: 'rgba(92, 120, 150, 0.6)',
    grid: 'rgba(40, 90, 140, 0.16)', gridText: 'rgba(30, 70, 110, 0.7)',
    placeText: '#2d3b48', placeDot: '#2d3b48', placeHalo: 'rgba(244, 248, 252, 0.9)',
    route: '#d9480f', routeGlow: 'rgba(217, 72, 15, 0.3)', ghost: '#1c3d5a', shade: '14, 36, 64', rose: '#dbe7f1',
  },
};

const MAP_STYLE_KEY = 'skiclip.mapStyle';

/** Kartenstil eines Urlaubs, sonst der zuletzt gewählte (Standard: Schnee). */
export function mapStyleOf(t?: { mapStyle?: MapStyle } | null): MapStyle {
  const s = t?.mapStyle ?? localStorage.getItem(MAP_STYLE_KEY);
  return s === 'nacht' ? 'nacht' : 'schnee';
}

export function rememberMapStyle(s: MapStyle): void {
  localStorage.setItem(MAP_STYLE_KEY, s);
}

/** Vorberechneter Kartenhintergrund je Route und Stil. */
const maps = new WeakMap<RouteData, Map<MapStyle, HTMLCanvasElement>>();

const cache = new WeakMap<RouteData, Prepared>();

/** Projektion in den Bildbereich: Nord oben, Abstände längentreu um die Mitte (für einen Tagestörn genau genug). */
function prepare(route: RouteData): Prepared {
  const hit = cache.get(route);
  if (hit) return hit;
  const box = { x: 110, y: 380, w: VIDEO.width - 220, h: 1020 };
  const lats = route.points.map((p) => p[1]);
  const lons = route.points.map((p) => p[0]);
  const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
  const kx = Math.cos((midLat * Math.PI) / 180);
  const xs = lons.map((l) => l * kx);
  const ys = lats;
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  // Mindestausdehnung ~500 m, damit ein Ankertag nicht zum Pixelhaufen wird
  const minSpan = 0.0045;
  if (maxX - minX < minSpan) {
    const c = (minX + maxX) / 2;
    minX = c - minSpan / 2;
    maxX = c + minSpan / 2;
  }
  if (maxY - minY < minSpan) {
    const c = (minY + maxY) / 2;
    minY = c - minSpan / 2;
    maxY = c + minSpan / 2;
  }
  const s = Math.min(box.w / (maxX - minX), box.h / (maxY - minY));
  const ox = box.x + (box.w - (maxX - minX) * s) / 2;
  const oy = box.y + (box.h - (maxY - minY) * s) / 2;
  const pts = xs.map((x, i) => ({ x: ox + (x - minX) * s, y: oy + (maxY - ys[i]) * s }));
  const project = (lon: number, lat: number) => ({ x: ox + (lon * kx - minX) * s, y: oy + (maxY - lat) * s });
  const unproject = (x: number, y: number) => ({ lon: ((x - ox) / s + minX) / kx, lat: maxY - (y - oy) / s });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const prep = { pts, cum, total: cum[cum.length - 1] || 1, project, unproject };
  cache.set(route, prep);
  return prep;
}

/** Vorbereiteter Kartenhintergrund (1080 × 1920) einer Route, null ohne prepareRouteMap. */
export function routeMapCanvas(route: RouteData, style: MapStyle): HTMLCanvasElement | null {
  return maps.get(route)?.get(style) ?? null;
}

/** Projektion Länge/Breite -> Bildpunkt der Routenkarte (1080 × 1920). */
export function routeProjector(route: RouteData): (lon: number, lat: number) => { x: number; y: number } {
  return prepare(route).project;
}

/** Punkt bei Anteil f der Gesamtlänge und Index des Segments. */
function pointAt(p: Prepared, f: number): { x: number; y: number; i: number } {
  const target = f * p.total;
  let lo = 0;
  let hi = p.cum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (p.cum[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const segLen = p.cum[i] - p.cum[i - 1] || 1;
  const u = Math.min(1, Math.max(0, (target - p.cum[i - 1]) / segLen));
  const a = p.pts[i - 1];
  const b = p.pts[i] ?? a;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, i };
}

function easeInOut(x: number): number {
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  if (!text) return;
  ctx.font = font(700, 44);
  const w = ctx.measureText(text).width;
  const W = VIDEO.width;
  // Beschriftung zur Bildmitte hin, damit sie nicht aus dem Bild läuft
  let tx = x < W / 2 ? x + 34 : x - 34 - w;
  tx = Math.max(40, Math.min(W - 40 - w, tx));
  ctx.save();
  ctx.fillStyle = 'rgba(5, 18, 32, 0.6)';
  ctx.beginPath();
  ctx.roundRect(tx - 16, y - 34, w + 32, 64, 14);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, tx, y);
  ctx.restore();
}

/**
 * Zeichnet den schlichten Kartenhintergrund (Verlauf, Gradnetz, Orte) einmal vor.
 */
export async function prepareRouteMap(route: RouteData, style: MapStyle = 'schnee'): Promise<boolean> {
  if (maps.get(route)?.has(style)) return true;
  const W = VIDEO.width;
  const H = VIDEO.height;
  const st = STYLES[style];
  const p = prepare(route);
  const a = p.unproject(0, 0);
  const b = p.unproject(W, H);
  const minLon = Math.min(a.lon, b.lon), maxLon = Math.max(a.lon, b.lon);
  const minLat = Math.min(a.lat, b.lat), maxLat = Math.max(a.lat, b.lat);

  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, st.seaTop);
  g.addColorStop(1, st.seaBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Gradnetz mit Beschriftung wie auf einer Seekarte
  drawGraticule(ctx, p, minLon, minLat, maxLon, maxLat, st);

  // Orte in der Nähe beschriften (größte zuerst, ohne Überlappung, nicht auf Start und Ziel)
  try {
    const places = await placesInBox(minLon, minLat, maxLon, maxLat);
    const start = p.pts[0];
    const end = p.pts[p.pts.length - 1];
    const taken: { x: number; y: number; w: number }[] = [];
    ctx.font = font(600, 30);
    let n = 0;
    for (const pl of places) {
      if (n >= 7) break;
      if (pl.size < 2) continue;
      const q = p.project(pl.lon, pl.lat);
      if (q.x < 60 || q.x > W - 60 || q.y < 360 || q.y > 1420) continue;
      if (Math.hypot(q.x - start.x, q.y - start.y) < 170 || Math.hypot(q.x - end.x, q.y - end.y) < 170) continue;
      const w = ctx.measureText(pl.name).width;
      const right = q.x + 16 + w < W - 40;
      const lx = right ? q.x + 14 : q.x - 14 - w;
      if (taken.some((t) => Math.abs(t.y - q.y) < 52 && lx < t.x + t.w + 30 && lx + w + 30 > t.x)) continue;
      // nicht direkt auf die Route schreiben
      if (p.pts.some((r) => r.y > q.y - 30 && r.y < q.y + 30 && r.x > lx - 10 && r.x < lx + w + 10)) continue;
      taken.push({ x: lx, y: q.y, w });
      n++;
      ctx.save();
      ctx.fillStyle = st.placeDot;
      ctx.beginPath();
      ctx.arc(q.x, q.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = st.placeHalo;
      ctx.lineWidth = 7;
      ctx.strokeText(pl.name, lx, q.y);
      ctx.fillStyle = st.placeText;
      ctx.fillText(pl.name, lx, q.y);
      ctx.restore();
    }
  } catch {
    /* ohne Ortsliste keine Ortsnamen */
  }

  // oben und unten abdunkeln, damit Schrift lesbar bleibt
  // heller Stil: oben länger abdunkeln, damit der Titel lesbar bleibt
  const topH = style === 'schnee' ? 470 : 340;
  const top = ctx.createLinearGradient(0, 0, 0, topH);
  top.addColorStop(0, `rgba(${st.shade}, 0.92)`);
  if (style === 'schnee') top.addColorStop(0.62, `rgba(${st.shade}, 0.8)`);
  top.addColorStop(1, `rgba(${st.shade}, 0)`);
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, topH);
  const bot = ctx.createLinearGradient(0, H - 520, 0, H);
  bot.addColorStop(0, `rgba(${st.shade}, 0)`);
  bot.addColorStop(0.35, `rgba(${st.shade}, 0.75)`);
  bot.addColorStop(1, `rgba(${st.shade}, 0.95)`);
  ctx.fillStyle = bot;
  ctx.fillRect(0, H - 520, W, 520);

  let m = maps.get(route);
  if (!m) maps.set(route, (m = new Map()));
  m.set(style, c);
  return true;
}

/** Breiten- und Längenlinien in runden Abständen, beschriftet am linken und oberen Rand. */
function drawGraticule(ctx: CanvasRenderingContext2D, p: Prepared, minLon: number, minLat: number, maxLon: number, maxLat: number, st: StyleDef): void {
  const W = VIDEO.width;
  const top = 330;
  const bottom = 1440;
  const span = Math.max(maxLat - minLat, 1e-6) * ((bottom - top) / VIDEO.height);
  const steps = [1, 2, 5, 10, 15, 20, 30, 60, 120, 300];
  const stepMin = steps.find((m) => (span * 60) / m <= 7) ?? 600;
  const step = stepMin / 60;
  const fmt = (v: number, pos: string, neg: string) => {
    const a = Math.abs(v);
    let d = Math.floor(a + 1e-9);
    let mi = Math.round((a - d) * 60);
    if (mi === 60) {
      d++;
      mi = 0;
    }
    return `${d}°${String(mi).padStart(2, '0')}′${v >= 0 ? pos : neg}`;
  };
  ctx.save();
  ctx.strokeStyle = st.grid;
  ctx.lineWidth = 2;
  ctx.fillStyle = st.gridText;
  ctx.font = font(500, 22);
  ctx.textBaseline = 'bottom';
  for (let lat = Math.ceil(minLat / step) * step; lat <= maxLat; lat += step) {
    const y = p.project(minLon, lat).y;
    if (y < top || y > bottom) continue;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(W - 40, y);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillText(fmt(lat, 'N', 'S'), 46, y - 4);
  }
  for (let lon = Math.ceil(minLon / step) * step; lon <= maxLon; lon += step) {
    const x = p.project(lon, minLat).x;
    if (x < 60 || x > W - 60) continue;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    // Beschriftung unten an der Linie, nicht über dem Maßstab
    if (x > 400 && x < W - 120) {
      ctx.textAlign = 'center';
      ctx.fillText(fmt(lon, 'E', 'W'), x, bottom - 14);
    }
  }
  ctx.restore();
}

/** Maßstab in km links unten über den Zahlen. */
function drawScale(ctx: CanvasRenderingContext2D, p: Prepared, ft: FilmText, color: string): void {
  const a = p.unproject(VIDEO.width / 2, 900);
  const q1 = p.project(a.lon, a.lat);
  // 1 km nach Norden
  const q2 = p.project(a.lon, a.lat + 1 / 111.195);
  const pxPerKm = Math.abs(q2.y - q1.y);
  if (!(pxPerKm > 0)) return;
  const nice = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
  const km = nice.find((n) => n * pxPerKm >= 140) ?? 200;
  const len = km * pxPerKm;
  if (len > 420) return;
  const x = 70;
  const y = 1452;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, len, 12);
  ctx.fillRect(x, y, len / 2, 12);
  ctx.font = font(600, 26);
  ctx.textBaseline = 'bottom';
  ctx.textAlign = 'left';
  ctx.fillText(km < 1 ? `${Math.round(km * 1000)} m` : `${ft.num(km)} km`, x, y - 6);
  ctx.restore();
}

/** Tageszahlen unter der großen Kilometerzahl: Wert und Beschriftung, nur was vorhanden ist. */
export function skiTiles(route: RouteData, ft: FilmText): [string, string][] {
  const s = route.ski;
  const out: [string, string][] = [];
  if (!s) {
    if (route.durationSec) out.push([ft.hours(route.durationSec), ft.short('onSkis')]);
    return out;
  }
  // Höhenmeter und Abfahrten nur mit Höhe in der GPX
  if (s.eleMax !== null) {
    out.push([`${ft.num(s.descentM)} m`, ft.short('vertical')]);
    out.push([ft.num(s.runs), ft.short('runs', s.runs)]);
  }
  if (s.maxKmh) out.push([ft.kmh(s.maxKmh), ft.short('topSpeed')]);
  const sec = s.skiSec ?? route.durationSec;
  if (sec) out.push([ft.hours(sec), ft.short('onSkis')]);
  return out;
}

/** Kleine Kompassrose rechts oben. */
function drawRose(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.9;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 8; k++) {
    const long = k % 2 === 0;
    const len = long ? r : r * 0.55;
    const ang = (k * Math.PI) / 4;
    ctx.save();
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(r * 0.12, 0);
    ctx.lineTo(0, r * 0.12);
    ctx.lineTo(-r * 0.12, 0);
    ctx.closePath();
    ctx.globalAlpha = k === 0 ? 1 : long ? 0.75 : 0.5;
    ctx.fill();
    ctx.restore();
  }
  ctx.font = font(800, Math.round(r * 0.5));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('N', 0, -r - 4);
  ctx.restore();
}

/** Abweichungen für die Gesamtroute eines Urlaubs. */
export interface RouteCardOptions {
  headline?: string;
  startLabel?: string;
  endLabel?: string;
  /** Zeile unter den Kilometern, z. B. "6 Skitage" (zweisprachig: erste Sprache) */
  statsSub?: string[];
  /** Punktindizes, an denen ein Tag endet (kleine Markierungen) */
  dayEnds?: number[];
  /** Dauer der Linienanimation in Sekunden */
  drawSec?: number;
  /** Skifahrer statt Punkt an der Spitze der Linie */
  skier?: { view: SkierView } | null;
  /** Kartenstil (vorher mit prepareRouteMap(route, style) vorbereiten) */
  mapStyle?: MapStyle;
  /** Fotos, die aufpoppen, wenn der Skifahrer an ihrem Routenpunkt vorbeikommt */
  photos?: MapPhoto[];
}

export interface MapPhoto {
  img: CanvasImageSource;
  w: number;
  h: number;
  /** Index in route.points */
  index: number;
}

/** Umkehrung von easeInOut */
function easeInOutInv(y: number): number {
  return y < 0.5 ? Math.sqrt(y / 2) : 1 - Math.sqrt(2 * (1 - y)) / 2;
}

function easeOutBack(x: number): number {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
}

const PHOTO_BIG = 250;
const PHOTO_SMALL = 92;

/** Fotos an der Route: groß aufpoppen, wenn das Boot vorbeikommt, dann klein als Erinnerung liegen bleiben. */
function drawMapPhotos(
  ctx: CanvasRenderingContext2D,
  p: Prepared,
  photos: MapPhoto[],
  local: number,
  drawSec: number,
  base: number,
): void {
  const W = VIDEO.width;
  const list = photos
    .map((ph) => {
      const frac = p.total > 0 ? (p.cum[Math.min(ph.index, p.cum.length - 1)] ?? 0) / p.total : 0;
      return { ph, frac, pass: DRAW_START + easeInOutInv(Math.min(1, Math.max(0, frac))) * drawSec };
    })
    .sort((a, b) => a.pass - b.pass);
  // erst die kleinen (schon gezeigten), dann das gerade große obenauf
  const order = list.map((x, k) => ({ ...x, next: list[k + 1]?.pass ?? Infinity }));
  const sized = order
    .filter((x) => local >= x.pass)
    .map((x) => {
      const a = local - x.pass;
      const hold = Math.min(0.9, Math.max(0.35, x.next - x.pass));
      let size: number;
      let pop = 1;
      if (a < 0.28) {
        pop = easeOutBack(a / 0.28);
        size = PHOTO_BIG * Math.max(0.05, pop);
      } else if (a < hold) {
        size = PHOTO_BIG;
      } else {
        const k = smooth((a - hold) / 0.35);
        size = PHOTO_BIG + (PHOTO_SMALL - PHOTO_BIG) * k;
      }
      return { ...x, size, alpha: Math.min(1, a / 0.12) };
    })
    .sort((a, b) => a.size - b.size);

  for (const x of sized) {
    const q = pointAt(p, x.frac);
    const s = x.size;
    const border = s > 150 ? 8 : 5;
    const stem = s > 150 ? 22 : 12;
    // über dem Routenpunkt, oben am Rand darunter
    const above = q.y - stem - s > 300;
    const cx = Math.min(W - s / 2 - 24, Math.max(s / 2 + 24, q.x));
    const top = above ? q.y - stem - s : q.y + stem;
    ctx.save();
    ctx.globalAlpha = base * x.alpha;
    // Punkt auf der Route
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(q.x, q.y, 9, 0, Math.PI * 2);
    ctx.fill();
    // Rahmen mit Spitze zur Route
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.beginPath();
    ctx.roundRect(cx - s / 2 - border, top - border, s + 2 * border, s + 2 * border, 14);
    const tipX = Math.min(cx + s / 2 - 10, Math.max(cx - s / 2 + 10, q.x));
    if (above) {
      ctx.moveTo(tipX - stem * 0.7, top + s + border - 1);
      ctx.lineTo(q.x, q.y - 4);
      ctx.lineTo(tipX + stem * 0.7, top + s + border - 1);
    } else {
      ctx.moveTo(tipX - stem * 0.7, top - border + 1);
      ctx.lineTo(q.x, q.y + 4);
      ctx.lineTo(tipX + stem * 0.7, top - border + 1);
    }
    ctx.fill();
    ctx.shadowColor = 'transparent';
    // quadratischer Ausschnitt aus der Mitte
    const side = Math.min(x.ph.w, x.ph.h);
    ctx.beginPath();
    ctx.roundRect(cx - s / 2, top, s, s, 8);
    ctx.clip();
    ctx.drawImage(x.ph.img, (x.ph.w - side) / 2, (x.ph.h - side) / 2, side, side, cx - s / 2, top, s, s);
    ctx.restore();
  }
}

export function drawRouteCard(
  ctx: CanvasRenderingContext2D,
  route: RouteData,
  info: DayInfo,
  local: number,
  opts: RouteCardOptions = {},
  ft: FilmText = new FilmText(),
): void {
  const drawSec = opts.drawSec ?? DRAW_SEC;
  const W = VIDEO.width;
  const H = VIDEO.height;
  const styleId: MapStyle = opts.mapStyle ?? 'nacht';
  const map = maps.get(route)?.get(styleId) ?? null;
  const st = STYLES[map ? styleId : 'nacht'];
  if (map) {
    ctx.drawImage(map, 0, 0, W, H);
  } else {
    drawCardBackground(ctx, local);
  }
  const base = ctx.globalAlpha;

  // feines Gitter wie auf einer Seekarte (mit Karte kommt das Gradnetz aus dem Hintergrund)
  if (!map) {
  ctx.save();
  ctx.strokeStyle = 'rgba(169, 189, 208, 0.07)';
  ctx.lineWidth = 2;
  for (let x = 60; x < W; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 300);
    ctx.lineTo(x, 1480);
    ctx.stroke();
  }
  for (let y = 300; y <= 1480; y += 120) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(W - 40, y);
    ctx.stroke();
  }
  ctx.restore();
  }

  // Kopfzeile
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.globalAlpha = base * smooth(local / 0.5);
  ctx.font = font(600, 46);
  ctx.fillStyle = ACCENT;
  const head = opts.headline ?? (routeLabel(info) || ft.line('routeOfDay'));
  ctx.fillText(head, W / 2, 170, W - 160);
  if (map) {
    drawRose(ctx, W - 110, 330, 46, st.rose);
    ctx.restore();
  } else {
  // Nordpfeil
  ctx.translate(W - 110, 300);
  ctx.fillStyle = MUTED;
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(16, 14);
  ctx.lineTo(0, 4);
  ctx.lineTo(-16, 14);
  ctx.closePath();
  ctx.fill();
  ctx.font = font(700, 30);
  ctx.fillText('N', 0, 22);
  ctx.restore();
  }

  const p = prepare(route);
  const f = easeInOut(Math.min(1, Math.max(0, (local - DRAW_START) / drawSec)));

  // ganze Route schwach als Vorahnung
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = base * 0.18;
  ctx.strokeStyle = st.ghost;
  ctx.lineWidth = 5;
  ctx.beginPath();
  p.pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.stroke();
  ctx.restore();

  // gefahrener Teil
  const head2 = pointAt(p, f);
  if (f > 0) {
    ctx.save();
    ctx.globalAlpha = base;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = st.route;
    ctx.lineWidth = 11;
    ctx.shadowColor = st.routeGlow;
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.moveTo(p.pts[0].x, p.pts[0].y);
    for (let i = 1; i < head2.i; i++) ctx.lineTo(p.pts[i].x, p.pts[i].y);
    ctx.lineTo(head2.x, head2.y);
    ctx.stroke();
    ctx.restore();
  }

  // Start
  const s0 = p.pts[0];
  ctx.save();
  ctx.globalAlpha = base * smooth((local - 0.2) / 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s0.x, s0.y, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b1f33';
  ctx.lineWidth = 6;
  ctx.stroke();
  label(ctx, opts.startLabel ?? '', s0.x, s0.y, '#ffffff');
  ctx.restore();

  // Tagesetappen: kleine Punkte, sobald die Linie sie erreicht
  if (opts.dayEnds?.length) {
    ctx.save();
    for (const idx of opts.dayEnds.slice(0, -1)) {
      const q = p.pts[idx];
      if (!q || p.cum[idx] > f * p.total) continue;
      ctx.globalAlpha = base;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(q.x, q.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Boot an der Spitze
  if (f > 0 && f < 1 && !opts.skier) {
    ctx.save();
    ctx.globalAlpha = base;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(head2.x, head2.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const skier = opts.skier;
  const skierDraw = skier && f > 0 ? () => {
    // Richtung aus einem Stück Linie vor und hinter dem Skifahrer (glättet Zickzack)
    const back = pointAt(p, Math.max(0, f - (f >= 1 ? 0.08 : 0.035)));
    const fwd = pointAt(p, Math.min(1, f + 0.01));
    const ang = Math.atan2(fwd.y - back.y, fwd.x - back.x);
    ctx.save();
    ctx.globalAlpha = base;
    if (skier.view === 'top') drawSkierTop(ctx, head2.x, head2.y, ang);
    else drawSkierSide(ctx, head2.x, head2.y + 10, Math.cos(ang) >= 0 ? 1 : -1);
    ctx.restore();
  } : null;

  if (opts.photos?.length && f > 0) drawMapPhotos(ctx, p, opts.photos, local, drawSec, base);

  skierDraw?.();

  // Ziel erscheint, wenn die Linie ankommt (über dem Skifahrer, damit der Name lesbar bleibt)
  const end = p.pts[p.pts.length - 1];
  const arrive = smooth((local - DRAW_START - drawSec) / 0.4);
  if (arrive > 0) {
    ctx.save();
    ctx.globalAlpha = base * arrive;
    ctx.fillStyle = st.route;
    ctx.beginPath();
    ctx.arc(end.x, end.y, 14 + 8 * arrive, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();
    label(ctx, opts.endLabel ?? '', end.x, end.y, ACCENT);
    ctx.restore();
  }

  if (map) {
    ctx.save();
    ctx.globalAlpha = base * smooth((local - 0.2) / 0.5);
    drawScale(ctx, p, ft, styleId === 'schnee' ? '#1c3d5a' : MUTED);
    ctx.restore();
  }

  // Zahlen unten: große Kilometerzahl (auf der Piste, sonst gesamt), darunter die Ski-Kacheln
  const stats = smooth((local - DRAW_START - drawSec * 0.6) / 0.6);
  if (stats > 0) {
    ctx.save();
    ctx.globalAlpha = base * stats;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const y = 1530 + (1 - stats) * 20;
    const slopes = route.ski && route.ski.runs > 0 ? route.ski.runKm : null;
    ctx.font = font(800, 96);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ft.km(slopes ?? route.distanceKm), W / 2, y);
    const sub = [
      ...(slopes !== null ? [ft.short('onSlopes')] : []),
      ...(opts.statsSub?.length ? [opts.statsSub[0]] : []),
    ].join('  ·  ');
    if (sub) {
      ctx.font = font(500, 40);
      ctx.fillStyle = MUTED;
      ctx.fillText(sub, W / 2, y + 108, W - 120);
    }
    const tiles = skiTiles(route, ft);
    if (tiles.length) {
      const colW = Math.min(260, (W - 80) / tiles.length);
      const x0 = W / 2 - (colW * (tiles.length - 1)) / 2;
      const ty = y + 186 + (1 - stats) * 16;
      tiles.forEach(([v, l], i) => {
        const x = x0 + i * colW;
        ctx.globalAlpha = base * smooth((local - DRAW_START - drawSec * 0.6 - 0.15 * i) / 0.5);
        ctx.font = font(700, 54);
        ctx.fillStyle = v.endsWith('km/h') ? ACCENT : '#ffffff';
        ctx.fillText(v, x, ty, colW - 16);
        ctx.font = font(500, 30);
        ctx.fillStyle = MUTED;
        ctx.fillText(l, x, ty + 66, colW - 12);
      });
    }
    ctx.restore();
  }
}
