import type { Lang } from '../i18n';
import { RULES } from './rules';

/**
 * Bestätigung der Sicherheitseinweisung: Die Crew unterschreibt auf dem Handy des Skippers,
 * dass die Einweisung stattgefunden hat. Gespeichert am Törn (IndexedDB, auch in der Sicherung).
 */
export interface SignoffSignature {
  name: string;
  /** PNG-DataURL, nur auf dem Handy */
  png: string;
  /** ISO-Zeit der Unterschrift */
  at: string;
  /** Sprache, in der die Person den Text gelesen hat */
  lang: Lang;
}

export interface Signoff {
  /** ISO-Zeit der Einweisung */
  at: string;
  /** Zeit vom Skipper selbst eingetragen (sonst gilt die erste Unterschrift) */
  atSet?: boolean;
  place: string;
  /** gezeigte Punkte (Index in der Liste „Sicherheitseinweisung am ersten Tag“) */
  topics: number[];
  /** Bordregeln aus dem Crew-Briefing besprochen */
  rules: boolean;
  signatures: SignoffSignature[];
}

/** Die Punkte der Einweisung aus den festen Bordregeln (letzter Abschnitt, kind 'check'). */
export function briefingTopics(lang: Lang): string[] {
  const s = RULES[lang].sections.find((x) => x.kind === 'check');
  return s ? s.items.map((i) => i.t) : [];
}

export const SIGNOFF_T = {
  de: {
    head: 'Sicherheitseinweisung',
    title: 'Bestätigung der Sicherheitseinweisung',
    toern: 'Törn',
    yacht: 'Yacht',
    skipper: 'Skipper',
    when: 'Datum und Uhrzeit',
    place: 'Ort',
    topics: 'Inhalt der Einweisung',
    rulesToo: 'Bordregeln aus dem Crew-Briefing (Sicherheit 1–11) besprochen',
    statement: (sk: string, y: string) =>
      `Mit meiner Unterschrift bestätige ich, dass mich Skipper ${sk} vor dem ersten Ablegen in die Sicherheitseinrichtungen der Yacht${y ? ' ' + y : ''} eingewiesen hat. Die Bordregeln wurden mir erklärt, und ich konnte Fragen stellen.`,
    nr: 'Nr.',
    name: 'Name',
    sig: 'Unterschrift',
    at: 'Datum, Uhrzeit',
    done: 'Einweisung durchgeführt',
    clock: 'Uhr',
    page: 'Seite',
    foot: 'Erstellt mit Törnclip',
    missing: 'noch nicht unterschrieben',
    cancel: '‹ Abbrechen',
    clear: 'Löschen',
    sign: '✓ Unterschreiben',
    padHint: 'Hier mit dem Finger unterschreiben',
  },
  pl: {
    head: 'Szkolenie z bezpieczeństwa',
    title: 'Potwierdzenie szkolenia z bezpieczeństwa',
    toern: 'Rejs',
    yacht: 'Jacht',
    skipper: 'Skipper',
    when: 'Data i godzina',
    place: 'Miejsce',
    topics: 'Zakres szkolenia',
    rulesToo: 'Omówione zasady na pokładzie z odprawy załogi (bezpieczeństwo 1–11)',
    statement: (sk: string, y: string) =>
      `Swoim podpisem potwierdzam, że skipper ${sk} przed pierwszym wyjściem z portu zapoznał mnie z wyposażeniem bezpieczeństwa jachtu${y ? ' ' + y : ''}. Zasady na pokładzie zostały mi wyjaśnione i mogłem/mogłam zadawać pytania.`,
    nr: 'Nr',
    name: 'Imię i nazwisko',
    sig: 'Podpis',
    at: 'Data, godzina',
    done: 'Szkolenie przeprowadził',
    clock: '',
    page: 'Strona',
    foot: 'Utworzono w Törnclip',
    missing: 'jeszcze bez podpisu',
    cancel: '‹ Anuluj',
    clear: 'Wyczyść',
    sign: '✓ Podpisuję',
    padHint: 'Tutaj podpisz się palcem',
  },
  en: {
    head: 'Safety briefing',
    title: 'Confirmation of the safety briefing',
    toern: 'Trip',
    yacht: 'Yacht',
    skipper: 'Skipper',
    when: 'Date and time',
    place: 'Place',
    topics: 'Contents of the briefing',
    rulesToo: 'Rules on board from the crew briefing (safety 1–11) discussed',
    statement: (sk: string, y: string) =>
      `With my signature I confirm that skipper ${sk} gave me a briefing on the safety equipment of the yacht${y ? ' ' + y : ''} before we first left port. The rules on board were explained to me and I was able to ask questions.`,
    nr: 'No.',
    name: 'Name',
    sig: 'Signature',
    at: 'Date, time',
    done: 'Briefing given by',
    clock: '',
    page: 'Page',
    foot: 'Made with Törnclip',
    missing: 'not signed yet',
    cancel: '‹ Cancel',
    clear: 'Clear',
    sign: '✓ Sign',
    padHint: 'Sign here with your finger',
  },
} satisfies Record<Lang, Record<string, unknown>>;

/** Sprache für den Unterschreiben-Schirm aus der Nationalität, sonst die gewählte Sprache. */
export function langForNationality(nat: string | undefined, fallback: Lang): Lang {
  const n = (nat ?? '').trim().toLowerCase();
  if (!n) return fallback;
  if (/^(pl|pol)\b|pol(en|ska|sk|ish|and)/.test(n)) return 'pl';
  if (/^(de|d|deu|at|aut|ch|che)$|deutsch|german|österreich|austria|schweiz|switz|niem/.test(n)) return 'de';
  return 'en';
}
