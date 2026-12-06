import { setupDialogue } from './dialogue.js';
import { evidenceRange, renderAudit } from './audit-report.js';
import { setupProductivity } from './productivity.js';
import { setupInspiration } from './writing-tools.js';
import { formatShortcut, setupCommands } from './commands.js';
import { renderOutline } from './outline.js';
import { renderRelationshipMap } from './relations.js';

const $ = id => document.getElementById(id);
const make = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const button = (text, action, className) => {
  const element = make('button', text, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
};
const id = () => crypto.randomUUID();
const titles = { story: 'Fabuła', chapters: 'Rozdziały', characters: 'Postacie', relations: 'Relacje', notes: 'Notatki' };
let projects = [];
let version = 0;
let ai = false;
let projectId;
let chapterId;
let view = 'story';
let filter = '';
let changed = 0;
let saved = 0;
let timer;
let saving;
let busy = false;
let reply;
let create;
let focusing = false;
let importing = false;
const audits = new Map();
const storyRevisions = new Map();
const currentRevision = project => storyRevisions.get(project) || 0;

const dialogueUI = setupDialogue({
  brief: $('dialogue-brief'),
  draft: $('dialogue-draft'),
  onSave: draftText => {
    if (!reply?.dialogue || reply.kept || reply.project !== projectId) return;
    reply.kept = true;
    keepNote(reply.title, draftText);
    renderAssistant();
  },
  onInsert: draftText => {
    const item = view === 'chapters' ? chapter() : undefined;
    if (!reply?.dialogue || reply.inserted || reply.project !== projectId || !item || reply.chapter !== item.id) return;
    item.body += (item.body.trim() ? '\n\n' : '') + draftText;
    reply.inserted = true;
    mutate();
    render();
    $('editor').querySelector('.manuscript')?.focus();
  },
});

const productivity = setupProductivity(() => ({ project: active(), focusing }));
$('productivity-open').addEventListener('click', productivity.open);

function renderBackup(status) {
  const labels = {
    pending: 'Kopia synchronizowana przy następnym zapisie',
    written: 'Kopia zapisana w folderze synchronizacji',
    error: 'Nie udało się zapisać kopii synchronizowanej',
  };
  $('backup-status').hidden = !labels[status];
  $('backup-status').textContent = labels[status] || '';
  $('backup-detail').textContent = labels[status] || 'Folder synchronizacji nie jest skonfigurowany.';
  $('backup-retry').hidden = !labels[status];
}

$('backup-open').addEventListener('click', () => $('backup-dialog').showModal());
$('backup-close').addEventListener('click', () => $('backup-dialog').close());
$('backup-retry').addEventListener('click', async () => {
  $('backup-retry').disabled = true;
  try {
    if (await save()) renderBackup((await api('/api/backup', 'POST', {})).backup);
  } catch {
    renderBackup('error');
  } finally {
    $('backup-retry').disabled = false;
  }
});

$('backup-dialog').addEventListener('cancel', event => {
  if (importing) event.preventDefault();
});

$('import-form').addEventListener('submit', async event => {
  event.preventDefault();
  const file = $('import-file').files[0];
  const status = $('import-status');
  if (!file || importing) return;
  if (file.size > 4_000_000) {
    status.textContent = 'Plik przekracza limit 4 MB.';
    return;
  }
  importing = true;
  $('backup-close').disabled = true;
  $('backup-retry').disabled = true;
  $('import-file').disabled = true;
  $('import-submit').disabled = true;
  status.textContent = 'Sprawdzanie kopii…';
  try {
    let source;
    try {
      source = JSON.parse(await file.text());
    } catch {
      throw new Error('Wybierz poprawny plik JSON.');
    }
    if (!Array.isArray(source?.projects)) throw new Error('W pliku brakuje listy projektów.');
    if (!await save()) throw new Error('Najpierw zapisz bieżące zmiany.');
    const result = await api('/api/workspace/import', 'POST', { version, projects: source.projects });
    ({ version, projects } = result);
    projectId ??= projects[0]?.id;
    renderBackup(result.backup);
    $('import-form').reset();
    status.textContent = `Dodane projekty: ${result.added}. Kopie projektów z różnicami: ${result.copied}. Pominięte identyczne projekty: ${result.skipped}.`;
    render();
  } catch (error) {
    status.textContent = error.message || 'Nie udało się odczytać kopii.';
  } finally {
    importing = false;
    $('backup-close').disabled = false;
    $('backup-retry').disabled = false;
    $('import-file').disabled = false;
    $('import-submit').disabled = false;
  }
});

function keepNote(title, body) {
  const project = active();
  if (!project) return;
  project.notes.push({ id: id(), title, body });
  mutate(false);
  if (view === 'notes') render();
}

const showInspiration = setupInspiration(keepNote);
const openInspiration = (quick = false) => {
  productivity.record('inspiration');
  showInspiration(quick);
};
$('motif-open').addEventListener('click', () => openInspiration());
$('focus-motif').addEventListener('click', () => openInspiration(true));
$('focus-capture').addEventListener('click', () => {
  openCreator('Odłóż pomysł do notatek', title => {
    productivity.record('ideas');
    keepNote(title, '');
    requestAnimationFrame(() => $('editor').querySelector('.manuscript')?.focus());
  }, 'Zapisz w notatkach');
});

function updateFocusLayout() {
  $('focus-bar').hidden = !focusing;
  document.querySelector('.workspace').classList.toggle('is-focusing', focusing);
  $('focus-toggle').setAttribute('aria-pressed', String(focusing));
  $('focus-toggle').textContent = focusing ? 'Zakończ skupienie' : 'Skupienie';
}

function toggleFocus() {
  if (!active()) return;
  productivity.interrupt();
  focusing = !focusing;
  if (focusing && view !== 'chapters') view = 'story';
  if (focusing && view === 'chapters' && !active().chapters.length) view = 'story';
  render();
  if (focusing) $('focus-goal').focus();
  else $('focus-toggle').focus();
}

$('focus-toggle').addEventListener('click', toggleFocus);
for (const [fieldId, key] of [['focus-goal', 'goal'], ['focus-next', 'next']]) {
  $(fieldId).addEventListener('input', event => {
    const project = active();
    project.focus ??= { goal: '', next: '' };
    project.focus[key] = event.target.value;
    mutate(false);
  });
}

const { open: openCommands } = setupCommands(getCommands);
$('open-commands').addEventListener('click', openCommands);
$('open-commands').querySelector('kbd').textContent = formatShortcut('Mod+K');

function showSection(section) {
  if (section !== view) productivity.record('switch');
  productivity.interrupt();
  if (section !== 'story' && section !== 'chapters') focusing = false;
  view = section;
  render();
  $('editor').focus();
}

function showChapter(chapter) {
  chapterId = chapter.id;
  if (filter && chapter.category.trim() !== filter) filter = '';
  reply = undefined;
  showSection('chapters');
}

function getCommands() {
  if ($('open-commands').disabled) return [];
  const commands = [
    { id: 'new-project', label: 'Utwórz projekt', detail: 'Projekty', run: newProject },
  ];
  const project = active();
  if (!project) return commands;
  return commands.concat(
    [
      { id: 'focus', label: focusing ? 'Zakończ skupienie' : 'Włącz skupienie', detail: 'Edytor i cel sesji', run: toggleFocus },
      { id: 'motif', label: 'Pokaż jeden wątek', detail: 'Szybka inspiracja ze źródłem', run: () => openInspiration(true) },
      { id: 'motif-library', label: 'Biblioteka wątków', detail: 'Szukaj inspiracji w istniejących dziełach', run: () => openInspiration() },
      { id: 'save', label: 'Zapisz teraz', detail: 'Zapis lokalny', shortcut: 'Mod+S', run: save },
      { id: 'new-chapter', label: 'Dodaj rozdział', detail: 'Spis rozdziałów', shortcut: 'Mod+Shift+Enter', run: () => newChapter(project) },
      { id: 'write', label: 'Przejdź do pisania', detail: 'Ustaw kursor w edytorze', shortcut: 'Mod+Shift+Y', run: () => {
        if (view !== 'chapters' || !chapter()) showSection('story');
        $('editor').querySelector('.manuscript')?.focus();
      } },
      { id: 'assistant', label: 'Przejdź do asystenta fabuły', detail: 'Wskazówki dla asystenta', run: () => showAssistant() },
      { id: 'draft-dialogue', label: 'Napisz szkic dialogu', detail: 'Asystent fabuły', run: () => showAssistant('dialogue') },
      { id: 'story-audit', label: 'Wykryj poważne problemy w fabule', detail: 'Audyt spójności całego projektu', run: () => showAssistant('audit') },
      { id: 'productivity', label: 'Raport pracy', detail: 'Metryki i sugestie produktywności', run: productivity.open },
      { id: 'resume', label: 'Wróć do ostatniego rozdziału', detail: chapter()?.title || 'Spis rozdziałów', run: () => {
        if (chapter()) showChapter(chapter());
        else showSection('chapters');
      } },
      { id: 'export', label: 'Pobierz kopię projektów', detail: 'Eksport JSON', run: () => $('export').click() },
    ],
    Object.entries(titles).map(([section, title]) => ({
      id: 'section-' + section, label: title, detail: 'Sekcja projektu', run: () => showSection(section),
    })),
    project.chapters.map((item, index) => ({
      id: 'chapter-' + item.id,
      label: item.title || 'Bez tytułu',
      detail: ['Rozdział ' + (index + 1), item.category, item.status].filter(Boolean).join(' · '),
      run: () => showChapter(item),
    })),
    project.characters.map(item => ({
      id: 'character-' + item.id,
      label: item.name || 'Bez imienia',
      detail: ['Postać', item.role].filter(Boolean).join(' · '),
      run: () => {
        showSection('characters');
        document.getElementById('character-' + item.id)?.querySelector('input').focus();
      },
    })),
  );
}

const active = () => projects.find(project => project.id === projectId);
const chapter = () => active()?.chapters.find(item => item.id === chapterId);
const positionKey = project => 'scenario-position:' + project.id;

function restorePosition(project) {
  view = 'story';
  chapterId = undefined;
  filter = '';
  if (!project) return;
  let previous;
  try {
    previous = JSON.parse(localStorage.getItem(positionKey(project)));
  } catch {
    return;
  }
  if (!previous) return;
  if (Object.hasOwn(titles, previous.view)) view = previous.view;
  chapterId = project.chapters.find(item => item.id === previous.chapterId)?.id;
  if (typeof previous.filter === 'string' &&
      project.chapters.some(item => item.category.trim() === previous.filter)) filter = previous.filter;
}

function rememberPosition(project) {
  if (!project) return;
  localStorage.setItem('scenarioProject', project.id);
  localStorage.setItem(positionKey(project), JSON.stringify({ view, chapterId, filter }));
}
const selectOptions = (select, entries, value) => {
  select.replaceChildren(...entries.map(([key, text]) => new Option(text, key)));
  select.value = value;
};

async function api(path, method = 'GET', data) {
  const response = await fetch(path, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function mutate(affectsAudit = true) {
  changed++;
  if (affectsAudit && projectId) {
    storyRevisions.set(projectId, currentRevision(projectId) + 1);
    const stale = $('audit-report').querySelector('.audit-stale');
    if (stale) stale.hidden = false;
  }
  $('save-status').textContent = 'Niezapisane zmiany';
  clearTimeout(timer);
  timer = setTimeout(save, 450);
}

function save() {
  if (saving) return saving;
  saving = (async () => {
    try {
      $('retry').hidden = true;
      while (saved < changed) {
        const revision = changed;
        $('save-status').textContent = 'Zapisywanie…';
        const result = await api('/api/workspace', 'PUT', { version, projects });
        version = result.version;
        renderBackup(result.backup);
        saved = revision;
      }
      $('save-status').textContent = 'Zapisano lokalnie';
      return true;
    } catch (error) {
      $('save-status').textContent = error.message || 'Nie udało się zapisać';
      $('retry').hidden = false;
      return false;
    }
  })().finally(() => { saving = undefined; });
  return saving;
}

window.addEventListener('beforeunload', event => {
  if (saved !== changed) event.preventDefault();
});

function openCreator(title, action, submit = 'Utwórz') {
  create = action;
  $('dialog-title').textContent = title;
  $('create-form').querySelector('.primary').textContent = submit;
  $('new-name').value = '';
  $('new-dialog').showModal();
  $('new-name').focus();
}

$('create-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('new-name').value.trim();
  if (!name) return;
  $('new-dialog').close();
  create(name);
  mutate();
  render();
});
$('cancel').addEventListener('click', () => $('new-dialog').close());
$('retry').addEventListener('click', save);

function newProject() {
  openCreator('Nowy projekt', name => {
    focusing = false;
    projectId = id();
    projects.push({ id: projectId, name, synopsis: '', chapters: [], characters: [], relations: [], notes: [] });
    view = 'story';
    filter = '';
    chapterId = undefined;
    reply = undefined;
  });
}
$('new-project').addEventListener('click', newProject);
$('project-list').addEventListener('change', event => {
  productivity.interrupt();
  focusing = false;
  projectId = event.target.value;
  restorePosition(active());
  reply = undefined;
  render();
});

function download(name, content, mime) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = make('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('export').addEventListener('click', () => download('scenariusze.json',
  JSON.stringify({ version, projects }, null, 2), 'application/json'));

function field(label, item, key, options = {}) {
  const wrapper = make('label', label, 'field');
  const input = make(options.entries ? 'select' : options.rows ? 'textarea' : 'input');
  if (options.rows) input.rows = options.rows;
  if (options.className) input.className = options.className;
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.entries) selectOptions(input, options.entries, item[key]);
  else input.value = item[key];
  input.addEventListener(options.entries ? 'change' : 'input', () => {
    item[key] = input.value;
    mutate();
    options.after?.();
  });
  wrapper.append(input);
  return wrapper;
}

