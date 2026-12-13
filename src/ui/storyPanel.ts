/**
 * Story-Bild pro Tag in „Heute“: aus einer Aufnahme des Tages (Foto oder Standbild aus einem Clip),
 * den Tagesangaben und der GPX-Route ein Hochformat-Bild für WhatsApp-Status/Instagram.
 * Läuft ohne Video und offline; das Bild bleibt auf dem Handy, bis man es selbst teilt.
 */
import { drawStory, type StoryInput } from '../render/storyImage';
import { preparePhoto } from '../media/photo';
import { clipStill, type ClipTrim } from '../media/clip';
import { canShareFile, downloadFile, shareFile } from '../share';

export interface StorySource {
  kind: 'photo' | 'clip';
  file: File;
  trim?: ClipTrim;
}

export interface StoryHost {
  sources(): StorySource[];
  /** Alles außer dem Foto */
  input(): Omit<StoryInput, 'photo'>;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class StoryPanel {
  private readonly btn = $<HTMLButtonElement>('story-btn');
  private readonly out = $<HTMLDivElement>('story-out');
  private readonly img = $<HTMLImageElement>('story-img');
  private readonly which = $<HTMLSpanElement>('story-which');
  private readonly prev = $<HTMLButtonElement>('story-prev');
  private readonly next = $<HTMLButtonElement>('story-next');
  private readonly dl = $<HTMLButtonElement>('story-download');
  private readonly share = $<HTMLButtonElement>('story-share');
  private readonly status = $<HTMLParagraphElement>('story-status');
  private index = 0;
  private file: File | null = null;
  private url = '';
  private working = false;

  constructor(private readonly host: StoryHost) {
    this.btn.addEventListener('click', () => void this.make());
    this.prev.addEventListener('click', () => this.step(-1));
    this.next.addEventListener('click', () => this.step(1));
    this.dl.addEventListener('click', () => this.file && downloadFile(this.file));
    this.share.addEventListener('click', () => void this.doShare());
  }

  /** Knopf aktiv/inaktiv (folgt „Video erstellen“) */
  setDisabled(b: boolean): void {
    this.btn.disabled = b || this.working;
  }

  /** „Neuer Tag“: altes Bild weg */
  reset(): void {
    this.index = 0;
    this.out.hidden = true;
    this.status.textContent = '';
    this.setFile(null);
  }

  private step(d: number): void {
    const n = this.host.sources().length;
    if (n === 0 || this.working) return;
    this.index = (this.index + d + n) % n;
    void this.make();
  }

  private setFile(f: File | null): void {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = f ? URL.createObjectURL(f) : '';
    this.file = f;
    if (f) this.img.src = this.url;
    else this.img.removeAttribute('src');
  }

  private async make(): Promise<void> {
    const sources = this.host.sources();
    if (sources.length === 0 || this.working) return;
    if (this.index >= sources.length) this.index = 0;
    const src = sources[this.index];
    this.working = true;
    this.btn.disabled = this.prev.disabled = this.next.disabled = true;
    this.status.textContent = 'Story-Bild wird erstellt …';
    let photo: (CanvasImageSource & { width: number; height: number }) | null = null;
    let close = () => {};
    try {
      if (src.kind === 'photo') {
        const p = await preparePhoto(src.file);
        photo = p.image;
        close = () => p.image.close();
      } else {
        photo = await clipStill(src.file, src.trim);
      }
      const canvas = await drawStory({ ...this.host.input(), photo });
      const blob = await new Promise<Blob>((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht erstellt werden.'))), 'image/jpeg', 0.92),
      );
      const date = /^\d{4}-\d{2}-\d{2}$/.test(this.host.input().info.date) ? this.host.input().info.date : 'tag';
      this.setFile(new File([blob], `toernclip-story-${date}.jpg`, { type: 'image/jpeg' }));
      this.out.hidden = false;
      this.which.textContent = `${src.kind === 'photo' ? 'Foto' : 'Clip'} ${this.index + 1} von ${sources.length}`;
      this.prev.hidden = this.next.hidden = sources.length < 2;
      this.share.hidden = !canShareFile(this.file!);
      this.status.textContent =
        src.kind === 'clip' ? 'Bild aus der Mitte des Clips. Mit ◀ ▶ eine andere Aufnahme wählen.' : 'Mit ◀ ▶ eine andere Aufnahme wählen.';
    } catch (err) {
      console.error(err);
      this.status.textContent = `Fehler: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      close();
      this.working = false;
      this.btn.disabled = false;
      this.prev.disabled = this.next.disabled = false;
    }
  }

  private async doShare(): Promise<void> {
    if (!this.file) return;
    try {
      await shareFile(this.file);
    } catch (err) {
      this.status.textContent = `Teilen ging nicht: ${err instanceof Error ? err.message : String(err)}`;
    }
  }
}
