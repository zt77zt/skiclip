/**
 * Bestätigung der Sicherheitseinweisung im Crew-Briefing:
 * jede Person unterschreibt auf dem Handy des Skippers, die App setzt Datum und Uhrzeit.
 * Gespeichert am Törn (IndexedDB), daher auch in der Törn-Sicherung.
 */
import { briefingTopics, langForNationality, SIGNOFF_T, type Signoff, type SignoffSignature } from '../briefing/signoff';
import type { Yacht } from '../certificate/certificate';
import type { Lang } from '../i18n';
import type { CrewMember } from '../render/crewCard';
import { canShareFile, downloadFile, shareFile } from '../share';
import { safeName } from '../store/backup';
import { putToern, type Toern } from '../store/db';
import { pushSub } from './nav';
import { SignaturePad } from './signaturePad';

export interface SignoffHost {
  toern(): Toern | null;
  crew(): CrewMember[];
  /** Sprache des Briefings (Auswahl oben im Crew-Briefing) */
  lang(): Lang;
  skipper(): { full: string; licence: string; signature: string };
  yacht(): Yacht | null;
  /** Vorschlag für den Ort, z. B. Startort des ersten Tages */
  place(): string;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const LOCALE: Record<Lang, string> = { de: 'de-DE', pl: 'pl-PL', en: 'en-GB' };

/** ISO → Wert für <input type="datetime-local"> in Ortszeit */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function nowRounded(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return d.toISOString();
}

export class SignoffPanel {
  private readonly at = $<HTMLInputElement>('so-at');
  private readonly place = $<HTMLInputElement>('so-place');
  private readonly topicList = $('so-topic-list');
  private readonly list = $('so-list');
  private readonly overlay = $('so-sign');
  private readonly okBtn = $<HTMLButtonElement>('so-ok');
  private readonly clearBtn = $<HTMLButtonElement>('so-clear');
  private readonly pdfBtn = $<HTMLButtonElement>('so-pdf-btn');
  private readonly status = $('so-status');
  private file: File | null = null;
  private lastToern: string | null = null;
  /** Unterschrift im offenen Schirm */
  private pending = '';
  private signing: { name: string; lang: Lang } | null = null;
  /** Entwurf, solange noch niemand unterschrieben hat (wird beim ersten Speichern übernommen) */
  private draft: Signoff | null = null;

