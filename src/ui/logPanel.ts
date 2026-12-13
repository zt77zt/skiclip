/**
 * Logbuch-Pflichtangaben: Eingabe pro Tag (Bereich Heute) und Logbuch-PDF im Törn.
 * Motorstunden nach Tomeks Prinzip: Stand bei Bootsübernahme einmal pro Törn, pro Tag nur der Stand am Abend;
 * die Stunden des Tages = Abend minus Vorabend (bzw. Übernahme).
 */
import { EMPTY_LOG, fmt, hasLog, hoursBetween, parseNum, type DayLog, type EngineToern } from '../logbook/dayLog';
import type { DayFilm, Toern } from '../store/db';
import { putToern } from '../store/db';
import type { Lang } from '../i18n';
import { canShareFile, downloadFile, shareFile } from '../share';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const CARRY_KEY = 'toernclip.log.carry';

export interface LogHost {
  toern: () => Toern | null;
  days: () => DayFilm[];
  date: () => string;
  /** Katamaran: zwei Motoren */
  twin: () => boolean;
}

function readEngine(t: Toern | null): EngineToern {
  const e = t?.engine;
  return { handover: e?.handover ?? null, returned: e?.returned ?? null, handover2: e?.handover2 ?? null, returned2: e?.returned2 ?? null };
}

/** Beschriftungen für einen oder zwei Motoren umschalten */
function setTwinLabels(root: HTMLElement, twin: boolean): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-l1]')) el.textContent = (twin ? el.dataset.l2 : el.dataset.l1) ?? '';
  for (const el of root.querySelectorAll<HTMLElement>('.eng-row')) el.classList.toggle('twin', twin);
}

async function saveEngine(t: Toern, e: EngineToern): Promise<void> {
  t.engine = e;
  await putToern(t);
}

const numText = (v: number | null) => (v == null ? '' : fmt(v, 'de', 2));

export class LogPanel {
  private readonly f = {
    engEnd: $<HTMLInputElement>('log-eng-end'),
    engEnd2: $<HTMLInputElement>('log-eng-end2'),
    fuel: $<HTMLSelectElement>('log-fuel'),
    fuelAdded: $<HTMLInputElement>('log-fuel-added'),
    water: $<HTMLSelectElement>('log-water'),
    waterAdded: $<HTMLInputElement>('log-water-added'),
    battMorning: $<HTMLInputElement>('log-batt-morning'),
    battEvening: $<HTMLInputElement>('log-batt-evening'),
    berth: $<HTMLSelectElement>('log-berth'),
    notes: $<HTMLTextAreaElement>('log-notes'),
  };
  private readonly handover = $<HTMLInputElement>('log-handover');
  private readonly handover2 = $<HTMLInputElement>('log-handover2');
  private unit: 'V' | '%' = 'V';
  private readonly unitBtns = [...document.querySelectorAll<HTMLButtonElement>('.log-unit [data-unit]')];
  private host: LogHost | null = null;

  constructor(private readonly onChange: () => void) {
    for (const el of Object.values(this.f)) el.addEventListener('input', () => this.changed());
    for (const b of this.unitBtns) {
      b.onclick = () => {
        this.unit = b.dataset.unit as 'V' | '%';
        this.changed();
      };
    }
    const saveHandover = () => {
      const t = this.host?.toern();
      if (t) void saveEngine(t, { ...readEngine(t), handover: parseNum(this.handover.value), handover2: parseNum(this.handover2.value) });
      this.render();
    };
    this.handover.addEventListener('input', saveHandover);
    this.handover2.addEventListener('input', saveHandover);
    this.render();
  }

  /** Verbindung zum Törn (nach dem Anlegen der Törn-Panels). */
  attach(host: LogHost): void {
    this.host = host;
    this.refresh();
  }

