import { clipStill, type ClipTrim } from './clip';

/** Bild verkleinern und als JPEG-data-URL ablegen (für Ankerplätze und gespeicherte Tage) */
export function toDataUrl(src: CanvasImageSource & { width: number; height: number }, maxEdge = 720): string {
  const s = Math.min(1, maxEdge / Math.max(src.width, src.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(src.width * s), height: Math.round(src.height * s) });
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

/** Vorschaubild einer Aufnahme: Foto verkleinert, bei Clips das Bild aus der Mitte */
export async function mediaThumb(m: { kind: 'photo' | 'clip'; file: File; trim?: ClipTrim }, maxEdge = 960): Promise<string> {
  if (m.kind === 'photo') {
    const bmp = await createImageBitmap(m.file, { imageOrientation: 'from-image' });
    try {
      return toDataUrl(bmp, maxEdge);
    } finally {
      bmp.close();
    }
  }
  return toDataUrl(await clipStill(m.file, m.trim, 0.5, maxEdge), maxEdge);
}
