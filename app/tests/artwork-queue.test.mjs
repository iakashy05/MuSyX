import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { createArtworkQueue } from '../src/features/library/artworkQueue.ts';

test('simultaneous rows and a player share one lookup, including later cache hits', async () => {
  const calls = [];
  const queue = createArtworkQueue(async (uri, modified) => {
    calls.push([uri, modified]);
    return 'cover-' + modified;
  });
  const results = [];
  const read = modified => queue.request('song', modified, path => results.push(path));
  read(1);
  read(1);
  await setImmediate();
  read(1);
  read(2);
  await setImmediate();
  assert.deepEqual(results, ['cover-1', 'cover-1', 'cover-1', 'cover-2']);
  assert.deepEqual(calls, [['song', 1], ['song', 2]]);
});

test('a fast scroll through 5,000 rows cancels queued work and discards unmounted results', async () => {
  let calls = 0;
  const queue = createArtworkQueue(async uri => { calls++; return uri; });
  const results = [];
  for (let i = 0; i < 5000; i++) {
    const cancel = queue.request(String(i), 0, path => results.push(path));
    cancel();
  }
  queue.request('visible', 0, path => results.push(path));
  assert.equal(calls, 3);
  await setImmediate();
  assert.equal(calls, 4);
  assert.deepEqual(results, ['visible']);
});

test('background requests wait for foreground and cancelled rows never start', async () => {
  const calls = [];
  const queue = createArtworkQueue(async uri => { calls.push(uri); return uri; });
  queue.pause(true);
  queue.request('gone', 0, () => {})();
  queue.request('needed', 0, () => {});
  await setImmediate();
  assert.deepEqual(calls, []);
  queue.pause(false);
  assert.deepEqual(calls, ['needed']);
});

test('least recently used paths are bounded, stale files are evictable, failures retry', async () => {
  const calls = [];
  const queue = createArtworkQueue(async uri => {
    calls.push(uri);
    if (uri === 'broken') throw Error('missing');
    return uri;
  }, 2);
  const read = uri => new Promise(resolve => queue.request(uri, 0, resolve));
  for (const uri of ['a', 'b', 'a', 'c', 'b']) await read(uri);
  assert.deepEqual(calls, ['a', 'b', 'c', 'b']);
  queue.evict('b', 0);
  await read('b');
  assert.equal(await read('broken'), null);
  assert.equal(await read('broken'), null);
  assert.deepEqual(calls.slice(4), ['b', 'broken', 'broken']);
});

test('clearing artwork prevents old requests from replacing new work for the same song', async () => {
  const first = Promise.withResolvers();
  let calls = 0;
  const queue = createArtworkQueue(async () => ++calls === 1 ? first.promise : 'new');
  const results = [];
  const request = () => queue.request('song', 0, path => results.push(path));
  request();
  queue.clear();
  request();
  first.resolve('stale');
  await setImmediate();
  request();
  assert.deepEqual(results, ['new', 'new']);
  assert.equal(calls, 2);
});

test('Now Playing promotes an existing thumbnail request ahead of offscreen rows', async () => {
  const calls = [];
  const queue = createArtworkQueue(async uri => { calls.push(uri); return uri; });
  queue.pause(true);
  for (const uri of ['a', 'b', 'c', 'd']) queue.request(uri, 0, () => {});
  queue.request('d', 0, () => {}, true);
  queue.pause(false);
  await setImmediate();
  assert.deepEqual(calls, ['d', 'a', 'b', 'c']);
});
