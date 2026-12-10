// One-click Windows updates: find the newer installer on the GitHub release, download it with its
// published SHA-256, and run it silently once the app has quit.
import { createHash } from 'node:crypto';
import { mkdir, open, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

export const RELEASES_API = 'https://api.github.com/repos/emiltange/NitroBison/releases/latest';
const DOWNLOAD_PREFIX = 'https://github.com/emiltange/NitroBison/releases/download/';
const MAX_INSTALLER_BYTES = 500 * 1024 * 1024;
// electron-builder's NSIS switches: keep app data, no UI, start the app when done; the install folder comes from the registry.
export const INSTALL_ARGS = ['--updated', '/S', '--force-run'];

export const newer = (version, current) => version.localeCompare(current, undefined, { numeric: true }) > 0;

// Returns { version } when nothing newer exists, or the verified installer details; ready is false until the .exe is attached.
export function pickUpdate(release, current) {
  const version = String(release?.tag_name ?? '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('GitHub returned an unexpected release.');
  if (!newer(version, current)) return { version, available: false };
  const name = `NitroBison-${version}-windows-x64-setup.exe`;
  const asset = Array.isArray(release.assets) ? release.assets.find(item => item?.name === name) : null;
  if (!asset) return { version, available: true, ready: false };
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(asset.digest ?? '')?.[1];
  if (asset.browser_download_url !== `${DOWNLOAD_PREFIX}v${version}/${name}` || !sha256 || !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_INSTALLER_BYTES) {
    throw new Error('The release installer could not be verified.');
  }
  return { version, available: true, ready: true, name, url: asset.browser_download_url, size: asset.size, sha256 };
}

// Streams to a .part file, then renames only after the size and hash match.
export async function downloadUpdate(update, directory, { fetch, onProgress = () => {}, signal } = {}) {
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const target = join(directory, update.name);
  const partial = `${target}.part`;
  const response = await fetch(update.url, { signal });
  if (!response.ok || !response.body) throw new Error(`GitHub answered ${response.status}.`);
  const hash = createHash('sha256');
  const file = await open(partial, 'w');
  let received = 0;
  try {
    try {
      for await (const chunk of response.body) {
        received += chunk.length;
        if (received > update.size) throw new Error('The download is larger than the release says.');
        hash.update(chunk);
        await file.write(chunk);
        onProgress(received / update.size);
      }
    } finally { await file.close(); }
    if (received !== update.size || hash.digest('hex') !== update.sha256) throw new Error('The download did not match the release checksum.');
    await rename(partial, target);
    return target;
  } catch (error) {
    await rm(partial, { force: true });
    throw error;
  }
}
