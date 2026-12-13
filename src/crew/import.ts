/**
 * Crew aus einer Tabelle lesen: HTML-Tabelle (z. B. vom Buchungsportal), CSV/TSV, eingefügter Text
 * oder Excel (.xlsx). Spalten werden an der Überschrift erkannt (DE/PL/EN), nicht an der Reihenfolge.
 * Ohne erkennbare Überschrift wird am Inhalt geraten (E-Mail, Telefon, Datum, Name).
 * Alles läuft auf dem Handy, nichts wird verschickt.
 */
import type { CrewFunction } from '../certificate/certificate';
import type { CrewMember } from '../render/crewCard';

export type Col = 'name' | 'last' | 'first' | 'birth' | 'phone' | 'email' | 'nationality' | 'doc' | 'fn';

/** Überschriften, normalisiert (klein, ohne Akzente, nur Buchstaben/Ziffern) */
const HEADS: [Col, RegExp][] = [
  ['email', /^(e?mail|emailadresse|adresemail|mailadresse)/],
  ['phone', /^(tel|telefon|telefonnummer|handy|mobil|mobile|mobilnummer|phone|cell|komorka|nrtelefonu|numertelefonu|whatsapp)/],
  ['birth', /^(geb|geburt|geboren|birth|dateofbirth|dob|dataurodzenia|urodzony|urodzona)/],
  ['nationality', /^(nation|staatsang|staatsburg|citizenship|obywatel|narodowosc|land$|country$)/],
  ['doc', /^(ausweis|reisepass|pass|passport|idnumber|idnr|personalausweis|dokument|document|nrdokumentu|paszport|dowod)/],
  ['fn', /^(funktion|rolle|role|function|funkcja|leistung|position)/],
  ['last', /^(nachname|familienname|zuname|surname|lastname|familyname|nazwisko)$/],
  ['first', /^(vorname|firstname|givenname|givennames|forename|imie|imiona)$/],
  ['name', /^(name|namen|nameundvorname|namevorname|vornamename|vornameundnachname|nachnamevorname|fullname|teilnehmer|teilnehmerin|gast|person|crewmitglied|imieinazwisko|nazwiskoiimie|uczestnik)/],
];

export function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/ß/g, 'ss')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

export function headCol(h: string): Col | null {
  const n = norm(h);
  if (!n) return null;
  for (const [col, re] of HEADS) if (re.test(n)) return col;
  return null;
}

// ---------- Tabelle aus Text, HTML oder Excel ----------

