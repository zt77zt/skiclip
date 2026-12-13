import type { Lang } from '../i18n';
import { splitName } from '../crew/import';
import type { CrewMember } from '../render/crewCard';
import { canShareFile, downloadFile, shareFile } from '../share';
import type { SkipperSettings } from '../skipper';
import { safeName } from '../store/backup';
import type { Toern } from '../store/db';
import type { CrewListKind } from '../certificate/crewList';

export interface CrewListHost {
  toern(): Toern | null;
  crew(): CrewMember[];
  skipper(): SkipperSettings;
  defaultLang(): Lang;
  firstDate(): string | null;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const KEY = 'toernclip.crewList';

/** Crewliste für Behörden (Ein-/Ausklarieren) als PDF. */
export class CrewListPanel {
  private readonly kind = $<HTMLSelectElement>('cl-kind');
  private readonly date = $<HTMLInputElement>('cl-date');
  private readonly port = $<HTMLInputElement>('cl-port');
  private readonly lang = $<HTMLSelectElement>('cl-lang');
  private readonly btn = $<HTMLButtonElement>('cl-btn');
  private readonly info = $('cl-info');
  private readonly row = $('cl-pdf');
  private file: File | null = null;
  private lastToern: string | null = null;

  constructor(private readonly host: CrewListHost) {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { lang?: Lang };
      if (s.lang) this.lang.value = s.lang;
    } catch {
      /* Standard */
    }
    this.lang.onchange = () => {
      localStorage.setItem(KEY, JSON.stringify({ lang: this.lang.value }));
      this.reset();
    };
    for (const el of [this.kind, this.date, this.port]) el.addEventListener('input', () => this.reset());
    this.btn.onclick = () => void this.make();
    $<HTMLButtonElement>('cl-share').onclick = () => void this.share();
    $<HTMLButtonElement>('cl-download').onclick = () => this.file && downloadFile(this.file);
    this.refresh();
  }

  private reset(): void {
    this.file = null;
    this.row.hidden = true;
  }

  /** Was fehlt noch? Zeigt es als Hinweis, das PDF geht trotzdem (leere Felder zum Nachtragen). */
  refresh(): void {
    const t = this.host.toern();
    if ((t?.id ?? null) !== this.lastToern) {
      this.lastToern = t?.id ?? null;
      this.date.value = new Date().toISOString().slice(0, 10);
      this.reset();
    }
    this.btn.disabled = !t;
    const sk = this.host.skipper();
    const miss: string[] = [];
    if (!t?.yacht?.name) miss.push('Yachtname (beim Meilennachweis)');
    const skMiss = [!sk.birth && 'Geburtsdatum', !sk.nationality && 'Nationalität', !sk.docNo && 'Ausweis'].filter(Boolean);
    if (skMiss.length) miss.push(`bei dir: ${skMiss.join(', ')} (Skipper-Einstellungen)`);
    for (const m of this.host.crew()) {
      const f = [!m.birth && 'Geburtsdatum', !m.nationality && 'Nationalität', !m.doc && 'Ausweis'].filter(Boolean);
      if (f.length) miss.push(`${m.name}: ${f.join(', ')}`);
    }
    this.info.hidden = !t || !miss.length;
    this.info.textContent = miss.length ? `Noch leer, bleibt im PDF zum Nachtragen frei: ${miss.join('; ')}.` : '';
  }

  private async make(): Promise<void> {
    const t = this.host.toern();
    if (!t) return;
    this.btn.disabled = true;
    try {
      const { makeCrewList } = await import('../certificate/crewList');
      const sk = this.host.skipper();
      const lang = this.lang.value as Lang;
      const skName = sk.fullName.trim() || sk.name.trim();
      const skParts = splitName({ name: skName, fn: 'crew' });
      const base = { de: 'Crewliste', pl: 'Lista-zalogi', en: 'Crew-list' }[lang];
      this.file = await makeCrewList({
        lang,
        kind: this.kind.value as CrewListKind,
        date: this.date.value,
        port: this.port.value.trim(),
        toernName: t.name,
        yacht: t.yacht ?? null,
        skipper: { first: skParts.first, last: skParts.last, birth: sk.birth, nationality: sk.nationality, doc: sk.docNo, licence: licenceText(sk) },
        signature: sk.signature,
        crew: this.host.crew().map((m) => ({ ...splitName(m), fn: m.fn, birth: m.birth ?? '', nationality: m.nationality ?? '', doc: m.doc ?? '' })),
        fileBase: `${base}-${safeName(t.name.replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/ß/g, 'ss'))}`,
      });
      this.row.hidden = false;
    } catch (err) {
      console.error(err);
      this.info.hidden = false;
      this.info.textContent = `Fehler: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      this.btn.disabled = false;
    }
  }

  private async share(): Promise<void> {
    if (!this.file) return;
    if (!canShareFile(this.file)) return downloadFile(this.file);
    try {
      await shareFile(this.file);
    } catch {
      downloadFile(this.file);
    }
  }
}

/** „SHS-013266-E“ enthält die Lizenz schon, dann nur die Nummer */
function licenceText(sk: SkipperSettings): string {
  const no = sk.licenceNo.trim();
  const name = sk.licence.trim();
  return no && name && no.toUpperCase().startsWith(name.toUpperCase()) ? no : [name, no].filter(Boolean).join(' ');
}
