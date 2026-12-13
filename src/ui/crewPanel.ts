import type { CrewFunction } from '../certificate/certificate';
import { mergeCrew, membersFromRows, parseText, readTableFile, templateCsv, waLink, type Col, type ImportResult } from '../crew/import';
import type { CrewMember } from '../render/crewCard';
import { downloadFile } from '../share';
import { putToern, type Toern } from '../store/db';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const FN_LABELS: [CrewFunction, string][] = [
  ['crew', 'Crewmitglied'],
  ['coskipper', 'Co-Skipper'],
  ['watch', 'Wachführer'],
  ['navigator', 'Navigator'],
];

const COL_LABEL: Record<Col, string> = {
  name: 'Name',
  last: 'Nachname',
  first: 'Vorname',
  birth: 'Geburtsdatum',
  phone: 'Telefon',
  email: 'E-Mail',
  nationality: 'Nationalität',
  doc: 'Ausweis',
  fn: 'Funktion',
};

const DETAIL_FIELDS: [keyof CrewMember, string, string, string][] = [
  ['phone', 'Telefon', 'tel', '+49 151 …'],
  ['email', 'E-Mail', 'email', ''],
  ['birth', 'Geburtsdatum', 'date', ''],
  ['nationality', 'Nationalität', 'text', 'z. B. Deutschland oder DE'],
  ['doc', 'Ausweis- oder Passnr.', 'text', ''],
];

export interface CrewPanelOptions {
  /** Name(n) des Skippers: seine Zeile wird beim Import übersprungen */
  skipperNames: () => string[];
  /** Ländervorwahl für Nummern ohne +, z. B. „49“ */
  countryCode: () => string;
}

/** Crew eines Törns bearbeiten (Name, Funktion, Kontakt, Ausweis), wird beim Törn gespeichert. */
export class CrewPanel {
  private toern: Toern | null = null;
  private crew: CrewMember[] = [];
  private timer = 0;
  private pending: ImportResult | null = null;
  private readonly list = $<HTMLOListElement>('crew-list');
  private readonly count = $('crew-count');
  private readonly addBtn = $<HTMLButtonElement>('crew-add');
  private readonly fileIn = $<HTMLInputElement>('crew-file');
  private readonly fileBtn = $<HTMLLabelElement>('crew-file-btn');
  private readonly pasteBtn = $<HTMLButtonElement>('crew-paste-btn');
  private readonly pasteBox = $('crew-paste-box');
  private readonly pasteText = $<HTMLTextAreaElement>('crew-paste');
  private readonly pasteRead = $<HTMLButtonElement>('crew-paste-read');
  private readonly templateBtn = $<HTMLButtonElement>('crew-template');
  private readonly preview = $('crew-import');
  private readonly previewInfo = $('crew-import-info');
  private readonly previewList = $<HTMLUListElement>('crew-import-list');
  private readonly replaceBtn = $<HTMLButtonElement>('crew-import-replace');
  private readonly mergeBtn = $<HTMLButtonElement>('crew-import-merge');
  private readonly cancelBtn = $<HTMLButtonElement>('crew-import-cancel');
  private readonly status = $('crew-import-status');

  constructor(
    private readonly onChange: (crew: CrewMember[]) => void,
    private readonly opt: CrewPanelOptions,
  ) {
    this.addBtn.addEventListener('click', () => {
      this.crew.push({ name: '', fn: 'crew' });
      this.render();
      this.list.querySelector<HTMLInputElement>('li:last-child input')?.focus();
      this.save();
    });
    this.fileIn.addEventListener('change', async () => {
      const f = this.fileIn.files?.[0];
      this.fileIn.value = '';
      if (!f) return;
      try {
        this.showPreview(membersFromRows(await readTableFile(f), { skipperNames: this.opt.skipperNames() }));
      } catch (err) {
        this.showStatus(`Die Datei ließ sich nicht lesen: ${(err as Error).message}`);
      }
    });
    this.pasteBtn.addEventListener('click', () => {
      this.pasteBox.hidden = !this.pasteBox.hidden;
      if (!this.pasteBox.hidden) this.pasteText.focus();
    });
    this.pasteRead.addEventListener('click', () => {
      const t = this.pasteText.value;
      if (!t.trim()) return;
      this.showPreview(membersFromRows(parseText(t), { skipperNames: this.opt.skipperNames() }));
    });
    this.templateBtn.addEventListener('click', () => downloadFile(templateCsv()));
    this.cancelBtn.addEventListener('click', () => this.closePreview());
    this.replaceBtn.addEventListener('click', () => this.applyImport(true));
    this.mergeBtn.addEventListener('click', () => this.applyImport(false));
  }

