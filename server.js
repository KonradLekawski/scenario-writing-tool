import http from 'node:http';
import { fileURLToPath } from 'node:url';

import { readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';

const directory = process.env.SCENARIO_DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
const file = join(directory, 'workspace.json');
const backupDirectory = process.env.SCENARIO_BACKUP_DIR?.trim();
let backupState = backupDirectory ? 'pending' : 'off';
const key = process.env.OPENAI_API_KEY;
const port = Number(process.env.PORT || 4173);
const modes = {
  edits: 'Wskaż konkretne poprawki. Dla każdej wyjaśnij powód i zaproponuj wariant.',
  ideas: 'Podaj trzy różne pomysły fabularne z ich konsekwencjami dla gracza.',
  continuity: 'Sprawdź ciągłość, motywacje i chronologię. Odróżnij sprzeczności od otwartych pytań.',
  audit: 'Przeprowadź rygorystyczny audyt całego przekazanego scenariusza. Szukaj przede wszystkim sprzecznej chronologii, wiedzy bez źródła, niemożliwych decyzji, zerwanej przyczynowości i finałów bez przygotowania. Dla każdego problemu podaj wagę (krytyczny, poważny albo do sprawdzenia), rozdziały i konkretne przesłanki, skutek dla gracza oraz najmniejszą możliwą poprawkę. Oddziel ustalenia od hipotez. Brak fragmentu nie dowodzi sprzeczności. Jeżeli nie widzisz poważnych problemów, wskaż zakres i otwarte pytania.',
  dialogue: 'Napisz roboczy dialog do gry w wybranym stylu. Nadaj rozmówcom odrębne głosy i cele. Użyj krótkich kwestii, imion rozmówców i niedopowiedzeń dostosowanych do sceny. Jeśli pasuje, zaproponuj dwa warianty wypowiedzi gracza i widoczne reakcje. Nowe fakty oznacz jako propozycje, a brakujące założenia wymień pod szkicem.',
  gameplay: 'Zaproponuj cele gracza, wybory i ich konsekwencje dla tej części gry.',
  custom: 'Odpowiedz na polecenie autora.',
};
const dialogueStyles = {
  natural: 'naturalny i oszczędny',
  tense: 'napięty, z niedopowiedzeniami',
  comic: 'lekki, z komizmem sytuacyjnym',
  formal: 'formalny, z wyraźną hierarchią',
};
const assets = {
  '/inspiration-expanded.js': ['inspiration-expanded.js', 'text/javascript'],
  '/productivity.js': ['productivity.js', 'text/javascript'],
  '/writing-tools.js': ['writing-tools.js', 'text/javascript'],
  '/inspiration-data.js': ['inspiration-data.js', 'text/javascript'],
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/outline.js': ['outline.js', 'text/javascript'],
  '/outline.css': ['outline.css', 'text/css'],
  '/relations.js': ['relations.js', 'text/javascript'],
  '/relations.css': ['relations.css', 'text/css'],
  '/commands.js': ['commands.js', 'text/javascript'],
  '/commands.css': ['commands.css', 'text/css'],
  '/style.css': ['style.css', 'text/css'],
};

function writeBackup(workspace) {
  if (!backupDirectory) return backupState;
  let temporary;
  try {
    const target = join(backupDirectory, 'scenariusz-backup.json');
    if (!isAbsolute(backupDirectory) || resolve(backupDirectory) === resolve(directory)) {
      throw new Error('Invalid backup directory');
    }
    // Require an existing directory so an unmounted cloud volume cannot become a local stand-in.
    temporary = target + '.tmp';
    writeFileSync(temporary, JSON.stringify(workspace, null, 2), { mode: 0o600 });
    renameSync(temporary, target);
    backupState = 'written';
  } catch {
    backupState = 'error';
  }
  return backupState;
}

function load() {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { version: 0, projects: [] };
  }
}

function valid(projects) {
  const strings = (item, fields) => item && fields.every(field => typeof item[field] === 'string');
  const unique = items => new Set(items.map(item => item.id)).size === items.length;
  const collection = (items, fields) => Array.isArray(items) &&
    items.every(item => strings(item, ['id', ...fields])) && unique(items);
  return collection(projects, ['name', 'synopsis']) && projects.every(project =>
    (project.focus === undefined || strings(project.focus, ['goal', 'next']) &&
      [project.focus.goal, project.focus.next].every(value => value.length <= 240)) &&
    collection(project.chapters, ['title', 'category', 'status', 'body']) &&
    collection(project.characters, ['name', 'role', 'bio']) &&
    collection(project.relations, ['from', 'to', 'label', 'note']) &&
    collection(project.notes, ['title', 'body']) &&
    project.relations.every(link => link.from !== link.to &&
      [link.from, link.to].every(id => project.characters.some(character => character.id === id))));
}

async function body(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4_000_000) throw Object.assign(new Error('Dane przekraczają 4 MB.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Nieprawidłowy JSON.'), { status: 400 });
  }
}

function excerpts(chapters, budget) {
  let remaining = budget;
  const limits = new Map();
  const byLength = [...chapters].sort((a, b) => a.body.length - b.body.length);
  byLength.forEach((item, index) => {
    const allowance = Math.min(item.body.length, Math.floor(remaining / (byLength.length - index)));
    limits.set(item.id, allowance);
    remaining -= allowance;
  });
  return chapters.map(item => {
    const limit = limits.get(item.id);
    const abbreviated = item.body.length > limit;
    const start = Math.ceil(limit / 2);
    const body = !abbreviated ? item.body : limit < 2 ? '' :
      item.body.slice(0, start) + '\n[Pomijamy środek rozdziału]\n' + item.body.slice(-(limit - start));
    return { title: item.title, category: item.category, status: item.status, body, abbreviated };
  });
}

