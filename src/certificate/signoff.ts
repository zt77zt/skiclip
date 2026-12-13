/**
 * PDF „Bestätigung der Sicherheitseinweisung“ (VORSCHLAG): Kopf mit Törn, Yacht, Datum und Ort,
 * die gezeigten Punkte, der Bestätigungssatz und eine Tabelle mit den Unterschriften der Crew.
 * Unten unterschreibt der Skipper (Unterschrift aus den Skipper-Einstellungen).
 */
import { drawLogo, drawPdfFooter, ownerLine, preloadLogos } from '../brand/logo';
import { SIGNOFF_T, type SignoffSignature } from '../briefing/signoff';
import type { Lang } from '../i18n';
import { loadImage, type Yacht } from './certificate';
import { f, GOLD, GREY, LINE, M, NAVY, page, PH, PW, wrap } from './logbook';
import { canvasesToPdf } from './pdf';

export interface SignoffPdfData {
  lang: Lang;
  toernName: string;
  yacht: Yacht | null;
  skipper: string;
  licence: string;
  skipperSignature: string;
  /** ISO-Zeit der Einweisung */
  at: string;
  place: string;
  topics: string[];
  rulesToo: boolean;
  /** alle Crewmitglieder; ohne Unterschrift bleibt die Zeile leer */
  crew: { name: string; sig: SignoffSignature | null }[];
  fileBase: string;
}

const LOCALE: Record<Lang, string> = { de: 'de-DE', pl: 'pl-PL', en: 'en-GB' };
const BOTTOM = PH - 150;
const TICK = '#1f7a4d';

