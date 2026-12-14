/**
 * Bedienfeld „Titelbild“: Foto hinter dem Titel, Farbstimmung, Schneefall und eine kleine Vorschau.
 * Die Auswahl wird pro Tag (Datum) auf dem Gerät gespeichert; Stimmung und Schnee gelten auch als
 * Vorgabe für neue Tage.
 */
import { VIDEO } from '../config';
import { preparePhoto } from '../media/photo';
import { clipStill, type ClipTrim } from '../media/clip';
import { drawTitleCard, TITLE_SEC, type DayInfo } from '../render/cards';
import {
  DEFAULT_TITLE_LOOK,
  normalizeTitleLook,
  prepareTitleBackdrop,
  SNOW_LEVELS,
  TITLE_MOODS,
  type TitleBackdrop,
  type TitleLook,
  type TitleLookSettings,
} from '../render/titleLook';
import { FilmText } from '../i18n';
import { deleteTitlePhoto, getTitlePhoto, putTitlePhoto } from '../store/db';
import { aiAvailable, AiError, formatCost, imagePart } from '../ai/haiku';

const KEY_PREFIX = 'skiclip.title.';
const LAST_KEY = 'skiclip.title.last';

export interface TitleSource {
  /** Kennung; fehlt sie, gilt sourceKey(file) */
  key?: string;
  kind: 'photo' | 'clip';
  file: File;
  trim?: ClipTrim;
  thumbUrl: string;
}

/** Kennung einer Aufnahme, die auch nach erneutem Auswählen aus der Galerie gleich bleibt. */
export function sourceKey(f: File): string {
  return `${f.name}|${f.size}`;
}

/** Kennung des eigenen Titelbilds aus der Galerie */
export const OWN_KEY = 'own';

function keyOf(s: { key?: string; file: File }): string {
  return s.key ?? sourceKey(s.file);
}

/** Welche Aufnahme liegt hinter dem Titel? null = ohne Foto. */
export function pickSource<T extends { key?: string; file: File }>(settings: TitleLookSettings, sources: T[]): T | null {
  if (settings.source === 'none' || !sources.length) return null;
  return sources.find((s) => keyOf(s) === settings.source) ?? sources[0];
}

/** Eigenes Foto auf höchstens 2400 px verkleinern (spart Speicher), als JPEG. */
async function shrinkPhoto(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Foto nicht lesbar'))), 'image/jpeg', 0.9));
  } finally {
    bmp.close();
  }
}

