import { normalizeRoute, type RouteData } from '../route/gpx';
import type { FilmLangs } from '../i18n';
import type { MapStyle } from '../render/routeCard';
import { toernSongKey, type Song, type SongUse } from '../render/daySong';

/** Gespeicherter Tagesfilm. Das Video liegt als Blob in IndexedDB (auf dem Gerät, nicht im Arbeitsspeicher). */
export interface DayFilm {
  id: string;
  toernId: string;
  /** JJJJ-MM-TT */
  date: string;
  /** Skigebiet */
  area: string;
  /** Highlight des Tages (Gipfel, Hütte, Abfahrt) */
  highlight: string;
  route: RouteData | null;
  durationSec: number;
  sizeBytes: number;
  createdAt: number;
  video: Blob;
  /** Eigene Texte des Tages */
  dayText?: string;
  captions?: string[];
  keywords?: string;
  /** Vorschaubild der letzten Aufnahme des Tages (JPEG-data-URL) */
  thumb?: string;
  /** Film ausgelagert: Video aus der App gelöscht (liegt nur noch in der Sicherung), alles andere bleibt */
  archived?: boolean;
  /** Lied, mit dem der Film geschnitten ist, und seine Startstelle */
  song?: SongUse;
}

/** Ein Urlaub (im Code noch „Toern“ genannt): mehrere Skitage, die zusammen den Gesamtfilm ergeben. */
export interface Toern {
  id: string;
  name: string;
  createdAt: number;
  /** Sprache(n) der Texte im Film, gilt für Tagesfilme und Gesamtfilm des Urlaubs. */
  langs?: FilmLangs;
  /** Kartenstil der Routenkarte */
  mapStyle?: MapStyle;
}

const DB_NAME = 'skiclip';
const DB_VERSION = 3;

let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('toerns')) d.createObjectStore('toerns', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('days')) {
        const s = d.createObjectStore('days', { keyPath: 'id' });
        s.createIndex('toernId', 'toernId');
      }
      // ab Version 2: eigenes Titelbild pro Tag (aus der Galerie, gehört nicht zu den Aufnahmen)
      if (!d.objectStoreNames.contains('titlePhotos')) d.createObjectStore('titlePhotos', { keyPath: 'date' });
      // ab Version 3: Lieder mit gefundenen Schlägen, pro Urlaub oder Tag
      if (!d.objectStoreNames.contains('songs')) d.createObjectStore('songs', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const t = d.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req.result);
        t.onerror = () => reject(t.error ?? req.error);
        t.onabort = () => reject(t.error ?? new Error('Speichern abgebrochen (Speicher voll?)'));
      }),
  );
}

/** Alle Tage aller Urlaube (ohne Videos zu laden, die bleiben Blobs auf dem Gerät). */
export async function listAllDays(): Promise<DayFilm[]> {
  return (await tx<DayFilm[]>('days', 'readonly', (s) => s.getAll())).map(normalizeDay);
}

/** Filme eines Urlaubs auslagern: nur die Videos löschen, Tage mit Route und Texten bleiben. Gibt die frei gewordenen Bytes zurück. */
export async function archiveToernVideos(toernId: string): Promise<number> {
  let freed = 0;
  for (const d of await listDays(toernId)) {
    if (d.archived) continue;
    freed += d.video.size;
    await tx('days', 'readwrite', (s) => s.put({ ...d, video: new Blob([], { type: 'video/mp4' }), archived: true }));
  }
  return freed;
}

