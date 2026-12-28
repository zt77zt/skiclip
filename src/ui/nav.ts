/**
 * Navigation: Leiste unten mit drei Bereichen (Heute, Urlaub, Mehr), Unterseiten (Panels)
 * per Kachel und die vier Schritte im Bereich Heute (Tag, Aufnahmen, Stil, Film), immer einer sichtbar.
 *
 * Panels sind <details class="panel">: geöffnet = sichtbar. So feuern die vorhandenen
 * toggle-Handler der Panels (z. B. Sicherung) wie vorher beim Aufklappen.
 *
 * Schritte werden nur ein- und ausgeblendet, Eingaben bleiben also erhalten.
 * Zurück-Taste (Android): siehe navHistory.ts.
 */
import { LAST_STEP, NavHistory, type NavState, type Tab } from './navHistory';

const TABS: Tab[] = ['heute', 'toern', 'mehr'];
const TITLES: Record<Tab, string> = { heute: 'Skiclip', toern: 'Urlaub', mehr: 'Mehr' };
export const STEP = { day: 0, media: 1, style: 2, film: 3 } as const;
const STEP_NAMES = ['Tag', 'Aufnahmen', 'Stil', 'Film'];

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) =>
  [...root.querySelectorAll(sel)] as T[];

let nav: NavHistory;
/** zuletzt angezeigter Zustand */
let state: NavState = { tab: 'heute', panel: null, step: 0 };
let onLeave: () => void = () => undefined;
const homeScroll: Partial<Record<Tab, number>> = {};

function view(tab: Tab): HTMLElement {
  return $(`.view[data-view="${tab}"]`);
}

function toernName(): string {
  const sel = document.getElementById('toern-select') as HTMLSelectElement | null;
  const o = sel?.selectedOptions[0];
  return o && o.value !== '__new' && !o.textContent?.startsWith('➕') ? (o.textContent ?? '') : '';
}

function updateHeader(): void {
  const name = toernName();
  const title = $('#view-title');
  setText(title, state.tab === 'toern' && name ? name : TITLES[state.tab]);
  const chip = $<HTMLButtonElement>('#toern-chip');
  setHidden(chip, !name || state.tab === 'toern' || state.tab === 'mehr');
  setText(chip, name);
}

