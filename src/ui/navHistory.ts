/**
 * Verlauf für die Android-Zurück-Taste.
 *
 * Aufbau: Tag → Aufnahmen → Stil → Film (je ein Eintrag), darauf höchstens ein Bereich
 * (Urlaub oder Mehr), darauf eine Unterseite. Ein Sprung nach vorn legt die Schritte dazwischen
 * mit an, deshalb führt Zurück immer genau einen Schritt zurück.
 */
export type Tab = 'heute' | 'toern' | 'mehr';
export const LAST_STEP = 3;

export interface NavState {
  tab: Tab;
  panel: string | null;
  /** Schritt in „Heute“ (0 bis 3); bleibt gemerkt, während ein anderer Bereich offen ist */
  step: number;
}

const START: NavState = { tab: 'heute', panel: null, step: 0 };

/** Einträge unter diesem Zustand */
export function depthOf(s: NavState): number {
  return s.step + (s.tab === 'heute' ? 0 : 1) + (s.panel ? 1 : 0);
}

/** Zustand aus dem Browser-Verlauf lesen; Unbekanntes ergibt den Anfang. */
export function readState(raw: unknown): NavState {
  const s = raw as Partial<NavState> | null;
  if (!s || typeof s !== 'object' || !Number.isInteger(s.step) || s.step! < 0 || s.step! > LAST_STEP) return { ...START };
  if (s.tab !== 'heute' && s.tab !== 'toern' && s.tab !== 'mehr') return { ...START };
  return { tab: s.tab, panel: typeof s.panel === 'string' ? s.panel : null, step: s.step! };
}

type Done = () => void;

export class NavHistory {
  state: NavState;
  /** history.go läuft verzögert: bis popstate kommt, gilt der alte Zustand noch */
  private moving = false;
  private then: Done | undefined;
  private queue: Done[] = [];
  private guard: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly h: Pick<History, 'state' | 'pushState' | 'replaceState' | 'go'>,
    private readonly show: (s: NavState) => void,
  ) {
    // nach einem Neuladen an derselben Stelle weiter, die Einträge darunter gibt es noch
    this.state = readState(h.state);
    h.replaceState(this.state, '');
  }

  get busy(): boolean {
    return this.moving;
  }

  /** Aus dem popstate-Ereignis aufrufen. */
  popped(raw: unknown): void {
    this.state = readState(raw);
    this.show(this.state);
    this.settle();
  }

  step(n: number, then?: Done): void {
    if (this.moving) return void this.queue.push(() => this.step(n, then));
    const s = this.state;
    if (s.tab !== 'heute' || s.panel) return this.tab('heute', () => this.step(n, then));
    if (n < s.step) return this.go(n - s.step, then);
    for (let k = s.step + 1; k <= n; k++) this.push({ ...START, step: k });
    if (n > s.step) this.show(this.state);
    then?.();
  }

  tab(tab: Tab, then?: Done): void {
    if (this.moving) return void this.queue.push(() => this.tab(tab, then));
    const s = this.state;
    const home: NavState = { tab, panel: null, step: s.step };
    if (s.panel || (tab === 'heute' && s.tab !== 'heute')) {
      // zuerst Unterseite schließen bzw. zum Schritt zurück
      const base = tab === 'heute' ? s.step : depthOf({ ...s, panel: null });
      return this.go(base - depthOf(s), () => this.tab(tab, then));
    }
    if (tab !== s.tab) {
      if (s.tab === 'heute') this.push(home);
      else this.replace(home);
      this.show(this.state);
    }
    then?.();
  }

  panel(id: string): void {
    if (this.moving || this.state.panel) return;
    this.push({ ...this.state, panel: id });
    this.show(this.state);
  }

  back(): void {
    if (!this.moving && depthOf(this.state) > 0) this.go(-1);
  }

  private push(s: NavState): void {
    this.state = s;
    this.h.pushState(s, '');
  }

  private replace(s: NavState): void {
    this.state = s;
    this.h.replaceState(s, '');
  }

  private go(delta: number, then?: Done): void {
    this.moving = true;
    this.then = then;
    // bleibt popstate aus, darf die Navigation nicht hängen
    this.guard = setTimeout(() => this.settle(false), 1500);
    this.h.go(delta);
  }

  private settle(ok = true): void {
    clearTimeout(this.guard);
    this.moving = false;
    const f = this.then;
    this.then = undefined;
    if (ok) f?.();
    while (!this.moving && this.queue.length) this.queue.shift()!();
  }
}
