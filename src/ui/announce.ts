/**
 * Ansagen für Screenreader (TalkBack): ein unsichtbarer Bereich, dessen Text vorgelesen wird.
 * Er liegt außerhalb von main, damit der MutationObserver in nav.ts nicht anspringt.
 * Fehler in #error-text brauchen das nicht, sie stehen in einem eigenen role="alert".
 */
let timer = 0;

/** Text vorlesen lassen. Kurz leeren, damit auch zweimal derselbe Text angesagt wird; der neueste gewinnt. */
export function announce(text: string): void {
  const region = document.getElementById('live-status');
  if (!region || !text) return;
  region.textContent = '';
  clearTimeout(timer);
  timer = window.setTimeout(() => (region.textContent = text), 100);
}

/** Meldet nur 25, 50 und 75 %, jede Marke einmal. Pro Export neu anlegen. */
export function progressMarks(say: (text: string) => void = announce): (fraction: number) => void {
  let last = 0;
  return (fraction) => {
    const mark = Math.min(3, Math.floor(fraction * 4));
    if (mark <= last) return;
    last = mark;
    say(`${mark * 25} Prozent fertig.`);
  };
}

/** Sichtbare Statuszeilen mitlesen. Zwischenstände mit Prozentzahl werden nicht angesagt. */
export function announceChanges(ids: string[]): void {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (!el) continue;
    let before = el.textContent;
    new MutationObserver(() => {
      const text = el.textContent ?? '';
      if (text === before) return;
      before = text;
      if (!/\d\s*%/.test(text)) announce(text);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }
}
