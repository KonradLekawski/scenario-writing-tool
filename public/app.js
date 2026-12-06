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

const active = () => projects.find(project => project.id === projectId);
const chapter = () => active()?.chapters.find(item => item.id === chapterId);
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

function mutate() {
  changed++;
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

function openCreator(title, action) {
  create = action;
  $('dialog-title').textContent = title;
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
  projectId = event.target.value;
  localStorage.setItem('scenarioProject', projectId);
  chapterId = undefined;
  view = 'story';
  filter = '';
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

function renderNavigation(project) {
  const nav = $('sections');
  const outline = $('outline');
  nav.replaceChildren();
  outline.replaceChildren();
  if (!project) return;
  const marks = ['◈', '▤', '♙', '⌘', '▧'];
  Object.entries(titles).forEach(([key, title], index) => {
    const entry = button(`${marks[index]}   ${title}`, () => {
      view = key;
      render();
    }, 'nav-entry');
    if (view === key) entry.setAttribute('aria-current', 'page');
    nav.append(entry);
  });
  const toolbar = make('div', '', 'section-title');
  toolbar.append(make('span', 'Spis rozdziałów'), button('+', () => {
    openCreator('Nowy rozdział', title => {
      chapterId = id();
      project.chapters.push({ id: chapterId, title, category: filter, status: 'Szkic', body: '' });
      view = 'chapters';
    });
  }, 'add-chapter'));
  toolbar.lastChild.setAttribute('aria-label', 'Nowy rozdział');
  outline.append(toolbar);
  const categories = [...new Set(project.chapters.map(item => item.category.trim()).filter(Boolean))];
  if (!categories.includes(filter)) filter = '';
  if (categories.length) {
    const select = make('select');
    select.setAttribute('aria-label', 'Filtr kategorii');
    selectOptions(select, [['', 'Wszystkie kategorie'], ...categories.map(value => [value, value])], filter);
    select.addEventListener('change', () => {
      filter = select.value;
      if (filter && chapter()?.category.trim() !== filter) chapterId = undefined;
      render();
    });
    outline.append(select);
  }
  project.chapters.forEach((item, index) => {
    if (filter && item.category.trim() !== filter) return;
    const entry = button('', () => {
      chapterId = item.id;
      view = 'chapters';
      reply = undefined;
      render();
    }, 'chapter-link');
    entry.append(make('span', String(index + 1).padStart(2, '0')), make('span', item.title || 'Bez tytułu'));
    if (view === 'chapters' && chapterId === item.id) entry.setAttribute('aria-current', 'true');
    outline.append(entry);
  });
  if (!project.chapters.length) outline.append(make('p', 'Dodaj pierwszy rozdział.', 'muted'));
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
  } }), field('Status', item, 'status', { entries: ['Szkic', 'Do redakcji', 'Gotowy'].map(value => [value, value]) }));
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
  for (const link of project.relations) {
    const card = make('article', '', 'sheet');
    const heading = make('h2', '', 'connection');
    const row = make('div', '', 'pair');
    const editEndpoints = () => {
      heading.textContent = `${name(link.from)} → ${name(link.to)}`;
      selectOptions(row.children[0].lastChild, people.filter(item => item.id !== link.to).map(item => [item.id, name(item.id)]), link.from);
      selectOptions(row.children[1].lastChild, people.filter(item => item.id !== link.from).map(item => [item.id, name(item.id)]), link.to);
    };
    row.append(field('Od postaci', link, 'from', { entries: [], after: editEndpoints }),
      field('Do postaci', link, 'to', { entries: [], after: editEndpoints }));
    editEndpoints();
    const reverse = button('Odwróć kierunek', () => {
      [link.from, link.to] = [link.to, link.from];
      editEndpoints();
      mutate();
    });
    const actions = make('div', '', 'actions');
    actions.append(reverse, remove('Usuń relację', () => project.relations.splice(project.relations.indexOf(link), 1)));
    card.append(heading, row, field('Nazwa relacji', link, 'label'), field('Jak ta relacja wpływa na fabułę?', link, 'note', { rows: 3 }), actions);
    main.append(card);
  }
}

function renderAssistant() {
  const project = active();
  const item = view === 'chapters' ? chapter() : undefined;
  $('context').textContent = item ? 'Rozdział · ' + (item.title || 'Bez tytułu') :
    project ? 'Projekt · ' + (project.name || 'Bez tytułu') : 'Wybierz projekt.';
  $('ai-config').hidden = ai;
  $('ai-disclosure').hidden = !ai;
  $('ask').disabled = !project || !ai || busy;
  $('mode').disabled = !project || !ai || busy;
  $('prompt').disabled = !project || !ai || busy;
  const current = reply?.project === project?.id && reply?.chapter === item?.id ? reply : undefined;
  $('answer-box').hidden = !current;
  $('answer').textContent = current?.answer || '';
  $('keep-answer').disabled = Boolean(current?.kept);
  $('keep-answer').textContent = current?.kept ? 'Zapisano w notatkach' : 'Zapisz w notatkach';
}

$('mode').addEventListener('change', () => { $('prompt').required = $('mode').value === 'custom'; });
$('assist').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !active() || !ai) return;
  const project = projectId;
  const item = view === 'chapters' ? chapter() : undefined;
  const mode = $('mode').value;
  const prompt = $('prompt').value.trim();
  if (mode === 'custom' && !prompt) {
    $('ai-status').textContent = 'Wpisz pytanie.';
    return;
  }
  const title = $('mode').selectedOptions[0].textContent + ' · ' + (item?.title || active().name);
  busy = true;
  reply = undefined;
  renderAssistant();
  $('ai-status').textContent = 'Asystent przygotowuje odpowiedź…';
  try {
    if (!await save()) throw new Error('Zapisz projekt przed wysłaniem pytania.');
    const result = await api('/api/assist', 'POST', { project, chapter: item?.id, mode, prompt });
    if (projectId === project) reply = { project, chapter: item?.id, title, answer: result.answer };
    $('ai-status').textContent = result.incomplete ? 'OpenAI zwróciło częściową odpowiedź.' : '';
  } catch (error) {
    $('ai-status').textContent = error.message;
  } finally {
    busy = false;
    renderAssistant();
  }
});
$('keep-answer').addEventListener('click', () => {
  if (!reply || reply.kept || reply.project !== projectId) return;
  active().notes.push({ id: id(), title: reply.title, body: reply.answer });
  reply.kept = true;
  mutate();
  if (view === 'notes') render();
  else renderAssistant();
});

function render() {
  const project = active();
  if (project) localStorage.setItem('scenarioProject', project.id);
  selectOptions($('project-list'), project ? projects.map(item => [item.id, item.name || 'Bez tytułu']) : [['', 'Brak projektów']], projectId || '');
  $('project-list').disabled = !project;
  $('export').disabled = !project;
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
  renderAssistant();
}

try {
  ({ projects, version, ai } = await api('/api/workspace'));
  const previous = localStorage.getItem('scenarioProject');
  projectId = projects.some(item => item.id === previous) ? previous : projects[0]?.id;
  $('new-project').disabled = false;
  $('save-status').textContent = 'Zapis lokalny';
  render();
} catch (error) {
  $('save-status').textContent = error.message;
  $('editor').append(make('p', 'Odśwież stronę po sprawdzeniu, czy serwer działa.'));
}
