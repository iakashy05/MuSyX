import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePlaylistSongs } from '../src/features/collections/playlistSongs.ts';
import { sortPlaylistRows } from '../src/features/collections/playlistSort.ts';
import { trackRows } from '../src/features/library/trackRows.ts';
import { visibleQueue } from '../src/features/playback/queueView.ts';

test('saving a reordered queue starts at the current occurrence and keeps repeats', () => {
  const song = { id: 'song' };
  const next = { id: 'next' };
  const entries = [
    { id: 'played', track: song },
    { id: 'current', track: song },
    { id: 'next', track: next },
    { id: 'repeat', track: song },
  ];
  const saved = visibleQueue(entries, 1).map(({ track }) => track.id);
  assert.deepEqual(saved, ['song', 'next', 'song']);
  assert.deepEqual(visibleQueue(entries, -1), entries);
  assert.deepEqual(visibleQueue([], -1), []);
});

test('saved repeats keep separate row keys and original positions after unavailable songs are skipped', () => {
  const song = { id: 'song' };
  const next = { id: 'next' };
  const songs = resolvePlaylistSongs(['song', 'unavailable', 'next', 'song'], new Map([
    [song.id, song], [next.id, next],
  ]));
  assert.deepEqual(songs.map(({ position }) => position), [0, 2, 3]);
  const rows = trackRows(songs.map(({ track }) => track));
  assert.deepEqual(rows.map(({ track }) => track), [song, next, song]);
  assert.equal(new Set(rows.map(({ key }) => key)).size, 3);
});

test('device folders and playlists stay pinned above unpinned rows in either sort direction', () => {
  const rows = [
    { kind: 'folder', name: 'Zulu', pinned: true },
    { kind: 'playlist', name: 'Bravo', pinned: false },
    { kind: 'playlist', name: 'Delta', pinned: true },
    { kind: 'folder', name: 'Alpha', pinned: false },
  ];
  assert.deepEqual(sortPlaylistRows(rows, 'asc').map(({ name }) => name), ['Delta', 'Zulu', 'Alpha', 'Bravo']);
  assert.deepEqual(sortPlaylistRows(rows, 'desc').map(({ name }) => name), ['Zulu', 'Delta', 'Bravo', 'Alpha']);
  assert.equal(rows[0].name, 'Zulu');
});
