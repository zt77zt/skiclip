/**
 * Pflichtangaben fürs Logbuch pro Tag: Motorstunden, Diesel, Wasser, Batterie, Liegeplatz, Bemerkungen.
 * Alles von Hand, offline, bleibt auf dem Handy.
 */
import type { Lang } from '../i18n';

export interface DayLog {
  /** Motorstunden-Zähler am Abend. Der Startwert ist der Stand vom Vorabend bzw. bei der Bootsübernahme (Toern.engine). */
  engEnd: number | null;
  /** Katamaran: Steuerbordmotor am Abend (engEnd ist dann Backbord) */
  engEnd2?: number | null;
  /** Tankstand am Abend in Prozent (100, 75, 50, 25, 10 = Reserve) und getankte Liter */
  fuel: number | null;
  fuelAdded: number | null;
  water: number | null;
  waterAdded: number | null;
  /** Batterie morgens und abends, in Volt oder Prozent */
  battUnit: 'V' | '%';
  battMorning: number | null;
  battEvening: number | null;
  /** Liegeplatz über Nacht */
  berth: '' | 'marina' | 'buoy' | 'anchor' | 'underway';
  notes: string;
}

export const EMPTY_LOG: DayLog = {
  engEnd: null,
  fuel: null,
  fuelAdded: null,
  water: null,
  waterAdded: null,
  battUnit: 'V',
  battMorning: null,
  battEvening: null,
  berth: '',
  notes: '',
};

export function hasLog(l: DayLog | null | undefined): l is DayLog {
  if (!l) return false;
  return (
    l.engEnd != null || l.engEnd2 != null || l.fuel != null || l.fuelAdded != null || l.water != null ||
    l.waterAdded != null || l.battMorning != null || l.battEvening != null || !!l.berth || !!l.notes.trim()
  );
}

/** Motorstunden des Törns: Stand bei Übernahme und (optional) bei Rückgabe */
export interface EngineToern {
  handover: number | null;
  returned: number | null;
  /** Katamaran: Steuerbordmotor (handover/returned sind dann Backbord) */
  handover2?: number | null;
  returned2?: number | null;
}

/** Stunden zwischen zwei Zählerständen oder null (unplausibel = null) */
export function hoursBetween(from: number | null | undefined, to: number | null | undefined): number | null {
  if (from == null || to == null) return null;
  const h = to - from;
  return h >= 0 && h < 500 ? Math.round(h * 10) / 10 : null;
}

/**
 * Motorstunden pro Tag (Tage nach Datum sortiert übergeben): Stand am Abend minus letzter bekannter Stand
 * (Vorabend bzw. Übergabe). Dazu der Startstand je Tag.
 */
export function engineSeries(
  logs: (DayLog | undefined)[],
  handover: number | null,
  second = false,
): { from: number | null; hours: number | null }[] {
  let last = handover;
  return logs.map((l) => {
    const from = last;
    const end = (second ? l?.engEnd2 : l?.engEnd) ?? null;
    if (end != null) last = end;
    return { from, hours: hoursBetween(from, end) };
  });
}

/** „12,5“ → 12.5; leer oder ungültig → null */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const LOCALE: Record<Lang, string> = { de: 'de-DE', pl: 'pl-PL', en: 'en-GB' };
export function fmt(n: number, lang: Lang, digits = 1): string {
  return n.toLocaleString(LOCALE[lang], { maximumFractionDigits: digits, useGrouping: false });
}

export const LOG_T = {
  de: {
    engine: 'Motor', engines: 'Motoren', portStb: 'Backbord / Steuerbord', port: 'Backbord', stb: 'Steuerbord', fuel: 'Diesel', water: 'Wasser', batt: 'Batterie', berth: 'Liegeplatz', added: 'getankt', addedWater: 'getankt', counter: 'Zähler',
    morning: 'morgens', notes: 'Bemerkungen', engineTotal: 'Motorstunden', fuelTotal: 'Diesel getankt', waterTotal: 'Wasser getankt', nights: 'Nächte',
    tank: { 100: 'voll', 75: '¾', 50: '½', 25: '¼', 10: 'Reserve' } as Record<number, string>,
    berths: { marina: 'Marina/Hafen', buoy: 'Boje', anchor: 'Anker', underway: 'unterwegs' } as Record<string, string>,
    berthsShort: { marina: 'Hafen', buoy: 'Boje', anchor: 'Anker', underway: 'Nachtfahrt' } as Record<string, string>,
  },
  pl: {
    engine: 'Silnik', engines: 'Silniki', portStb: 'lewy / prawy', port: 'lewy', stb: 'prawy', fuel: 'Paliwo', water: 'Woda', batt: 'Akumulatory', berth: 'Postój', added: 'zatankowano', addedWater: 'uzupełniono', counter: 'licznik',
    morning: 'rano', notes: 'Uwagi', engineTotal: 'Motogodziny', fuelTotal: 'Zatankowane paliwo', waterTotal: 'Zatankowana woda', nights: 'Noce',
    tank: { 100: 'pełny', 75: '¾', 50: '½', 25: '¼', 10: 'rezerwa' } as Record<number, string>,
    berths: { marina: 'marina/port', buoy: 'boja', anchor: 'kotwica', underway: 'w drodze' } as Record<string, string>,
    berthsShort: { marina: 'port', buoy: 'boja', anchor: 'kotwica', underway: 'w nocy w drodze' } as Record<string, string>,
  },
  en: {
    engine: 'Engine', engines: 'Engines', portStb: 'port / starboard', port: 'port', stb: 'starboard', fuel: 'Diesel', water: 'Water', batt: 'Battery', berth: 'Night berth', added: 'taken', addedWater: 'taken', counter: 'meter',
    morning: 'morning', notes: 'Remarks', engineTotal: 'Engine hours', fuelTotal: 'Diesel taken', waterTotal: 'Water taken', nights: 'Nights',
    tank: { 100: 'full', 75: '¾', 50: '½', 25: '¼', 10: 'reserve' } as Record<number, string>,
    berths: { marina: 'marina/port', buoy: 'buoy', anchor: 'anchor', underway: 'under way' } as Record<string, string>,
    berthsShort: { marina: 'port', buoy: 'buoy', anchor: 'anchor', underway: 'night passage' } as Record<string, string>,
  },
};