  constructor(private readonly host: SignoffHost) {
    new SignaturePad($<HTMLCanvasElement>('so-canvas'), this.clearBtn, $<HTMLInputElement>('so-file'), '', (url) => {
      this.pending = url;
      this.okBtn.disabled = !url;
    });
    this.at.addEventListener('change', () => {
      if (!this.at.value) return;
      void this.update((s) => {
        s.at = new Date(this.at.value).toISOString();
        s.atSet = true;
      });
    });
    this.place.addEventListener('change', () => void this.update((s) => (s.place = this.place.value.trim())));
    this.topicList.addEventListener('change', () => {
      const boxes = [...this.topicList.querySelectorAll<HTMLInputElement>('input')];
      void this.update((s) => {
        s.topics = boxes.filter((b) => b.checked && b.dataset.i !== 'rules').map((b) => Number(b.dataset.i));
        s.rules = boxes.some((b) => b.checked && b.dataset.i === 'rules');
      });
    });
    this.list.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-sign],[data-del]');
      if (!el) return;
      if (el.dataset.sign != null) this.openSign(el.dataset.sign);
      else if (el.dataset.del != null) void this.removeOne(el.dataset.del);
    });
    $('so-chips').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-lang]');
      if (b && this.signing) {
        this.signing.lang = b.dataset.lang as Lang;
        this.fillSign();
      }
    });
    $<HTMLButtonElement>('so-cancel').onclick = () => history.back();
    this.okBtn.onclick = () => void this.confirmSign();
    this.pdfBtn.onclick = () => void this.makePdf();
    $<HTMLButtonElement>('so-share').onclick = () => void this.share();
    $<HTMLButtonElement>('so-download').onclick = () => this.file && downloadFile(this.file);
    $<HTMLButtonElement>('so-reset').onclick = () => void this.resetAll();
    $('brief-lang').addEventListener('change', () => this.clearPdf());
    // Zurück-Taste schließt den Unterschreiben-Schirm
    window.addEventListener('popstate', () => {
      if (!(history.state as { soSign?: boolean } | null)?.soSign) this.closeSign();
    });
  }

  private data(): Signoff {
    const t = this.host.toern() ;
    if (t?.signoff) return t.signoff;
    this.draft ??= {
      at: nowRounded(),
      place: this.host.place(),
      topics: briefingTopics('de').map((_, i) => i),
      rules: true,
      signatures: [],
    };
    return this.draft;
  }

  private async update(fn: (s: Signoff) => void): Promise<void> {
    const t = this.host.toern() ;
    if (!t) return;
    const s = this.data();
    fn(s);
    // gespeichert wird, sobald es etwas Eigenes gibt (Unterschrift oder Änderung)
    t.signoff = s;
    this.draft = null;
    await putToern(t);
    this.clearPdf();
    this.render();
  }

  refresh(): void {
    const t = this.host.toern();
    if ((t?.id ?? null) !== this.lastToern) {
      this.lastToern = t?.id ?? null;
      this.draft = null;
      this.clearPdf();
    }
    this.render();
  }

  private render(): void {
    const t = this.host.toern() ;
    const s = this.data();
    if (document.activeElement !== this.at) this.at.value = toLocalInput(s.at);
    if (document.activeElement !== this.place) this.place.value = s.place;
    const locked = s.signatures.length > 0;
    // Punkte in der Sprache der Oberfläche (Deutsch)
    const topics = briefingTopics('de');
    this.topicList.innerHTML =
      topics
        .map((x, i) => `<label><input type="checkbox" data-i="${i}" ${s.topics.includes(i) ? 'checked' : ''} ${locked ? 'disabled' : ''} />${esc(x)}</label>`)
        .join('') +
      `<label><input type="checkbox" data-i="rules" ${s.rules ? 'checked' : ''} ${locked ? 'disabled' : ''} />Bordregeln aus dem Crew-Briefing besprochen</label>`;
    $('so-lock').hidden = !locked;
    $('so-topics-sum').textContent = `✓ ${s.topics.length} von ${topics.length} Punkten${s.rules ? ' + Bordregeln' : ''}`;

    const crew = this.host.crew().map((m) => m.name.trim()).filter(Boolean);
    const signed = new Map(s.signatures.map((x) => [x.name, x]));
    // Unterschriften von Personen, die inzwischen nicht mehr in der Crew stehen, bleiben sichtbar
    const gone = s.signatures.filter((x) => !crew.includes(x.name)).map((x) => x.name);
    const names = [...crew, ...gone];
    this.list.innerHTML = names
      .map((n) => {
        const x = signed.get(n);
        const cls = gone.includes(n) ? 'so-row gone' : 'so-row';
        if (!x) return `<div class="${cls}"><b>${esc(n)}</b><button class="btn btn-primary" type="button" data-sign="${esc(n)}">✍️ Unterschreiben</button></div>`;
        const d = new Date(x.at);
        const today = new Date().toDateString() === d.toDateString();
        const when = (today ? '' : d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ') + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
        return `<div class="${cls}"><b>${esc(n)}</b><span class="so-ok"><img src="${x.png}" alt="Unterschrift" />✓ ${when}</span><button class="so-del" type="button" data-del="${esc(n)}" aria-label="Unterschrift von ${esc(n)} löschen">✕</button></div>`;
      })
      .join('');
    const done = crew.filter((n) => signed.has(n)).length;
    $('so-empty').hidden = crew.length > 0 || gone.length > 0;
    $('so-count').textContent = crew.length ? `${done} von ${crew.length} haben unterschrieben` : '';
    $('so-bar').style.width = crew.length ? `${(100 * done) / crew.length}%` : '0';
    $('so-reset').hidden = !locked;
    this.pdfBtn.disabled = !t || names.length === 0;
  }

  // ---------- Unterschreiben ----------

  private openSign(name: string): void {
    const m = this.host.crew().find((x) => x.name.trim() === name);
    this.signing = { name, lang: langForNationality(m?.nationality, this.host.lang()) };
    this.clearBtn.click();
    this.fillSign();
    pushSub({ soSign: true });
    this.overlay.hidden = false;
    this.overlay.scrollTop = 0;
    document.body.classList.add('so-open');
  }

  private fillSign(): void {
    if (!this.signing) return;
    const { name, lang } = this.signing;
    const t = SIGNOFF_T[lang];
    const s = this.data();
    const d = new Date(s.at);
    const date = d.toLocaleDateString(LOCALE[lang], { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    for (const b of this.overlay.querySelectorAll<HTMLElement>('[data-lang]')) b.classList.toggle('on', b.dataset.lang === lang);
    $('so-who').textContent = name;
    $('so-meta').textContent = [t.head, date, s.place].filter(Boolean).join(' · ');
    const all = briefingTopics(lang);
    $('so-ul').innerHTML = [...s.topics.map((i) => all[i]).filter(Boolean), ...(s.rules ? [t.rulesToo] : [])].map((x) => `<li>${esc(x)}</li>`).join('');
    $('so-stmt').textContent = t.statement(this.host.skipper().full, this.host.yacht()?.name.trim() ?? '');
    $('so-lbl').textContent = t.padHint;
    $('so-cancel').textContent = t.cancel;
    this.clearBtn.textContent = t.clear;
    this.okBtn.textContent = t.sign;
  }

  private closeSign(): void {
    if (this.overlay.hidden) return;
    this.overlay.hidden = true;
    this.signing = null;
    document.body.classList.remove('so-open');
  }

  private async confirmSign(): Promise<void> {
    if (!this.signing || !this.pending) return;
    const sig: SignoffSignature = { name: this.signing.name, png: this.pending, at: new Date().toISOString(), lang: this.signing.lang };
    await this.update((s) => {
      // ohne eigene Angabe gilt die erste Unterschrift als Zeitpunkt der Einweisung
      if (!s.atSet && s.signatures.length === 0) s.at = nowRounded();
      s.signatures = [...s.signatures.filter((x) => x.name !== sig.name), sig];
    });
    history.back();
  }

  private async removeOne(name: string): Promise<void> {
    if (!window.confirm(`Unterschrift von ${name} löschen?`)) return;
    await this.update((s) => (s.signatures = s.signatures.filter((x) => x.name !== name)));
  }

  private async resetAll(): Promise<void> {
    if (!window.confirm('Alle Unterschriften dieser Einweisung löschen? Danach kannst du die Punkte ändern und alle unterschreiben neu.')) return;
    await this.update((s) => (s.signatures = []));
  }

  // ---------- PDF ----------

  private clearPdf(): void {
    this.file = null;
    $('so-pdf').hidden = true;
    this.status.hidden = true;
  }

  private async makePdf(): Promise<void> {
    const t = this.host.toern();
    if (!t) return;
    const s = this.data();
    const lang = this.host.lang();
    const sk = this.host.skipper();
    const old = this.pdfBtn.textContent;
    this.pdfBtn.disabled = true;
    this.pdfBtn.textContent = '⏳ PDF wird erstellt …';
    try {
      const { makeSignoffPdf } = await import('../certificate/signoff');
      const crew = this.host.crew().map((m) => m.name.trim()).filter(Boolean);
      const signed = new Map(s.signatures.map((x) => [x.name, x]));
      const names = [...crew, ...s.signatures.map((x) => x.name).filter((n) => !crew.includes(n))];
      const all = briefingTopics(lang);
      const base = { de: 'Sicherheitseinweisung', pl: 'Szkolenie-bezpieczenstwa', en: 'Safety-briefing' }[lang];
      this.file = await makeSignoffPdf({
        lang,
        toernName: t.name,
        yacht: this.host.yacht(),
        skipper: sk.full,
        licence: sk.licence,
        skipperSignature: sk.signature,
        at: s.at,
        place: s.place,
        topics: s.topics.map((i) => all[i]).filter(Boolean),
        rulesToo: s.rules,
        crew: names.map((n) => ({ name: n, sig: signed.get(n) ?? null })),
        fileBase: `${base}-${safeName(t.name)}`,
      });
      $('so-pdf').hidden = false;
      const missing = names.length - names.filter((n) => signed.has(n)).length;
      const notes = [
        missing > 0 && `${missing} ${missing === 1 ? 'Person hat' : 'Personen haben'} noch nicht unterschrieben, die Zeile bleibt leer.`,
        !sk.signature && 'Deine eigene Unterschrift fehlt noch: Mehr → Skipper.',
      ].filter(Boolean);
      this.status.textContent = notes.join(' ');
      this.status.hidden = notes.length === 0;
    } catch (err) {
      console.error(err);
      this.status.textContent = 'PDF konnte nicht erstellt werden: ' + (err instanceof Error ? err.message : String(err));
      this.status.hidden = false;
    } finally {
      this.pdfBtn.textContent = old;
      this.pdfBtn.disabled = false;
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
