/**
 * Tomeks Logo (Segelboot mit Drohne, „TZ“) für PDFs, Filme und Exporte.
 * Blau für helle Flächen, weiß für dunkle. Die SVGs liegen in public/brand (offline im Cache).
 * Zeichnen geht synchron, darum beim Start preloadLogos() aufrufen.
 */
import { loadSkipper } from '../skipper';

/** Seitenverhältnis des zugeschnittenen Logos (viewBox 295 × 210) */
export const LOGO_ASPECT = 295 / 210;

const imgs: { blue: HTMLImageElement | null; white: HTMLImageElement | null } = { blue: null, white: null };
let loading: Promise<void> | null = null;

export function logoUrl(white = false): string {
  return new URL(`brand/${white ? 'logo-white' : 'logo'}.svg`, document.baseURI).href;
}

async function load(white: boolean): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = logoUrl(white);
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/** Lädt beide Varianten einmal. Mehrfach aufrufbar. */
export function preloadLogos(): Promise<void> {
  loading ??= Promise.all([load(false), load(true)]).then(([b, w]) => {
    imgs.blue = b;
    imgs.white = w;
  });
  return loading;
}

export function logoImage(white = false): HTMLImageElement | null {
  return white ? imgs.white : imgs.blue;
}

/** Zeichnet das Logo mit Breite w ab (x, y = linke obere Ecke). Gibt die Höhe zurück, 0 ohne Logo. */
export function drawLogo(ctx: CanvasRenderingContext2D, white: boolean, x: number, y: number, w: number, alpha = 1): number {
  const img = logoImage(white);
  if (!img) return 0;
  const h = w / LOGO_ASPECT;
  const a = ctx.globalAlpha;
  ctx.globalAlpha = a * alpha;
  ctx.drawImage(img, x, y, w, h);
  ctx.globalAlpha = a;
  return h;
}

/** „Erstellt mit Törnclip · © 2026 Tomasz Ziemiakowski · www.tomzimi.eu“ */
export function ownerLine(foot: string, name?: string, website?: string): string {
  const sk = loadSkipper();
  const who = (name ?? (sk.fullName.trim() || sk.name.trim())).trim();
  const web = (website ?? sk.website).trim();
  const owner = [who && `© ${new Date().getFullYear()} ${who}`, web].filter(Boolean).join(' · ');
  return [foot.replace(/\.$/, ''), owner].filter(Boolean).join(' · ');
}

/**
 * Fußzeile für PDF-Seiten: Linie, kleines Logo, Herkunftszeile links, rechts z. B. die Seitenzahl.
 * lineY = Höhe der Trennlinie; Text steht 20 px darunter (textBaseline 'top').
 */
export function drawPdfFooter(
  ctx: CanvasRenderingContext2D,
  o: { left: number; right: number; lineY: number; text: string; rightText?: string; font: string; color: string; line: string },
): void {
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.strokeStyle = o.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(o.left, o.lineY);
  ctx.lineTo(o.right, o.lineY);
  ctx.stroke();
  const lw = 64;
  const lh = drawLogo(ctx, false, o.left, o.lineY + 12, lw);
  const tx = o.left + (lh ? lw + 16 : 0);
  ctx.font = o.font;
  ctx.fillStyle = o.color;
  ctx.textAlign = 'left';
  ctx.fillText(o.text, tx, o.lineY + 20, o.right - tx - 240);
  if (o.rightText) {
    ctx.textAlign = 'right';
    ctx.fillText(o.rightText, o.right, o.lineY + 20);
  }
  ctx.restore();
}