/** Tage aus Schritt 1 (Route noch in Seemeilen) beim Lesen auf km umstellen. */
function normalizeDay(d: DayFilm): DayFilm {
  normalizeRoute(d.route);
  return d;
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export async function listToerns(): Promise<Toern[]> {
  const all = await tx<Toern[]>('toerns', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function createToern(name: string, langs?: FilmLangs): Promise<Toern> {
  const t: Toern = { id: uid(), name: name.trim() || 'Mein Skiurlaub', createdAt: Date.now(), ...(langs ? { langs } : {}) };
  await tx('toerns', 'readwrite', (s) => s.put(t));
  return t;
}

export async function getToern(id: string): Promise<Toern | undefined> {
  return tx<Toern | undefined>('toerns', 'readonly', (s) => s.get(id));
}

/** Urlaub mit vorhandener Kennung speichern (Sicherung laden). */
export async function putToern(t: Toern): Promise<void> {
  await tx('toerns', 'readwrite', (s) => s.put(t));
}

export async function renameToern(t: Toern, name: string): Promise<void> {
  await tx('toerns', 'readwrite', (s) => s.put({ ...t, name: name.trim() || t.name }));
}

export async function deleteToern(id: string): Promise<void> {
  for (const d of await listDays(id)) await deleteDay(d.id);
  await deleteSong(toernSongKey(id)).catch(() => {});
  await tx('toerns', 'readwrite', (s) => s.delete(id));
}

/** Tage eines Urlaubs, chronologisch. */
export async function listDays(toernId: string): Promise<DayFilm[]> {
  const all = (await tx<DayFilm[]>('days', 'readonly', (s) => s.index('toernId').getAll(toernId))).map(normalizeDay);
  return all.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

/** Speichert einen Tagesfilm. Ein vorhandener Film mit demselben Datum im selben Urlaub wird ersetzt. */
export async function saveDay(day: Omit<DayFilm, 'id' | 'createdAt'>): Promise<{ replaced: boolean }> {
  const existing = (await listDays(day.toernId)).find((d) => d.date === day.date);
  const rec: DayFilm = { ...day, id: existing?.id ?? uid(), createdAt: Date.now() };
  await tx('days', 'readwrite', (s) => s.put(rec));
  return { replaced: Boolean(existing) };
}

/** Gespeicherten Tag ändern, Film bleibt. */
export async function updateDay(day: DayFilm): Promise<void> {
  await tx('days', 'readwrite', (s) => s.put(day));
}

export async function deleteDay(id: string): Promise<void> {
  await tx('days', 'readwrite', (s) => s.delete(id));
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen, wenn der Speicher knapp wird. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export async function storageInfo(): Promise<{ usedMB: number; freeMB: number } | null> {
  try {
    const e = await navigator.storage.estimate();
    return { usedMB: (e.usage ?? 0) / 1048576, freeMB: ((e.quota ?? 0) - (e.usage ?? 0)) / 1048576 };
  } catch {
    return null;
  }
}

/** Eigenes Titelbild eines Tages (aus der Galerie, verkleinert). */
export interface TitlePhoto {
  /** JJJJ-MM-TT */
  date: string;
  image: Blob;
}

export async function getTitlePhoto(date: string): Promise<TitlePhoto | undefined> {
  return tx<TitlePhoto | undefined>('titlePhotos', 'readonly', (s) => s.get(date));
}

export async function putTitlePhoto(p: TitlePhoto): Promise<void> {
  await tx('titlePhotos', 'readwrite', (s) => s.put(p));
}

export async function deleteTitlePhoto(date: string): Promise<void> {
  await tx('titlePhotos', 'readwrite', (s) => s.delete(date));
}

/** So viele Tageslieder bleiben gespeichert. Fertige Tagesfilme enthalten ihr Lied, ältere werden hier nicht mehr gebraucht. */
const MAX_DAY_SONGS = 20;

export async function getSong(key: string): Promise<Song | null> {
  return (await tx<Song | undefined>('songs', 'readonly', (s) => s.get(key))) ?? null;
}

export async function putSong(song: Song): Promise<void> {
  await tx('songs', 'readwrite', (s) => s.put(song));
  const days = (await tx<Song[]>('songs', 'readonly', (s) => s.getAll())).filter((x) => x.key.startsWith('day:'));
  days.sort((a, b) => b.updatedAt - a.updatedAt);
  for (const old of days.slice(MAX_DAY_SONGS)) await deleteSong(old.key);
}

export async function deleteSong(key: string): Promise<void> {
  await tx('songs', 'readwrite', (s) => s.delete(key));
}
