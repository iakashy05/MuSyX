import assert from 'node:assert/strict';
import test from 'node:test';
import { createLibraryRefresh } from '../src/features/library/libraryRefresh.ts';

function fixture() {
  const f = {
    revision: 'primary:1',
    tracks: [{ id: '1', title: 'One' }],
    scans: 0, writes: 0, updates: 0,
    failScan: false, failSave: false,
  };
  const library = createLibraryRefresh(
    async () => f.revision,
    async () => {
      f.scans++;
      if (f.failScan) throw Error('scan');
      return { tracks: structuredClone(f.tracks), count: f.tracks.length, scanDurationMs: 1 };
    },
    async () => {
      f.writes++;
      if (f.failSave) throw Error('cache');
    },
  );
  f.reset = library.reset;
  f.refresh = (force = false) => library.refresh(force, result => {
    f.updates++;
    f.display = result.tracks;
  });
  return f;
}

test('5,000 songs and 100 unchanged resumes require only the initial scan and write', async () => {
  const f = fixture();
  f.tracks = Array.from({ length: 5000 }, (_, id) => ({ id: String(id), title: 'Song ' + id }));
  await f.refresh(true);
  for (let i = 0; i < 100; i++) await f.refresh();
  assert.deepEqual([f.scans, f.writes, f.updates], [1, 1, 1]);
  await f.refresh(true);
  assert.deepEqual([f.scans, f.writes], [2, 1]);
});

test('a cached launch validates the index and unrelated media changes avoid cache writes', async () => {
  const f = fixture();
  f.reset(f.tracks);
  await f.refresh(true);
  assert.equal(f.display, f.tracks);
  f.revision = 'primary:2';
  await f.refresh();
  assert.deepEqual([f.scans, f.writes, f.updates], [2, 0, 1]);
});

test('edits, new volumes, removals and permission resets invalidate the index', async () => {
  const f = fixture();
  await f.refresh();
  f.tracks[0].title = 'Edited';
  f.revision = 'primary:2';
  await f.refresh();
  assert.equal(f.display[0].title, 'Edited');
  f.tracks.push({ id: 'sd:2', title: 'New' });
  f.revision += ',sd:1';
  await f.refresh();
  assert.equal(f.display.length, 2);
  f.revision = 'primary:3';
  f.tracks = [];
  await f.refresh();
  assert.deepEqual(f.display, []);
  f.reset();
  await f.refresh();
  assert.equal(f.scans, 5);
});

test('unknown revision always scans and failed reads or writes retry', async () => {
  const f = fixture();
  f.revision = null;
  await f.refresh();
  await f.refresh();
  assert.deepEqual([f.scans, f.writes], [2, 1]);
  f.revision = 'primary:2';
  f.failScan = true;
  await assert.rejects(f.refresh(), /scan/);
  f.failScan = false;
  f.failSave = true;
  f.tracks = [];
  await f.refresh();
  assert.deepEqual(f.display, []);
  f.failSave = false;
  await f.refresh();
  assert.deepEqual([f.scans, f.writes], [5, 3]);
});
