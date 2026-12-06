import { examples } from './inspiration-data.js';

const normalize = text => text.toLocaleLowerCase('pl').replaceAll('ł', 'l')
  .normalize('NFD').replace(/\p{M}/gu, '');

const comparePolish = new Intl.Collator('pl').compare;
const sources = {
  'gutenberg.org': 'Project Gutenberg',
  'folger.edu': 'Folger Shakespeare Library',
  'en.wikisource.org': 'Wikisource',
  'wolnelektury.pl': 'Wolne Lektury',
};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function sourceGroup(label, values, names) {
  const group = element('optgroup');
  group.label = label;
  for (const [value, name] of values.sort((a, b) => comparePolish(a[1], b[1]))) {
    group.append(new Option(name, names + value));
  }
  return group;
}

function buildEntry(values) {
  const [title, , work, url] = values;
  const host = new URL(url).hostname.replace(/^www\./, '');
  return {
    values, host, title: normalize(title), work: normalize(work),
    index: normalize(values.filter((_, index) => index !== 3).join(' ')),
  };
}

function relevance(entry, query, terms) {
  if (!terms.every(term => entry.index.includes(term))) return -1;
  let score = entry.title === query ? 40 : entry.title.includes(query) ? 24 : entry.work.includes(query) ? 14 : 0;
  for (const term of terms) {
    score += entry.title.includes(term) ? 5 : entry.work.includes(term) ? 3 : 1;
  }
  return score;
}

