/** Eigene Angaben für Abspann, Dankeseite und Kontakthinweis. Bleiben auf dem Gerät und sind dort änderbar. */
export interface OwnerSettings {
  name: string;
  email: string;
  website: string;
  /** paypal.me-Name (optional) */
  paypalMe: string;
  /** Adresse der Dankeseite, auf die der QR-Code im Abspann zeigt. */
  thanksUrl: string;
  /** Kleiner Kontakthinweis auf dem Schlussbild der Tagesfilme. */
  contactInDayFilms: boolean;
  /** Abspann im Gesamtfilm (standardmäßig aus). */
  thanksInToernFilm: boolean;
}

export const DEFAULT_OWNER: OwnerSettings = {
  name: 'Tomek',
  email: '',
  website: 'www.tomzimi.eu',
  paypalMe: '',
  thanksUrl: 'https://zt77zt.github.io/skiclip/danke/',
  contactInDayFilms: false,
  thanksInToernFilm: false,
};

const KEY = 'skiclip.owner';

export function loadOwner(): OwnerSettings {
  try {
    return { ...DEFAULT_OWNER, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<OwnerSettings>) };
  } catch {
    return { ...DEFAULT_OWNER };
  }
}

export function saveOwner(s: OwnerSettings): void {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** „name@example.com · www.example.com“ */
export function contactLine(s: OwnerSettings): string {
  return [s.email.trim(), s.website.trim()].filter(Boolean).join(' · ');
}