  read(): DayLog {
    const n = (el: HTMLInputElement | HTMLSelectElement) => parseNum(el.value);
    return {
      engEnd: n(this.f.engEnd),
      engEnd2: n(this.f.engEnd2),
      fuel: n(this.f.fuel),
      fuelAdded: n(this.f.fuelAdded),
      water: n(this.f.water),
      waterAdded: n(this.f.waterAdded),
      battUnit: this.unit,
      battMorning: n(this.f.battMorning),
      battEvening: n(this.f.battEvening),
      berth: this.f.berth.value as DayLog['berth'],
      notes: this.f.notes.value,
    };
  }

  set(l: DayLog | undefined): void {
    const x = { ...EMPTY_LOG, ...(l ?? {}) };
    this.f.engEnd.value = numText(x.engEnd);
    this.f.engEnd2.value = numText(x.engEnd2 ?? null);
    this.f.fuel.value = x.fuel == null ? '' : String(x.fuel);
    this.f.fuelAdded.value = numText(x.fuelAdded);
    this.f.water.value = x.water == null ? '' : String(x.water);
    this.f.waterAdded.value = numText(x.waterAdded);
    this.f.battMorning.value = numText(x.battMorning);
    this.f.battEvening.value = numText(x.battEvening);
    this.f.berth.value = x.berth;
    this.f.notes.value = x.notes;
    this.unit = x.battUnit;
    this.render();
  }

  /** Neuer Tag: Abendstand merken (falls der Tag nicht gespeichert wird), Felder leeren, Einheit behalten. */
  nextDay(oldDate: string): void {
    const prev = this.read();
    const t = this.host?.toern();
    if (prev.engEnd != null || prev.engEnd2 != null) {
      localStorage.setItem(CARRY_KEY, JSON.stringify({ toernId: t?.id ?? '', date: oldDate, engEnd: prev.engEnd, engEnd2: prev.engEnd2 ?? null }));
    }
    this.set({ ...EMPTY_LOG, battUnit: prev.battUnit });
  }

  /** Nach Törn- oder Datumswechsel neu anzeigen. */
  refresh(): void {
    this.render();
  }

  /** Letzter bekannter Zählerstand vor dem Tag: Vorabend (gespeicherter Tag oder gemerkter Stand) oder Übernahme. */
  private previous(second = false): { value: number | null; from: 'day' | 'handover' | null } {
    const t = this.host?.toern() ?? null;
    const date = this.host?.date() ?? '';
    let best: { date: string; v: number } | null = null;
    for (const d of this.host?.days() ?? []) {
      const v = second ? d.log?.engEnd2 : d.log?.engEnd;
      if (v != null && d.date < date && (!best || d.date > best.date)) best = { date: d.date, v };
    }
    try {
      const c = JSON.parse(localStorage.getItem(CARRY_KEY) ?? 'null') as { toernId: string; date: string; engEnd: number | null; engEnd2?: number | null } | null;
      const v = second ? c?.engEnd2 : c?.engEnd;
      if (c && t && v != null && c.toernId === t.id && c.date < date && (!best || c.date > best.date)) best = { date: c.date, v };
    } catch {
      /* ignorieren */
    }
    if (best) return { value: best.v, from: 'day' };
    const e = readEngine(t);
    const h = second ? (e.handover2 ?? null) : e.handover;
    return h != null ? { value: h, from: 'handover' } : { value: null, from: null };
  }

  /** Hinweis zu einem Motor: Stunden heute oder was fehlt */
  private engineHint(prev: number | null, end: number | null, short: boolean, from: 'day' | 'handover' | null = null): string {
    const h = hoursBetween(prev, end);
    if (end == null) {
      if (prev == null) return short ? 'Stand bei Übernahme fehlt' : 'Trag einmal den Stand bei der Übernahme ein, dann rechnet die App die Stunden pro Tag.';
      return short ? `zuletzt ${fmt(prev, 'de')}` : `Letzter Stand: ${fmt(prev, 'de')} (${from === 'handover' ? 'bei Übernahme' : 'Vorabend'}).`;
    }
    if (h != null) return short ? `${fmt(h, 'de')} h` : `Motor heute: ${fmt(h, 'de')} h (${fmt(prev as number, 'de')} → ${fmt(end, 'de')}).`;
    if (prev != null) return short ? `kleiner als ${fmt(prev, 'de')}?` : `Der Stand am Abend ist kleiner als der letzte Stand (${fmt(prev, 'de')}). Bitte prüfen.`;
    return short ? 'Stand bei Übernahme fehlt' : 'Ohne Stand bei Übernahme kann die App die Stunden des ersten Tags nicht ausrechnen.';
  }

