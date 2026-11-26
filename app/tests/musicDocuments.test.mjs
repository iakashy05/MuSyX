import test from 'node:test';
import assert from 'node:assert/strict';
import { exportPlaylist, importPlaylist } from '../src/utils/musicDocuments.ts';

const first = {
  id: 'a', uri: 'content://media/a', filename: 'Track.mp3', title: 'Opening', artist: 'Band',
  folderPath: 'external_primary/Music/First', duration: 120, extension: 'mp3',
};
const second = {
  ...first, id: 'b', uri: 'content://media/b', folderPath: 'external_primary/Music/Second',
};

test('playlist round-trip preserves the order and distinguishes equal filenames', () => {
  assert.deepEqual(importPlaylist(exportPlaylist([second, first]), [first, second]), {
    ids: ['b', 'a'], unmatched: 0,
  });
});

test('playlist import accepts local paths and skips remote or ambiguous entries', () => {
  const source = '\ufeff#EXTM3U\r\nMusic\\Second\\Track.mp3\r\nTrack.mp3\r\nhttps://example.org/Track.mp3\r\ncontent://media/b';
  assert.deepEqual(importPlaylist(source, [first, second]), { ids: ['b'], unmatched: 2 });
});
