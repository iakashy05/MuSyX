import assert from 'node:assert/strict';
import test from 'node:test';
import { dropIndex, edgeSpeed, rowShift, ROW_HEIGHT as row } from '../src/features/playback/queueMotion.ts';

test('small finger movements around a boundary do not repeatedly swap rows', () => {
  let slot = 1;
  const at = offset => slot = dropIndex(1.5 * row + offset, slot);
  assert.deepEqual([-1, 2, -2, 4, 7, 0, -4, 2, -7].map(at), [1, 1, 1, 1, 2, 2, 2, 2, 1]);
});

test('fast jumps and reversals leave exactly one gap at the destination', () => {
  for (const from of [1, 5, 9]) {
    for (const to of [9, 2, 5, 1]) {
      assert.equal(dropIndex(to * row, from), to);
      const slots = Array.from({ length: 10 }, (_, index) =>
        index === from ? to : index + rowShift({ from, to }, index) / row);
      assert.equal(slots[0], 0);
      assert.deepEqual(slots.sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    }
  }
  assert.equal(rowShift(null, 4), 0);
});

test('edge scrolling ramps up symmetrically and stays off in the middle', () => {
  for (const height of [120, 320, 600]) {
    const edge = Math.min(64, height / 3);
    assert.equal(edgeSpeed(height / 2, height), 0);
    assert.equal(edgeSpeed(edge, height), 0);
    assert.equal(edgeSpeed(height - edge, height), 0);
    assert.equal(edgeSpeed(edge / 2, height), -0.13);
    assert.equal(edgeSpeed(height - edge / 2, height), 0.13);
    assert.equal(edgeSpeed(-10, height), -0.52);
    assert.equal(edgeSpeed(height + 10, height), 0.52);
  }
});
