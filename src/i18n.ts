/**
 * Sprache der Texte im Film (nicht der App-Oberfläche, die bleibt Deutsch).
 * Eine Hauptsprache und optional eine zweite Sprache, die kleiner darunter steht.
 * Eigene Texte werden zweisprachig mit „/“ getrennt: „Traumabfahrt / Wymarzony zjazd“.
 */
export type Lang = 'de' | 'pl' | 'en';

export interface FilmLangs {
  primary: Lang;
  second: Lang | null;
}

export const LANG_NAMES: Record<Lang, string> = { de: 'Deutsch', pl: 'Polski', en: 'English' };
export const DEFAULT_LANGS: FilmLangs = { primary: 'de', second: null };

const LOCALE: Record<Lang, string> = { de: 'de-DE', pl: 'pl-PL', en: 'en-GB' };

const STR = {
  de: {
    onSlopes: 'auf der Piste',
    vertical: 'Höhenmeter',
    runs: (n: number): string => (n === 1 ? 'Abfahrt' : 'Abfahrten'),
    topSpeed: 'Höchsttempo',
    onSkis: 'auf Ski',
    highlight: 'Highlight des Tages',
    routeOfDay: 'Route des Tages',
    ourVoyage: 'Unser Skiurlaub',
    daysAtSea: (n: number) => `${n} ${n === 1 ? 'Skitag' : 'Skitage'}`,
    thanks: 'Danke fürs Zuschauen!',
    by: (name: string) => `Film: ${name}`,
    qr: 'Ein Dankeschön geben',
    shareTitle: (t: string) => `${t} – unser Skifilm ⛷️`,
    shareThanks: (url: string) => `Danke fürs Anschauen! Wer ein Dankeschön geben mag: ${url}`,
  },
  pl: {
    onSlopes: 'na stoku',
    vertical: 'przewyższenie',
    runs: (n: number): string => (n === 1 ? 'zjazd' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'zjazdy' : 'zjazdów'),
    topSpeed: 'prędkość maks.',
    onSkis: 'na nartach',
    highlight: 'Hit dnia',
    routeOfDay: 'Trasa dnia',
    ourVoyage: 'Nasz wyjazd na narty',
    daysAtSea: (n: number) => `${n} ${n === 1 ? 'dzień' : 'dni'} na nartach`,
    thanks: 'Dzięki za obejrzenie!',
    by: (name: string) => `Film: ${name}`,
    qr: 'Podziękuj',
    shareTitle: (t: string) => `${t} – nasz film z nart ⛷️`,
    shareThanks: (url: string) => `Dzięki za obejrzenie! Kto chce podziękować: ${url}`,
  },
  en: {
    onSlopes: 'on the slopes',
    vertical: 'vertical',
    runs: (n: number): string => (n === 1 ? 'run' : 'runs'),
    topSpeed: 'top speed',
    onSkis: 'on skis',
    highlight: 'Highlight of the day',
    routeOfDay: 'Route of the day',
    ourVoyage: 'Our ski trip',
    daysAtSea: (n: number) => `${n} ${n === 1 ? 'day' : 'days'} on skis`,
    thanks: 'Thanks for watching!',
    by: (name: string) => `Film by ${name}`,
    qr: 'Say thank you',
    shareTitle: (t: string) => `${t} – our ski film ⛷️`,
    shareThanks: (url: string) => `Thanks for watching! If you'd like to say thank you: ${url}`,
  },
};

type Strings = (typeof STR)['de'];

/** Text in Hauptsprache, optional in der zweiten Sprache. */
export type Bi = [string] | [string, string];

function parseIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

export class FilmText {
  readonly langs: FilmLangs;
  constructor(langs: FilmLangs = DEFAULT_LANGS) {
    this.langs = { primary: langs.primary, second: langs.second && langs.second !== langs.primary ? langs.second : null };
  }

  get bilingual(): boolean {
    return this.langs.second !== null;
  }

  private both(f: (s: Strings, l: Lang) => string): Bi {
    const a = f(STR[this.langs.primary], this.langs.primary);
    const s = this.langs.second;
    if (!s) return [a];
    const b = f(STR[s], s);
    return b === a ? [a] : [a, b];
  }