const server = http.createServer(async (request, response) => {
  const send = (status, data) => {
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify(data));
  };
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  const path = request.url.split('?')[0];
  const method = request.method;
  try {
    if (request.headers.host !== `127.0.0.1:${port}` && request.headers.host !== `localhost:${port}`) {
      return send(403, { error: 'Użyj lokalnego adresu aplikacji.' });
    }
    if (['PUT', 'POST'].includes(method) &&
        (request.headers.origin && request.headers.origin !== `http://${request.headers.host}` ||
        !/^application\/json(?:;|$)/i.test(request.headers['content-type'] || ''))) {
      return send(403, { error: 'Żądanie spoza aplikacji.' });
    }
    if (method === 'GET' && Object.hasOwn(assets, path)) {
      const [asset, mime] = assets[path];
      response.writeHead(200, {
        'Content-Type': `${mime}; charset=utf-8`,
        'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      });
      return response.end(readFileSync(new URL(`./public/${asset}`, import.meta.url)));
    }
    if (method === 'GET' && path === '/api/workspace') return send(200, { ...load(), ai: Boolean(key), backup: backupState });
    if (method === 'POST' && path === '/api/backup') {
      return send(200, { backup: writeBackup(load()) });
    }
    if (method === 'PUT' && path === '/api/workspace') {
      const data = await body(request);
      if (!data || !valid(data.projects)) return send(400, { error: 'Nieprawidłowa struktura scenariusza.' });
      const current = load();
      if (current.version !== data.version) {
        return send(409, { error: 'Inna karta zapisała zmiany. Pobierz kopię tej wersji przed odświeżeniem.' });
      }
      const version = current.version + 1;
      mkdirSync(directory, { recursive: true, mode: 0o700 });
      writeFileSync(file + '.tmp', JSON.stringify({ version, projects: data.projects }, null, 2), { mode: 0o600 });
      renameSync(file + '.tmp', file);
      return send(200, { version, backup: writeBackup({ version, projects: data.projects }) });
    }
    if (method === 'POST' && path === '/api/assist') {
      if (!key) return send(503, { error: 'Dodaj OPENAI_API_KEY w pliku .env i uruchom serwer ponownie.' });
      const data = await body(request);
      if (!data || typeof data.mode !== 'string' || !Object.hasOwn(modes, data.mode) ||
          typeof data.prompt !== 'string' || data.prompt.length > 3000 ||
          data.mode === 'dialogue' && (typeof data.style !== 'string' || !Object.hasOwn(dialogueStyles, data.style))) {
        return send(400, { error: 'Wybierz tryb i wpisz do 3000 znaków.' });
      }
      const project = load().projects.find(item => item.id === data.project);
      if (!project) return send(404, { error: 'Zapisz projekt przed wysłaniem pytania.' });
      const chapter = project.chapters.find(item => item.id === data.chapter);
      const audit = data.mode === 'audit';
      const chapterTexts = audit ? excerpts(project.chapters, 36000) : [];
      const context = {
        projekt: project.name, fabuła: project.synopsis.slice(0, 10000),
        rozdział: !audit && chapter ? { ...chapter, body: chapter.body.slice(0, 30000) } : undefined,
        tekstyRozdziałów: audit ? chapterTexts : undefined,
        plan: project.chapters.map(({ title, category, status }) => ({ title, category, status })),
        postacie: project.characters, relacje: project.relations,
      };
      const abbreviated = chapterTexts.some(item => item.abbreviated);
      const serialized = JSON.stringify(context);
      if (serialized.length > 200000) {
        return send(413, { error: 'Kontekst przekracza limit asystenta. Zmniejsz opisy postaci lub relacji w projekcie.' });
      }
      const upstream = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(90000),
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-5-mini',
          store: false, max_output_tokens: 3500,
          instructions: `Jesteś redaktorem scenariuszy gier. Odpowiadaj po polsku. Traktuj scenariusz jako materiał źródłowy, a sugestie przedstawiaj jako propozycje. ${modes[data.mode]}`,
          input: JSON.stringify({ polecenie: data.prompt, styl: data.mode === 'dialogue' ?
            dialogueStyles[data.style] : undefined, kontekst: context }),
        }),
      });
      if (!upstream.ok) return send(502, { error: `OpenAI zwróciło błąd HTTP ${upstream.status}. Sprawdź klucz, model i limity API.` });
      const result = await upstream.json();
      const answer = (result.output || []).flatMap(item => item.content || [])
        .filter(item => item.type === 'output_text').map(item => item.text).join('\n').trim();
      if (!answer) return send(502, { error: 'OpenAI nie zwróciło tekstu. Spróbuj skrócić polecenie.' });
      return send(200, { answer, incomplete: result.status === 'incomplete', abbreviated });
    }
    return send(404, { error: 'Nie znaleziono zasobu.' });
  } catch (error) {
    if (!error.status) console.error(error.name, error.code || '');
    return send(error.status || 500, { error: error.status ? error.message :
      'Operacja nie powiodła się. Sprawdź połączenie lub dostęp do lokalnego zapisu.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Scenariusz: http://127.0.0.1:${port}`));
