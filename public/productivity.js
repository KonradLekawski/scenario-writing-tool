const KEY = 'scenario-productivity-v1';
const DAY = 86_400_000;
const ACTIVE_GAP = 45_000;
const SESSION_GAP = 15 * 60_000;
const fields = ['ms', 'focusMs', 'sessions', 'added', 'removed', 'switches', 'ideas', 'inspiration', 'dialogue', 'audit'];
const words = text => (text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu) || []).length;

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { enabled: false, projects: {} };
  } catch {
    return { enabled: false, projects: {} };
  }
}

function dayKey(now) {
  const local = new Date(now);
  return [local.getFullYear(), local.getMonth() + 1, local.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

function dateCutoff(now) {
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 29);
  return dayKey(cutoff.getTime());
}

const empty = () => Object.fromEntries(fields.map(key => [key, 0]));

function aggregates(days, cutoff, before = '') {
  const total = empty();
  for (const [date, counts] of Object.entries(days || {})) {
    if (date < cutoff || before && date >= before) continue;
    for (const key of fields) total[key] += counts[key] || 0;
  }
  return total;
}

function manuscriptFindings(chapters) {
  const withMarkers = chapters.find(item => /\[(?:TODO|FIXME|do uzupełnienia|dopisać)\]|\b(?:TODO|FIXME)\b/iu.test(item.body));
  const paragraphs = new Map();
  let duplicate;
  for (const chapter of chapters) {
    for (const raw of chapter.body.split(/\n\s*\n/u)) {
      const paragraph = raw.trim().replace(/\s+/gu, ' ').toLocaleLowerCase('pl');
      if (paragraph.length < 120) continue;
      const previous = paragraphs.get(paragraph);
      if (previous && previous.id !== chapter.id) {
        duplicate ??= [previous, chapter];
      } else {
        paragraphs.set(paragraph, chapter);
      }
    }
  }
  const findings = [];
  if (withMarkers) findings.push(`W rozdziale „${withMarkers.title || 'Bez tytułu'}” jest znacznik TODO lub podobny. Rozwiąż go przed kolejną redakcją.`);
  if (duplicate) {
    const [first, second] = duplicate.map(chapter => chapter.title || 'Bez tytułu');
    findings.push(`Rozdziały „${first}” i „${second}” zawierają ten sam dłuższy akapit. Sprawdź, czy powtórzenie jest celowe i czy w obu miejscach gracz ma tę samą wiedzę.`);
  }
  return findings;
}

function suggestions(project, total, enabled) {
  const chapters = project.chapters;
  const notes = manuscriptFindings(chapters);
  const emptyChapter = chapters.find(item => !item.body.trim());
  const draft = chapters.find(item => item.body.trim() && item.status === 'Do redakcji');
  if (!project.synopsis.trim()) notes.push('Zapisz w zarysie cel bohatera, stawkę i decyzję końcową. To da Ci punkt odniesienia do redakcji rozdziałów.');
  if (emptyChapter) notes.push(`Zacznij od „${emptyChapter.title || 'Bez tytułu'}”. Zapisz, czego postać chce na początku sceny i co zmieni się po decyzji gracza.`);
  if (draft) notes.push(`Weź na warsztat „${draft.title || 'Bez tytułu'}”. Sprawdź najpierw, czy decyzja głównej postaci wynika z tego, czego gracz zdążył się dowiedzieć.`);
  if (project.characters.length >= 2 && !project.relations.length) notes.push('Projekt ma kilka postaci bez opisanych relacji. Wybierz parę i zapisz, czego każda chce od drugiej i co się stanie, gdy odmówi.');
  if (enabled && total.sessions >= 3 && total.switches >= total.sessions * 3) notes.push('W ostatnich sesjach często przechodziłeś między sekcjami tuż po edycji. Spróbuj rozpisać jedną scenę w trybie skupienia, a relacje uzupełnij po jej zakończeniu.');
  if (enabled && total.inspiration >= 5 && total.inspiration >= total.sessions * 2) notes.push('Często sięgasz po bibliotekę. Wypróbuj regułę: jedna karta, jedna decyzja dla sceny i powrót do edytora.');
  if (chapters.filter(item => item.body.trim()).length >= 2 && !total.audit) notes.push('Masz co najmniej dwa rozdziały z treścią. Porównaj stan wiedzy gracza i konsekwencje wyborów między rozdziałami lub uruchom audyt fabuły.');
  if (!notes.length) notes.push('Przed kolejną sesją wybierz jeden rezultat, który będzie można sprawdzić w scenie, np. „gracz rozumie koszt odmowy”.');
  return notes;
}

export function setupProductivity(getContext) {
  const state = load();
  const panel = document.getElementById('productivity');
  const enabled = document.getElementById('productivity-enabled');
  const metrics = document.getElementById('productivity-metrics');
  const insights = document.getElementById('productivity-insights');
  const clear = document.getElementById('productivity-clear');
  const baseline = new WeakMap();
  const activity = new Map();
  let saveError = false;

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      saveError = false;
    } catch {
      saveError = true;
    }
  }

  function record(type, change = 0) {
    const { project, focusing } = getContext();
    if (!state.enabled || !project || document.visibilityState !== 'visible') return;
    const projectId = project.id;
    const now = Date.now();
    const date = dayKey(now);
    const previous = activity.get(projectId);
    if (type === 'switch' && (!previous?.lastEdit || now - previous.lastEdit > ACTIVE_GAP)) return;
    const expires = dayKey(now - 90 * DAY);
    const days = state.projects[projectId] ??= {};
    for (const key of Object.keys(days)) if (key < expires) delete days[key];
    const counts = days[date] ??= empty();
    const session = previous && now - previous.lastAction < SESSION_GAP ? previous : { lastEdit: null };
    if (session !== previous) counts.sessions++;
    if (type === 'edit') {
      if (session.lastEdit && session.focus === focusing && now - session.lastEdit <= ACTIVE_GAP) {
        counts.ms += now - session.lastEdit;
        if (focusing) counts.focusMs += now - session.lastEdit;
      }
      session.lastEdit = now;
      session.focus = focusing;
      counts.added += Math.max(change, 0);
      counts.removed += Math.max(-change, 0);
    } else {
      counts[type]++;
      // Time spent browsing or running tools is not manuscript editing time.
      session.lastEdit = null;
    }
    session.lastAction = now;
    activity.set(projectId, session);
    persist();
  }

  const editor = document.getElementById('editor');
  editor.addEventListener('focusin', event => {
    if (state.enabled && event.target.matches('.manuscript')) baseline.set(event.target, words(event.target.value));
  });
  editor.addEventListener('input', event => {
    if (!state.enabled || !event.target.matches('.manuscript')) return;
    const value = words(event.target.value);
    const before = baseline.get(event.target) ?? value;
    baseline.set(event.target, value);
    record('edit', value - before);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      for (const item of activity.values()) item.lastEdit = null;
    }
  });

  function render() {
    const { project } = getContext();
    const cutoff = dateCutoff(Date.now());
    const history = state.projects[project.id];
    const total = aggregates(history, cutoff);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 6);
    const lastWeek = dayKey(weekStart.getTime());
    weekStart.setDate(weekStart.getDate() - 7);
    const currentWeek = aggregates(history, lastWeek);
    const previousWeek = aggregates(history, dayKey(weekStart.getTime()), lastWeek);
    const days = Object.entries(state.projects[project.id] || {})
      .filter(([date, counts]) => date >= cutoff && counts.sessions > 0).length;
    const minutes = value => value > 0 && value < 60_000 ? '<1 min' : Math.floor(value / 60_000) + ' min';
    const rows = [
      ['Aktywny czas edycji (szacunek)', minutes(total.ms)],
      ['Edycja w skupieniu', minutes(total.focusMs)],
      ['Sesje / dni z rozpoczętą sesją', `${total.sessions} / ${days}`],
      ['Przyrost / ubytek słów podczas edycji', `+${total.added} / −${total.removed}`],
      ['Przejścia z edytora bezpośrednio po pisaniu', total.switches],
      ['Biblioteka otwarta / pomysły odłożone', `${total.inspiration} / ${total.ideas}`],
      ['Szkice dialogów / ukończone audyty', `${total.dialogue} / ${total.audit}`],
      ['Edycja, ostatnie / poprzednie 7 dni', `${minutes(currentWeek.ms)} / ${minutes(previousWeek.ms)}`],
    ];
    enabled.checked = state.enabled;
    metrics.replaceChildren(...(state.enabled ? rows.flatMap(([label, value]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      return [dt, dd];
    }) : []));
    clear.disabled = !state.projects[project.id];
    const next = suggestions(project, total, state.enabled);
    if (saveError) next.unshift('Przeglądarka nie zapisała historii pomiaru.');
    insights.replaceChildren(...next.map(message => {
      const li = document.createElement('li');
      li.textContent = message;
      return li;
    }));
  }

  enabled.addEventListener('change', () => {
    state.enabled = enabled.checked;
    activity.clear();
    persist();
    render();
  });
  clear.addEventListener('click', () => {
    const { project } = getContext();
    if (!confirm('Usunąć historię pomiaru bieżącego projektu z tej przeglądarki?')) return;
    delete state.projects[project.id];
    activity.delete(project.id);
    persist();
    render();
  });
  document.getElementById('productivity-close').addEventListener('click', () => panel.close());

  return {
    record,
    interrupt: () => {
      const item = activity.get(getContext().project?.id);
      if (item) item.lastEdit = null;
    },
    open: () => {
      if (!getContext().project || document.querySelector('dialog[open]')) return;
      render();
      panel.showModal();
    },
  };
}
