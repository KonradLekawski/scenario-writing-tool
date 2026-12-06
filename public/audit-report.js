const severityLabels = { critical: 'Krytyczny', serious: 'Poważny', review: 'Do sprawdzenia' };
const coverageLabels = { full: 'Cały tekst', excerpt: 'Fragmenty', empty: 'Pusty', omitted: 'Pominięty' };

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
}

function action(label, run) {
  const button = element('button', label);
  button.type = 'button';
  button.addEventListener('click', run);
  return button;
}

export function evidenceRange(text, quote) {
  if (!quote) return null;
  const tokens = quote.trim().split(/\s+/u).filter(Boolean);
  if (!tokens.length) return null;
  const escape = token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(tokens.map(escape).join('\\s+'), 'iu').exec(text);
  return match && [match.index, match.index + match[0].length];
}

export function renderAudit(target, report, { stale, saved, onOpen, onKeep }) {
  target.hidden = !report;
  target.replaceChildren();
  if (!report) return;
  const { coverage, findings } = report;
  const local = coverage.mode === 'local';
  target.append(element('p', local ? 'Kontrola lokalna · reguły tekstowe' : 'Audyt AI · cytaty sprawdzane z materiałem', 'muted'));
  const staleNotice = element('p', 'Scenariusz zmienił się od audytu. Uruchom go ponownie przed podjęciem decyzji.', 'audit-stale');
  staleNotice.hidden = !stale;
  target.append(staleNotice);
  target.append(element('p', report.summary));
  const chapters = new Map(coverage.chapters.map(item => [item.id, item]));
  const details = element('details', '', 'audit-coverage');
  const supplied = coverage.chapters.filter(item => ['full', 'excerpt'].includes(item.status)).length;
  details.append(element('summary', `Zakres: ${supplied} z ${chapters.size} rozdziałów${coverage.complete ? '' : ' · niepełny'}`));
  const list = element('ul');
  for (const item of chapters.values()) list.append(element('li', `${item.title || 'Bez tytułu'}: ${coverageLabels[item.status]}`));
  details.append(list);
  target.append(details);
  if (findings.length === 0) return;

  const filter = element('label', 'Pokaż ustalenia', 'field');
  const select = element('select');
  select.append(new Option('Wszystkie', 'all'), new Option('Krytyczne i poważne', 'high'), new Option('Do sprawdzenia', 'review'));
  filter.append(select);
  const items = element('div', '', 'audit-findings');
  target.append(filter, items);

  function renderItems() {
    items.replaceChildren();
    for (const finding of findings) {
      if (select.value === 'high' && finding.severity === 'review' ||
          select.value === 'review' && finding.severity !== 'review') continue;
      const card = element('article', '', 'audit-finding');
      const severity = element('p', severityLabels[finding.severity], 'audit-severity');
      severity.dataset.severity = finding.severity;
      card.append(severity, element('h4', finding.title),
        element('p', finding.confidence === 'grounded' ? 'Wniosek oparty na sprawdzonych cytatach' : 'Hipoteza do weryfikacji', 'muted'),
        element('p', finding.reason));
      for (const evidence of finding.evidence) {
        const chapter = chapters.get(evidence.chapterId);
        if (!chapter) continue;
        const quote = element('blockquote', evidence.quote);
        const label = evidence.verified ? 'Przejdź do cytatu' : 'Otwórz rozdział';
        if (evidence.quote) card.append(quote);
        card.append(action(label + ' · ' + (chapter.title || 'Bez tytułu'), () => onOpen(chapter.id, evidence.quote)));
      }
      card.append(element('p', 'Skutek: ' + finding.impact),
        element('p', 'Proponowana poprawka: ' + finding.fix));
      const savedButton = action(saved.has(finding.id) ? 'Zapisano poprawkę' : 'Zapisz poprawkę w notatkach', () => {
        onKeep(finding, chapters);
        saved.add(finding.id);
        savedButton.disabled = true;
        savedButton.textContent = 'Zapisano poprawkę';
      });
      savedButton.disabled = saved.has(finding.id);
      card.append(savedButton);
      items.append(card);
    }
    if (!items.childElementCount) items.append(element('p', 'Brak ustaleń na tym poziomie.', 'muted'));
  }

  select.addEventListener('change', renderItems);
  renderItems();
}