function remove(text, action) {
  return button(text, () => {
    if (!confirm(text + '?')) return;
    action();
    mutate();
    render();
  }, 'quiet danger');
}

function editorHeader(parent, name, action) {
  const header = make('div', '', 'editor-heading');
  header.append(make('h1', name));
  if (action) header.append(action);
  parent.append(header);
}

function newChapter(project) {
  openCreator('Nowy rozdział', title => {
    chapterId = id();
    project.chapters.push({ id: chapterId, title, category: filter, status: 'Szkic', body: '' });
    view = 'chapters';
    reply = undefined;
  });
}

function renderNavigation(project) {
  const nav = $('sections');
  const outline = $('outline');
  nav.replaceChildren();
  outline.replaceChildren();
  if (!project) return;
  const marks = ['◈', '▤', '♙', '⌘', '▧'];
  Object.entries(titles).forEach(([key, title], index) => {
    const entry = button('', () => showSection(key), 'nav-entry');
    const icon = make('span', marks[index], 'nav-icon');
    icon.setAttribute('aria-hidden', 'true');
    entry.append(icon, make('span', title));
    if (view === key) entry.setAttribute('aria-current', 'page');
    nav.append(entry);
  });
  const categories = project.chapters.map(item => item.category.trim());
  if (!categories.includes(filter)) filter = '';
  outline.append(renderOutline(project, {
    chapterId, view, filter,
    onSelect: selected => showChapter(project.chapters.find(item => item.id === selected)),
    onCreate: () => newChapter(project),
    onFilter: category => {
      filter = category;
      if (filter && chapter()?.category.trim() !== filter) chapterId = undefined;
      render();
      $('outline').querySelector('select')?.focus();
    },
  }));
}

