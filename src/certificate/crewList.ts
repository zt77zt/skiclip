/**
 * Crewliste für Behörden (Ein-/Ausklarieren, Charter, Hafen) als PDF, A4 quer.
 * Spaltenköpfe in der gewählten Sprache und immer auch auf Englisch.
 * Nur Daten vom Handy, nichts wird verschickt.
 */
import { drawLogo, drawPdfFooter, ownerLine, preloadLogos } from '../brand/logo';
import type { Lang } from '../i18n';
import { functionName, loadImage, type CrewFunction, type Yacht } from './certificate';
import { f, GOLD, GREY, LINE, NAVY } from './logbook';
import { canvasesToPdf } from './pdf';

export type CrewListKind = 'list' | 'in' | 'out';

export interface CrewListPerson {
  first: string;
  last: string;
  birth: string;
  nationality: string;
  doc: string;
}

export interface CrewListData {
  lang: Lang;
  kind: CrewListKind;
  /** JJJJ-MM-TT */
  date: string;
  port: string;
  toernName: string;
  yacht: Yacht | null;
  skipper: CrewListPerson & { licence: string };
  signature: string;
  crew: (CrewListPerson & { fn: CrewFunction })[];
  fileBase: string;
}

const W = 2339;
const H = 1654;
const M = 110;

type Labels = {
  kind: Record<CrewListKind, string>;
  nr: string;
  last: string;
  first: string;
  fn: string;
  birth: string;
  nat: string;
  doc: string;
  yacht: string;
  type: string;
  length: string;
  flag: string;
  port: string;
  homeport: string;
  date: string;
  voyage: string;
  skipper: string;
  licence: string;
  placeDate: string;
  signature: string;
  foot: string;
  page: string;
};

const T: Record<Lang, Labels> = {
  de: {
    kind: { list: 'Crewliste', in: 'Crewliste · Einklarieren', out: 'Crewliste · Ausklarieren' },
    nr: 'Nr.', last: 'Nachname', first: 'Vorname', fn: 'Funktion', birth: 'Geburtsdatum', nat: 'Nationalität', doc: 'Ausweis-/Passnr.',
    yacht: 'Yacht', type: 'Typ', length: 'Länge', flag: 'Flagge', port: 'Hafen', homeport: 'Heimathafen', date: 'Datum', voyage: 'Törn',
    skipper: 'Skipper', licence: 'Lizenz', placeDate: 'Ort, Datum', signature: 'Unterschrift Skipper', foot: 'Erstellt mit Törnclip', page: 'Seite',
  },
  pl: {
    kind: { list: 'Lista załogi', in: 'Lista załogi · odprawa wejściowa', out: 'Lista załogi · odprawa wyjściowa' },
    nr: 'Nr', last: 'Nazwisko', first: 'Imię', fn: 'Funkcja', birth: 'Data urodzenia', nat: 'Obywatelstwo', doc: 'Nr dowodu/paszportu',
    yacht: 'Jacht', type: 'Typ', length: 'Długość', flag: 'Bandera', port: 'Port', homeport: 'Port macierzysty', date: 'Data', voyage: 'Rejs',
    skipper: 'Skipper', licence: 'Patent', placeDate: 'Miejsce, data', signature: 'Podpis skippera', foot: 'Utworzono w Törnclip', page: 'Strona',
  },
  en: {
    kind: { list: 'Crew list', in: 'Crew list · clearance in', out: 'Crew list · clearance out' },
    nr: 'No.', last: 'Surname', first: 'Given name(s)', fn: 'Function', birth: 'Date of birth', nat: 'Nationality', doc: 'ID / passport no.',
    yacht: 'Yacht', type: 'Type', length: 'Length', flag: 'Flag', port: 'Port', homeport: 'Home port', date: 'Date', voyage: 'Voyage',
    skipper: 'Skipper', licence: 'Licence', placeDate: 'Place, date', signature: "Skipper's signature", foot: 'Made with Törnclip', page: 'Page',
  },
};

const dmy = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
};

