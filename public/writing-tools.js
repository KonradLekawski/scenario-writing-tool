import { examples } from './inspiration-data.js';

const normalize = text => text.toLocaleLowerCase('pl').replaceAll('ł', 'l')
  .normalize('NFD').replace(/\p{M}/gu, '');

export function setupInspiration(keep) {
  const panel = document.getElementById('inspiration');
  const search = document.getElementById('motif-search');
  const category = document.getElementById('motif-category');
  const results = document.getElementById('motif-results');
  const more = document.getElementById('motif-more');
  const draw = document.getElementById('motif-draw');
  const status = document.getElementById('motif-status');
  const entries = examples.map(values => ({ values, index: normalize(values.filter((_, i) => i !== 3).join(' ')) }));
  const categories = [...new Set(examples.map(values => values[1]))].sort();
  category.append(...categories.map(name => new Option(name, name)));
  const pageSize = 8;
  let mode;
  let shown;
  let last;
  let saved;
  let snapshot;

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
    node.append(heading, context, details, source, save);
    return node;
  }

  function matching() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    return entries.filter(({ values, index }) => (!category.value || values[1] === category.value) &&
      terms.every(term => index.includes(term)));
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
    search.value = '';
    category.value = '';
    showList();
    if (quick) suggest();
    panel.showModal();
    (quick ? draw : search).focus();
  };
}
