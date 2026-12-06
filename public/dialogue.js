const voiceOptions = [
  ['', 'Z opisu postaci'],
  ['Oszczędny i bezpośredni', 'Oszczędny i bezpośredni'],
  ['Dyplomatyczny i uprzejmy', 'Dyplomatyczny i uprzejmy'],
  ['Ironia i suchy humor', 'Ironia i suchy humor'],
  ['Ostrożny, mówi okrężnie', 'Ostrożny, mówi okrężnie'],
  ['Emocjonalny i spontaniczny', 'Emocjonalny i spontaniczny'],
];

const lengthOptions = [
  ['short', 'Krótki'],
  ['medium', 'Średni'],
  ['long', 'Długi'],
];

const MAX_SPEAKERS = 6;
const MAX_VOICE_NOTE = 200;

function element(tag, { text, className } = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function action(text, handler, className) {
  const button = element('button', { text, className });
  button.type = 'button';
  button.addEventListener('click', handler);
  return button;
}

function label(text, input, className = 'dialogue-field') {
  const wrapper = element('label', { className });
  wrapper.append(element('span', { text }), input);
  return wrapper;
}

function options(select, choices) {
  select.replaceChildren(...choices.map(([value, name]) => new Option(name, value)));
}

function field(maxLength, placeholder) {
  const input = element('input');
  input.type = 'text';
  input.maxLength = maxLength;
  input.placeholder = placeholder;
  return input;
}

function asDraftText(draft) {
  const lines = draft.lines.map(({ speaker, text }) => `${speaker}: ${text}`);
  const choices = draft.choices.map(({ label, response, consequence }) =>
    `• ${label}\n  Reakcja: ${response}\n  Konsekwencja: ${consequence}`,
  );
  return [
    draft.setup,
    lines.join('\n'),
    choices.length ? 'Wybory gracza\n' + choices.join('\n\n') : '',
    draft.assumptions.length ? 'Założenia szkicu\n' + draft.assumptions.map(item => '• ' + item).join('\n') : '',
  ].filter(Boolean).join('\n\n');
}

function draftSection(title, body) {
  const section = element('section', { className: 'dialogue-draft-section' });
  section.append(element('h3', { text: title }), body);
  return section;
}

export function setupDialogue({ brief, draft, onSave, onInsert }) {
  const scene = element('fieldset', { className: 'dialogue-scene' });
  scene.append(element('legend', { text: 'Plan dialogu' }));

  const goal = field(500, 'Np. uzyskać dostęp do zamkniętego archiwum');
  const tension = field(500, 'Np. strażniczka ukrywa, że zna gracza');
  const length = element('select');
  options(length, lengthOptions);
  length.value = 'medium';
  scene.append(label('Cel sceny', goal), label('Napięcie lub sekret', tension), label('Długość szkicu', length));

  const speakers = element('fieldset', { className: 'dialogue-speakers' });
  speakers.append(element('legend', { text: 'Rozmówcy i głos postaci' }));
  const cast = element('select');
  const add = action('Dodaj rozmówcę', addSpeaker);
  const picker = element('div', { className: 'dialogue-picker' });
  picker.append(label('Postać z projektu', cast), add);
  const castHint = element('p', { className: 'muted dialogue-hint' });
  castHint.setAttribute('role', 'status');
  const selected = element('div', { className: 'dialogue-selected' });
  speakers.append(picker, castHint, selected);
  brief.append(scene, speakers);

  const scenes = new Map();
  let context;
  let previousProject;
  let projectSignature = '';
  let disabled = true;
  let wasVisible = false;

  function data() {
    return scenes.get(context?.id);
  }

  for (const [input, key] of [[goal, 'goal'], [tension, 'tension'], [length, 'length']]) {
    input.addEventListener('input', () => {
      if (data()) data()[key] = input.value;
    });
  }

  function refreshPicker(hint) {
    const current = data();
    const available = (context?.characters || []).filter(character => !current?.voices.has(character.id));
    const previous = cast.value;
    options(cast, [
      ['', available.length ? 'Wybierz postać' : 'Brak dostępnych postaci'],
      ...available.map(character => [character.id, character.name]),
    ]);
    if (available.some(character => character.id === previous)) cast.value = previous;
    const full = (current?.voices.size || 0) >= MAX_SPEAKERS;
    cast.disabled = disabled || full || !available.length;
    add.disabled = cast.disabled || !cast.value;
    castHint.textContent = hint || (
      full ? 'Wybrano maksymalnie sześciu rozmówców.' :
      !context?.characters.length ? 'Dodaj postacie w sekcji Postacie, aby przypisać im osobne głosy.' :
      !current?.voices.size ? 'Bez wskazania rozmówców asystent dobierze ich z kontekstu.' : ''
    );
    castHint.hidden = !castHint.textContent;
  }

  function addSpeaker() {
    const current = data();
    if (cast.disabled || !cast.value || !current) return;
    const id = cast.value;
    const character = context.characters.find(item => item.id === id);
    if (!character) return;
    const voice = { preset: '', note: '' };
    current.voices.set(id, voice);
    const row = speakerRow(character, voice);
    selected.append(row);
    refreshPicker(`Dodano postać: ${character.name}.`);
    row.querySelector('select').focus();
  }

  function speakerRow(character, voice) {
    const row = element('div', { className: 'dialogue-speaker' });
    const name = element('strong', { text: character.name });
    const remove = action('Usuń', () => {
      data()?.voices.delete(character.id);
      row.remove();
      refreshPicker(`Usunięto postać: ${character.name}.`);
      cast.focus();
    }, 'quiet');
    remove.setAttribute('aria-label', `Usuń rozmówcę: ${character.name}`);
    const heading = element('div', { className: 'dialogue-speaker-heading' });
    heading.append(name, remove);

    const preset = element('select');
    options(preset, voiceOptions);
    preset.value = voice.preset;
    preset.setAttribute('aria-label', `Głos postaci: ${character.name}`);
    preset.addEventListener('change', () => { voice.preset = preset.value; });

    const note = field(MAX_VOICE_NOTE, 'Np. mówi per „pan” i unika imion');
    note.value = voice.note;
    note.setAttribute('aria-label', `Wskazówka głosu postaci: ${character.name}`);
    note.addEventListener('input', () => { voice.note = note.value; });
    row.append(heading, label('Sposób mówienia', preset), label('Własna wskazówka', note));
    return row;
  }

  cast.addEventListener('change', () => { add.disabled = !cast.value || cast.disabled; });

  function setContext({ project, visible = false, disabled: unavailable = false }) {
    context = project;
    brief.hidden = !visible;
    disabled = unavailable || !project;
    scene.disabled = disabled;
    speakers.disabled = disabled;
    const signature = JSON.stringify(project?.characters.map(({ id, name }) => [id, name]) || []);
    const changed = project?.id !== previousProject || signature !== projectSignature;
    if (project?.id && !scenes.has(project.id)) {
      scenes.set(project.id, { goal: '', tension: '', length: 'medium', voices: new Map() });
    }

    if (changed) {
      previousProject = project?.id;
      projectSignature = signature;
      const current = data();
      goal.value = current?.goal || '';
      tension.value = current?.tension || '';
      length.value = current?.length || 'medium';
      const byId = new Map((project?.characters || []).map(character => [character.id, character]));
      const rows = [];
      for (const [id, voice] of current?.voices || []) {
        const character = byId.get(id);
        if (character) rows.push(speakerRow(character, voice));
        else current.voices.delete(id);
      }
      selected.replaceChildren(...rows);
    }
    const nowVisible = visible && !disabled;
    if (changed || nowVisible !== wasVisible) refreshPicker();
    wasVisible = nowVisible;
  }

  function getRequest() {
    const current = data();
    return {
      speakers: Array.from(current?.voices || [], ([id, { preset, note }]) =>
        ({ id, voice: [preset, note.trim()].filter(Boolean).join('. ') })),
      goal: current?.goal.trim() || '',
      tension: current?.tension.trim() || '',
      length: current?.length || 'medium',
    };
  }

  function renderDraft(value, { canInsert = false, saved = false, inserted = false } = {}) {
    draft.hidden = !value;
    if (!value) {
      draft.replaceChildren();
      return;
    }
    const draftContent = element('div', { className: 'dialogue-draft-content' });
    if (value.setup) draftContent.append(element('p', { text: value.setup, className: 'dialogue-setup' }));
    if (value.lines.length) {
      const lines = element('ol', { className: 'dialogue-lines' });
      for (const { speaker, text } of value.lines) {
        const row = element('li');
        row.append(element('strong', { text: speaker }), element('span', { text }));
        lines.append(row);
      }
      draftContent.append(draftSection('Kwestie', lines));
    }
    if (value.choices.length) {
      const choices = element('div', { className: 'dialogue-branches' });
      for (const { label, response, consequence } of value.choices) {
        const option = element('article', { className: 'dialogue-branch' });
        option.append(
          element('h4', { text: label }),
          labelledText('Reakcja', response),
          labelledText('Konsekwencja', consequence),
        );
        choices.append(option);
      }
      draftContent.append(draftSection('Wybory gracza', choices));
    }
    if (value.assumptions.length) {
      const details = element('details', { className: 'dialogue-assumptions' });
      details.append(element('summary', { text: 'Założenia szkicu' }));
      const list = element('ul');
      for (const text of value.assumptions) list.append(element('li', { text }));
      details.append(list);
      draftContent.append(details);
    }

    const text = asDraftText(value);
    const save = action(saved ? 'Zapisano w notatkach' : 'Zapisz w notatkach', () => onSave(text));
    save.disabled = saved;
    const insert = action(inserted ? 'Dopisano do rozdziału' : 'Dopisz do rozdziału', () => onInsert(text), 'primary');
    insert.disabled = !canInsert || inserted;
    const actions = element('div', { className: 'dialogue-draft-actions' });
    actions.append(save, insert);
    draftContent.append(actions);
    if (!canInsert && !inserted) {
      draftContent.append(element('p', { text: 'Otwórz rozdział, aby dopisać do niego szkic.', className: 'muted' }));
    }
    draft.replaceChildren(draftContent);
  }

  return { setContext, getRequest, renderDraft };
}

function labelledText(label, text) {
  const paragraph = element('p');
  paragraph.append(element('strong', { text: label + ' ' }), text);
  return paragraph;
}