function renderStory(main, project) {
  editorHeader(main, 'Fabuła gry');
  main.append(
    field('Tytuł projektu', project, 'name', { after: () => { $('project-list').selectedOptions[0].textContent = project.name || 'Bez tytułu'; renderAssistant(); } }),
    field('Zarys fabuły', project, 'synopsis', {
      rows: 14, className: 'manuscript', placeholder: 'Kim jest gracz? Czego chce i co stoi mu na drodze?',
    }),
  );
}

function renderChapters(main, project) {
  const item = chapter() || project.chapters.find(entry => !filter || entry.category.trim() === filter);
  if (!item) {
    editorHeader(main, 'Rozdziały');
    main.append(make('p', 'Utwórz rozdział przyciskiem + w spisie po lewej.'));
    return;
  }
  chapterId = item.id;
  const index = project.chapters.indexOf(item);
  const move = offset => {
    const target = index + offset;
    [project.chapters[index], project.chapters[target]] = [project.chapters[target], item];
    mutate();
    render();
  };
  const actions = make('div', '', 'actions');
  const earlier = button('↑', () => move(-1));
  earlier.setAttribute('aria-label', 'Przenieś rozdział wcześniej');
  earlier.disabled = index === 0;
  const later = button('↓', () => move(1));
  later.setAttribute('aria-label', 'Przenieś rozdział później');
  later.disabled = index === project.chapters.length - 1;
  actions.append(earlier, later);
  editorHeader(main, 'Rozdział ' + String(index + 1).padStart(2, '0'), actions);
  main.append(field('Tytuł', item, 'title', { after: () => { renderNavigation(project); renderAssistant(); } }));
  const metadata = make('div', '', 'pair');
  metadata.append(field('Kategoria / wątek', item, 'category', { placeholder: 'Np. wątek główny', after: () => {
    if (filter) filter = item.category.trim();
    renderNavigation(project);
  } }), field('Status', item, 'status', { entries: ['Szkic', 'Do redakcji', 'Gotowy'].map(value => [value, value]),
    after: () => renderNavigation(project), }));
  main.append(metadata, field('Scenariusz', item, 'body', {
    rows: 15, className: 'manuscript', placeholder: 'Opisz sceny, dialogi i decyzje gracza…',
  }), remove('Usuń rozdział', () => {
    project.chapters.splice(index, 1);
    chapterId = undefined;
    reply = undefined;
  }));
}

