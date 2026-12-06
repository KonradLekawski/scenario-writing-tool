import http from 'node:http';
import { fileURLToPath } from 'node:url';

import { readFileSync } from 'node:fs';
import { dialogueBrief, dialogueFormat, parseDialogue } from './dialogue-draft.js';
import { createWorkspaceStore, workspaceError, workspaceLimit } from './workspace-store.js';
import { auditStory } from './story-audit.js';

const directory = process.env.SCENARIO_DATA_DIR || fileURLToPath(new URL('./data/', import.meta.url));
const workspace = createWorkspaceStore({ directory, backupDirectory: process.env.SCENARIO_BACKUP_DIR?.trim() });
const key = process.env.OPENAI_API_KEY;
const port = Number(process.env.PORT || 4173);
const modes = {
  edits: 'Wskaż konkretne poprawki. Dla każdej wyjaśnij powód i zaproponuj wariant.',
  ideas: 'Podaj trzy różne pomysły fabularne z ich konsekwencjami dla gracza.',
  continuity: 'Sprawdź ciągłość, motywacje i chronologię. Odróżnij sprzeczności od otwartych pytań.',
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
  '/inspiration-studies.js': ['inspiration-studies.js', 'text/javascript'],
  '/dialogue.js': ['dialogue.js', 'text/javascript'],
  '/dialogue.css': ['dialogue.css', 'text/css'],
  '/audit-report.js': ['audit-report.js', 'text/javascript'],
  '/audit-report.css': ['audit-report.css', 'text/css'],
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

async function body(request) {
  if (Number(request.headers['content-length']) > workspaceLimit) {
    request.resume();
    throw workspaceError(413, 'Dane przekraczają 4 MB.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > workspaceLimit) {
      request.resume();
      throw workspaceError(413, 'Dane przekraczają 4 MB.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw workspaceError(400, 'Nieprawidłowy JSON.');
  }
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
    if (method === 'GET' && path === '/api/workspace') {
      return send(200, { ...workspace.load(), ai: Boolean(key), backup: workspace.backup });
    }
    if (method === 'POST' && path === '/api/backup') {
      return send(200, { backup: workspace.writeBackup(workspace.load()) });
    }
    if (method === 'PUT' && path === '/api/workspace') {
      return send(200, workspace.save(await body(request)));
    }
    if (method === 'POST' && path === '/api/workspace/import') {
      return send(200, workspace.importProjects(await body(request)));
    }
    if (method === 'POST' && path === '/api/assist') {
      const data = await body(request);
      if (data?.mode === 'audit') {
        if (typeof data.prompt !== 'string' || data.prompt.length > 3000) {
          return send(400, { error: 'Wpisz do 3000 znaków.' });
        }
        const project = workspace.load().projects.find(item => item.id === data.project);
        if (!project) return send(404, { error: 'Zapisz projekt przed uruchomieniem audytu.' });
        return send(200, await auditStory({
          project, prompt: data.prompt, key: data.auditSource === 'local' ? undefined : key,
          model: process.env.OPENAI_MODEL || 'gpt-5-mini',
        }));
      }
      if (!key) return send(503, { error: 'Dodaj OPENAI_API_KEY w pliku .env i uruchom serwer ponownie.' });
      if (!data || typeof data.mode !== 'string' || !Object.hasOwn(modes, data.mode) ||
          typeof data.prompt !== 'string' || data.prompt.length > 3000 ||
          data.mode === 'dialogue' && (typeof data.style !== 'string' || !Object.hasOwn(dialogueStyles, data.style))) {
        return send(400, { error: 'Wybierz tryb i wpisz do 3000 znaków.' });
      }
      const project = workspace.load().projects.find(item => item.id === data.project);
      if (!project) return send(404, { error: 'Zapisz projekt przed wysłaniem pytania.' });
      const isDialogue = data.mode === 'dialogue';
      const brief = isDialogue ? dialogueBrief(data.dialogue, project.characters) : undefined;
      if (isDialogue && !brief) return send(400, { error: 'Uprość brief dialogu lub ponownie wybierz postacie.' });
      const chapter = project.chapters.find(item => item.id === data.chapter);
      const context = {
        projekt: project.name, fabuła: project.synopsis.slice(0, 10000),
        rozdział: chapter ? { ...chapter, body: chapter.body.slice(0, 30000) } : undefined,
        plan: project.chapters.map(({ title, category, status }) => ({ title, category, status })),
        postacie: project.characters, relacje: project.relations,
      };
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
          store: false, max_output_tokens: isDialogue ? 5000 : 3500,
          text: isDialogue ? dialogueFormat : undefined,
          instructions: `Jesteś redaktorem scenariuszy gier. Odpowiadaj po polsku. Traktuj scenariusz jako materiał źródłowy, a sugestie przedstawiaj jako propozycje. ${modes[data.mode]}${isDialogue ?
            ' Zadbaj, by każda opcja gracza miała odpowiedź rozmówcy i obserwowalny skutek. Gdy wskazano obsadę, używaj imion podanych rozmówców. Użyj krótkich założeń, by oddzielić dopowiedzenia od faktów.' : ''}`,
          input: JSON.stringify({ polecenie: data.prompt, styl: isDialogue ? dialogueStyles[data.style] : undefined,
            brief, kontekst: context }),
        }),
      });
      if (!upstream.ok) return send(502, { error: `OpenAI zwróciło błąd HTTP ${upstream.status}. Sprawdź klucz, model i limity API.` });
      const result = await upstream.json();
      const answer = (result.output || []).flatMap(item => item.content || [])
        .filter(item => item.type === 'output_text').map(item => item.text).join('\n').trim();
      if (!answer) return send(502, { error: 'OpenAI nie zwróciło tekstu. Spróbuj skrócić polecenie.' });
      if (isDialogue) {
        const parsed = parseDialogue(answer);
        if (!parsed) return send(502, { error: 'Szkic dialogu jest niepełny. Spróbuj wybrać krótszą scenę.' });
        return send(200, { answer: parsed.answer, dialogue: parsed.draft, incomplete: result.status === 'incomplete' });
      }
      return send(200, { answer, incomplete: result.status === 'incomplete', abbreviated: false });
    }
    return send(404, { error: 'Nie znaleziono zasobu.' });
  } catch (error) {
    if (!error.status) console.error(error.name, error.code || '');
    return send(error.status || 500, { error: error.status ? error.message :
      'Operacja nie powiodła się. Sprawdź połączenie lub dostęp do lokalnego zapisu.' });
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Scenariusz: http://127.0.0.1:${port}`));