  /** Fester Text in beiden Sprachen. */
  t<K extends keyof Strings>(key: K, ...args: Strings[K] extends (...a: infer A) => string ? A : []): Bi {
    return this.both((s) => {
      const v = s[key] as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => string)(...args) : (v as string);
    });
  }

  /** Kurze Texte in einer Zeile: „Highlight des Tages · Hit dnia“. */
  line<K extends keyof Strings>(key: K, ...args: Strings[K] extends (...a: infer A) => string ? A : []): string {
    return this.t(key, ...args).join(' · ');
  }

  /** „Sonntag, 13. Dezember 2026“ / „niedziela, 13 grudnia 2026“ */
  date(iso: string): Bi | [] {
    const d = parseIso(iso);
    if (!d) return [];
    return this.both((_s, l) =>
      new Intl.DateTimeFormat(LOCALE[l], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d),
    );
  }

  /** „9.–15. Oktober 2026“ in der jeweiligen Sprache */
  dateRange(fromIso: string, toIso: string): Bi | [] {
    const a = parseIso(fromIso);
    const b = parseIso(toIso) ?? a;
    if (!a || !b) return [];
    return this.both((_s, l) => {
      const f = new Intl.DateTimeFormat(LOCALE[l], { day: 'numeric', month: 'long', year: 'numeric' });
      return fromIso === toIso ? f.format(a) : f.formatRange(a, b);
    });
  }

  /** Zahl in der Hauptsprache, z. B. „32,7“ oder „3.698“ */
  num(n: number, digits = 0): string {
    return n.toLocaleString(LOCALE[this.langs.primary], { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  /** Strecke: „32,7 km“ */
  km(n: number): string {
    return `${this.num(n, 1)} km`;
  }

  /** Tempo: „68 km/h“ */
  kmh(n: number): string {
    return `${this.num(Math.round(n))} km/h`;
  }

  /** Zeit: „3:08 h“ */
  hours(sec: number): string {
    const m = Math.round(sec / 60);
    return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} h`;
  }

  /** Fester Text nur in der Hauptsprache (für kleine Beschriftungen unter Zahlen). */
  short<K extends keyof Strings>(key: K, ...args: Strings[K] extends (...a: infer A) => string ? A : []): string {
    const v = STR[this.langs.primary][key] as unknown;
    return typeof v === 'function' ? (v as (...a: unknown[]) => string)(...args) : (v as string);
  }

  /** Eigener Text: zweisprachig an „/“ getrennt (nur im zweisprachigen Modus). */
  own(text: string): Bi | [] {
    const s = text.trim();
    if (!s) return [];
    if (!this.bilingual) return [s];
    // Trennstrich mit Leerzeichen („A / B“) bevorzugen; ein einzelner „/“ ohne Leerzeichen geht auch,
    // aber nicht in Adressen wie www.tomzimi.eu/abc.
    const m = /\s\/|\/\s/.exec(s);
    let idx = m ? (s[m.index] === '/' ? m.index : m.index + 1) : -1;
    if (idx < 0 && s.split('/').length === 2 && !/https?:|www\./i.test(s)) idx = s.indexOf('/');
    if (idx < 0) return [s];
    const a = s.slice(0, idx).trim();
    const b = s.slice(idx + 1).trim();
    return a && b ? [a, b] : [a || b];
  }

  /** Sprache für die Dankeseite (Hauptsprache). */
  get pageLang(): Lang {
    return this.langs.primary;
  }

  shareText(toernName: string, thanksUrl: string): string {
    const lines = [this.t('shareTitle', toernName).join('\n')];
    if (thanksUrl) lines.push('', ...this.t('shareThanks', thanksUrl));
    return lines.join('\n');
  }
}

const DEFAULT_KEY = 'skiclip.filmLangs';

export function loadDefaultLangs(): FilmLangs {
  try {
    const v = JSON.parse(localStorage.getItem(DEFAULT_KEY) ?? 'null') as FilmLangs | null;
    return v && v.primary in LOCALE ? { primary: v.primary, second: v.second && v.second in LOCALE ? v.second : null } : DEFAULT_LANGS;
  } catch {
    return DEFAULT_LANGS;
  }
}

export function saveDefaultLangs(l: FilmLangs): void {
  localStorage.setItem(DEFAULT_KEY, JSON.stringify(l));
}

export function langsLabel(l: FilmLangs): string {
  return l.second && l.second !== l.primary ? `${LANG_NAMES[l.primary]} + ${LANG_NAMES[l.second]}` : LANG_NAMES[l.primary];
}

/** Dankeseite in der Sprache des Films: ?lang=pl */
export function thanksUrlFor(url: string, lang: Lang): string {
  const u = url.trim();
  if (!u || lang === 'de') return u;
  return u + (u.includes('?') ? '&' : '?') + `lang=${lang}`;
}