export interface TitleLookHost {
  sources(): TitleSource[];
  day(): DayInfo;
  ft(): FilmText;
  /** für die KI: Stichworte und Urlaub (Kostenanzeige) */
  keywords(): string;
  toernId(): string | null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class TitleLookPanel {
  private readonly photos = $<HTMLDivElement>('title-photos');
  private readonly moods = $<HTMLDivElement>('title-moods');
  private readonly snows = $<HTMLDivElement>('title-snow');
  private readonly canvas = $<HTMLCanvasElement>('title-preview');
  private readonly playBtn = $<HTMLButtonElement>('title-play');
  private readonly ownInput = $<HTMLInputElement>('title-own-input');
  private readonly ownRemove = $<HTMLButtonElement>('title-own-remove');
  private readonly aiBtn = $<HTMLButtonElement>('title-ai');
  private readonly aiStatus = $<HTMLParagraphElement>('title-ai-status');
  private readonly aiUndo = $<HTMLButtonElement>('title-ai-undo');
  /** eigenes Titelbild des Tages (aus der Galerie) */
  private own: TitleSource | null = null;
  private aiWorking = false;
  private undo: TitleLookSettings | null = null;
  private settings: TitleLookSettings = { ...DEFAULT_TITLE_LOOK };
  private date = '';
  private disabled = false;
  /** zuletzt vorbereitetes Bild (Kennung + Stimmung), damit die Vorschau nicht jedes Mal neu rechnet */
  private cache: { key: string; backdrop: TitleBackdrop | null } | null = null;
  private frame: CanvasRenderingContext2D | null = null;
  private anim = 0;
  private pending = 0;

  constructor(private readonly host: TitleLookHost) {
    this.playBtn.addEventListener('click', () => void this.play());
    this.ownInput.addEventListener('change', () => {
      const f = this.ownInput.files?.[0];
      this.ownInput.value = '';
      if (f) void this.loadOwn(f);
    });
    this.ownRemove.addEventListener('click', () => void this.removeOwn());
    this.aiBtn.addEventListener('click', () => void this.askAi());
    this.aiUndo.addEventListener('click', () => {
      if (!this.undo) return;
      const u = this.undo;
      this.undo = null;
      this.aiUndo.hidden = true;
      this.sayAi('');
      this.set(u);
    });
    window.addEventListener('online', () => this.renderAi());
    window.addEventListener('offline', () => this.renderAi());
    window.addEventListener('skiclip-ai', () => this.renderAi());
    this.renderButtons();
  }

  /** Lädt die gespeicherte Auswahl des Tages (neuer Tag: zuletzt benutzte Stimmung und Schnee). */
  setDate(date: string): void {
    if (date === this.date) return;
    this.date = date;
    const read = (k: string): unknown => {
      try {
        return JSON.parse(localStorage.getItem(k) ?? 'null');
      } catch {
        return null;
      }
    };
    const last = normalizeTitleLook(read(LAST_KEY));
    const saved = read(KEY_PREFIX + date);
    this.settings = saved ? normalizeTitleLook(saved, last) : { ...last, source: '' };
    this.undo = null;
    this.aiUndo.hidden = true;
    this.sayAi('');
    this.setOwn(null);
    this.renderButtons();
    this.refresh();
    void getTitlePhoto(date)
      .then((p) => {
        if (p && this.date === date) {
          this.setOwn(p.image);
          this.refresh();
        }
      })
      .catch((err) => console.warn('Eigenes Titelbild nicht lesbar:', err));
  }

  private setOwn(blob: Blob | null): void {
    if (this.own) URL.revokeObjectURL(this.own.thumbUrl);
    this.own = blob
      ? { key: OWN_KEY, kind: 'photo', file: new File([blob], 'titelbild.jpg', { type: 'image/jpeg' }), thumbUrl: URL.createObjectURL(blob) }
      : null;
    this.cache = null;
    this.ownRemove.hidden = !blob;
  }

  private async loadOwn(file: File): Promise<void> {
    try {
      const image = await shrinkPhoto(file);
      await putTitlePhoto({ date: this.date, image });
      this.setOwn(image);
      this.set({ source: OWN_KEY });
    } catch (err) {
      console.error(err);
      this.sayAi(`Das Foto ließ sich nicht laden: ${err instanceof Error ? err.message : String(err)}`, true);
    }
  }

  private async removeOwn(): Promise<void> {
    await deleteTitlePhoto(this.date).catch(() => undefined);
    this.setOwn(null);
    this.set({ source: this.settings.source === OWN_KEY ? '' : this.settings.source });
  }

  /** Aufnahmen des Tages und das eigene Titelbild */
  private all(): TitleSource[] {
    const list = this.host.sources();
    return this.own ? [...list, this.own] : list;
  }

  setDisabled(b: boolean): void {
    this.disabled = b;
    this.renderButtons();
    this.playBtn.disabled = b;
    this.ownInput.disabled = b;
    this.ownRemove.disabled = b;
  }

  current(): TitleLookSettings {
    return { ...this.settings };
  }

  /** Aufnahmen haben sich geändert (hinzu, weg, Reihenfolge) oder Texte: Fotoleiste und Vorschau neu. */
  refresh(): void {
    this.renderPhotos();
    this.renderAi();
    this.schedulePreview();
  }

  /** Für den Film: Foto vorbereiten und die Einstellung als TitleLook liefern. */
  async lookForFilm(): Promise<TitleLook> {
    return { mood: this.settings.mood, snow: this.settings.snow, backdrop: await this.backdrop() };
  }

  private set(patch: Partial<TitleLookSettings>): void {
    this.settings = { ...this.settings, ...patch };
    if (this.date) localStorage.setItem(KEY_PREFIX + this.date, JSON.stringify(this.settings));
    localStorage.setItem(LAST_KEY, JSON.stringify({ mood: this.settings.mood, snow: this.settings.snow, source: '' }));
    this.renderButtons();
    this.renderPhotos();
    this.schedulePreview();
  }

  private renderButtons(): void {
    const mk = <T extends string>(box: HTMLElement, opts: { id: T; label: string }[], active: T, on: (id: T) => void) =>
      box.replaceChildren(
        ...opts.map((o) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'seg-btn' + (o.id === active ? ' active' : '');
          b.textContent = o.label;
          b.disabled = this.disabled;
          b.setAttribute('aria-pressed', String(o.id === active));
          b.onclick = () => on(o.id);
          return b;
        }),
      );
    mk(this.moods, TITLE_MOODS, this.settings.mood, (mood) => this.set({ mood }));
    mk(this.snows, SNOW_LEVELS, this.settings.snow, (snow) => this.set({ snow }));
    this.renderAi();
  }

