import { expect, it } from 'vitest';
import { progressMarks } from '../src/ui/announce';

it('sagt beim Export nur 25, 50 und 75 Prozent an, jede Marke einmal', () => {
  const said: string[] = [];
  const mark = progressMarks((t) => said.push(t));
  for (let i = 0; i <= 1000; i++) mark(i / 1000);
  expect(said).toEqual(['25 Prozent fertig.', '50 Prozent fertig.', '75 Prozent fertig.']);
});