  set(toern: Toern | null): void {
    if (toern?.id === this.toern?.id && toern) {
      this.toern = toern;
      return;
    }
    this.toern = toern;
    this.crew = (toern?.crew ?? []).map((m) => ({ ...m }));
    this.closePreview();
    this.render();
    this.addBtn.disabled = !toern;
    this.fileIn.disabled = !toern;
    this.fileBtn.classList.toggle('disabled', !toern);
    this.pasteBtn.disabled = !toern;
  }

  members(): CrewMember[] {
    return this.crew.filter((m) => m.name.trim());
  }

  // ---------- Import ----------

  private showStatus(text: string): void {
    this.status.textContent = text;
    this.status.hidden = !text;
  }

  private showPreview(r: ImportResult): void {
    this.showStatus('');
    if (!r.members.length) {
      this.closePreview();
      this.showStatus(
        'In der Tabelle wurde niemand gefunden. Tipp: Eine Zeile mit Überschriften wie „Nachname“, „Vorname“, „Telefon“ hilft, oder nimm die Vorlage.',
      );
      return;
    }
    this.pending = r;
    const skip = [
      r.skipped.skipper ? 'deine Skipper-Zeile' : '',
      r.skipped.empty ? `${r.skipped.empty} leere ${r.skipped.empty === 1 ? 'Zeile' : 'Zeilen'}` : '',
    ].filter(Boolean);
    this.previewInfo.textContent =
      `${r.members.length} ${r.members.length === 1 ? 'Person' : 'Personen'} gefunden. ` +
      `Erkannt: ${[...new Set(r.cols)].map((c) => COL_LABEL[c]).join(', ')}` +
      (r.guessed ? ' (ohne Überschrift, am Inhalt erkannt, bitte prüfen)' : '') +
      '.' +
      (skip.length ? ` Übersprungen: ${skip.join(' und ')}.` : '');
    this.previewList.replaceChildren(
      ...r.members.map((m, i) => {
        const li = document.createElement('li');
        const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true });
        box.dataset.i = String(i);
        const label = document.createElement('label');
        label.className = 'check';
        const extra = [m.birth ? fmtDate(m.birth) : '', m.phone ?? '', m.email ?? ''].filter(Boolean).join(' · ');
        const strong = Object.assign(document.createElement('strong'), { textContent: m.name });
        const small = Object.assign(document.createElement('span'), { className: 'hint', textContent: extra });
        const txt = document.createElement('span');
        txt.className = 'imp-txt';
        txt.append(strong, small);
        label.append(box, txt);
        li.append(label);
        return li;
      }),
    );
    this.mergeBtn.hidden = !this.crew.some((m) => m.name.trim());
    this.preview.hidden = false;
    this.preview.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  private closePreview(): void {
    this.pending = null;
    this.preview.hidden = true;
  }

  private applyImport(replace: boolean): void {
    if (!this.pending) return;
    const chosen = [...this.previewList.querySelectorAll<HTMLInputElement>('input[type=checkbox]')]
      .filter((b) => b.checked)
      .map((b) => this.pending!.members[Number(b.dataset.i)]);
    this.crew = replace ? chosen.map((m) => ({ ...m })) : mergeCrew(this.members(), chosen);
    this.closePreview();
    this.pasteBox.hidden = true;
    this.pasteText.value = '';
    this.render();
    this.save();
    this.showStatus(`✓ ${chosen.length} ${chosen.length === 1 ? 'Person' : 'Personen'} übernommen.`);
  }

  // ---------- Liste ----------

  private render(): void {
    this.list.replaceChildren(
      ...this.crew.map((m, i) => {
        const li = document.createElement('li');
        li.className = 'crew-row';
        const name = Object.assign(document.createElement('input'), {
          type: 'text',
          value: m.name,
          maxLength: 60,
          placeholder: 'Vor- und Nachname',
          autocomplete: 'off',
        });
        name.addEventListener('input', () => {
          m.name = name.value;
          // getrennte Namen nur behalten, solange sie zum ganzen Namen passen
          if (m.first !== undefined && `${m.first} ${m.last ?? ''}`.trim() !== m.name.trim()) {
            delete m.first;
            delete m.last;
          }
          this.save();
        });
        const fn = document.createElement('select');
        for (const [v, label] of FN_LABELS) fn.append(Object.assign(document.createElement('option'), { value: v, textContent: label }));
        fn.value = m.fn;
        fn.addEventListener('change', () => {
          m.fn = fn.value as CrewFunction;
          this.save();
        });
        const del = Object.assign(document.createElement('button'), { className: 'icon-btn', textContent: '✕', type: 'button' });
        del.setAttribute('aria-label', 'Entfernen');
        del.addEventListener('click', () => {
          this.crew.splice(i, 1);
          this.render();
          this.save();
        });

        // Kontakt: WhatsApp ohne gespeicherten Kontakt, E-Mail
        const actions = document.createElement('div');
        actions.className = 'crew-actions';
        const wa = Object.assign(document.createElement('a'), { className: 'btn btn-secondary small', textContent: '💬 WhatsApp', target: '_blank', rel: 'noopener' });
        const mail = Object.assign(document.createElement('a'), { className: 'btn btn-secondary small', textContent: '✉️ E-Mail' });
        const updateActions = () => {
          const link = m.phone ? waLink(m.phone, this.opt.countryCode()) : '';
          wa.hidden = !link;
          if (link) wa.href = link;
          mail.hidden = !m.email;
          if (m.email) mail.href = `mailto:${m.email}`;
          actions.hidden = wa.hidden && mail.hidden;
        };
        actions.append(wa, mail);

        const det = document.createElement('details');
        det.className = 'crew-details';
        const sum = document.createElement('summary');
        const filled = () => DETAIL_FIELDS.filter(([k]) => m[k]).length;
        const setSum = () => (sum.textContent = `📇 Kontakt und Ausweis${filled() ? ` (${filled()}/5)` : ''}`);
        setSum();
        det.append(sum);
        for (const [k, label, type, ph] of DETAIL_FIELDS) {
          const f = document.createElement('label');
          f.className = 'field';
          const inp = Object.assign(document.createElement('input'), { type, value: (m[k] as string | undefined) ?? '', placeholder: ph, maxLength: 80 });
          if (type === 'tel') inp.inputMode = 'tel';
          inp.addEventListener('input', () => {
            const v = inp.value.trim();
            if (v) (m as unknown as Record<string, string>)[k] = v;
            else delete m[k];
            setSum();
            updateActions();
            this.save();
          });
          f.append(label, inp);
          det.append(f);
        }
        updateActions();
        li.append(name, del, fn, actions, det);
        return li;
      }),
    );
    this.updateCount();
  }

  private updateCount(): void {
    const n = this.members().length;
    this.count.textContent = n ? `(${n} + Skipper)` : '';
  }

  private save(): void {
    this.updateCount();
    clearTimeout(this.timer);
    this.timer = window.setTimeout(async () => {
      if (!this.toern) return;
      this.toern.crew = this.crew.map((m) => ({ ...m }));
      await putToern(this.toern);
      this.onChange(this.members());
    }, 300);
    this.onChange(this.members());
  }
}

function fmtDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}
