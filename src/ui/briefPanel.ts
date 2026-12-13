import { PACKING } from '../briefing/packing';
import { RULES } from '../briefing/rules';
import type { CrewFunction, Yacht } from '../certificate/certificate';
import type { Lang } from '../i18n';
import { canShareFile, downloadFile, shareFile } from '../share';
import type { Toern } from '../store/db';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const planKey = (toernId: string) => `toernclip.ai.plan.${toernId}`;

export interface BriefHost {
  toern(): Toern | null;
  defaultLang(): Lang;
  extras(): { skipperFull: string; crew: { name: string; fn: CrewFunction }[]; yacht: Yacht | null };
  ownLists(): { packing: string[]; rules: string[] };
}

/** Crew-Briefing ohne KI: Infos zum Törn, feste Packliste und Bordregeln in DE/PL/EN. */
export class BriefPanel {
  private readonly box = $<HTMLDetailsElement>('brief-box');
  private readonly info = $<HTMLTextAreaElement>('brief-info');
  private readonly lang = $<HTMLSelectElement>('brief-lang');
  private readonly btn = $<HTMLButtonElement>('brief-btn');
  private readonly row = $('brief-pdf');
  private readonly status = $('brief-status');
  private file: File | null = null;
  private langTouched = false;
  private lastToern: string | null = null;

  constructor(private readonly host: BriefHost) {
    this.info.oninput = () => {
      const t = this.host.toern();
      if (t) localStorage.setItem(planKey(t.id), this.info.value);
      this.clear();
    };
    this.lang.onchange = () => {
      this.langTouched = true;
      this.clear();
    };
    this.btn.onclick = () => void this.make();
    $<HTMLButtonElement>('brief-share').onclick = () => void this.share();
    $<HTMLButtonElement>('brief-download').onclick = () => this.file && downloadFile(this.file);
    this.box.addEventListener('toggle', () => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const t = this.host.toern();
    if ((t?.id ?? null) !== this.lastToern) {
      this.lastToern = t?.id ?? null;
      this.info.value = t ? (localStorage.getItem(planKey(t.id)) ?? '') : '';
      this.clear();
    }
    if (!this.langTouched) this.lang.value = this.host.defaultLang();
    this.btn.disabled = !t;
  }

  private clear(): void {
    this.file = null;
    this.row.hidden = true;
    this.status.hidden = true;
  }

  private async make(): Promise<void> {
    const t = this.host.toern();
    if (!t) return;
    this.btn.disabled = true;
    const old = this.btn.textContent;
    this.btn.textContent = '⏳ PDF wird erstellt …';
    try {
      const { makeCrewGuide } = await import('../certificate/crewGuide');
      const lang = this.lang.value as Lang;
      const x = this.host.extras();
      const own = this.host.ownLists();
      const base = { de: 'Crew-Briefing', pl: 'Odprawa-zalogi', en: 'Crew-briefing' }[lang];
      this.file = await makeCrewGuide({
        lang,
        toernName: t.name,
        yacht: x.yacht,
        skipper: x.skipperFull,
        crew: x.crew,
        info: this.info.value,
        packing: PACKING[lang],
        rules: RULES?.[lang] ?? null,
        extraPacking: own.packing,
        extraRules: own.rules,
        fileBase: `${base}-${safe(t.name)}`,
      });
      this.row.hidden = false;
      this.status.hidden = true;
    } catch (err) {
      console.error(err);
      this.status.textContent = 'PDF konnte nicht erstellt werden: ' + (err instanceof Error ? err.message : String(err));
      this.status.hidden = false;
    } finally {
      this.btn.textContent = old;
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

function safe(name: string): string {
  return (
    name
      .replace(/ł/g, 'l')
      .replace(/Ł/g, 'L')
      .replace(/ß/g, 'ss')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'Toern'
  );
}
