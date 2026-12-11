import assert from 'node:assert/strict';
import test from 'node:test';
import { parentRoute } from '../src/shell/routes.ts';
import { groupTracksByFolder, resolveTrackIds, trackMatches } from '../src/features/library/librarySelectors.ts';

test('playlist detail returns to playlists and then Home', () => {
  const detail = { screen: 'playlists', selection: { kind: 'folder', id: 'volume/Download' } };
  const browse = parentRoute(detail);
  assert.deepEqual(browse, { screen: 'playlists', selection: null });
  assert.deepEqual(parentRoute(browse), { screen: 'myMusyx' });
  assert.deepEqual(parentRoute({ screen: 'downloads' }), { screen: 'myMusyx' });
  assert.equal(parentRoute({ screen: 'myMusyx' }), null);
});

test('device folders with the same display name remain distinct', () => {
  const first = { id: 'a', folder: 'Music', folderPath: 'external_primary/Music' };
  const second = { id: 'b', folder: 'Music', folderPath: 'sd_card/Music' };
  const groups = groupTracksByFolder([first, second]);
  assert.deepEqual(groups.map(({ id, label, tracks }) => [id, label, tracks.map((track) => track.id)]), [
    ['external_primary/Music', 'Music', ['a']],
    ['sd_card/Music', 'Music', ['b']],
  ]);
});

test('playlist and recent lookups preserve source order and skip unavailable tracks', () => {
  const first = { id: 'a' };
  const second = { id: 'b' };
  const index = new Map([[first.id, first], [second.id, second]]);
  assert.deepEqual(resolveTrackIds(['b', 'removed', 'a', 'b'], index), [second, first, second]);
});

test('only Home matches filenames and folder paths', () => {
  const track = { title: 'Song', artist: 'Artist', album: 'Album', filename: 'file-name.mp3', folderPath: 'Music/Live' };
  assert.equal(trackMatches(track, 'artist'), true);
  assert.equal(trackMatches(track, 'file-name'), false);
  assert.equal(trackMatches(track, 'file-name', true), true);
  assert.equal(trackMatches(track, 'music/live', true), true);
});
