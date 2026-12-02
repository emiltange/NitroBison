// A personal checklist kept on this device, outside every workspace, backup and sync.
const KEY = 'nitrobison-checklist';
export const MAX_ITEM_LENGTH = 300;

export function readChecklist(storage = globalThis.localStorage) {
  try {
    const items = JSON.parse(storage.getItem(KEY) || '[]');
    if (!Array.isArray(items)) return [];
    return items
      .filter(item => item && typeof item.id === 'string' && typeof item.text === 'string' && item.text.trim())
      .map(item => ({ id: item.id, text: item.text.slice(0, MAX_ITEM_LENGTH), done: item.done === true }));
  } catch { return []; }
}

export function writeChecklist(items, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(items));
}
