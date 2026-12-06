import { examples } from './inspiration-data.js';
import { studies } from './inspiration-studies.js';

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
  const study = studies.get(title);
  const studyWords = study ? [...study.tags, study.reading, study.premise, study.originality] : [];
  return {
    values, host, study, title: normalize(title), work: normalize(work),
    index: normalize([...values.filter((_, index) => index !== 3), ...studyWords].join(' ')),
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

function labeledText(label, text) {
  const paragraph = element('p');
  paragraph.append(element('strong', label), element('br'), text);
  return paragraph;
}

function sourceLink(label, url) {
  const link = element('a', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function renderStudy(study, startOpen, useExample) {
  const details = element('details');
  details.open = startOpen;
  details.append(element('summary', 'Otwórz studium przypadku'));
  details.append(element('p', study.tags.join(' · '), 'muted'));

  const chain = element('ol');
  for (const [label, event, reference, url] of study.beats) {
    const beat = element('li');
    beat.append(labeledText(label, event), sourceLink(reference, url));
    chain.append(beat);
  }
  details.append(element('h4', 'Co dzieje się w utworze'), chain);
  details.append(labeledText('Interpretacja mechanizmu', study.reading));

  const experiment = element('section');
  experiment.append(element('h4', 'Autorski wariant gry'), element('p', study.premise));
  const options = element('div', '', 'actions');
  options.setAttribute('role', 'group');
  options.setAttribute('aria-label', 'Drogi gracza');
  const outcome = element('div');
  outcome.setAttribute('aria-live', 'polite');
  const transfer = element('button', 'Użyj wariantu w planie sceny');
  transfer.type = 'button';
  transfer.hidden = true;
  let picked;
  const buttons = study.branches.map(branch => {
    const [label, immediate, delayed] = branch;
    const button = element('button', label);
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      picked = branch;
      for (const other of buttons) {
        other.setAttribute('aria-pressed', String(other === button));
        other.classList.toggle('primary', other === button);
      }
      outcome.replaceChildren(labeledText('Skutek od razu', immediate), labeledText('Skutek później', delayed));
      transfer.hidden = false;
    });
    return button;
  });
  options.append(...buttons);
  transfer.addEventListener('click', () => useExample(study.premise, study.branches, picked));
  experiment.append(options, outcome, transfer, labeledText('Jak zmienić ten pomysł pod własną grę', study.originality));
  details.append(experiment);
  return details;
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
  const onlyStudies = element('input');
  onlyStudies.type = 'checkbox';
  const studyLabel = element('label', '', 'analytics-toggle');
  studyLabel.append(onlyStudies, 'Tylko studia przypadku');
  category.closest('.pair').after(filters, studyLabel);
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

  function adaptation(title, work, url, turn, game, study) {
    const details = element('details');
    details.append(element('summary', 'Zaplanuj własną scenę'));
    const form = element('form');
    const draft = drafts.get(title) || {};
    const inputs = new Map();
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
      inputs.set(key, input);
    }
    const save = element('button', adaptations.has(title) ? 'Dodano plan do notatek' : 'Dodaj plan do notatek', 'primary');
    save.type = 'submit';
    save.disabled = adaptations.has(title);
    const feedback = element('output');
    feedback.setAttribute('role', 'status');
    form.append(save, feedback);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const invalid = [...inputs.values()].find(input => !input.value.trim());
      if (invalid) {
        invalid.setCustomValidity('Uzupełnij pole planu sceny.');
        invalid.reportValidity();
        return;
      }
      const plan = fields.map(([label, key]) => label + '\n' + inputs.get(key).value.trim());
      const references = (study?.beats || []).map(([, , reference, address]) => reference + '\n' + address);
      const attribution = ['Inspiracja', work, url, ...references].join('\n');
      const context = [turn, game].filter(Boolean).join('\n\n');
      keep('Plan sceny — ' + title, [...plan, attribution, context].filter(Boolean).join('\n\n'));
      adaptations.add(title);
      save.disabled = true;
      save.textContent = 'Dodano plan do notatek';
      feedback.textContent = 'Plan sceny jest dostępny w notatkach projektu.';
    });
    details.append(form);
    const applyExample = (premise, branches, picked) => {
      const proposed = {
        goal: premise,
        choice: branches.map(([label]) => label).join(' / '),
        outcome: picked.slice(1).join(' '),
      };
      for (const [key, input] of inputs) {
        if (input.value.trim()) continue;
        input.value = proposed[key];
        input.setCustomValidity('');
        draft[key] = proposed[key];
      }
      drafts.set(title, draft);
      details.open = true;
      inputs.get('goal').focus();
    };
    return { details, applyExample };
  }

  function card({ values: [title, kind, work, url, summary, question, turn, game], study }) {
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
    const source = sourceLink(work, url);
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = saved.has(title) ? 'Zapisano' : 'Zachowaj w notatkach';
    save.disabled = saved.has(title);
    save.addEventListener('click', () => {
      const beats = (study?.beats || []).map(([label, event, reference, address]) =>
        [label, event, reference, address].join('\n'));
      keep(title, [summary, turn, game, question, work, url, ...beats, study?.reading].filter(Boolean).join('\n\n'));
      saved.add(title);
      save.disabled = true;
      save.textContent = 'Zapisano';
    });
    const plan = adaptation(title, work, url, turn, game, study);
    node.append(heading, context, details, source);
    if (study) node.append(renderStudy(study, mode === 'one', plan.applyExample));
    node.append(save, plan.details);
    return node;
  }

  function matching() {
    const query = normalize(search.value).trim().replace(/\s+/g, ' ');
    const terms = query ? query.split(' ') : [];
    const scope = source.value;
    const matches = [];
    for (const entry of entries) {
      if (onlyStudies.checked && !entry.study) continue;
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
      .map(card));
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
  onlyStudies.addEventListener('change', showList);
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
    onlyStudies.checked = false;
    search.value = '';
    category.value = '';
    showList();
    if (quick) suggest();
    panel.showModal();
    (quick ? draw : search).focus();
  };
}