function renderCards(main, project, section) {
  const isCharacter = section === 'characters';
  const items = project[section];
  const addLabel = isCharacter ? 'Dodaj postać' : 'Dodaj notatkę';
  editorHeader(main, titles[section], button(addLabel, () => openCreator(addLabel, name => {
    items.push(isCharacter ? { id: id(), name, role: '', bio: '' } : { id: id(), title: name, body: '' });
  }), 'primary'));
  if (!items.length) main.append(make('p', isCharacter ? 'Dodaj postać, aby opisać jej rolę i motywację.' : 'Tu możesz zachować pomysły do dalszej pracy.', 'muted'));
  for (const item of items) {
    const card = make('article', '', 'sheet');
    if (isCharacter) {
      card.id = 'character-' + item.id;
      const row = make('div', '', 'pair');
      row.append(field('Imię', item, 'name'), field('Rola', item, 'role', { placeholder: 'Np. sojusznik' }));
      card.append(row, field('Motywacja i historia', item, 'bio', { rows: 4 }));
    } else card.append(field('Tytuł', item, 'title'), field('Treść', item, 'body', { rows: 5 }));
    card.append(remove(isCharacter ? 'Usuń postać i jej relacje' : 'Usuń notatkę', () => {
      items.splice(items.indexOf(item), 1);
      if (isCharacter) project.relations = project.relations.filter(link => link.from !== item.id && link.to !== item.id);
    }));
    main.append(card);
  }
}

