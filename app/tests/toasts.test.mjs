import assert from 'node:assert/strict';
import test from 'node:test';
import { nextToast, runToastAction, toastText } from '../src/shared/toast/toastModel.ts';

const queueAdd = (count) => ({ type: 'tracks', operation: 'added', destination: 'queue', count });
const playlistAdd = (playlistId, count) => ({
  type: 'tracks', operation: 'added', destination: 'playlist', playlistId, name: 'Mix', count,
});

test('a successful toast waits for the committed result and formats the actual count', async () => {
  const events = [];
  const { promise, resolve } = Promise.withResolvers();
  const pending = runToastAction((event) => events.push(event), 'queue', () => promise, queueAdd);
  assert.deepEqual(events, []);
  resolve(2);
  assert.equal(await pending, 2);
  assert.equal(toastText(events[0]), '2 songs added to queue');
});

test('a rejected operation emits only an error and still rejects', async () => {
  const events = [];
  const failure = new Error('write failed');
  await assert.rejects(runToastAction((event) => events.push(event), 'playlist', async () => {
    throw failure;
  }, playlistAdd('one', 3)), (error) => error === failure);
  assert.deepEqual(events, [{ type: 'error', action: 'playlist' }]);
});

test('rapid additions merge only for the same destination and playlist identity', () => {
  const first = nextToast(null, playlistAdd('one', 1), 1);
  const merged = nextToast(first, playlistAdd('one', 2), 200);
  assert.equal(toastText(merged.event), '3 songs added to Mix');
  assert.equal(nextToast(merged, playlistAdd('one', 0), 250), merged);
  const otherPlaylist = nextToast(merged, playlistAdd('two', 3), 300);
  assert.notEqual(otherPlaylist, merged);
  assert.equal(otherPlaylist.event.count, 3);
  assert.equal(nextToast(merged, queueAdd(4), 350).event.count, 4);
  assert.equal(nextToast(merged, playlistAdd('one', 1), 1000).event.count, 1);
});

test('errors replace success and expire without replaying a suppressed success', () => {
  const success = nextToast(null, queueAdd(1), 1);
  const error = { type: 'error', action: 'queue' };
  const failure = nextToast(success, error, 100);
  assert.equal(nextToast(failure, queueAdd(1), 101), failure);
  assert.equal(nextToast(failure, error, 102), failure);
  assert.notEqual(nextToast(failure, queueAdd(1), 4200), failure);
  assert.equal(toastText(playlistAdd('one', 0)), 'Already in Mix');
});
