import assert from 'node:assert/strict';
import test from 'node:test';
import { dialogueBrief, parseDialogue } from './dialogue-draft.js';
import { evidenceRange } from './public/audit-report.js';

test('dialogue brief matches named project characters and rejects invalid casts', () => {
  const people = [{ id: 'a', name: 'Ada' }];
  const input = { speakers: [{ id: 'a', voice: 'Wprost' }], goal: 'Zapłacić', tension: '', length: 'short' };
  const brief = dialogueBrief(input, people);
  assert.deepEqual(brief.rozmówcy, [{ imię: 'Ada', głos: 'Wprost' }]);
  assert.match(brief.długość, /4–6/);
  assert.equal(dialogueBrief({ ...input, speakers: [...input.speakers, ...input.speakers] }, people), null);
  assert.equal(dialogueBrief(input, []), null);
  assert.equal(dialogueBrief({ ...input, length: 'unknown' }, people), null);
});

test('structured drafts preserve choices and reject incomplete items', () => {
  const draft = { setup: 'Pod latarnią', lines: [{ speaker: 'Ada', text: 'Czy znasz cenę?' }],
    choices: [{ label: 'Ujawnij mapę', response: 'Oran ustępuje.', consequence: 'Rada widzi mapę.' }], assumptions: ['Świeci latarnia.'] };
  const parsed = parseDialogue(JSON.stringify(draft));
  assert.deepEqual(parsed.draft, draft);
  assert.match(parsed.answer, /Konsekwencja: Rada widzi mapę/);
  assert.equal(parseDialogue(JSON.stringify({ ...draft, lines: [] })), null);
  assert.equal(parseDialogue(JSON.stringify({ ...draft, choices: [{ label: 'Brak' }] })), null);
});

test('evidence selection tolerates text wrapping and literal punctuation', () => {
  const text = 'Wstęp. [Ada?]\n  wraca.';
  const indices = evidenceRange(text, '[Ada?] wraca.');
  assert.equal(text.slice(...indices), '[Ada?]\n  wraca.');
  assert.equal(evidenceRange(text, 'Nieobecny cytat'), null);
});