  private changed(): void {
    this.render();
    this.onChange();
  }

  private render(): void {
    for (const b of this.unitBtns) b.classList.toggle('active', b.dataset.unit === this.unit);
    this.f.battMorning.placeholder = this.unit === 'V' ? 'z. B. 12,7' : 'z. B. 95';
    this.f.battEvening.placeholder = this.unit === 'V' ? 'z. B. 12,4' : 'z. B. 70';
    const l = this.read();
    const t = this.host?.toern() ?? null;
    const twin = this.host?.twin() ?? false;
    setTwinLabels($('log-box'), twin);
    const eng = readEngine(t);
    const prev = this.previous();
    const prev2 = this.previous(true);
    // Übernahme-Felder zeigen, solange sie leer sind oder heute der erste Tag ist
    if (document.activeElement !== this.handover) this.handover.value = numText(eng.handover);
    if (document.activeElement !== this.handover2) this.handover2.value = numText(eng.handover2 ?? null);
    const handoverDone = eng.handover != null && (!twin || eng.handover2 != null);
    $('log-handover-box').hidden = !!t && handoverDone && prev.from === 'day';
    $('log-eng-hint').textContent = !t
      ? 'Der Zählerstand bei Übernahme gehört zum Törn. Wähle oder lege erst im Bereich Törn einen Törn an.'
      : twin
        ? ['Backbord', 'Steuerbord'].map((name, k) => `${name}: ${this.engineHint(k ? prev2.value : prev.value, k ? (l.engEnd2 ?? null) : l.engEnd, true)}`).join(' · ')
        : this.engineHint(prev.value, l.engEnd, false, prev.from);
    const bh = $('log-batt-hint');
    bh.hidden = l.battMorning == null || l.battEvening == null;
    if (!bh.hidden) {
      const d = (l.battEvening as number) - (l.battMorning as number);
      bh.textContent = `Über den Tag: ${d > 0 ? '+' : ''}${this.unit === 'V' ? `${fmt(d, 'de', 2)} V` : `${Math.round(d)} %`}`;
    }
    const filled = [l.engEnd != null || l.engEnd2 != null, l.fuel != null || l.fuelAdded != null, l.water != null || l.waterAdded != null,
      l.battMorning != null || l.battEvening != null, !!l.berth, !!l.notes.trim()].filter(Boolean).length;
    $('log-count').textContent = hasLog(l) ? `(${filled} von 6)` : '';
  }
}

export interface LogbookHost extends LogHost {
  defaultLang: () => Lang;
  /** erzeugt das PDF (Daten aus dem Törn) */
  make: (lang: Lang, engine: EngineToern, twin: boolean) => Promise<File>;
}

/** Karte „📖 Logbuch“ im Törn: Motorstunden bei Übernahme/Rückgabe und PDF ohne KI. */
export class LogbookPanel {
  private readonly handover = $<HTMLInputElement>('lb-handover');
  private readonly returned = $<HTMLInputElement>('lb-returned');
  private readonly handover2 = $<HTMLInputElement>('lb-handover2');
  private readonly returned2 = $<HTMLInputElement>('lb-returned2');
  private readonly lang = $<HTMLSelectElement>('lb-lang');
  private readonly btn = $<HTMLButtonElement>('lb-btn');
  private readonly status = $('lb-status');
  private readonly pdfRow = $('lb-pdf');
  private file: File | null = null;

