/**
 * Optional: Claude Haiku 5.5 schaut die Aufnahmen an und stellt das Titelbild ein
 * (welches Foto, welche Farbstimmung, wie viel Schnee). Nur mit eigenem Schlüssel und Netz;
 * das Ergebnis landet in den normalen Knöpfen und lässt sich ändern oder rückgängig machen.
 */
import { z } from 'zod';
import { ask, type ImagePart } from './haiku';
import { SNOW_LEVELS, TITLE_MOODS, type SnowLevel, type TitleMood } from '../render/titleLook';

const SYSTEM =
  'Du hilfst beim Gestalten des Titelbilds für ein kurzes Erinnerungsvideo von einem Skitag (Hochformat 9:16). ' +
  'Über dem Titelbild stehen groß das Skigebiet und klein das Datum, in weißer Schrift in der Bildmitte. ' +
  'Beurteile nur, was auf den Bildern deutlich zu sehen ist, und erfinde nichts.';

const MOOD_TEXT: Record<TitleMood, string> = {
  ice: 'Eisblau: kühles Blau, klar und frisch, gut für Schnee, Schatten, Neuschnee, Morgen, bewölkt',
  alpen: 'Alpenglühen: Orange, Rosa, Violett, gut für Sonnenauf- oder -untergang, warmes Licht auf Gipfeln, Abend',
  sunny: 'Sonnig: kräftige, warme Farben, gut für blauen Himmel, Sonnenschein, Panorama, Hüttenterrasse',
  neutral: 'Neutral: natürliche Farben, gut wenn das Foto schon stimmt oder Menschen und Kleidung im Mittelpunkt stehen',
};

const SNOW_TEXT: Record<SnowLevel, string> = {
  off: 'Aus: kein Schnee, z. B. bei strahlender Sonne oder wenn das Bild sehr unruhig ist',
  light: 'Leicht: wenige Flocken, dezente Winterstimmung, passt fast immer',
  medium: 'Mittel: deutlich sichtbarer Schneefall, z. B. bei bedecktem Himmel oder Neuschnee-Tag',
  heavy: 'Stark: dichtes Schneegestöber, nur wenn es auf den Bildern wirklich schneit oder stürmt',
};

export interface TitleCandidate {
  /** z. B. „Aufnahme 2 (Foto)“ oder „Eigenes Titelbild“ */
  label: string;
  image: ImagePart;
}

export interface TitleSuggestion {
  /** Index in candidates, oder -1 = ohne Foto */
  photo: number;
  mood: TitleMood;
  snow: SnowLevel;
  why: string;
}

export async function suggestTitleLook(opts: {
  candidates: TitleCandidate[];
  area: string;
  date: string;
  highlight: string;
  dayText: string;
  keywords: string;
  toernId: string | null;
}): Promise<{ suggestion: TitleSuggestion; costUsd: number }> {
  const n = opts.candidates.length;
  const moods = TITLE_MOODS.map((m) => m.id) as [TitleMood, ...TitleMood[]];
  const snows = SNOW_LEVELS.map((s) => s.id) as [SnowLevel, ...SnowLevel[]];
  const Schema = z.object({
    photo: z.number().int(),
    mood: z.enum(moods),
    snow: z.enum(snows),
    why: z.string(),
  });
  const content: (string | ImagePart)[] = [
    `Skigebiet: ${opts.area.trim() || '(unbekannt)'}`,
    `Datum: ${opts.date || '(unbekannt)'}`,
  ];
  if (opts.highlight.trim()) content.push(`Highlight des Tages: ${opts.highlight.trim()}`);
  if (opts.dayText.trim()) content.push(`Text zum Tag: ${opts.dayText.trim()}`);
  if (opts.keywords.trim()) content.push(`Stichworte: ${opts.keywords.trim()}`);
  opts.candidates.forEach((c, k) => content.push(`Bild ${k + 1} (${c.label}):`, c.image));
  content.push(
    `Farbstimmungen:\n${moods.map((m) => `- ${m}: ${MOOD_TEXT[m]}`).join('\n')}`,
    `Schneefall:\n${snows.map((s) => `- ${s}: ${SNOW_TEXT[s]}`).join('\n')}`,
    `Wähle das Bild, das als Titelbild den größten Wow-Effekt hat: eindrucksvolle Landschaft, Gipfel, Panorama oder ein starker Moment, ` +
      'scharf und gut belichtet, mit ruhiger Mitte, damit der Titel gut lesbar ist. Meide unscharfe, dunkle oder sehr unruhige Bilder. ' +
      `photo ist die Nummer des Bildes (1 bis ${n}), oder 0, wenn keines taugt. ` +
      'Wähle dazu die Farbstimmung und den Schneefall, die zum gewählten Bild und zum Tag passen. ' +
      'why ist ein kurzer Grund auf Deutsch, höchstens 15 Wörter.',
  );
  const { data, costUsd } = await ask({ system: SYSTEM, content, schema: Schema, maxTokens: 2000, toernId: opts.toernId });
  const photo = data.photo >= 1 && data.photo <= n ? data.photo - 1 : -1;
  return { suggestion: { photo, mood: data.mood, snow: data.snow, why: data.why.trim() }, costUsd };
}
