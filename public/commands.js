const isMac = /mac|iphone|ipad|ipod/i.test(navigator.userAgent);
const namedKeys = { enter: 'Enter', escape: 'Esc', arrowup: '↑', arrowdown: '↓', ' ': 'Spacja' };
const modifierKeys = new Set(['mod', 'alt', 'shift']);

function normalized(value) {
  return value.toLocaleLowerCase('pl').replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '');
}

function matchScore(phrase, terms) {
  const words = phrase.split(/\s+/);
  let score = 0;
  for (const term of terms) {
    if (words.some(word => word === term)) {
      score += 12;
    } else if (words.some(word => word.startsWith(term))) {
      score += 8;
    } else if (phrase.includes(term)) {
      score += 5;
    } else {
      let next = 0;
      for (const letter of term) {
        next = phrase.indexOf(letter, next) + 1;
        if (!next) return -1;
      }
      score += 1;
    }
  }
  return score;
}

export function formatShortcut(shortcut) {
  const names = { mod: isMac ? '⌘' : 'Ctrl', shift: isMac ? '⇧' : 'Shift', alt: isMac ? '⌥' : 'Alt' };
  return shortcut.toLowerCase().split('+').map(part => names[part] || namedKeys[part] || part.toUpperCase())
    .join(isMac ? '' : '+');
}

function matchesShortcut(event, shortcut) {
  const parts = shortcut.toLowerCase().split('+');
  const key = parts.find(part => !modifierKeys.has(part));
  const mod = isMac ? event.metaKey : event.ctrlKey;
  const otherMod = isMac ? event.ctrlKey : event.metaKey;
  return !otherMod && mod === parts.includes('mod') && event.altKey === parts.includes('alt') &&
    event.shiftKey === parts.includes('shift') && event.key.toLowerCase() === key;
}

function element(tag, className, content) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (content) result.textContent = content;
  return result;
}

export function setupCommands(getCommands) {
  const dialog = element('dialog', 'command-dialog');
  dialog.setAttribute('aria-labelledby', 'command-heading');
  const header = element('header', 'command-heading');
  const heading = element('h2', '', 'Szukaj lub uruchom polecenie');
  heading.id = 'command-heading';
  const close = element('button', 'command-close', 'Esc');
  close.type = 'button';
  close.setAttribute('aria-label', 'Zamknij polecenia');
  header.append(heading, close);

  const search = element('input', 'command-search');
  search.setAttribute('aria-label', 'Szukaj w palecie poleceń');
  search.setAttribute('role', 'combobox');
  search.setAttribute('aria-autocomplete', 'list');
  search.setAttribute('aria-controls', 'command-results');
  search.setAttribute('aria-expanded', 'true');
  search.placeholder = 'Wpisz nazwę lub część słowa…';
  search.setAttribute('autocomplete', 'off');
  search.spellcheck = false;

  const results = element('div', 'command-results');
  results.id = 'command-results';
  results.setAttribute('role', 'listbox');
  results.setAttribute('aria-label', 'Pasujące polecenia');
  const status = element('p', 'command-status');
  status.setAttribute('role', 'status');
  const hints = element('footer', 'command-hints', '↑ ↓ Wybierz     ↵ Uruchom');
  dialog.append(header, search, status, results, hints);
  document.body.append(dialog);

  let visible = [];
  let activeIndex = -1;
  let previousFocus;
  let commands = [];

  function select(index, scroll = false) {
    if (!visible.length) {
      search.removeAttribute('aria-activedescendant');
      activeIndex = -1;
      return;
    }
    activeIndex = (index + visible.length) % visible.length;
    Array.from(results.children).forEach((option, position) => {
      option.setAttribute('aria-selected', String(position === activeIndex));
    });
    const option = results.children[activeIndex];
    search.setAttribute('aria-activedescendant', option.id);
    if (scroll) option.scrollIntoView({ block: 'nearest' });
  }

  function dismiss() {
    dialog.close();
    if (previousFocus?.isConnected) previousFocus.focus();
  }

  function execute(command) {
    dismiss();
    command.run();
  }

  function update() {
    const terms = normalized(search.value).trim().split(/\s+/).filter(Boolean);
    visible = commands
      .map(command => {
        const label = normalized(command.label);
        const context = normalized([command.label, command.detail, ...(command.keywords || [])].filter(Boolean).join(' '));
        const score = matchScore(context, terms);
        return { command, score: score < 0 ? -1 : score + Math.max(0, matchScore(label, terms)) };
      })
      .filter(item => item.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map(item => item.command);

    results.replaceChildren(...visible.map((command, index) => {
      const row = element('div', 'command-option');
      row.id = `command-option-${index}`;
      row.setAttribute('role', 'option');
      const copy = element('span', 'command-copy');
      copy.append(element('strong', '', command.label));
      if (command.detail) copy.append(element('small', '', command.detail));
      row.append(copy);
      if (command.shortcut) row.append(element('kbd', '', formatShortcut(command.shortcut)));
      row.addEventListener('pointermove', () => select(index));
      row.addEventListener('mousedown', event => event.preventDefault());
      row.addEventListener('click', () => execute(command));
      return row;
    }));
    status.textContent = visible.length ? '' : 'Brak pasujących poleceń.';
    results.scrollTop = 0;
    select(0);
  }

  function open() {
    if (dialog.open || document.querySelector('dialog[open]')) return false;
    commands = getCommands();
    if (!commands.length) return false;
    previousFocus = document.activeElement;
    search.value = '';
    update();
    dialog.showModal();
    search.focus();
    return true;
  }

  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  search.addEventListener('input', update);
  search.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      select(activeIndex + (event.key === 'ArrowDown' ? 1 : -1), true);
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      execute(visible[activeIndex]);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    if (matchesShortcut(event, 'Mod+K')) {
      if (dialog.open) {
        event.preventDefault();
        dismiss();
      } else if (open()) event.preventDefault();
      return;
    }
    if (document.querySelector('dialog[open]') || !(event.metaKey || event.ctrlKey)) return;
    const command = getCommands().find(item => item.shortcut && matchesShortcut(event, item.shortcut));
    if (!command) return;
    event.preventDefault();
    command.run();
  });
  return { open };
}
