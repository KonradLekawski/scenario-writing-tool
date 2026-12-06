const queries = new Map();

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function searchable(value) {
  return value.toLocaleLowerCase('pl').normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replaceAll('ł', 'l');
}

function statusClass(status) {
  switch (status) {
    case 'Gotowy': return 'outline-ready';
    case 'Do redakcji': return 'outline-review';
    default: return 'outline-draft';
  }
}

export function renderOutline(project, { chapterId, view, filter, onSelect, onCreate, onFilter }) {
  const section = element('section', 'chapter-outline');
  section.setAttribute('aria-label', 'Spis rozdziałów');

  const heading = element('div', 'outline-heading');
  const headingText = element('h2', '', 'Rozdziały');
  const create = element('button', 'outline-add', '+');
  create.type = 'button';
  create.title = 'Nowy rozdział';
  create.setAttribute('aria-label', 'Nowy rozdział');
  create.addEventListener('click', onCreate);
  heading.append(headingText, create);
  section.append(heading);

  const search = element('input', 'outline-search');
  search.type = 'search';
  search.placeholder = 'Szukaj rozdziału';
  search.setAttribute('aria-label', 'Szukaj rozdziału');
  search.value = queries.get(project.id) ?? '';

  const chapters = project.chapters.map((chapter, index) => ({
    ...chapter,
    number: String(index + 1).padStart(2, '0'),
    title: chapter.title.trim() || 'Bez tytułu',
    category: chapter.category.trim(),
  }));
  const categories = [...new Set(chapters.map(chapter => chapter.category))]
    .filter(Boolean).sort((left, right) => left.localeCompare(right, 'pl'));
  const selectedCategory = categories.includes(filter) ? filter : '';
  if (chapters.length) section.append(search);
  if (categories.length) {
    const category = element('select', 'outline-category');
    category.setAttribute('aria-label', 'Filtr kategorii');
    category.append(new Option('Wszystkie kategorie', ''));
    for (const name of categories) category.append(new Option(name, name));
    category.value = selectedCategory;
    category.addEventListener('change', () => onFilter(category.value));
    section.append(category);
  }

  const list = element('ol', 'outline-list');
  const empty = element('p', 'outline-empty');
  empty.setAttribute('role', 'status');
  section.append(list, empty);

  function showChapters() {
    const words = searchable(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = chapters.filter(chapter => {
      if (selectedCategory && chapter.category !== selectedCategory) return false;
      const keywords = searchable(`${chapter.number} ${chapter.title} ${chapter.category} ${chapter.status}`);
      return words.every(word => keywords.includes(word));
    });
    list.replaceChildren();
    for (const chapter of matches) {
      const row = element('li');
      const open = element('button', 'outline-chapter');
      open.type = 'button';
      open.addEventListener('click', () => onSelect(chapter.id));
      if (view === 'chapters' && chapter.id === chapterId) open.setAttribute('aria-current', 'true');
      const number = element('span', 'outline-number', chapter.number);
      const content = element('span', 'outline-content');
      const title = element('span', 'outline-title', chapter.title);
      const metadata = element('span', 'outline-meta');
      const label = element('span', `outline-status ${statusClass(chapter.status)}`, chapter.status || 'Szkic');
      metadata.append(label);
      if (chapter.category) metadata.append(element('span', 'outline-tag', chapter.category));
      content.append(title, metadata);
      open.append(number, content);
      row.append(open);
      list.append(row);
    }
    empty.hidden = matches.length > 0;
    empty.textContent = chapters.length ? 'Brak rozdziałów pasujących do wyszukiwania.' : 'Dodaj pierwszy rozdział.';
  }

  search.addEventListener('input', () => {
    queries.set(project.id, search.value);
    showChapters();
  });
  search.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' && list.children.length === 1) {
      event.preventDefault();
      list.querySelector('button').click();
    }
    if (event.key === 'Escape' && search.value) {
      event.preventDefault();
      search.value = '';
      queries.delete(project.id);
      showChapters();
    }
  });

  showChapters();
  return section;
}