export function battText(v: number | null, unit: 'V' | '%', lang: Lang): string {
  if (v == null) return '';
  return unit === 'V' ? `${fmt(v, lang, 2)} V` : `${Math.round(v)} %`;
}

export function tankText(v: number | null, lang: Lang): string {
  if (v == null) return '';
  return LOG_T[lang].tank[v] ?? `${Math.round(v)} %`;
}

/** Werte für die Technik-Kästen im Logbuch: [Überschrift, Wert, kleine Zeile] */
type Eng = { from: number | null; hours: number | null };
export function logBoxes(l: DayLog, lang: Lang, eng: Eng, eng2?: Eng): [string, string, string][] {
  const t = LOG_T[lang];
  const boxes: [string, string, string][] = [];
  const eh = eng.hours;
  if (eng2) {
    // Katamaran: „8 / 7,5 h“, darunter Backbord / Steuerbord
    const h = (x: number | null) => (x != null ? fmt(x, lang) : '–');
    boxes.push([t.engines, eh == null && eng2.hours == null ? '–' : `${h(eh)} / ${h(eng2.hours)} h`, t.portStb]);
  } else {
    const sub = l.engEnd == null ? '' : eng.from != null ? `${fmt(eng.from, lang)} → ${fmt(l.engEnd, lang)}` : `${t.counter} ${fmt(l.engEnd, lang)}`;
    boxes.push([t.engine, eh != null ? `${fmt(eh, lang)} h` : '–', sub]);
  }
  boxes.push([t.fuel, tankText(l.fuel, lang) || '–', l.fuelAdded ? `+${fmt(l.fuelAdded, lang, 0)} l ${t.added}` : '']);
  boxes.push([t.water, tankText(l.water, lang) || '–', l.waterAdded ? `+${fmt(l.waterAdded, lang, 0)} l ${t.addedWater}` : '']);
  boxes.push([
    t.batt,
    battText(l.battEvening ?? l.battMorning, l.battUnit, lang) || '–',
    l.battMorning != null && l.battEvening != null ? `${t.morning} ${battText(l.battMorning, l.battUnit, lang)}` : '',
  ]);
  boxes.push([t.berth, l.berth ? t.berthsShort[l.berth] : '–', '']);
  return boxes;
}

/** Summen über alle Tage für das Deckblatt (Tage nach Datum sortiert) */
export function logTotals(
  logs: (DayLog | undefined)[],
  eng: EngineToern | undefined,
): {
  engine: number;
  engine2: number;
  fuel: number;
  water: number;
  berths: Record<string, number>;
  any: boolean;
  engFrom: number | null;
  engTo: number | null;
} {
  let fuel = 0, water = 0, any = eng?.handover != null;
  const berths: Record<string, number> = {};
  const lastEnd = [...logs].reverse().find((l) => l?.engEnd != null)?.engEnd ?? null;
  const engTo = eng?.returned ?? lastEnd;
  const engFrom = eng?.handover ?? null;
  // Summe = Rückgabe (bzw. letzter Abend) minus Übernahme; ohne Übernahme die Summe der Tage
  let engine = hoursBetween(engFrom, engTo) ?? 0;
  if (engFrom == null) for (const x of engineSeries(logs, null)) engine += x.hours ?? 0;
  const lastEnd2 = [...logs].reverse().find((l) => l?.engEnd2 != null)?.engEnd2 ?? null;
  const from2 = eng?.handover2 ?? null;
  let engine2 = hoursBetween(from2, eng?.returned2 ?? lastEnd2) ?? 0;
  if (from2 == null) for (const x of engineSeries(logs, null, true)) engine2 += x.hours ?? 0;
  if (from2 != null) any = true;
  for (const l of logs) {
    if (!hasLog(l)) continue;
    any = true;
    fuel += l.fuelAdded ?? 0;
    water += l.waterAdded ?? 0;
    if (l.berth) berths[l.berth] = (berths[l.berth] ?? 0) + 1;
  }
  return { engine: Math.round(engine * 10) / 10, engine2: Math.round(engine2 * 10) / 10, fuel, water, berths, any, engFrom, engTo };
}