function renderRelations(main, project) {
  const people = project.characters;
  const add = button('Dodaj relację', () => openCreator('Nazwa relacji', label => {
    project.relations.push({ id: id(), from: people[0].id, to: people[1].id, label, note: '' });
  }), 'primary');
  add.disabled = people.length < 2;
  editorHeader(main, 'Relacje postaci', add);
  if (!project.relations.length) main.append(make('p', people.length < 2 ?
    'Dodaj co najmniej dwie postacie, aby opisać ich relację.' : 'Dodaj relację między postaciami.', 'muted'));
  const name = character => people.find(item => item.id === character)?.name || 'Bez imienia';
  const cards = new Map();
  const map = make('div', '', 'relationship-map-container');
  main.append(map);
  const drawMap = () => {
    map.replaceChildren(renderRelationshipMap(project, linkId => {
      const field = cards.get(linkId)?.querySelector('input');
      field?.focus();
    }));
  };
  for (const link of project.relations) {
    const card = make('article', '', 'sheet');
    const heading = make('h2', '', 'connection');
    const row = make('div', '', 'pair');
    const editEndpoints = () => {
      heading.textContent = `${name(link.from)} → ${name(link.to)}`;
      selectOptions(row.children[0].lastChild, people.filter(item => item.id !== link.to).map(item => [item.id, name(item.id)]), link.from);
      selectOptions(row.children[1].lastChild, people.filter(item => item.id !== link.from).map(item => [item.id, name(item.id)]), link.to);
    };
    const updateEndpoints = () => {
      editEndpoints();
      drawMap();
    };
    row.append(field('Od postaci', link, 'from', { entries: [], after: updateEndpoints }),
      field('Do postaci', link, 'to', { entries: [], after: updateEndpoints }));
    editEndpoints();
    const reverse = button('Odwróć kierunek', () => {
      [link.from, link.to] = [link.to, link.from];
      updateEndpoints();
      mutate();
    });
    const actions = make('div', '', 'actions');
    actions.append(reverse, remove('Usuń relację', () => project.relations.splice(project.relations.indexOf(link), 1)));
    card.append(heading, row, field('Nazwa relacji', link, 'label', { after: drawMap }), field('Jak ta relacja wpływa na fabułę?', link, 'note', { rows: 3 }), actions);
    cards.set(link.id, card);
    main.append(card);
  }
  drawMap();
}

