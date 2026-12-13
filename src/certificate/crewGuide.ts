/**
 * Crew-Briefing als PDF, auch ganz ohne KI: Kopf mit Törn, Yacht, Skipper und Crew,
 * die Infos des Skippers, die feste Packliste (DE/PL/EN) zum Abhaken und die Bordregeln.
 * Mit KI kommen Begrüßung, Abschnitte zu Treffpunkt/Ablauf/Bordkasse und ein Schlusssatz dazu.
 */
import type { Briefing } from '../ai/toernTexts';
import type { Guide } from '../briefing/guide';
import type { Lang } from '../i18n';
import { functionName, type CrewFunction, type Yacht } from './certificate';
import { f, GOLD, GREY, LINE, M, NAVY, page, PH, PW, wrap } from './logbook';
import { canvasesToPdf } from './pdf';
import { loadSkipper } from '../skipper';

export interface CrewGuideData {
  lang: Lang;
  toernName: string;
  yacht: Yacht | null;
  skipper: string;
  crew: { name: string; fn: CrewFunction }[];
  /** Infos des Skippers zum Törn (Treffpunkt, Anreise, Kosten), unverändert */
  info: string;
  packing: Guide | null;
  rules: Guide | null;
  /** eigene Zusatzeinträge aus den Skipper-Einstellungen, unverändert */
  extraPacking: string[];
  extraRules: string[];
  /** optional: Texte der KI */
  ai?: Briefing | null;
  fileBase: string;
  /** Packliste: auf neuer Seite (Standard) oder mit Balken abgesetzt auf derselben Seite */
  packStart?: 'page' | 'banner';
  /** Webseite für die Fußzeile; ohne Angabe aus den Skipper-Einstellungen */
  website?: string;
}

const T = {
  de: { head: 'Crew-Briefing', yacht: 'Yacht', skipper: 'Skipper', crew: 'Crew', info: 'Infos zum Törn', extraPack: 'Außerdem einpacken', extraRules: 'Außerdem', rules: 'Bordregeln', page: 'Seite', important: 'Wichtig ab dem ersten Tag', foot: 'Erstellt mit Törnclip' },
  pl: { head: 'Odprawa załogi', yacht: 'Jacht', skipper: 'Skipper', crew: 'Załoga', info: 'Informacje o rejsie', extraPack: 'Zabierz także', extraRules: 'Ponadto', rules: 'Zasady na pokładzie', page: 'Strona', important: 'Ważne od pierwszego dnia', foot: 'Utworzono w Törnclip' },
  en: { head: 'Crew briefing', yacht: 'Yacht', skipper: 'Skipper', crew: 'Crew', info: 'About the trip', extraPack: 'Also pack', extraRules: 'Also', rules: 'Rules on board', page: 'Page', important: 'Important from day one', foot: 'Made with Törnclip' },
};

const BOTTOM = PH - 145;
const RED = '#b3261e';

