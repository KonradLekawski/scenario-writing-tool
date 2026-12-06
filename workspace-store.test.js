import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createWorkspaceStore } from './workspace-store.js';

function setup(context, withBackup = false) {
  const root = mkdtempSync(join(tmpdir(), 'scenario-workspace-test-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, 'workspace');
  const backupDirectory = withBackup ? join(root, 'backup') : undefined;
  const store = createWorkspaceStore({ directory, backupDirectory });
  return { store, directory, backupDirectory };
}

function project(id, name) {
  return {
    id,
    name,
    synopsis: 'Treść scenariusza',
    chapters: [{ id: 'chapter', title: 'Port', category: '', status: 'Szkic', body: 'Załoga czeka.' }],
    characters: [
      { id: 'captain', name: 'Kapitan', role: '', bio: '' },
      { id: 'heir', name: 'Następca', role: '', bio: '' },
    ],
    relations: [{ id: 'rel', from: 'captain', to: 'heir', label: 'Dług', note: '' }],
    notes: [{ id: 'note', title: 'Pytanie', body: 'Co zostawić w ukryciu?' }],
    focus: { goal: 'Rozpisać wybór', next: 'Przejrzeć porządek scen' },
  };
}

test('integrates previously exported workspaces without overwriting existing projects', context => {
  const { store } = setup(context);
  const local = project('same-id', 'Zatoka');
  const variant = project('same-id', 'Inny finał');
  const independent = project('another-id', 'Most');
  store.save({ version: 0, projects: [local] });

  const result = store.importProjects({ version: 1, projects: [variant, independent] });
  assert.equal(result.version, 2);
  assert.equal(result.added, 2);
  assert.equal(result.copied, 1);
  assert.equal(result.skipped, 0);
  assert.deepEqual(result.projects[0], local);
  assert.notEqual(result.projects[1].id, local.id);
  assert.deepEqual({ ...result.projects[1], id: local.id }, variant);
  assert.deepEqual(result.projects[2], independent);
  assert.deepEqual(store.load().projects, result.projects);

  const repeated = store.importProjects({ version: 2, projects: [variant, independent] });
  assert.equal(repeated.added, 0);
  assert.equal(repeated.skipped, 2);
  assert.equal(repeated.version, 2);
});

test('rejects stale imports and invalid references without modifying the workspace', context => {
  const { store } = setup(context);
  const local = project('local', 'Wybrzeże');
  const invalid = project('invalid', 'Błędna relacja');
  invalid.relations[0].to = 'missing';
  store.save({ version: 0, projects: [local] });

  assert.throws(() => store.importProjects({ version: 0, projects: [local] }), { status: 409 });
  assert.throws(() => store.importProjects({ version: 1, projects: [local, invalid] }), { status: 400 });
  assert.throws(() => store.importProjects({ version: 1, projects: [local, local] }), { status: 400 });
  assert.deepEqual(store.load(), { version: 1, projects: [local] });
});

test('does not persist fields outside the known import schema', context => {
  const { store } = setup(context);
  const expected = project('incoming', 'Przybysz');
  const incoming = { ...expected, extra: { history: ['unused'] } };
  incoming.chapters = expected.chapters.map(chapter => ({ ...chapter, unexpected: 'unused' }));
  assert.deepEqual(store.importProjects({ version: 0, projects: [incoming] }).projects, [expected]);
});

test('rejects a merged workspace beyond the editable request limit atomically', context => {
  const { store } = setup(context);
  const local = project('local', 'Północ');
  const incoming = project('incoming', 'Południe');
  local.synopsis = 'a'.repeat(2_000_000);
  incoming.synopsis = 'b'.repeat(2_000_000);
  store.save({ version: 0, projects: [local] });

  assert.throws(() => store.importProjects({ version: 1, projects: [incoming] }), { status: 413 });
  assert.deepEqual(store.load(), { version: 1, projects: [local] });
});

test('sync backup failures preserve committed local changes and are retryable', context => {
  const { store, backupDirectory } = setup(context, true);
  const local = project('local', 'Rzeka');
  assert.equal(store.save({ version: 0, projects: [local] }).backup, 'error');
  assert.deepEqual(store.load(), { version: 1, projects: [local] });
  mkdirSync(backupDirectory);

  const target = join(backupDirectory, 'scenariusz-backup.json');
  mkdirSync(target);
  assert.equal(store.writeBackup(store.load()), 'error');
  assert.deepEqual(readdirSync(backupDirectory), ['scenariusz-backup.json']);
  rmSync(target, { recursive: true });

  assert.equal(store.writeBackup(store.load()), 'written');
  assert.deepEqual(JSON.parse(readFileSync(target, 'utf8')), store.load());
  assert.deepEqual(readdirSync(backupDirectory), ['scenariusz-backup.json']);
  const modified = { ...local, name: 'Nowa nazwa' };
  const saved = store.save({ version: 1, projects: [modified] });
  assert.deepEqual(saved, { version: 2, backup: 'written' });
  assert.deepEqual(JSON.parse(readFileSync(target, 'utf8')), store.load());
});

test('rejects a synced directory alias pointing to primary storage', context => {
  const { directory, backupDirectory } = setup(context, true);
  mkdirSync(directory);
  symlinkSync(directory, backupDirectory, 'dir');
  const store = createWorkspaceStore({ directory, backupDirectory });
  assert.equal(store.save({ version: 0, projects: [project('id', 'Projekt')] }).backup, 'error');
  assert.deepEqual(readdirSync(directory), ['workspace.json']);
});