function showAssistant(mode) {
  if (focusing) {
    focusing = false;
    updateFocusLayout();
  }
  if (mode) {
    $('mode').value = mode;
    $('mode').dispatchEvent(new Event('change'));
  }
  const panel = $('assistant-title');
  panel.scrollIntoView({ block: 'center' });
  (ai ? $('prompt') : mode === 'audit' ? $('ask') : panel).focus({ preventScroll: true });
}

function openEvidence(chapterId, quote) {
  const item = active()?.chapters.find(entry => entry.id === chapterId);
  if (!item) return;
  showChapter(item);
  const input = $('editor').querySelector('.manuscript');
  const range = evidenceRange(item.body, quote);
  input.focus();
  if (range) input.setSelectionRange(...range);
  else if (quote) $('ai-status').textContent = 'Cytatu nie ma już w tekście rozdziału.';
}

function keepFinding(finding, chapters) {
  const evidence = finding.evidence.map(item =>
    [chapters.get(item.chapterId)?.title || 'Rozdział', item.quote].filter(Boolean).join(' — '));
  keepNote('Audyt · ' + finding.title, [
    finding.reason, 'Skutek: ' + finding.impact, 'Proponowana poprawka: ' + finding.fix, ...evidence,
  ].join('\n\n'));
}

function renderAssistant() {
  const project = active();
  const item = view === 'chapters' ? chapter() : undefined;
  const mode = $('mode').value;
  const audit = mode === 'audit';
  const dialogue = mode === 'dialogue';
  const localAudit = audit && (!ai || $('audit-source').value === 'local');
  const canRun = Boolean(project && (ai || audit) && !busy);
  $('audit-source-label').hidden = !audit || !ai;
  $('audit-source').hidden = !audit || !ai;
  $('audit-source').disabled = !project || busy || !ai;
  $('context').textContent = audit && project ? 'Cały projekt · ' + project.name :
    item ? 'Rozdział · ' + (item.title || 'Bez tytułu') :
    project ? 'Projekt · ' + (project.name || 'Bez tytułu') : 'Wybierz projekt.';
  $('ai-config').hidden = ai;
  $('ai-disclosure').hidden = !ai || localAudit;
  $('ask').disabled = !canRun;
  $('ask').textContent = audit ? (localAudit ? 'Uruchom audyt lokalny' : 'Wyślij do OpenAI i uruchom audyt') : 'Wyślij do OpenAI';
  $('mode').disabled = !project || busy;
  $('prompt').disabled = !project || !ai || busy || localAudit;
  $('dialogue-style').disabled = !canRun;
  $('dialogue-label').hidden = !dialogue;
  $('dialogue-style').hidden = !dialogue;
  $('ai-disclosure').textContent = audit
    ? 'OpenAI otrzyma zarys, postacie, relacje oraz treść lub fragmenty rozdziałów z całego projektu.'
    : 'OpenAI otrzyma kontekst projektu i tekst bieżącego rozdziału.';
  dialogueUI.setContext({ project, visible: dialogue, disabled: !canRun });
  const result = audit ? audits.get(project?.id) : undefined;
  const current = reply?.project === project?.id && reply?.chapter === item?.id && reply?.mode === mode ? reply : undefined;
  $('answer-box').hidden = !current && !result;
  $('answer').hidden = Boolean(result || current?.dialogue);
  $('answer').textContent = current?.answer || '';
  $('keep-answer').hidden = Boolean(result || current?.dialogue);
  $('keep-answer').disabled = Boolean(current?.kept);
  $('keep-answer').textContent = current?.kept ? 'Zapisano w notatkach' : 'Zapisz w notatkach';
  dialogueUI.renderDraft(current?.dialogue || null, {
    canInsert: Boolean(item), saved: current?.kept, inserted: current?.inserted,
  });
  renderAudit($('audit-report'), result?.audit, {
    stale: Boolean(result && result.revision !== currentRevision(project?.id)),
    saved: result?.saved, onOpen: openEvidence, onKeep: keepFinding,
  });
}

