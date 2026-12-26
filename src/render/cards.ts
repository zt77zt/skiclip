import { VIDEO } from '../config';
import { font, fitText } from './text';
import { smooth } from './timeline';
import { FilmText } from '../i18n';
import { drawSnow, drawTitleBackdrop, moodSky, type TitleLook } from './titleLook';

export interface DayInfo {
  /** ISO-Datum JJJJ-MM-TT oder leer. */
  date: string;
  /** Skigebiet, z. B. „Kronplatz“ */
  area: string;
  /** Highlight des Tages (Gipfel, Hütte, Abfahrt), optional */
  highlight: string;
  dayText: string;
}

const ACCENT = '#ffb547';
const TEXT = '#e6eef6';

export function formatDateDe(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

/** Überschrift des Tages: das Skigebiet */
export function routeLabel(info: DayInfo): string {
  return info.area.trim();
}

export function hasTitle(info: DayInfo): boolean {
  return Boolean(formatDateDe(info.date) || routeLabel(info));
}

export function hasEnd(info: DayInfo): boolean {
  return Boolean(info.highlight.trim() || info.dayText.trim());
}

export const TITLE_SEC = 3.5;

/** Schlussbild-Dauer nach Textlänge: etwa 18 Zeichen pro Sekunde Lesezeit, 4 bis 12 s. */
export function endSeconds(info: DayInfo): number {
  const chars = info.highlight.trim().length + info.dayText.trim().length;
  return Math.min(12, Math.max(4, 2.5 + chars / 18));
}

const NIGHT_SKY: [number, string][] = [[0, '#0e2440'], [0.65, '#1b3a5c'], [1, '#0a1a2e']];

/**
 * Schlichter Winter-Hintergrund: Himmel-Verlauf, Bergsilhouetten und leise fallender Schnee.
 * sky: eigene Himmelfarben (Farbstimmung des Titels); flakes: false lässt den eingebauten Schnee weg.
 */
export function drawCardBackground(ctx: CanvasRenderingContext2D, t: number, sky: [number, string][] = NIGHT_SKY, flakes = true): void {
  const W = VIDEO.width;
  const H = VIDEO.height;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [at, c] of sky) g.addColorStop(at, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // zwei Bergketten, hinten blasser, vorne mit Schneefläche
  const ridge = (baseY: number, amp: number, seed: number, fill: string) => {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 30) {
      const y = baseY - amp * (0.55 * Math.abs(Math.sin(x / 210 + seed)) + 0.3 * Math.abs(Math.sin(x / 97 + seed * 2.3)) + 0.15 * Math.sin(x / 41 + seed));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  ridge(H * 0.8, 260, 1.3, 'rgba(169, 199, 226, 0.10)');
  ridge(H * 0.88, 200, 4.1, 'rgba(214, 230, 245, 0.13)');

  if (!flakes) return;
  // Schneeflocken: fest verteilt, fallen langsam und pendeln leicht
  ctx.save();
  ctx.fillStyle = '#ffffff';
  for (let k = 0; k < 70; k++) {
    const r1 = Math.sin(k * 12.9898) * 43758.5453;
    const r2 = Math.sin(k * 78.233) * 12543.123;
    const fx = r1 - Math.floor(r1);
    const fy = r2 - Math.floor(r2);
    const size = 2 + (k % 4);
    const speed = 30 + size * 14;
    const x = fx * W + Math.sin(t * 0.8 + k) * 14;
    const y = (fy * H + t * speed) % H;
    ctx.globalAlpha = 0.12 + (k % 4) * 0.06;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Ein Textblock blendet ein und gleitet dabei leicht nach oben. */
function enter(local: number, delay: number): { a: number; dy: number } {
  const a = smooth((local - delay) / 0.6);
  return { a, dy: (1 - a) * 30 };
}

const MUTED = '#a9bdd0';

/** Ein Textblock auf Titel- und Schlussbild. */
interface Block {
  text: string;
  weight: number;
  maxSize: number;
  minSize: number;
  maxLines: number;
  color: string;
  /** Zeilenhöhe relativ zur Schriftgröße */
  lineH: number;
  /** Abstand über dem Block */
  gap: number;
  delay: number;
  italic?: boolean;
  /** weicher Schatten (Text auf Foto) */
  shadow?: boolean;
  /** fester Text ohne Umbruch (z. B. Datum) */
  single?: boolean;
}

function fontFor(b: Block, size: number): string {
  return (b.italic ? 'italic ' : '') + font(b.weight, size);
}

/** Setzt Blöcke untereinander, mittig um centerY (nicht höher als minTop). */
function drawBlocks(ctx: CanvasRenderingContext2D, blocks: Block[], centerY: number, minTop: number, local: number): void {
  const W = VIDEO.width;
  const maxW = W - 2 * 100;
  const laid = blocks
    .filter((b) => b.text.trim())
    .map((b) => {
      if (b.single) {
        ctx.font = fontFor(b, b.maxSize);
        return { b, lines: [b.text], size: b.maxSize };
      }
      const f = fitText(ctx, b.text, b.weight, maxW, b.maxLines, b.maxSize, b.minSize);
      return { b, lines: f.lines, size: f.size };
    });
  const height = laid.reduce((h, l, i) => h + (i ? l.b.gap : 0) + l.lines.length * l.size * l.b.lineH, 0);
  let y = Math.max(minTop, centerY - height / 2);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const base = ctx.globalAlpha;
  laid.forEach((l, i) => {
    if (i) y += l.b.gap;
    const e = enter(local, l.b.delay);
    ctx.globalAlpha = base * e.a;
    ctx.font = fontFor(l.b, l.size);
    ctx.fillStyle = l.b.color;
    if (l.b.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 4;
    } else {
      ctx.shadowColor = 'transparent';
    }
    l.lines.forEach((line, k) => ctx.fillText(line, W / 2, y + e.dy + k * l.size * l.b.lineH, maxW + 60));
    y += l.lines.length * l.size * l.b.lineH;
  });
  ctx.restore();
}

/**
 * Titelbild des Tagesfilms. Mit look: Foto mit Farbstimmung, Aufblenden und Zoom, dazu Schnee in wählbarer Stärke.
 * Ohne Foto: Himmel in der Farbstimmung mit Bergen.
 */
export function drawTitleCard(ctx: CanvasRenderingContext2D, info: DayInfo, local: number, ft: FilmText = new FilmText(), look?: TitleLook, totalSec = TITLE_SEC + 0.8): void {
  if (!look) {
    drawTitleText(ctx, ft.date(info.date), routeLabel(info), local);
    return;
  }
  if (look.backdrop) drawTitleBackdrop(ctx, look.backdrop, local, totalSec);
  else drawCardBackground(ctx, local, moodSky(look.mood), false);
  drawSnow(ctx, look.snow, local, smooth(local / 0.8));
  drawTitleBlocks(ctx, ft.date(info.date), routeLabel(info), local, '', Boolean(look.backdrop));
}

/**
 * Titelbild: kleine Zeile oben (z. B. Datum, zweisprachig zwei Zeilen),
 * große Zeile darunter (z. B. Skigebiet oder Name des Urlaubs), optional eine zweite Sprache des großen Texts.
 */
export function drawTitleText(ctx: CanvasRenderingContext2D, date: string[], main: string, local: number, mainSub = ''): void {
  drawCardBackground(ctx, local);
  drawTitleBlocks(ctx, date, main, local, mainSub, false);
}

function drawTitleBlocks(ctx: CanvasRenderingContext2D, date: string[], main: string, local: number, mainSub: string, shadow: boolean): void {
  const blocks: Block[] = [];
  if (date[0]) blocks.push({ text: date[0], weight: 600, maxSize: 50, minSize: 50, maxLines: 1, color: ACCENT, lineH: 1.2, gap: 0, delay: 0.3, single: true });
  if (date[1]) blocks.push({ text: date[1], weight: 500, maxSize: 40, minSize: 40, maxLines: 1, color: '#d9a35a', lineH: 1.2, gap: 6, delay: 0.4, single: true });
  if (main) blocks.push({ text: main, weight: 800, maxSize: 110, minSize: 64, maxLines: 4, color: '#ffffff', lineH: 1.15, gap: 40, delay: 0.6 });
  if (mainSub) blocks.push({ text: mainSub, weight: 600, maxSize: 64, minSize: 44, maxLines: 3, color: MUTED, lineH: 1.15, gap: 18, delay: 0.8 });
  if (shadow) for (const b of blocks) b.shadow = true;
  drawBlocks(ctx, blocks, VIDEO.height * 0.42, 140, local);
}

export function drawEndCard(ctx: CanvasRenderingContext2D, info: DayInfo, local: number, contact = '', ft: FilmText = new FilmText()): void {
  const W = VIDEO.width;
  const H = VIDEO.height;
  drawCardBackground(ctx, local);
  const hl = ft.own(info.highlight);
  const text = ft.own(info.dayText);
  const blocks: Block[] = [];
  if (hl.length) {
    blocks.push({ text: `⭐ ${ft.line('highlight')}`, weight: 600, maxSize: 40, minSize: 40, maxLines: 1, color: ACCENT, lineH: 1.2, gap: 0, delay: 0.3, single: true });
    blocks.push({ text: hl[0], weight: 800, maxSize: 96, minSize: 60, maxLines: 3, color: '#ffffff', lineH: 1.15, gap: 22, delay: 0.3 });
    if (hl[1]) blocks.push({ text: hl[1], weight: 600, maxSize: 60, minSize: 42, maxLines: 2, color: MUTED, lineH: 1.15, gap: 10, delay: 0.5 });
  }
  if (text.length) {
    const two = text.length === 2;
    blocks.push({ text: text[0], weight: 400, maxSize: 50, minSize: 34, maxLines: two ? 8 : 14, color: TEXT, lineH: 1.4, gap: 56, delay: hl.length ? 0.9 : 0.3 });
    if (text[1]) blocks.push({ text: text[1], weight: 400, maxSize: 42, minSize: 30, maxLines: 8, color: MUTED, lineH: 1.4, gap: 34, delay: hl.length ? 1.2 : 0.6, italic: true });
  }
  drawBlocks(ctx, blocks, H * 0.44, 140, local);
  if (contact) {
    const e = enter(local, 1.4);
    ctx.save();
    ctx.globalAlpha *= e.a * 0.85;
    ctx.font = font(500, 36);
    ctx.fillStyle = MUTED;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(contact, W / 2, H - 260 + e.dy, W - 120);
    ctx.restore();
  }
}