/** Zustand anzeigen (ohne Verlauf zu ändern). */
function apply(next: NavState): void {
  const prev = state;
  const moved = prev.tab !== next.tab || prev.panel !== next.panel || prev.step !== next.step;
  const newStep = next.tab === 'heute' && prev.step !== next.step;
  if (moved) {
    if (!prev.panel) homeScroll[prev.tab] = window.scrollY;
    onLeave();
  }
  if (newStep) homeScroll.heute = 0;
  state = next;
  for (const t of TABS) setHidden(view(t), t !== next.tab);
  for (const b of $$<HTMLButtonElement>('#tabbar [data-tab]')) setClass(b, 'on', b.dataset.tab === next.tab);
  const v = view(next.tab);
  setHidden($('.view-home', v), !!next.panel);
  for (const p of $$<HTMLDetailsElement>('details.panel', v)) {
    const open = p.id === next.panel;
    if (p.open !== open) p.open = open;
  }
  showStep(next);
  updateHeader();
  window.scrollTo({ top: next.panel ? 0 : (homeScroll[next.tab] ?? 0), behavior: 'instant' as ScrollBehavior });
  if (newStep) {
    // Überschrift des neuen Schritts fokussieren, damit TalkBack ihn ansagt
    const h = $(`.step-page[data-page="${next.step}"] h2`);
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
}

function showStep(s: NavState): void {
  for (const p of $$('.step-page')) setHidden(p, p.dataset.page !== String(s.step));
  for (const b of $$('#steps .step')) {
    const on = b.dataset.step === String(s.step);
    setClass(b, 'on', on);
    if (on) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  }
  const heute = s.tab === 'heute';
  setHidden($('#step-nav'), !heute);
  setClass(document.body, 'with-steps', heute);
  setHidden($('#step-back'), s.step === 0);
  setHidden($('#step-next'), s.step === LAST_STEP);
  setText($('#step-next'), `Weiter: ${STEP_NAMES[s.step + 1] ?? ''}`);
}

/** Schritt in „Heute“ zeigen, auch aus einem anderen Bereich. then läuft, sobald er zu sehen ist. */
export function openStep(step: number, then?: () => void): void {
  nav.step(step, then);
}

/** Wird vor jedem Wechsel von Schritt, Bereich oder Unterseite gerufen (z. B. Lied anhalten). */
export function setOnLeave(fn: () => void): void {
  onLeave = fn;
}

/** Ergebnis-Karte (Video) dort zeigen, wo sie hingehört: Tagesfilm im Schritt Film, sonst im Urlaub. */
export function placeResult(where: 'heute' | 'toern', then: () => void): void {
  const card = document.getElementById('result-card');
  const slot = document.getElementById(where === 'heute' ? 'heute-result-slot' : 'toern-result-slot');
  if (card && slot && card.parentElement !== slot) slot.append(card);
  if (where === 'heute') nav.step(STEP.film, then);
  else {
    homeScroll.toern = 0;
    nav.tab('toern', then);
  }
}

// ---- Schritte im Bereich Heute ----
function stepState(): { day: boolean; media: number; cuts: number; film: boolean } {
  const val = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? '';
  return {
    day: !!(val('day-date') && val('day-area')),
    media: document.querySelectorAll('#photo-list > li').length,
    cuts: document.querySelectorAll('#cut-list > li').length,
    film: (() => {
      const rc = document.getElementById('result-card');
      return !!rc && !rc.hidden && rc.parentElement?.id === 'heute-result-slot' && rc.dataset.kind === 'day';
    })(),
  };
}

/** Text/hidden/Klasse nur bei Änderung schreiben, sonst stößt der MutationObserver auf main endlos neu an. */
function setText(el: Element | null, t: string): void {
  if (el && el.textContent !== t) el.textContent = t;
}
export function setHidden(el: HTMLElement | null, h: boolean): void {
  if (el && el.hidden !== h) el.hidden = h;
}
function setClass(el: Element | null, cls: string, on: boolean): void {
  if (el && el.classList.contains(cls) !== on) el.classList.toggle(cls, on);
}

type DayInfo = { name: string; dates: string[] } | null;
let dayInfo: () => DayInfo = () => null;
/** Quelle für „Tag N“: gewählter Urlaub und Daten seiner gespeicherten Tage. */
export function setDayInfo(fn: () => DayInfo): void {
  dayInfo = fn;
  schedule();
}

/** „Tag N“ des Urlaubs für das Datum im Feld; null ohne gewählten Urlaub. */
export function dayNumber(date: string, info: DayInfo): { n: number | null; hint: string } {
  if (!info) return { n: null, hint: '' };
  const dates = [...new Set(info.dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort();
  const count = dates.length;
  const saved = count === 0 ? 'noch kein Tag' : `${count} ${count === 1 ? 'Tag' : 'Tage'} gespeichert`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { n: null, hint: `im Urlaub „${info.name}“ · ${saved}` };
  const i = dates.indexOf(date);
  if (i >= 0) return { n: i + 1, hint: 'schon gespeichert, wird beim Speichern ersetzt' };
  return { n: dates.filter((d) => d < date).length + 1, hint: `im Urlaub „${info.name}“ · ${saved}` };
}

function updateSteps(): void {
  const s = stepState();
  const set = (step: number, done: boolean, label: string) => {
    const b = $(`#steps [data-step="${step}"]`);
    setHidden($('.step-ok', b), !done);
    setText($('.step-label', b), label);
  };
  const date = (document.getElementById('day-date') as HTMLInputElement | null)?.value ?? '';
  const info = dayInfo();
  const { n, hint } = dayNumber(date, info);
  const dayLabel = n ? `Tag ${n}` : 'Tag';
  set(STEP.day, s.day, dayLabel);
  set(STEP.media, s.media > 0, s.media > 0 ? `${s.media} ${s.media === 1 ? 'Aufnahme' : 'Aufnahmen'}` : 'Aufnahmen');
  set(STEP.style, s.cuts > 0, 'Stil');
  set(STEP.film, s.film, 'Film');
  setText(document.getElementById('day-title'), n ? `Tag ${n}` : 'Der Tag');
  const sub = document.getElementById('day-sub');
  setText(sub, hint);
  setHidden(sub, !info || !hint);
  const cnt = document.querySelectorAll('#toern-days > li').length;
  setText(
    document.getElementById('gesamt-sub'),
    cnt ? `${cnt} ${cnt === 1 ? 'Tagesfilm' : 'Tagesfilme'} · mit Gesamtroute, Musik und Abspann` : 'Noch keine Tagesfilme in diesem Urlaub',
  );
}

let raf = 0;
function schedule(): void {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    updateSteps();
    updateHeader();
    syncTiles();
  });
}

/** Kacheln verstecken, wenn ihr Panel ausgeblendet ist (z. B. KI-Texte ohne Schlüssel). */
function syncTiles(): void {
  for (const t of $$('[data-open]')) {
    const p = document.getElementById(t.dataset.open ?? '');
    setHidden(t, !p || !!p.hidden);
  }
  const key = document.getElementById('ai-key') as HTMLInputElement | null;
  const st = document.getElementById('ai-state');
  setText(st, key?.value ? 'an ›' : 'aus ›');
}

export function initNav(): void {
  // die Scrollstelle setzt apply(), sonst springt Chrome beim Zurück an die alte
  history.scrollRestoration = 'manual';
  nav = new NavHistory(history, apply);
  window.addEventListener('popstate', (e) => nav.popped(e.state));
  for (const b of $$<HTMLButtonElement>('#tabbar [data-tab]')) {
    b.onclick = () => {
      if (nav.busy) return;
      const tab = b.dataset.tab as Tab;
      if (tab === state.tab && !state.panel) window.scrollTo({ top: 0, behavior: 'smooth' });
      else nav.tab(tab);
    };
  }
  document.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-open],[data-back],[data-step]');
    if (!el || nav.busy) return;
    if (el.dataset.open) nav.panel(el.dataset.open);
    else if (el.hasAttribute('data-back')) nav.back();
    else if (el.dataset.step) nav.step(Number(el.dataset.step));
  });
  $('#step-back').onclick = () => nav.back();
  $('#step-next').onclick = () => {
    if (!nav.busy && state.step < LAST_STEP) nav.step(state.step + 1);
  };
  // Summary der Panels nicht als Klappschalter benutzen
  for (const p of $$<HTMLDetailsElement>('details.panel')) {
    $('summary', p)?.addEventListener('click', (e) => e.preventDefault());
  }
  $<HTMLButtonElement>('#toern-chip').onclick = () => nav.tab('toern');

  new MutationObserver(schedule).observe(document.querySelector('main') as HTMLElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['hidden', 'disabled'],
  });
  document.addEventListener('input', schedule);
  document.addEventListener('change', schedule);
  apply(nav.state);
  schedule();
}