  private renderAi(): void {
    const on = aiAvailable();
    this.aiBtn.hidden = !on;
    this.aiBtn.disabled = this.disabled || this.aiWorking || !navigator.onLine;
    this.aiBtn.textContent = this.aiWorking ? '✨ Die Bilder werden angeschaut …' : '✨ Titelbild von der KI einstellen';
    if (!on) {
      this.aiStatus.hidden = true;
      this.aiUndo.hidden = true;
    }
  }

  private sayAi(text: string, error = false): void {
    this.aiStatus.hidden = !text;
    this.aiStatus.textContent = text;
    this.aiStatus.classList.toggle('error', error);
    this.aiStatus.classList.toggle('hint', !error);
  }

  /** KI wählt Foto, Stimmung und Schnee; Ergebnis landet in den Knöpfen, mit Rückgängig. */
  private async askAi(): Promise<void> {
    if (this.aiWorking) return;
    this.aiWorking = true;
    this.renderAi();
    this.sayAi('');
    try {
      // höchstens 10 Bilder, klein (spart Kosten)
      const sources = this.all().slice(-10);
      const candidates = [];
      const used: TitleSource[] = [];
      for (const [k, s] of sources.entries()) {
        const img = await imagePart(s.kind === 'photo' ? s.file : s.thumbUrl, 384).catch(() => null);
        if (!img) continue;
        used.push(s);
        candidates.push({ label: s.key === OWN_KEY ? 'eigenes Titelbild' : `Aufnahme ${k + 1}, ${s.kind === 'clip' ? 'Standbild aus einem Clip' : 'Foto'}`, image: img });
      }
      const d = this.host.day();
      const { suggestTitleLook } = await import('../ai/titleLook');
      const { suggestion, costUsd } = await suggestTitleLook({
        candidates,
        area: d.area,
        date: d.date,
        highlight: d.highlight,
        dayText: d.dayText,
        keywords: this.host.keywords(),
        toernId: this.host.toernId(),
      });
      this.undo = { ...this.settings };
      const pick = suggestion.photo >= 0 ? used[suggestion.photo] : null;
      this.set({ mood: suggestion.mood, snow: suggestion.snow, source: pick ? keyOf(pick) : 'none' });
      this.aiUndo.hidden = false;
      const mood = TITLE_MOODS.find((m) => m.id === suggestion.mood)?.label ?? '';
      const snow = SNOW_LEVELS.find((s) => s.id === suggestion.snow)?.label ?? '';
      this.sayAi(`✨ ${mood}, Schnee ${snow.toLowerCase()}. ${suggestion.why} (Kosten ${formatCost(costUsd)}). Du kannst alles noch ändern.`);
    } catch (err) {
      console.error(err);
      this.sayAi(err instanceof AiError ? err.message : `Fehler: ${err instanceof Error ? err.message : String(err)}`, true);
    } finally {
      this.aiWorking = false;
      this.renderAi();
    }
  }

