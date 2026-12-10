import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { downloadUpdate, pickUpdate } from '../desktop/updater.js';

const bytes = Buffer.from('installer bytes');
const sha = createHash('sha256').update(bytes).digest('hex');
const release = (version, asset = {}) => ({
  tag_name: `v${version}`,
  assets: [{ name: `NitroBison-${version}-android.apk` }, {
    name: `NitroBison-${version}-windows-x64-setup.exe`,
    browser_download_url: `https://github.com/emiltange/NitroBison/releases/download/v${version}/NitroBison-${version}-windows-x64-setup.exe`,
    digest: `sha256:${sha}`, size: bytes.length, ...asset,
  }],
});

test('pickUpdate offers only a strictly newer, verifiable Windows installer', () => {
  assert.deepEqual(pickUpdate(release('1.6.13'), '1.6.13'), { version: '1.6.13', available: false });
  assert.equal(pickUpdate(release('1.6.9'), '1.6.13').available, false);
  const found = pickUpdate(release('1.6.14'), '1.6.13');
  assert.equal(found.ready, true);
  assert.equal(found.sha256, sha);
  assert.deepEqual(pickUpdate({ tag_name: 'v1.6.14', assets: [] }, '1.6.13'), { version: '1.6.14', available: true, ready: false });
  assert.throws(() => pickUpdate(release('1.6.14', { browser_download_url: 'https://example.com/x.exe' }), '1.6.13'), /verified/);
  assert.throws(() => pickUpdate(release('1.6.14', { digest: undefined }), '1.6.13'), /verified/);
  assert.throws(() => pickUpdate({ tag_name: 'nightly' }, '1.6.13'), /unexpected/);
});

test('downloadUpdate keeps the installer only when size and checksum match', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nitrobison-update-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const update = pickUpdate(release('1.6.14'), '1.6.13');
  const fetchBody = body => async () => new Response(body);
  const progress = [];
  const file = await downloadUpdate(update, dir, { fetch: fetchBody(bytes), onProgress: value => progress.push(value) });
  assert.deepEqual(await readFile(file), bytes);
  assert.equal(progress.at(-1), 1);
  await assert.rejects(downloadUpdate(update, dir, { fetch: fetchBody(Buffer.from('tampered bytes!')) }), /checksum/);
  assert.deepEqual(await readdir(dir), []);
  await assert.rejects(downloadUpdate(update, dir, { fetch: fetchBody(Buffer.concat([bytes, bytes])) }), /larger/);
  assert.deepEqual(await readdir(dir), []);
});