function when(lang: Lang, iso: string, withDay = true): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString(LOCALE[lang], withDay ? { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' } : { day: '2-digit', month: '2-digit', year: 'numeric' });
  const time = d.toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit' });
  const clock = SIGNOFF_T[lang].clock;
  return `${date} · ${time}${clock ? ' ' + clock : ''}`;
}

/** Schneidet die Unterschrift auf die Tinte zu, damit sie in der Tabelle groß genug erscheint. */
async function inkImage(src: string): Promise<HTMLCanvasElement | null> {
  const img = await loadImage(src);
  if (!img) return null;
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let yy = 0; yy < c.height; yy++)
    for (let xx = 0; xx < c.width; xx++)
      if (d[(yy * c.width + xx) * 4 + 3] > 20) {
        if (xx < x0) x0 = xx;
        if (xx > x1) x1 = xx;
        if (yy < y0) y0 = yy;
        if (yy > y1) y1 = yy;
      }
  if (x1 < 0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  const out = Object.assign(document.createElement('canvas'), { width: Math.min(c.width, x1 + pad) - x0, height: Math.min(c.height, y1 + pad) - y0 });
  out.getContext('2d')!.drawImage(c, -x0, -y0);
  return out;
}

const fit = (ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, h: number) => {
  const s = Math.min(w / img.width, h / img.height, 1.6);
  ctx.drawImage(img, x, y + (h - img.height * s) / 2, img.width * s, img.height * s);
};

export async function makeSignoffPdf(d: SignoffPdfData): Promise<File> {
  await preloadLogos();
  const t = SIGNOFF_T[d.lang];
  const pages: HTMLCanvasElement[] = [];
  let [c, ctx] = page();
  pages.push(c);
  let y = M;
  const W = PW - 2 * M;

  const para = (text: string, size: number, color: string, weight = 400, gap = 10, x = M, w = W, italic = false) => {
    ctx.font = f(weight, size, italic);
    ctx.fillStyle = color;
    for (const l of wrap(ctx, text, w)) {
      ctx.fillText(l, x, y);
      y += size * 1.35;
    }
    y += gap;
  };
  const rule = () => {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(PW - M, y);
    ctx.stroke();
    y += 36;
  };
  const heading = (text: string) => {
    ctx.fillStyle = GOLD;
    ctx.fillRect(M, y + 6, 9, 38);
    para(text, 38, NAVY, 800, 14, M + 26);
  };
  const tick = (x: number, yy: number, s = 34) => {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, yy, s, s);
    ctx.strokeStyle = TICK;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + s * 0.2, yy + s * 0.52);
    ctx.lineTo(x + s * 0.42, yy + s * 0.75);
    ctx.lineTo(x + s * 0.82, yy + s * 0.25);
    ctx.stroke();
  };

  // ---- Kopf ----
  const LOGO_W = 250;
  drawLogo(ctx, false, PW - M - LOGO_W, M - 30, LOGO_W);
  ctx.fillStyle = GOLD;
  ctx.font = f(700, 32);
  ctx.fillText(t.head.toUpperCase(), M, y);
  y += 56;
  para(t.title, 56, NAVY, 800, 24, M, W - LOGO_W - 30);
  const yacht = [d.yacht?.name, d.yacht?.type, d.yacht?.length].filter(Boolean).join(' · ');
  // links Törn, Yacht, Skipper; rechts wann und wo
  const left: [string, string][] = [
    [t.toern, d.toernName],
    ...(yacht ? ([[t.yacht, yacht]] as [string, string][]) : []),
    [t.skipper, d.licence ? `${d.skipper} (${d.licence})` : d.skipper],
  ];
  const right: [string, string][] = [[t.when, when(d.lang, d.at)], ...(d.place ? ([[t.place, d.place]] as [string, string][]) : [])];
  const half = (W - 40) / 2;
  const block = (rows: [string, string][], x: number, y0: number) => {
    let yy = y0;
    for (const [k, v] of rows) {
      ctx.font = f(400, 26);
      ctx.fillStyle = GREY;
      ctx.fillText(k, x, yy);
      ctx.font = f(600, 32);
      ctx.fillStyle = NAVY;
      ctx.fillText(v, x, yy + 32, half);
      yy += 84;
    }
    return yy;
  };
  const rx = M + half + 40;
  let ry = block(right, rx, y);
  const sk = d.skipperSignature ? await inkImage(d.skipperSignature) : null;
  ctx.font = f(400, 26);
  ctx.fillStyle = GREY;
  ctx.fillText(`${t.done} (${t.skipper})`, rx, ry);
  if (sk) fit(ctx, sk, rx, ry + 30, 380, 84);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rx, ry + 118);
  ctx.lineTo(rx + 420, ry + 118);
  ctx.stroke();
  ry += 130;
  y = Math.max(block(left, M, y), ry);
  y += 14;
  rule();

  // ---- Punkte der Einweisung, zwei Spalten ----
  heading(t.topics);
  const items = [...d.topics, ...(d.rulesToo ? [t.rulesToo] : [])];
  const colW = (W - 50) / 2;
  const half2 = Math.ceil(items.length / 2);
  const top = y;
  let maxY = y;
  items.forEach((it, i) => {
    const col = i < half2 ? 0 : 1;
    if (i === half2) y = top;
    const x = M + col * (colW + 50);
    ctx.font = f(500, 28);
    const ls = wrap(ctx, it, colW - 56);
    tick(x, y - 2, 32);
    ctx.fillStyle = NAVY;
    for (const l of ls) {
      ctx.fillText(l, x + 52, y);
      y += 37;
    }
    y += 12;
    maxY = Math.max(maxY, y);
  });
  y = maxY + 18;

  // ---- Bestätigungssatz im hellen Kasten ----
  ctx.font = f(500, 31, true);
  const stLines = wrap(ctx, t.statement(d.skipper, d.yacht?.name?.trim() ?? ''), W - 80);
  const boxH = stLines.length * 44 + 50;
  ctx.fillStyle = '#f2f6fa';
  ctx.fillRect(M, y, W, boxH);
  ctx.fillStyle = GOLD;
  ctx.fillRect(M, y, 10, boxH);
  y += 25;
  para(stLines.join(' '), 31, NAVY, 500, 0, M + 40, W - 80, true);
  y += 55;

  // ---- Tabelle der Unterschriften ----

  const cols = [M, M + 90, M + 620, M + 1120, PW - M];
  const tableHead = () => {
    ctx.fillStyle = NAVY;
    ctx.fillRect(M, y, W, 58);
    ctx.fillStyle = '#fff';
    ctx.font = f(700, 26);
    [t.nr, t.name, t.sig, t.at].forEach((h, i) => ctx.fillText(h, cols[i] + 16, y + 15));
    y += 58;
  };
  const sigImgs = await Promise.all(d.crew.map((p) => (p.sig ? inkImage(p.sig.png) : Promise.resolve(null))));
  tableHead();
  // Zeilenhöhe so, dass möglichst alle auf eine Seite passen (bis etwa 11 Personen)
  const ROW = Math.min(124, Math.max(88, Math.floor((BOTTOM - y) / Math.max(1, d.crew.length))));
  const mid = ROW / 2;
  for (let i = 0; i < d.crew.length; i++) {
    if (y + ROW > BOTTOM) {
      [c, ctx] = page();
      pages.push(c);
      y = M;
      tableHead();
    }
    const p = d.crew[i];
    if (i % 2 === 1) {
      ctx.fillStyle = '#f7f9fb';
      ctx.fillRect(M, y, W, ROW);
    }
    ctx.fillStyle = GREY;
    ctx.font = f(600, 28);
    ctx.fillText(String(i + 1), cols[0] + 16, y + mid - 14);
    ctx.fillStyle = NAVY;
    ctx.font = f(600, 30);
    ctx.fillText(p.name, cols[1] + 16, y + mid - 16, cols[2] - cols[1] - 30);
    const img = sigImgs[i];
    if (img) {
      fit(ctx, img, cols[2] + 15, y + 8, cols[3] - cols[2] - 30, ROW - 16);
      ctx.fillStyle = NAVY;
      ctx.font = f(400, 26);
      const dt = new Date(p.sig!.at);
      ctx.fillText(dt.toLocaleDateString(LOCALE[d.lang], { day: '2-digit', month: '2-digit', year: 'numeric' }), cols[3] + 16, y + mid - 34);
      ctx.fillText(dt.toLocaleTimeString(LOCALE[d.lang], { hour: '2-digit', minute: '2-digit' }) + (t.clock ? ' ' + t.clock : ''), cols[3] + 16, y + mid + 2);
    } else {
      ctx.fillStyle = GREY;
      ctx.font = f(400, 26, true);
      ctx.fillText(t.missing, cols[2] + 16, y + mid - 14);
    }
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, y + ROW);
    ctx.lineTo(PW - M, y + ROW);
    ctx.stroke();
    y += ROW;
  }
  // ---- Fußzeile ----
  const foot = ownerLine(t.foot, d.skipper);
  pages.forEach((p, n) =>
    drawPdfFooter(p.getContext('2d')!, {
      left: M,
      right: PW - M,
      lineY: PH - 125,
      text: foot,
      rightText: pages.length > 1 ? `${t.page} ${n + 1}/${pages.length}` : undefined,
      font: f(400, 26),
      color: GREY,
      line: LINE,
    }),
  );

  const blob = await canvasesToPdf(pages, `${t.title} – ${d.toernName}`, 0.88);
  return new File([blob], `${d.fileBase}.pdf`, { type: 'application/pdf' });
}
