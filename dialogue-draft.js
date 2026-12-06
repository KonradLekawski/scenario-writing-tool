const text = { type: 'string' };
const list = items => ({ type: 'array', items });
const object = properties => ({
  type: 'object', additionalProperties: false, properties, required: Object.keys(properties),
});

export const dialogueFormat = {
  format: {
    type: 'json_schema',
    name: 'game_dialogue_draft',
    strict: true,
    schema: object({
      setup: text,
      lines: list(object({ speaker: text, text })),
      choices: list(object({ label: text, response: text, consequence: text })),
      assumptions: list(text),
    }),
  },
};

const lengths = {
  short: '4–6 zwięzłych kwestii oraz maksymalnie 2 wybory gracza',
  medium: '7–12 kwestii oraz maksymalnie 3 wybory gracza',
  long: '13–20 kwestii oraz maksymalnie 3 wybory gracza',
};

export function dialogueBrief(raw, characters) {
  if (raw === undefined) raw = { speakers: [], goal: '', tension: '', length: 'medium' };
  const clean = (value, limit) => typeof value === 'string' && value.length <= limit;
  if (!raw || typeof raw.length !== 'string' || !Object.hasOwn(lengths, raw.length) ||
      !clean(raw.goal, 500) || !clean(raw.tension, 500) ||
      !Array.isArray(raw.speakers) || raw.speakers.length > 6) return null;
  const roster = new Map(characters.map(character => [character.id, character.name]));
  const unique = new Set();
  const speakers = [];
  for (const item of raw.speakers) {
    if (!item || !roster.has(item.id) || unique.has(item.id) || !clean(item.voice, 250)) return null;
    unique.add(item.id);
    speakers.push({ imię: roster.get(item.id), głos: item.voice.trim() });
  }
  return { rozmówcy: speakers, cel: raw.goal.trim(), napięcie: raw.tension.trim(), długość: lengths[raw.length] };
}

export function parseDialogue(answer) {
  let draft;
  try {
    draft = JSON.parse(answer);
  } catch {
    return null;
  }
  const clean = (value, limit, required = false) => typeof value === 'string' && value.length <= limit &&
    (!required || Boolean(value.trim()));
  if (!draft || !clean(draft.setup, 2000) || !Array.isArray(draft.lines) ||
      !draft.lines.length || draft.lines.length > 24 ||
      !draft.lines.every(line => line && clean(line.speaker, 160, true) && clean(line.text, 1500, true)) ||
      !Array.isArray(draft.choices) || draft.choices.length > 4 ||
      !draft.choices.every(choice => choice && clean(choice.label, 500, true) &&
        clean(choice.response, 1500, true) && clean(choice.consequence, 1500, true)) ||
      !Array.isArray(draft.assumptions) || draft.assumptions.length > 8 ||
      !draft.assumptions.every(item => clean(item, 600, true))) return null;
  const answerText = [
    draft.setup,
    draft.lines.map(row => row.speaker + ': ' + row.text).join('\n'),
    draft.choices.length ? 'Wybory gracza\n' + draft.choices.map(
      entry => `- ${entry.label}\n  Reakcja: ${entry.response}\n  Konsekwencja: ${entry.consequence}`,
    ).join('\n') : '',
    draft.assumptions.length ? 'Założenia do sprawdzenia\n' + draft.assumptions.join('\n') : '',
  ].filter(Boolean).join('\n\n');
  return { draft, answer: answerText };
}
