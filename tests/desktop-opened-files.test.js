import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readOpenedFiles, MAX_OPENED_BYTES } from '../desktop/opened-files.js';

test('opened files keep only existing Markdown and text files from argv', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nitrobison-open-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'Plan.md'), '# Plan');
  await writeFile(path.join(dir, 'notes.txt'), 'plain');
  await writeFile(path.join(dir, 'photo.png'), 'x');
  await mkdir(path.join(dir, 'folder.md'));
  const argv = ['C:\\Program Files\\NitroBison\\NitroBison.exe', '--allow-file-access-from-files', path.join(dir, 'Plan.md'), 'notes.txt', path.join(dir, 'photo.png'), path.join(dir, 'folder.md'), path.join(dir, 'missing.md')];
  assert.deepEqual(await readOpenedFiles(argv, dir), [{ name: 'Plan.md', content: '# Plan' }, { name: 'notes.txt', content: 'plain' }]);
});

test('opened files over the size limit are reported, not read', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nitrobison-open-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, 'huge.md'), Buffer.alloc(MAX_OPENED_BYTES + 1, 97));
  const [file] = await readOpenedFiles(['app', path.join(dir, 'huge.md')], dir);
  assert.equal(file.name, 'huge.md');
  assert.equal(file.content, undefined);
  assert.match(file.error, /larger than 10 MB/);
});
