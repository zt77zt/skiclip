import type { Lang } from '../i18n';

/** Ein Eintrag: t = was, h = kurzer Hinweis dazu (grau). */
export interface GuideItem {
  t: string;
  h?: string;
}

export interface GuideSection {
  heading: string;
  /** Satz unter der Überschrift */
  intro?: string;
  /** check = zum Abhaken, info = Punkte ohne Kästchen, avoid = bleibt zu Hause, numbered = 1., 2., … */
  kind: 'check' | 'info' | 'avoid' | 'numbered';
  items: GuideItem[];
  /** Absätze nach der Liste, z. B. „Nach Saison: …“ */
  after?: { label?: string; text: string }[];
}

export interface Guide {
  title: string;
  intro: string;
  sections: GuideSection[];
}

export type GuideSet = Record<Lang, Guide>;