  constructor(private readonly host: LogbookHost, onEngine: () => void) {
    $('logbook-box').addEventListener('toggle', () => this.refresh());
    const save = () => {
      const t = host.toern();
      if (!t) return;
      void saveEngine(t, this.engine());
      this.hint();
      this.clear();
      onEngine();
    };
    for (const el of [this.handover, this.returned, this.handover2, this.returned2]) el.addEventListener('input', save);
    this.lang.onchange = () => {
      this.lang.dataset.touched = '1';
      this.clear();
    };
    this.btn.onclick = () => void this.makePdf();
    $<HTMLButtonElement>('lb-share').onclick = () => void this.share();
    $<HTMLButtonElement>('lb-download').onclick = () => this.file && downloadFile(this.file);
  }

  private engine(): EngineToern {
    return {
      handover: parseNum(this.handover.value),
      returned: parseNum(this.returned.value),
      handover2: parseNum(this.handover2.value),
      returned2: parseNum(this.returned2.value),
    };
  }

  refresh(): void {
    const t = this.host.toern();
    const e = readEngine(t);
    const twin = this.host.twin();
    setTwinLabels($('logbook-box'), twin);
    $('lb-twin').hidden = !twin;
    const put = (el: HTMLInputElement, v: number | null | undefined) => {
      if (document.activeElement !== el) el.value = numText(v ?? null);
    };
    put(this.handover, e.handover);
    put(this.returned, e.returned);
    put(this.handover2, e.handover2);
    put(this.returned2, e.returned2);
    if (!this.lang.dataset.touched) this.lang.value = this.host.defaultLang();
    this.btn.disabled = !t || this.host.days().length === 0;
    this.hint();
  }

  private hint(): void {
    const days = [...this.host.days()].sort((a, b) => a.date.localeCompare(b.date));
    const e = this.engine();
    const one = (second: boolean) => {
      const last = [...days].reverse().map((d) => (second ? d.log?.engEnd2 : d.log?.engEnd)).find((v) => v != null) ?? null;
      const from = second ? (e.handover2 ?? null) : e.handover;
      const to = (second ? e.returned2 : e.returned) ?? last;
      const h = hoursBetween(from, to);
      return h != null ? `${fmt(h, 'de')} h (${fmt(from as number, 'de')} → ${fmt(to as number, 'de')})` : null;
    };
    const a = one(false);
    const b = this.host.twin() ? one(true) : undefined;
    $('lb-engine-hint').textContent =
      days.length === 0
        ? 'Noch keine Tage in diesem Törn gespeichert.'
        : b !== undefined
          ? `Motorstunden im Törn: Backbord ${a ?? '–'}, Steuerbord ${b ?? '–'}. Rückgabe leer lassen, dann zählt der letzte Abendstand.`
          : a
            ? `Motorstunden im Törn: ${a}.`
            : 'Rückgabe leer lassen, dann zählt der letzte Abendstand.';
  }

  private clear(): void {
    this.file = null;
    this.pdfRow.hidden = true;
  }

  private async makePdf(): Promise<void> {
    this.btn.disabled = true;
    this.status.hidden = false;
    this.status.textContent = '📖 Logbuch wird gezeichnet …';
    try {
      this.file = await this.host.make(this.lang.value as Lang, this.engine(), this.host.twin());
      this.status.textContent = `Fertig: ${this.host.days().length + 1} Seiten, ${Math.round(this.file.size / 1024)} KB.`;
      this.pdfRow.hidden = false;
    } catch (err) {
      this.status.textContent = `Fehler: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.btn.disabled = false;
    }
  }

  private async share(): Promise<void> {
    if (!this.file) return;
    if (!canShareFile(this.file)) return downloadFile(this.file);
    try {
      await shareFile(this.file);
    } catch {
      downloadFile(this.file);
    }
  }
}
