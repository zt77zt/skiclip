/**
 * „Mein Revierhandbuch“ als PDF: Übersichtskarte mit Nummern, danach jeder Platz mit Foto,
 * Angaben, Windrose, Restaurant, Notizen und Besuchen. Läuft offline.
 */
import { drawPdfFooter, ownerLine, preloadLogos } from '../brand/logo';
import { canvasesToPdf } from '../certificate/pdf';
import { GOLD, GREY, LINE, M, NAVY, PH, PW, f, page, wrap } from '../certificate/logbook';
import { loadImage } from '../certificate/certificate';
import {
  depthText, fmtDate, HOLDS, KINDS, shieldText, stars, SWELLS,
  type Anchorage, type Visit,
} from './anchorage';
import { drawPlacesMap, drawRose, NAVY_PIN } from './anchorDraw';

export interface HandbookData {
  places: Anchorage[];
  visits: Map<string, Visit[]>;
  /** Untertitel, z. B. „8 Plätze aus 3 Törns (2025–2026)“ */
  subtitle: string;
  fileBase: string;
}

function factsLine(a: Anchorage): string {
  return [
    KINDS.find((k) => k.id === a.kind)?.label ?? '',
    a.ground.length ? `Grund ${a.ground.join(', ')}` : '',
    depthText(a) ? `Tiefe ${depthText(a)}` : '',
    a.hold ? `Halt ${HOLDS.find((h) => h.id === a.hold)?.label ?? ''}` : '',
    a.swell ? (SWELLS.find((s) => s.id === a.swell)?.label ?? '') : '',
  ].filter(Boolean).join(' · ');
}

export async function makeHandbook(d: HandbookData): Promise<File> {
  await preloadLogos();
  const pages: HTMLCanvasElement[] = [];
  let [c, ctx] = page();
  pages.push(c);
  let y = M;
  ctx.fillStyle = NAVY;
  ctx.font = f(800, 76);
  ctx.fillText('Mein Revierhandbuch', M, y);
  y += 100;
  ctx.fillStyle = GREY;
  ctx.font = f(400, 34);
  ctx.fillText(d.subtitle, M, y, PW - 2 * M);
  y += 70;

  // Übersichtskarte mit Nummern
  const mapW = PW - 2 * M;
  const mapH = 640;
  const map = await drawPlacesMap(d.places, mapW, mapH, { color: () => NAVY_PIN, num: true, scale: 1.5 });
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(M, y, mapW, mapH, 24);
  ctx.clip();
  ctx.drawImage(map.canvas, M, y);
  ctx.restore();
  y += mapH + 12;
  ctx.fillStyle = GREY;
  ctx.font = f(400, 22);
  ctx.fillText('Karte: © OpenStreetMap-Mitwirkende · grün in der Windrose = geschützt bei Wind aus dieser Richtung', M, y);
  y += 50;

  const bottom = PH - 170;
  const photoW = 260, photoH = 195, roseS = 210;
  const textX = M + 70 + photoW + 30;
  const textW = PW - M - roseS - 20 - textX;
  for (let i = 0; i < d.places.length; i++) {
    const a = d.places[i];
    const visits = d.visits.get(a.id) ?? [];
    // Höhe vorab messen
    ctx.font = f(400, 27);
    const lines: { text: string; font: string; color: string }[] = [];
    const facts = factsLine(a);
    if (facts) for (const l of wrap(ctx, facts, textW)) lines.push({ text: l, font: f(600, 27), color: NAVY });
    const sh = shieldText(a);
    lines.push({ text: sh ? `Geschützt bei Wind aus ${sh}` : 'Windschutz nicht eingetragen', font: f(400, 27), color: sh ? '#13784e' : GREY });
    const add = (label: string, text: string) => {
      if (!text.trim()) return;
      ctx.font = f(400, 27);
      wrap(ctx, `${label}: ${text.trim()}`, textW).forEach((l) => lines.push({ text: l, font: f(400, 27), color: '#2b3d50' }));
    };
    add('Restaurant', a.resto);
    add('Notizen', a.notes);
    if (visits.length) add('Besuche', visits.map((v) => `${fmtDate(v.date)}${v.toernName ? ` (${v.toernName}${v.start ? ', Start' : ''})` : ''}`).join(', '));
    const h = Math.max(roseS, photoH, 56 + lines.length * 38) + 40;
    if (y + h > bottom) {
      [c, ctx] = page();
      pages.push(c);
      y = M;
    }
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(PW - M, y);
    ctx.stroke();
    const top = y + 22;
    // Nummer
    ctx.fillStyle = NAVY;
    ctx.beginPath();
    ctx.arc(M + 26, top + 26, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = f(700, 28);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), M + 26, top + 27);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    // Foto
    const img = a.photo ? await loadImage(a.photo) : null;
    const px = M + 70;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(px, top, photoW, photoH, 14);
    ctx.clip();
    if (img) {
      const k = Math.max(photoW / img.width, photoH / img.height);
      const sw = photoW / k, shh = photoH / k;
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - shh) / 2, sw, shh, px, top, photoW, photoH);
    } else {
      ctx.fillStyle = '#e3e9ef';
      ctx.fillRect(px, top, photoW, photoH);
    }
    ctx.restore();
    // Name und Sterne
    ctx.fillStyle = NAVY;
    ctx.font = f(700, 38);
    ctx.fillText(a.name, textX, top, textW);
    const nw = Math.min(textW, ctx.measureText(a.name).width);
    if (a.stars) {
      ctx.fillStyle = GOLD;
      ctx.font = f(400, 30);
      ctx.fillText(stars(a.stars), textX + nw + 16, top + 6);
    }
    let ly = top + 56;
    for (const l of lines) {
      ctx.font = l.font;
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, textX, ly);
      ly += 38;
    }
    drawRose(ctx, PW - M - roseS / 2, top + roseS / 2 - 6, roseS, a.shield, f);
    y += h;
  }

  pages.forEach((p, n) => {
    const g = p.getContext('2d')!;
    drawPdfFooter(g, {
      left: M,
      right: PW - M,
      lineY: PH - 125,
      text: ownerLine('Erstellt mit Törnclip'),
      rightText: `Seite ${n + 1}/${pages.length}`,
      font: f(400, 26),
      color: GREY,
      line: LINE,
    });
  });
  const blob = await canvasesToPdf(pages, 'Mein Revierhandbuch');
  return new File([blob], `${d.fileBase}.pdf`, { type: 'application/pdf' });
}
