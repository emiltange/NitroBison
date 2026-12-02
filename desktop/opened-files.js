// Files Windows hands NitroBison via "Open with" or a default-app double-click.
import { readFile, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

export const OPENABLE = /\.(md|markdown|txt)$/i;
export const MAX_OPENED_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 20;

// argv mixes the executable path and Chromium switches with the file paths; keep only existing Markdown/text files.
export async function readOpenedFiles(argv, cwd = process.cwd()) {
  const files = [];
  for (const arg of argv.slice(1)) {
    if (files.length >= MAX_FILES) break;
    if (typeof arg !== 'string' || arg.startsWith('-') || !OPENABLE.test(arg)) continue;
    const path = resolve(cwd, arg);
    let info;
    try { info = await stat(path); } catch { continue; }
    if (!info.isFile()) continue;
    if (info.size > MAX_OPENED_BYTES) { files.push({ name: basename(path), error: 'is larger than 10 MB, so it was not opened.' }); continue; }
    try { files.push({ name: basename(path), content: await readFile(path, 'utf8') }); }
    catch { files.push({ name: basename(path), error: 'could not be read. Check that it still exists and you have permission.' }); }
  }
  return files;
}