export async function makeCrewGuide(d: CrewGuideData): Promise<File> {
  const t = T[d.lang];
  const pages: HTMLCanvasElement[] = [];
  let [c, ctx] = page();
  pages.push(c);
  let y = M;
  const W = PW - 2 * M;
  // Spaltensatz: Kopf und Infos über die ganze Breite, Listen in zwei Spalten (spart Papier)
  const GAP = 56;
  let cols = 1;
  let col = 0;
  let colTop = M;
  let col0End = 0;
  const colW = () => (cols === 1 ? W : (W - GAP) / 2);
  const X = () => M + col * (colW() + GAP);

  const newPage = () => {
    [c, ctx] = page();
    pages.push(c);
    y = M;
    col = 0;
    colTop = M;
    col0End = 0;
  };
  const need = (h: number) => {
    if (y + h <= BOTTOM) return;
    if (cols === 2 && col === 0) {
      col0End = y;
      col = 1;
      y = colTop;
    } else newPage();
  };
  const startColumns = () => {
    cols = 2;
    col = 0;
    colTop = y;
  };
  const lines = (text: string, size: number, weight: number, w: number, italic = false) => {
    ctx.font = f(weight, size, italic);
    return wrap(ctx, text, w);
  };
  const para = (text: string, size: number, color: string, weight = 400, gap = 14, indent = 0, italic = false) => {
    for (const line of lines(text, size, weight, colW() - indent, italic)) {
      need(size * 1.35);
      ctx.font = f(weight, size, italic);
      ctx.fillStyle = color;
      ctx.fillText(line, X() + indent, y);
      y += size * 1.35;
    }
    y += gap;
  };
  const heading = (text: string, size: number) => {
    // Überschrift nie allein unten in der Spalte
    need(size * 1.4 + 75);
    ctx.fillStyle = GOLD;
    ctx.fillRect(X(), y + 6, 9, size);
    para(text, size, NAVY, 800, 8, 26);
  };

  type Mark = 'check' | 'dot' | 'cross' | number;
  /** Ein Eintrag mit Kästchen, Punkt oder Kreuz; Hinweis grau darunter */
  const item = (mark: Mark, main: string, hint?: string, important = false) => {
    const ind = 56;
    const pad = important ? 16 : 0;
    const w = colW() - ind - pad;
    const ml = lines(main, 29, 600, w);
    const hl = hint ? lines(hint, 24, important ? 500 : 400, w) : [];
    const tagH = important ? 38 : 0;
    const h = ml.length * 39 + hl.length * 30 + tagH;
    need(h + 10 + pad * 2);
    if (important) {
      // farbig hinterlegt mit Hinweis „Wichtig ab dem ersten Tag“
      y += pad;
      ctx.fillStyle = '#fbf3e0';
      ctx.fillRect(X() - 6, y - pad, colW() + 6, h + pad * 2);
      ctx.fillStyle = RED;
      ctx.fillRect(X() - 6, y - pad, 8, h + pad * 2);
      ctx.fillStyle = RED;
      ctx.font = f(800, 22);
      ctx.fillText(t.important.toUpperCase(), X() + ind, y);
      y += tagH;
    }
    const x0 = X();
    if (typeof mark === 'number') {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(x0 + 22, y + 18, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = f(800, 24);
      ctx.textAlign = 'center';
      ctx.fillText(String(mark), x0 + 22, y + 5);
      ctx.textAlign = 'left';
    } else if (mark === 'check') {
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 8, y + 3, 28, 28);
    } else if (mark === 'dot') {
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(x0 + 22, y + 18, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = RED;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x0 + 10, y + 5);
      ctx.lineTo(x0 + 34, y + 29);
      ctx.moveTo(x0 + 34, y + 5);
      ctx.lineTo(x0 + 10, y + 29);
      ctx.stroke();
    }
    ctx.fillStyle = NAVY;
    ctx.font = f(600, 29);
    for (const l of ml) {
      ctx.fillText(l, x0 + ind, y);
      y += 39;
    }
    ctx.fillStyle = important ? NAVY : GREY;
    ctx.font = f(important ? 500 : 400, 24);
    for (const l of hl) {
      ctx.fillText(l, x0 + ind, y);
      y += 30;
    }
    y += 6 + pad * 2;
  };

  // ---- Kopf ----
  ctx.fillStyle = GOLD;
  ctx.font = f(700, 34);
  ctx.fillText(t.head.toUpperCase(), M, y);
  y += 60;
  para(d.ai?.title || d.toernName, 72, NAVY, 800, 10);
  if (d.ai?.title && d.ai.title !== d.toernName) para(d.toernName, 36, GREY, 500, 18);
  const yacht = [d.yacht?.name, d.yacht?.type, d.yacht?.length].filter(Boolean).join(' · ');
  if (yacht) para(`${t.yacht}: ${yacht}`, 34, NAVY, 400, 4);
  para(`${t.skipper}: ${d.skipper}`, 34, NAVY, 400, 4);
  if (d.crew.length) para(`${t.crew}: ${d.crew.map((m) => `${m.name} (${functionName(d.lang, m.fn)})`).join(', ')}`, 34, NAVY, 400, 4);
  y += 20;
  const rule = () => {
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(M, y);
    ctx.lineTo(PW - M, y);
    ctx.stroke();
    y += 40;
  };
  rule();

  // ---- KI-Teil oder die Infos des Skippers (ganze Breite) ----
  if (d.ai) {
    para(d.ai.intro, 34, NAVY, 400, 26);
    for (const s of d.ai.sections) {
      heading(s.heading, 40);
      for (const b of s.bullets) item('dot', b);
      y += 16;
    }
  } else if (d.info.trim()) {
    heading(t.info, 40);
    for (const p of d.info.split(/\n+/).map((x) => x.trim()).filter(Boolean)) para(p, 32, NAVY, 400, 10);
    y += 16;
  }

  // ---- Bordregeln und Packliste in zwei Spalten ----
  const guideBlock = (g: Guide, extra: string[], extraHead: string, checks: boolean, start: 'first' | 'page' | 'banner') => {
    endColumns();
    if (start === 'page') {
      // eigener Teil auf neuer Seite, z. B. zum Packen zu Hause
      if (y > M) newPage();
      ctx.fillStyle = GOLD;
      ctx.font = f(700, 34);
      ctx.fillText(`${t.head} · ${d.toernName}`.toUpperCase(), M, y);
      y += 60;
      para(g.title, 52, NAVY, 800, 10);
      if (g.intro) para(g.intro, 28, GREY, 400, 22, 0, true);
    } else if (start === 'banner') {
      // abgesetzt mit dunklem Balken über die ganze Breite
      need(520);
      y += 20;
      const tl = lines(g.title, 46, 800, W - 80);
      const bh = tl.length * 62 + 44;
      ctx.fillStyle = NAVY;
      ctx.fillRect(M, y, W, bh);
      ctx.fillStyle = GOLD;
      ctx.fillRect(M, y, 14, bh);
      ctx.fillStyle = '#ffffff';
      ctx.font = f(800, 46);
      let ty = y + 24;
      for (const l of tl) {
        ctx.fillText(l, M + 50, ty);
        ty += 62;
      }
      y += bh + 30;
      if (g.intro) para(g.intro, 28, GREY, 400, 22, 0, true);
    } else {
      if (y > M) {
        need(400);
        if (y > M) rule();
      }
      para(g.title, 48, NAVY, 800, 10);
      if (g.intro) para(g.intro, 28, GREY, 400, 22, 0, true);
    }
    startColumns();
    for (const s of g.sections) {
      heading(s.heading, 34);
      if (s.intro) para(s.intro, 24, GREY, 400, 10, 0, true);
      const mark: Mark = s.kind === 'check' ? 'check' : s.kind === 'avoid' ? 'cross' : 'dot';
      s.items.forEach((it, n) => item(s.kind === 'numbered' ? n + 1 : mark, it.t, it.h, it.important));
      for (const a of s.after ?? []) {
        y += 4;
        para(a.label ? `${a.label}: ${a.text}` : a.text, 24, NAVY, 400, 8);
      }
      y += 14;
    }
    if (extra.length) {
      heading(extraHead, 34);
      for (const e of extra) item(checks ? 'check' : 'dot', e);
      y += 14;
    }
  };
  /** Spaltensatz beenden: weiter unter der längeren Spalte */
  const endColumns = () => {
    if (cols === 2 && col === 1) y = Math.max(y, col0End);
    cols = 1;
    col = 0;
  };

  if (d.rules) guideBlock(d.rules, d.extraRules, t.extraRules, false, 'first');
  else if (d.extraRules.length) {
    heading(t.rules, 40);
    for (const r of d.extraRules) item('dot', r);
    y += 20;
  }

  if (d.packing) guideBlock(d.packing, d.extraPacking, t.extraPack, true, d.packStart ?? 'page');
  else if (d.extraPacking.length) {
    endColumns();
    heading(t.extraPack, 40);
    for (const p of d.extraPacking) item('check', p);
  }

  endColumns();

  if (d.ai?.closing) {
    y += 10;
    para(d.ai.closing, 34, NAVY, 600, 10);
  }

  // ---- Fußzeilen ----
  const year = new Date().getFullYear();
  const website = (d.website ?? loadSkipper().website ?? '').trim();
  pages.forEach((p, n) => {
    const x = p.getContext('2d')!;
    x.strokeStyle = LINE;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(M, PH - 120);
    x.lineTo(PW - M, PH - 120);
    x.stroke();
    x.font = f(400, 26);
    x.fillStyle = GREY;
    x.textAlign = 'left';
    // Fußzeile: Herkunft sichtbar für die Crew, z. B. „Erstellt mit Törnclip · © 2026 Tomasz Ziemiakowski · www.tomzimi.eu“
    const owner = [d.skipper.trim() && `© ${year} ${d.skipper.trim()}`, website].filter(Boolean).join(' · ');
    x.fillText([t.foot, owner].filter(Boolean).join(' · '), M, PH - 100, PW - 2 * M - 220);
    x.textAlign = 'right';
    x.fillText(`${t.page} ${n + 1}/${pages.length}`, PW - M, PH - 100);
    x.textAlign = 'left';
  });

  const blob = await canvasesToPdf(pages, `${t.head} – ${d.toernName}`, 0.88);
  return new File([blob], `${d.fileBase}.pdf`, { type: 'application/pdf' });
}
