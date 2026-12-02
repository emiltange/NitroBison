import test from 'node:test';
import assert from 'node:assert/strict';
import { readChecklist, writeChecklist, MAX_ITEM_LENGTH } from '../src/checklist.js';

const memory = (value = null) => ({ value, getItem() { return this.value; }, setItem(_key, next) { this.value = next; } });

test('checklist round-trips items through storage', () => {
  const storage = memory();
  writeChecklist([{ id: 'a', text: 'Buy milk', done: false }, { id: 'b', text: 'Call Ann', done: true }], storage);
  assert.deepEqual(readChecklist(storage), [{ id: 'a', text: 'Buy milk', done: false }, { id: 'b', text: 'Call Ann', done: true }]);
});

test('checklist ignores corrupt or foreign storage values', () => {
  assert.deepEqual(readChecklist(memory()), []);
  assert.deepEqual(readChecklist(memory('not json')), []);
  assert.deepEqual(readChecklist(memory('{"id":"x"}')), []);
  const items = readChecklist(memory(JSON.stringify([null, { id: 1, text: 'x' }, { id: 'ok', text: '  ' }, { id: 'y', text: 'z'.repeat(400), done: 'yes' }])));
  assert.deepEqual(items, [{ id: 'y', text: 'z'.repeat(MAX_ITEM_LENGTH), done: false }]);
});