$('audit-source').addEventListener('change', renderAssistant);
$('mode').addEventListener('change', () => {
  const mode = $('mode').value;
  $('ai-status').textContent = '';
  $('prompt').required = mode === 'custom';
  $('prompt').placeholder = mode === 'dialogue' ? 'Np. Kto mówi, czego chce i co ukrywa?' :
    mode === 'audit' ? 'Np. sprawdź, czy gracz może znać sekret przed finałem.' :
    'Np. Jak pokazać konflikt tych postaci przez decyzję gracza?';
  renderAssistant();
});
$('assist').addEventListener('submit', async event => {
  event.preventDefault();
  const mode = $('mode').value;
  if (busy || !active() || !ai && mode !== 'audit') return;
  const project = projectId;
  const item = view === 'chapters' ? chapter() : undefined;
  const auditSource = mode === 'audit' && (!ai || $('audit-source').value === 'local') ? 'local' : undefined;
  const prompt = ai && !auditSource ? $('prompt').value.trim() : '';
  const dialogue = mode === 'dialogue' ? dialogueUI.getRequest() : undefined;
  if (mode === 'custom' && !prompt) {
    $('ai-status').textContent = 'Wpisz pytanie.';
    return;
  }
  const title = $('mode').selectedOptions[0].textContent + ' · ' + (item?.title || active().name);
  busy = true;
  reply = undefined;
  renderAssistant();
  $('ai-status').textContent = auditSource ? 'Sprawdzanie reguł lokalnie…' : 'Asystent przygotowuje odpowiedź…';
  try {
    if (!await save()) throw new Error('Zapisz projekt przed wysłaniem pytania.');
    const revision = currentRevision(project);
    const result = await api('/api/assist', 'POST', { project, chapter: item?.id, mode, prompt, style: $('dialogue-style').value, dialogue, auditSource });
    if (projectId === project && (mode === 'dialogue' || mode === 'audit')) productivity.record(mode);
    if (result.audit) audits.set(project, { audit: result.audit, revision, saved: new Set() });
    else if (projectId === project) reply = { project, chapter: item?.id, mode, title, answer: result.answer, dialogue: result.dialogue };
    $('ai-status').textContent = result.incomplete ? 'Analiza jest częściowa.' : '';
  } catch (error) {
    $('ai-status').textContent = error.message;
  } finally {
    busy = false;
    renderAssistant();
  }
});
$('keep-answer').addEventListener('click', () => {
  if (!reply || reply.kept || reply.project !== projectId) return;
  reply.kept = true;
  keepNote(reply.title, reply.answer);
  if (view === 'notes') render();
  else renderAssistant();
});

function render() {
  const project = active();
  selectOptions($('project-list'), project ? projects.map(item => [item.id, item.name || 'Bez tytułu']) : [['', 'Brak projektów']], projectId || '');
  $('project-list').disabled = !project;
  $('export').disabled = !project;
  $('focus-toggle').disabled = !project;
  $('productivity-open').disabled = !project;
  $('motif-open').disabled = !project;
  $('focus-goal').value = project?.focus?.goal || '';
  $('focus-next').value = project?.focus?.next || '';
  updateFocusLayout();
  const main = $('editor');
  main.replaceChildren();
  if (!project) {
    const empty = make('div', '', 'empty');
    empty.append(make('span', '❖', 'emblem'), make('h1', 'Pracownia narracji'),
      make('p', 'Rozpisuj fabułę swoich gier. Prowadź rozdziały, postacie i ich relacje w jednym projekcie.'),
      button('Utwórz projekt', newProject, 'primary'));
    main.append(empty);
  } else if (view === 'story') renderStory(main, project);
  else if (view === 'chapters') renderChapters(main, project);
  else if (view === 'relations') renderRelations(main, project);
  else renderCards(main, project, view);
  renderNavigation(project);
  rememberPosition(project);
  renderAssistant();
}

try {
  const workspace = await api('/api/workspace');
  ({ projects, version, ai } = workspace);
  renderBackup(workspace.backup);
  const previous = localStorage.getItem('scenarioProject');
  projectId = projects.some(item => item.id === previous) ? previous : projects[0]?.id;
  restorePosition(active());
  $('new-project').disabled = false;
  $('open-commands').disabled = false;
  $('save-status').textContent = 'Zapis lokalny';
  render();
} catch (error) {
  $('save-status').textContent = error.message;
  $('editor').append(make('p', 'Odśwież stronę po sprawdzeniu, czy serwer działa.'));
}
