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

const KEY_PREFIX = 'skiclip.title.';
const LAST_KEY = 'skiclip.title.last';

export interface TitleSource {
  kind: 'photo' | 'clip';
  file: File;
  trim?: ClipTrim;
  thumbUrl: string;
}

/** Kennung einer Aufnahme, die auch nach erneutem Auswählen aus der Galerie gleich bleibt. */
export function sourceKey(f: File): string {
  return `${f.name}|${f.size}`;
}

/** Welche Aufnahme liegt hinter dem Titel? null = ohne Foto. */
export function pickSource<T extends { file: File }>(settings: TitleLookSettings, sources: T[]): T | null {
  if (settings.source === 'none' || !sources.length) return null;
  return sources.find((s) => sourceKey(s.file) === settings.source) ?? sources[0];
}

export interface TitleLookHost {
  sources(): TitleSource[];
  day(): DayInfo;
  ft(): FilmText;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class TitleLookPanel {
  private readonly photos = $<HTMLDivElement>('title-photos');
  private readonly moods = $<HTMLDivElement>('title-moods');
  private readonly snows = $<HTMLDivElement>('title-snow');
  private readonly canvas = $<HTMLCanvasElement>('title-preview');
  private readonly playBtn = $<HTMLButtonElement>('title-play');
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
    this.renderButtons();
    this.refresh();
  }

  setDisabled(b: boolean): void {
    this.disabled = b;
    this.renderButtons();
    this.playBtn.disabled = b;
  }

  current(): TitleLookSettings {
    return { ...this.settings };
  }

  /** Aufnahmen haben sich geändert (hinzu, weg, Reihenfolge) oder Texte: Fotoleiste und Vorschau neu. */
  refresh(): void {
    this.renderPhotos();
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
  }

  private renderPhotos(): void {
    const sources = this.host.sources();
    const chosen = pickSource(this.settings, sources);
    const tiles = sources.map((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'title-thumb' + (s === chosen ? ' active' : '');
      b.disabled = this.disabled;
      b.setAttribute('aria-label', s.kind === 'clip' ? 'Bild aus diesem Clip' : 'Dieses Foto');
      b.setAttribute('aria-pressed', String(s === chosen));
      if (s.thumbUrl) b.style.backgroundImage = `url("${s.thumbUrl}")`;
      if (s.kind === 'clip') b.textContent = '🎬';
      b.onclick = () => this.set({ source: sourceKey(s.file) });
      return b;
    });
    const none = document.createElement('button');
    none.type = 'button';
    none.className = 'title-thumb none' + (chosen ? '' : ' active');
    none.disabled = this.disabled;
    none.textContent = 'Ohne Foto';
    none.setAttribute('aria-pressed', String(!chosen));
    none.onclick = () => this.set({ source: 'none' });
    this.photos.replaceChildren(...tiles, none);
  }

  private async backdrop(): Promise<TitleBackdrop | null> {
    const src = pickSource(this.settings, this.host.sources());
    if (!src) return null;
    const key = `${sourceKey(src.file)}|${src.trim?.start ?? ''}|${this.settings.mood}`;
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
