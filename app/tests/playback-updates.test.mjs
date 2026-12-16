import assert from 'node:assert/strict';
import test from 'node:test';
import { coalesceReads } from '../src/features/playback/playbackUpdates.ts';

test('a burst of playback changes during a read triggers one final read with the latest track', async () => {
  const gate = Promise.withResolvers();
  const reads = [];
  let current = 0;
  const update = coalesceReads(async () => {
    reads.push(current);
    await gate.promise;
  });
  const first = update();
  for (let i = 1; i <= 100; i++) {
    current = i;
    assert.equal(update(), first);
  }
  assert.deepEqual(reads, [0]);
  gate.resolve();
  await first;
  assert.deepEqual(reads, [0, 100]);
  current++;
  await update();
  assert.deepEqual(reads, [0, 100, 101]);
});

test('a failed player read does not block later events', async () => {
  let attempts = 0;
  const update = coalesceReads(async () => {
    if (++attempts === 1) throw Error('disconnected');
  });
  await assert.rejects(update(), /disconnected/);
  await update();
  assert.equal(attempts, 2);
});