export function setupInspiration(keep) {
  const panel = document.getElementById('inspiration');
  const search = document.getElementById('motif-search');
  const category = document.getElementById('motif-category');
  const results = document.getElementById('motif-results');
  const more = document.getElementById('motif-more');
  const draw = document.getElementById('motif-draw');
  const status = document.getElementById('motif-status');
  const entries = examples.map(buildEntry);
  const source = element('select');
  const sourceLabel = element('label', 'Źródło lub dzieło', 'field');
  const sourceNames = new Map(entries.map(({ host }) => [host, sources[host] || host]));
  const works = new Map(entries.map(({ values }) => [values[2], values[2]]));
  source.append(
    new Option('Wszystkie źródła i dzieła', ''),
    sourceGroup('Archiwa i biblioteki', [...sourceNames], 'host:'),
    sourceGroup('Dzieła', [...works], 'work:'),
  );
  sourceLabel.append(source);
  const order = element('select');
  order.append(new Option('Trafność', 'rank'), new Option('Tytuł wątku A–Z', 'title'));
  const orderLabel = element('label', 'Kolejność', 'field');
  orderLabel.append(order);
  const filters = element('div', '', 'pair');
  filters.append(sourceLabel, orderLabel);
  category.closest('.pair').after(filters);
  const categories = [...new Set(examples.map(values => values[1]))].sort();
  category.append(...categories.map(name => new Option(name, name)));
  const pageSize = 8;
  let mode;
  let shown;
  let last;
  let saved;
  let snapshot;
  let adaptations;
  let drafts;

  function adaptation(title, work, url, turn, game) {
    const details = element('details');
    details.append(element('summary', 'Zaplanuj własną scenę'));
    const form = element('form');
    const draft = drafts.get(title) || {};
    const fields = [
      ['Cel postaci', 'goal', 'Czego postać chce na początku sceny?'],
      ['Przeszkoda i wybór', 'choice', 'Co jej przeszkadza i między czym wybiera gracz?'],
      ['Konsekwencja', 'outcome', 'Co zmieni decyzja w świecie lub relacji?'],
    ];
    for (const [label, key, placeholder] of fields) {
      const field = element('label', label, 'field');
      const input = element('textarea');
      input.rows = 2;
      input.maxLength = 1000;
      input.required = true;
      input.placeholder = placeholder;
      input.value = draft[key] || '';
      input.addEventListener('input', () => {
        input.setCustomValidity('');
        draft[key] = input.value;
        drafts.set(title, draft);
      });
      field.append(input);
      form.append(field);
    }
    const save = element('button', adaptations.has(title) ? 'Dodano plan do notatek' : 'Dodaj plan do notatek', 'primary');
    save.type = 'submit';
    save.disabled = adaptations.has(title);
    const feedback = element('output');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const inputs = [...form.querySelectorAll('textarea')];
      const invalid = inputs.find(input => !input.value.trim());
      if (invalid) {
        invalid.setCustomValidity('Uzupełnij pole planu sceny.');
        invalid.reportValidity();
        return;
      }
      const plan = fields.map(([label], index) => label + '\n' + inputs[index].value.trim());
      const attribution = ['Inspiracja', work, url].join('\n');
      const context = [turn, game].filter(Boolean).join('\n\n');
      keep('Plan sceny — ' + title, [...plan, attribution, context].filter(Boolean).join('\n\n'));
      adaptations.add(title);
      save.disabled = true;
      save.textContent = 'Dodano plan do notatek';
      feedback.textContent = 'Plan sceny jest dostępny w notatkach projektu.';
    });
    details.append(form);
    return details;
  }

  function card([title, kind, work, url, summary, question, turn, game]) {
    const node = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = title;
    const context = document.createElement('p');
    context.textContent = kind + ' · ' + summary;
    const details = document.createElement('details');
    details.open = mode === 'one';
    const overview = document.createElement('summary');
    overview.textContent = turn ? 'Rozwiń analizę wątku' : 'Pytanie do sceny';
    details.append(overview);
    for (const [label, text] of [['Mechanizm i eskalacja', turn], ['Decyzja gracza', game], ['Pytanie do sceny', question]]) {
      if (!text) continue;
      const paragraph = document.createElement('p');
      const heading = document.createElement('strong');
      heading.textContent = label;
      paragraph.append(heading, document.createElement('br'), text);
      details.append(paragraph);
    }
    const source = document.createElement('a');
    source.href = url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.textContent = work;
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = saved.has(title) ? 'Zapisano' : 'Zachowaj w notatkach';
    save.disabled = saved.has(title);
    save.addEventListener('click', () => {
      keep(title, [summary, turn, game, question, work, url].filter(Boolean).join('\n\n'));
      saved.add(title);
      save.disabled = true;
      save.textContent = 'Zapisano';
    });
    node.append(heading, context, details, source, save, adaptation(title, work, url, turn, game));
    return node;
  }

  function matching() {
    const query = normalize(search.value).trim().replace(/\s+/g, ' ');
    const terms = query ? query.split(' ') : [];
    const scope = source.value;
    const matches = [];
    for (const entry of entries) {
      if (category.value && entry.values[1] !== category.value) continue;
      if (scope && scope !== 'host:' + entry.host && scope !== 'work:' + entry.values[2]) continue;
      const score = relevance(entry, query, terms);
      if (score >= 0) matches.push({ entry, score });
    }
    if (order.value === 'title') {
      matches.sort((a, b) => comparePolish(a.entry.values[0], b.entry.values[0]));
    } else if (query) {
      matches.sort((a, b) => b.score - a.score);
    }
    return matches.map(({ entry }) => entry);
  }

  function render() {
    snapshot = matching();
    draw.disabled = !snapshot.length;
    more.hidden = mode === 'one' || shown >= snapshot.length;
    status.textContent = snapshot.length ? `Pasujące wątki: ${snapshot.length}` : 'Brak pasujących wątków.';
    results.replaceChildren(...(mode === 'one' ? (last ? [last] : []) : snapshot.slice(0, shown))
      .map(entry => card(entry.values)));
  }

  function showList() {
    mode = 'list';
    shown = pageSize;
    render();
  }

  function suggest() {
    const possible = snapshot.length > 1 ? snapshot.filter(entry => entry !== last) : snapshot;
    last = possible[Math.floor(Math.random() * possible.length)];
    mode = 'one';
    render();
  }

  search.addEventListener('input', showList);
  category.addEventListener('change', showList);
  source.addEventListener('change', showList);
  order.addEventListener('change', showList);
  draw.addEventListener('click', suggest);
  document.getElementById('motif-all').addEventListener('click', showList);
  more.addEventListener('click', () => {
    const firstNew = shown;
    shown += pageSize;
    render();
    results.children[firstNew]?.querySelector('a').focus();
  });
  document.getElementById('motif-close').addEventListener('click', () => panel.close());

  return (quick = false) => {
    if (document.querySelector('dialog[open]')) return;
    saved = new Set();
    adaptations = new Set();
    drafts = new Map();
    source.value = '';
    order.value = 'rank';
    search.value = '';
    category.value = '';
    showList();
    if (quick) suggest();
    panel.showModal();
    (quick ? draw : search).focus();
  };
}