export async function makeCrewList(d: CrewListData): Promise<File> {
  await preloadLogos();
  const t = T[d.lang];
  const en = T.en;
  const both = d.lang !== 'en';
  const sig = d.signature ? await loadImage(d.signature) : null;

  const people = [
    { ...d.skipper, fnText: both ? `Skipper` : 'Skipper' },
    ...d.crew.map((c) => ({
      ...c,
      fnText: both ? `${functionName(d.lang, c.fn)} / ${functionName('en', c.fn)}` : functionName('en', c.fn),
    })),
  ];

  // Spalten
  const cols: { head: string; sub: string; w: number }[] = [
    { head: t.nr, sub: en.nr, w: 90 },
    { head: t.last, sub: en.last, w: 330 },
    { head: t.first, sub: en.first, w: 320 },
    { head: t.fn, sub: en.fn, w: 380 },
    { head: t.birth, sub: en.birth, w: 250 },
    { head: t.nat, sub: en.nat, w: 280 },
    { head: t.doc, sub: en.doc, w: 0 },
  ];
  const tableW = W - 2 * M;
  cols[cols.length - 1].w = tableW - cols.slice(0, -1).reduce((a, c) => a + c.w, 0);

  const sigH = 250;
  const headH = both ? 92 : 64;
  const tableTop = 520;
  const bottom = H - 150 - sigH;
  const perPageMax = Math.floor((bottom - tableTop - headH) / 44);
  // bis zu zwei leere Zeilen für Nachzügler, wenn noch Platz ist
  const blanks = people.length <= perPageMax ? Math.min(2, perPageMax - people.length) : 2;
  const rows: ((typeof people)[number] | null)[] = [...people, ...Array<null>(blanks).fill(null)];
  const chunks: (typeof rows)[] = [];
  for (let i = 0; i < rows.length; i += perPageMax) chunks.push(rows.slice(i, i + perPageMax));

  const pages: HTMLCanvasElement[] = [];
  let nr = 0;
  for (let pi = 0; pi < chunks.length; pi++) {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'top';

    // Kopf
    drawLogo(ctx, false, W - M - 240, M - 40, 240);
    ctx.fillStyle = GOLD;
    ctx.font = f(700, 34);
    ctx.fillText((both ? `${t.kind[d.kind]}  ·  ${en.kind[d.kind]}` : t.kind[d.kind]).toUpperCase(), M, M - 20, W - 2 * M - 300);
    ctx.fillStyle = NAVY;
    ctx.font = f(800, 70);
    ctx.fillText(d.yacht?.name ? `${t.yacht} ${d.yacht.name}` : d.toernName, M, M + 30, W - 2 * M - 300);

    // Angaben zur Yacht und zum Anlass, zwei Reihen
    const y0 = d.yacht;
    const facts: [string, string, string][] = [
      [t.type, en.type, y0?.type ?? ''],
      [t.length, en.length, y0?.length ?? ''],
      [t.flag, en.flag, y0?.flag ?? ''],
      [t.homeport, en.homeport, y0?.port ?? ''],
      [t.port, en.port, d.port],
      [t.date, en.date, dmy(d.date)],
      [t.voyage, en.voyage, d.toernName],
      [`${t.skipper} – ${t.licence}`, `${en.skipper} – ${en.licence}`, d.skipper.licence],
    ];
    const fw = (W - 2 * M) / 4;
    facts.forEach(([lab, sub, val], i) => {
      const x = M + (i % 4) * fw;
      const y = 150 + M + Math.floor(i / 4) * 120;
      ctx.fillStyle = GREY;
      ctx.font = f(500, 24);
      ctx.fillText(both && lab !== sub ? `${lab} / ${sub}` : lab, x, y, fw - 30);
      ctx.fillStyle = NAVY;
      ctx.font = f(600, 34);
      ctx.fillText(val || '', x, y + 36, fw - 30);
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 86);
      ctx.lineTo(x + fw - 30, y + 86);
      ctx.stroke();
    });

    // Tabelle
    const rowsHere = chunks[pi];
    const rowH = Math.min(76, (bottom - tableTop - headH) / Math.max(rowsHere.length, 1));
    ctx.fillStyle = NAVY;
    ctx.fillRect(M, tableTop, tableW, headH);
    let x = M;
    for (const col of cols) {
      ctx.fillStyle = '#fff';
      ctx.font = f(700, 26);
      ctx.fillText(col.head, x + 14, tableTop + 16, col.w - 24);
      if (both && col.sub !== col.head) {
        ctx.fillStyle = '#c9d7e4';
        ctx.font = f(400, 22, true);
        ctx.fillText(col.sub, x + 14, tableTop + 52, col.w - 24);
      }
      x += col.w;
    }
    rowsHere.forEach((p, r) => {
      const y = tableTop + headH + r * rowH;
      if (r % 2 === 1) {
        ctx.fillStyle = '#f2f5f8';
        ctx.fillRect(M, y, tableW, rowH);
      }
      const cells = p ? [String(++nr), p.last, p.first, p.fnText, dmy(p.birth), p.nationality, p.doc] : [String(++nr), '', '', '', '', '', ''];
      let cx = M;
      cells.forEach((v, i) => {
        ctx.fillStyle = NAVY;
        ctx.font = f(i === 1 ? 700 : 500, Math.min(30, rowH * 0.45));
        ctx.textBaseline = 'middle';
        ctx.fillText(v, cx + 14, y + rowH / 2, cols[i].w - 24);
        ctx.textBaseline = 'top';
        cx += cols[i].w;
      });
    });
    // Gitter
    const tableBottom = tableTop + headH + rowsHere.length * rowH;
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 2;
    ctx.strokeRect(M, tableTop, tableW, tableBottom - tableTop);
    ctx.strokeStyle = LINE;
    for (let r = 1; r < rowsHere.length; r++) {
      const y = tableTop + headH + r * rowH;
      ctx.beginPath();
      ctx.moveTo(M, y);
      ctx.lineTo(M + tableW, y);
      ctx.stroke();
    }
    x = M;
    for (const col of cols.slice(0, -1)) {
      x += col.w;
      ctx.beginPath();
      ctx.moveTo(x, tableTop + headH);
      ctx.lineTo(x, tableBottom);
      ctx.stroke();
    }

    // Unterschrift auf der letzten Seite
    if (pi === chunks.length - 1) {
      const lineY = H - 230;
      const half = 760;
      ctx.strokeStyle = NAVY;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(M, lineY);
      ctx.lineTo(M + half, lineY);
      const sx = W - M - half;
      ctx.moveTo(sx, lineY);
      ctx.lineTo(sx + half, lineY);
      ctx.stroke();
      ctx.fillStyle = NAVY;
      ctx.font = f(500, 32);
      ctx.fillText([d.port, dmy(d.date)].filter(Boolean).join(', '), M, lineY - 50, half);
      if (sig) {
        const sh = 150;
        const sw = Math.min(half - 40, (sig.width / sig.height) * sh);
        ctx.drawImage(sig, sx + (half - sw) / 2, lineY - sh + 10, sw, sh);
      }
      ctx.fillStyle = GREY;
      ctx.font = f(500, 24);
      ctx.fillText(both ? `${t.placeDate} / ${en.placeDate}` : t.placeDate, M, lineY + 12);
      const skName = [d.skipper.first, d.skipper.last].filter(Boolean).join(' ');
      ctx.fillText(`${both ? `${t.signature} / ${en.signature}` : t.signature}${skName ? ` · ${skName}` : ''}`, sx, lineY + 12, half);
    }

    drawPdfFooter(ctx, {
      left: M,
      right: W - M,
      lineY: H - 125,
      text: ownerLine(t.foot, [d.skipper.first, d.skipper.last].filter(Boolean).join(' ')),
      rightText: chunks.length > 1 ? `${t.page} ${pi + 1}/${chunks.length}` : '',
      font: f(400, 24),
      color: GREY,
      line: LINE,
    });
    pages.push(c);
  }
  const blob = await canvasesToPdf(pages, `${t.kind[d.kind]} – ${d.toernName}`, 0.92);
  return new File([blob], `${d.fileBase}.pdf`, { type: 'application/pdf' });
}