  private renderPhotos(): void {
    const sources = this.all();
    const chosen = pickSource(this.settings, sources);
    const tiles = sources.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'title-thumb' + (s === chosen ? ' active' : '');
      b.disabled = this.disabled;
      b.setAttribute('aria-label', s.key === OWN_KEY ? 'Eigenes Titelbild' : s.kind === 'clip' ? 'Bild aus diesem Clip' : 'Dieses Foto');
      b.setAttribute('aria-pressed', String(s === chosen));
      if (s.thumbUrl) b.style.backgroundImage = `url("${s.thumbUrl}")`;
      if (s.kind === 'clip') b.textContent = '🎬';
      if (s.key === OWN_KEY) b.textContent = '⭐';
      b.onclick = () => this.set({ source: keyOf(s) });
      return b;
    });
    const add = document.createElement('label');
    add.className = 'title-thumb none' + (this.disabled ? ' disabled' : '');
    add.htmlFor = 'title-own-input';
    add.textContent = this.own ? '📷 Anderes Foto' : '📷 Aus Galerie';
    const none = document.createElement('button');
    none.type = 'button';
    none.className = 'title-thumb none' + (chosen ? '' : ' active');
    none.disabled = this.disabled;
    none.textContent = 'Ohne Foto';
    none.setAttribute('aria-pressed', String(!chosen));
    none.onclick = () => this.set({ source: 'none' });
    this.photos.replaceChildren(...tiles, add, none);
  }

  private async backdrop(): Promise<TitleBackdrop | null> {
    const src = pickSource(this.settings, this.all());
    if (!src) return null;
    const key = `${keyOf(src)}|${src.trim?.start ?? ''}|${this.settings.mood}`;
    if (this.cache?.key === key) return this.cache.backdrop;
    let backdrop: TitleBackdrop | null = null;
    try {
      if (src.kind === 'photo') {
        const p = await preparePhoto(src.file);
        try {
          backdrop = prepareTitleBackdrop(p.image, this.settings.mood);
        } finally {
          p.image.close();
        }
      } else {
        backdrop = prepareTitleBackdrop(await clipStill(src.file, src.trim, 0.5, 2000), this.settings.mood);
      }
    } catch (err) {
      console.warn('Titelfoto nicht lesbar:', err);
    }
    this.cache = { key, backdrop };
    return backdrop;
  }

  private schedulePreview(): void {
    const n = ++this.pending;
    window.setTimeout(() => {
      if (n === this.pending && !this.anim) void this.drawStill();
    }, 150);
  }

  private layer(): CanvasRenderingContext2D {
    this.frame ??= Object.assign(document.createElement('canvas'), { width: VIDEO.width, height: VIDEO.height }).getContext('2d', { alpha: false })!;
    return this.frame;
  }

  private show(local: number, look: TitleLook): void {
    const g = this.layer();
    g.fillStyle = '#000';
    g.fillRect(0, 0, VIDEO.width, VIDEO.height);
    drawTitleCard(g, this.host.day(), local, this.host.ft(), look);
    const out = this.canvas.getContext('2d')!;
    out.imageSmoothingQuality = 'high';
    out.drawImage(g.canvas, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** Standbild der Vorschau: Moment, in dem alles zu sehen ist. */
  private async drawStill(): Promise<void> {
    const look = await this.lookForFilm();
    if (this.anim) return;
    this.show(2.6, look);
  }

  /** Titel einmal abspielen (so wie im Film). */
  private async play(): Promise<void> {
    if (this.anim) return;
    this.playBtn.disabled = true;
    const look = await this.lookForFilm();
    const t0 = performance.now();
    const step = () => {
      const local = (performance.now() - t0) / 1000;
      this.show(Math.min(local, TITLE_SEC), look);
      if (local < TITLE_SEC) this.anim = requestAnimationFrame(step);
      else {
        this.anim = 0;
        this.playBtn.disabled = this.disabled;
      }
    };
    this.anim = requestAnimationFrame(step);
  }
}