/** CSV/TSV/eingefügter Text: Trennzeichen raten (Tab, Semikolon, Komma), Anführungszeichen beachten */
export function parseDelimited(text: string): string[][] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').filter((l) => l.trim());
  if (!lines.length) return [];
  const sample = lines.slice(0, 10);
  const score = (d: string) => {
    const counts = sample.map((l) => l.split(d).length - 1);
    const min = Math.min(...counts);
    return min > 0 ? min * 10 + counts.filter((c) => c === counts[0]).length : 0;
  };
  // Komma nur, wenn sonst nichts passt: „Nachname, Vorname“ enthält selbst ein Komma
  const delim = ['\t', ';', '|'].map((d) => [d, score(d)] as const).sort((a, b) => b[1] - a[1])[0];
  const d = delim[1] > 0 ? delim[0] : score(',') > 0 && lines.length > 1 && sample.every((l) => l.split(',').length === sample[0].split(',').length) && sample[0].split(',').length > 2 ? ',' : '';
  if (!d) return lines.map((l) => [l.trim()]);
  const rows: string[][] = [];
  for (const line of lines) {
    const cells: string[] = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"' && !cur.trim()) q = true;
      else if (ch === d) {
        cells.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  return rows;
}

/** Alle Zeilen der größten HTML-Tabelle */
export function parseHtmlTable(html: string): string[][] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const tables = [...doc.querySelectorAll('table')];
  let best: string[][] = [];
  for (const t of tables) {
    const rows = [...t.querySelectorAll('tr')]
      .map((tr) => [...tr.querySelectorAll('th,td')].map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim()))
      .filter((r) => r.length);
    if (rows.length > best.length) best = rows;
  }
  return best;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Blob([data.slice()]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** Minimaler ZIP-Leser für .xlsx (über das zentrale Verzeichnis) */
async function unzip(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Keine gültige Excel-Datei.');
  const n = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const files = new Map<string, Uint8Array>();
  const dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
    const lStart = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = u8.subarray(lStart, lStart + size);
    if (/^xl\/(sharedStrings\.xml|workbook\.xml|worksheets\/sheet\d+\.xml)$/.test(name)) {
      files.set(name, method === 8 ? await inflate(raw) : raw);
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

/** Erstes Blatt einer .xlsx-Datei als Zeilen. Datumszellen kommen als Excel-Zahl, siehe toIsoDate. */
export async function parseXlsx(buf: ArrayBuffer): Promise<string[][]> {
  const files = await unzip(buf);
  const dec = new TextDecoder();
  const xml = (name: string) => {
    const f = files.get(name);
    return f ? new DOMParser().parseFromString(dec.decode(f), 'application/xml') : null;
  };
  const shared = [...(xml('xl/sharedStrings.xml')?.getElementsByTagName('si') ?? [])].map((si) =>
    [...si.getElementsByTagName('t')].map((t) => t.textContent ?? '').join(''),
  );
  const sheetName = [...files.keys()].filter((k) => k.startsWith('xl/worksheets/')).sort()[0];
  const sheet = sheetName ? xml(sheetName) : null;
  if (!sheet) return [];
  const colNo = (ref: string) => {
    const m = /^([A-Z]+)/.exec(ref);
    let n = 0;
    for (const ch of m?.[1] ?? 'A') n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  };
  const rows: string[][] = [];
  for (const r of sheet.getElementsByTagName('row')) {
    const row: string[] = [];
    for (const c of r.getElementsByTagName('c')) {
      const t = c.getAttribute('t');
      const vEl = c.getElementsByTagName('v')[0];
      let val = '';
      if (t === 's') val = shared[Number(vEl?.textContent ?? -1)] ?? '';
      else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map((x) => x.textContent ?? '').join('');
      else val = vEl?.textContent ?? '';
      row[colNo(c.getAttribute('r') ?? 'A1')] = val.trim();
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows.filter((r) => r.some((x) => x));
}

/** Datei lesen: Excel, HTML oder Text (CSV/TSV) */
export async function readTableFile(file: File): Promise<string[][]> {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf.slice(0, 4));
  if (head[0] === 0x50 && head[1] === 0x4b) return parseXlsx(buf);
  return parseText(new TextDecoder().decode(buf));
}

export function parseText(text: string): string[][] {
  return /<t[dh][\s>]/i.test(text) ? parseHtmlTable(text) : parseDelimited(text);
}

// ---------- Werte ----------

const empty = (s: string | undefined) => !s || /^[-–—\s.]*$/.test(s);

/** „24.04.1968“, „24.4.68“, „1968-04-24“, „24/04/1968“ oder Excel-Zahl → „1968-04-24“; sonst '' */
export function toIsoDate(s: string): string {
  const t = s.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/.exec(t);
  if (m) {
    let y = +m[3];
    if (y < 100) y += y > (new Date().getFullYear() % 100) ? 1900 : 2000;
    return iso(y, +m[2], +m[1]);
  }
  if (/^\d{4,5}(\.\d+)?$/.test(t)) {
    // Excel-Seriennummer (Tage seit 30.12.1899)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+t) * 86400000);
    return iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return '';
}

function iso(y: number, mo: number, d: number): string {
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
const isPhone = (s: string) => /^\+?[\d\s()/.-]{6,}$/.test(s.trim()) && s.replace(/\D/g, '').length >= 6 && !toIsoDate(s);
const isDate = (s: string) => !!toIsoDate(s) && /[./-]/.test(s);
const isNameLike = (s: string) => /\p{L}{2,}/u.test(s) && !/@|\d{3,}/.test(s);

function fnOf(s: string): CrewFunction {
  const n = norm(s);
  if (/co.?skip|coskip|zastepca|wicekapitan/.test(n)) return 'coskipper';
  if (/wach|watch|oficerwacht/.test(n)) return 'watch';
  if (/navi|nawig/.test(n)) return 'navigator';
  return 'crew';
}

const cap = (s: string) =>
  s
    .trim()
    .split(/(\s+|-)/)
    .map((w) => (w === w.toUpperCase() && w.length > 1 ? w.charAt(0) + w.slice(1).toLowerCase() : w))
    .join('');

// ---------- Spalten erkennen und Crew bilden ----------

export interface ImportResult {
  members: CrewMember[];
  /** erkannte Spalten in Lesereihenfolge, zur Anzeige */
  cols: Col[];
  /** übersprungene Zeilen: Skipper, leere Plätze */
  skipped: { skipper: number; empty: number };
  guessed: boolean;
}

/** Spalten am Inhalt raten, wenn keine Überschrift passt */
function guessCols(rows: string[][]): (Col | null)[] {
  const n = Math.max(...rows.map((r) => r.length));
  const cols: (Col | null)[] = [];
  let names = 0;
  for (let c = 0; c < n; c++) {
    const vals = rows.map((r) => r[c] ?? '').filter((v) => !empty(v));
    const share = (f: (s: string) => boolean) => (vals.length ? vals.filter(f).length / vals.length : 0);
    if (share(isEmail) > 0.6) cols.push('email');
    else if (share(isDate) > 0.6) cols.push('birth');
    else if (share(isPhone) > 0.6) cols.push('phone');
    else if (share(isNameLike) > 0.6 && names < 2) {
      // „Nachname, Vorname“ oder ganze Namen in einer Spalte; zwei Namensspalten: Nachname, Vorname
      cols.push(names === 0 ? 'name' : 'first');
      names++;
    } else cols.push(null);
  }
  // zwei Namensspalten ohne Überschrift: wir nehmen an Nachname, Vorname (wie im Portal)
  const i = cols.indexOf('name');
  if (i >= 0 && cols.includes('first')) cols[i] = 'last';
  return cols;
}

export interface ImportOptions {
  /** voller Name und Rufname des Skippers, seine Zeile wird übersprungen */
  skipperNames: string[];
}

export function membersFromRows(rows: string[][], opt: ImportOptions): ImportResult {
  // Kopfzeile suchen: erste Zeile mit mindestens zwei erkannten Spalten (oder einer Namensspalte)
  let headIdx = -1;
  let cols: (Col | null)[] = [];
  for (let i = 0; i < Math.min(rows.length, 8); i++) {
    const c = rows[i].map(headCol);
    const known = c.filter(Boolean).length;
    const hasName = c.some((x) => x === 'name' || x === 'last' || x === 'first');
    if (hasName && known >= 2) {
      headIdx = i;
      cols = c;
      break;
    }
  }
  const guessed = headIdx < 0;
  const body = guessed ? rows.filter((r) => r.length > 1 || isNameLike(r[0] ?? '')) : rows.slice(headIdx + 1);
  if (guessed) cols = guessCols(body);
  // doppelte Spalten: die erste zählt
  const at = (c: Col) => cols.indexOf(c);
  const skNames = opt.skipperNames.map(norm).filter(Boolean);
  const members: CrewMember[] = [];
  const skipped = { skipper: 0, empty: 0 };
  for (const r of body) {
    const get = (c: Col) => {
      const i = at(c);
      const v = i >= 0 ? (r[i] ?? '') : '';
      return empty(v) ? '' : v.trim();
    };
    let first = get('first');
    let last = get('last');
    const whole = get('name');
    if (!first && !last && whole) {
      if (whole.includes(',')) {
        // „Nachname, Vorname“
        const [a, ...b] = whole.split(',');
        last = a.trim();
        first = b.join(',').trim();
      } else {
        const w = whole.split(/\s+/);
        first = w.length > 1 ? w.slice(0, -1).join(' ') : w[0];
        last = w.length > 1 ? w[w.length - 1] : '';
      }
    } else if (!first && last && last.includes(',')) {
      const [a, ...b] = last.split(',');
      last = a.trim();
      first = b.join(',').trim();
    }
    first = cap(first);
    last = cap(last);
    const name = [first, last].filter(Boolean).join(' ');
    if (!name) {
      skipped.empty++;
      continue;
    }
    const fnText = get('fn');
    const isSkipperFn = /^skipp?er$|^kapitan|^captain|^schiffsfuhrer/.test(norm(fnText));
    const nn = norm(name);
    if (isSkipperFn || skNames.some((s) => s === nn || s === norm(`${last}${first}`))) {
      skipped.skipper++;
      continue;
    }
    const m: CrewMember = { name, fn: fnOf(fnText), first, last };
    const phone = get('phone');
    const email = get('email');
    const birth = toIsoDate(get('birth'));
    const nat = get('nationality');
    const doc = get('doc');
    if (phone) m.phone = phone;
    if (email && isEmail(email)) m.email = email.trim();
    if (birth) m.birth = birth;
    if (nat) m.nationality = nat;
    if (doc) m.doc = doc;
    members.push(m);
  }
  return { members, cols: cols.filter((c): c is Col => !!c), skipped, guessed };
}

/** Bestehende Crew mit neuen Leuten zusammenführen: gleicher Name → Angaben ergänzen/aktualisieren */
export function mergeCrew(old: CrewMember[], add: CrewMember[]): CrewMember[] {
  const out = old.map((m) => ({ ...m }));
  for (const a of add) {
    const hit = out.find((m) => norm(m.name) === norm(a.name));
    if (hit) {
      for (const k of ['first', 'last', 'phone', 'email', 'birth', 'nationality', 'doc'] as const) if (a[k]) hit[k] = a[k];
    } else out.push({ ...a });
  }
  return out;
}

/** Vorlage zum Selbst-Ausfüllen (CSV mit Semikolon, öffnet in Excel und Google Tabellen) */
export function templateCsv(): File {
  const head = 'Nachname;Vorname;Geburtsdatum;Telefon;E-Mail;Nationalität;Ausweisnummer;Funktion';
  return new File(['﻿' + head + '\r\n'], 'Crew-Vorlage.csv', { type: 'text/csv' });
}

// ---------- WhatsApp ----------

/** wa.me-Link: öffnet den Chat ohne gespeicherten Kontakt. Nummern ohne + bekommen die Ländervorwahl. */
export function waLink(phone: string, countryCode = '49'): string {
  const raw = phone.trim();
  let d = raw.replace(/\D/g, '');
  if (!d) return '';
  if (raw.startsWith('+')) {
    /* schon international */
  } else if (d.startsWith('00')) d = d.slice(2);
  else if (d.startsWith('0')) d = countryCode.replace(/\D/g, '') + d.slice(1);
  if (d.length < 8) return '';
  return `https://wa.me/${d}`;
}

/** Vor- und Nachname, auch wenn nur der ganze Name bekannt ist */
export function splitName(m: CrewMember): { first: string; last: string } {
  if (m.first || m.last) return { first: m.first ?? '', last: m.last ?? '' };
  const w = m.name.trim().split(/\s+/);
  return { first: w.length > 1 ? w.slice(0, -1).join(' ') : (w[0] ?? ''), last: w.length > 1 ? w[w.length - 1] : '' };
}
