import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LATE_TOLERANCE, lateDecision } from '../src/routes/lateSubmission';

const finish = 1_000_000;
const base = { finish, now: finish + 300, kirim: true, antrean: true, versi: 5, versiServer: 4, sama: true };

test('an automatic submission with already saved answers is accepted whenever it arrives', () => {
    assert.equal(lateDecision(base), 'terima');
    assert.equal(lateDecision({ ...base, now: finish + 3_600_000 }), 'terima');
});

test('changed answers are accepted only within the short tolerance, then reviewed, then refused', () => {
    const changed = { ...base, sama: false };
    assert.equal(lateDecision({ ...changed, now: finish + LATE_TOLERANCE }), 'terima');
    assert.equal(lateDecision({ ...changed, now: finish + LATE_TOLERANCE + 1 }), 'tinjau');
    assert.equal(lateDecision({ ...changed, now: finish + 300_001 }), 'habis');
    assert.equal(lateDecision({ ...changed, antrean: false }), 'habis');
    assert.equal(lateDecision({ ...changed, versi: 4 }), 'habis');
});

test('a heartbeat that lands on the deadline does not close the attempt before the final submission', () => {
    assert.equal(lateDecision({ ...base, kirim: false, antrean: false, versi: 4 }), 'tersimpan');
});
