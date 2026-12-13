/**
 * Tomeks Logo (Segelboot mit Drohne, „TZ“) für PDFs, Filme und Exporte.
 * Blau für helle Flächen, weiß für dunkle. Die SVGs liegen in public/brand (offline im Cache).
 * Zeichnen geht synchron, darum beim Start preloadLogos() aufrufen.
 */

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
