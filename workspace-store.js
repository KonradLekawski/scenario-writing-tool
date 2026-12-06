import { randomUUID } from 'node:crypto';
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';

export const workspaceLimit = 4_000_000;

const projectFields = ['id', 'name', 'synopsis'];
const collections = {
  chapters: ['id', 'title', 'category', 'status', 'body'],
  characters: ['id', 'name', 'role', 'bio'],
  relations: ['id', 'from', 'to', 'label', 'note'],
  notes: ['id', 'title', 'body'],
};

export function workspaceError(status, message) {
  return Object.assign(new Error(message), { status });
}

function hasFields(item, fields) {
  return item && typeof item === 'object' && !Array.isArray(item) &&
    fields.every(field => Object.hasOwn(item, field) && typeof item[field] === 'string');
}

function validCollection(items, fields) {
  const ids = new Set();
  return Array.isArray(items) && items.every(item => {
    if (!hasFields(item, fields) || !item.id.trim() || ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
}

function validProjects(projects) {
  return validCollection(projects, projectFields) && projects.every(project => {
    if (project.focus !== undefined &&
        (!hasFields(project.focus, ['goal', 'next']) || project.focus.goal.length > 240 || project.focus.next.length > 240)) {
      return false;
    }
    if (!Object.entries(collections).every(([key, fields]) => validCollection(project[key], fields))) return false;
    const people = new Set(project.characters.map(character => character.id));
    return project.relations.every(link => link.from !== link.to && people.has(link.from) && people.has(link.to));
  });
}

function selectFields(item, fields) {
  return Object.fromEntries(fields.map(field => [field, item[field]]));
}

function canonicalProject(project) {
  const result = selectFields(project, projectFields);
  for (const [key, fields] of Object.entries(collections)) {
    result[key] = project[key].map(item => selectFields(item, fields));
  }
  if (project.focus) result.focus = selectFields(project.focus, ['goal', 'next']);
  return result;
}

function comparableContent(canonical) {
  const { id, ...content } = canonical;
  return JSON.stringify(content);
}

function resolvedDirectory(path) {
  try {
    return realpathSync(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return resolve(path);
  }
}

function readWorkspace(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { version: 0, projects: [] };
  }
}

function writeAtomically(target, contents) {
  const temporary = join(dirname(target), '.scenariusz-' + randomUUID() + '.tmp');
  let descriptor = openSync(temporary, 'wx', 0o600);
  try {
    writeFileSync(descriptor, contents, 'utf8');
    fsyncSync(descriptor);
    closeSync(descriptor);
    descriptor = undefined;
    renameSync(temporary, target);
  } catch (error) {
    if (descriptor !== undefined) {
      try { closeSync(descriptor); } catch { /* Preserve the original storage error. */ }
    }
    try { unlinkSync(temporary); } catch { /* Preserve the original storage error. */ }
    throw error;
  }
}

export function createWorkspaceStore({ directory, backupDirectory }) {
  const path = join(directory, 'workspace.json');
  let backup = backupDirectory ? 'pending' : 'off';

  function load() {
    return readWorkspace(path);
  }

  function writeBackup(workspace) {
    if (!backupDirectory) return backup;
    try {
      // Require an existing destination so an unmounted cloud volume cannot become a local stand-in.
      if (!isAbsolute(backupDirectory) || realpathSync(backupDirectory) === resolvedDirectory(directory)) {
        throw new Error('Invalid backup directory');
      }
      writeAtomically(join(backupDirectory, 'scenariusz-backup.json'), JSON.stringify(workspace, null, 2));
      backup = 'written';
    } catch {
      backup = 'error';
    }
    return backup;
  }

  function checkRequest(request) {
    if (!request || !Number.isSafeInteger(request.version) || request.version < 0 ||
        !validProjects(request.projects)) {
      throw workspaceError(400, 'Nieprawidłowa struktura scenariusza.');
    }
    const current = load();
    if (current.version !== request.version) {
      throw workspaceError(409, 'Inna karta zapisała zmiany. Pobierz kopię tej wersji przed odświeżeniem.');
    }
    return current;
  }

  function commit(current, projects) {
    const workspace = { version: current.version + 1, projects };
    if (Buffer.byteLength(JSON.stringify(workspace), 'utf8') > workspaceLimit) {
      throw workspaceError(413, 'Połączony obszar roboczy przekracza 4 MB.');
    }
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    writeAtomically(path, JSON.stringify(workspace, null, 2));
    return { ...workspace, backup: writeBackup(workspace) };
  }

  function importProjects(request) {
    const current = checkRequest(request);
    const projects = [...current.projects];
    const ids = new Set(projects.map(project => project.id));
    const reserved = new Set([...ids, ...request.projects.map(project => project.id)]);
    const contents = new Set(projects.map(project => comparableContent(canonicalProject(project))));
    let added = 0;
    let skipped = 0;
    let copied = 0;
    for (const raw of request.projects) {
      const project = canonicalProject(raw);
      const content = comparableContent(project);
      if (ids.has(project.id)) {
        if (contents.has(content)) {
          skipped++;
          continue;
        }
        let newId;
        do newId = randomUUID(); while (reserved.has(newId));
        project.id = newId;
        reserved.add(newId);
        copied++;
      }
      projects.push(project);
      ids.add(project.id);
      contents.add(content);
      added++;
    }
    const merged = added ? commit(current, projects) : { ...current, backup };
    return { ...merged, added, skipped, copied };
  }

  return {
    load,
    get backup() { return backup; },
    writeBackup,
    save: request => {
      const { version, backup } = commit(checkRequest(request), request.projects);
      return { version, backup };
    },
    importProjects,
  };
}
