import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attemptDeadline, extendedDeadline, parseExtraMinutes } from '../src/routes/examDeadline';
import { studentsWithoutScore } from '../src/routes/examReportRows';
import { participantStatus } from '../../frontend/src/pages/guru/sessionStatus';

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 24, 1, minutes));

test('only a student with extra time may work past the end of the session', () => {
    const session = { waktuSelesai: at(60) };
    assert.equal(attemptDeadline({ batasWaktu: at(90), tambahanMenit: 0 }, session), +at(60));
    assert.equal(attemptDeadline({ batasWaktu: at(70), tambahanMenit: 10 }, session), +at(70));
    assert.equal(participantStatus({ waktuKirim: null, batasWaktu: at(70).toISOString(), tambahanMenit: 10 }, false, at(60).toISOString(), +at(65)), 'Mengerjakan');
});

test('extra minutes count from now when the time has already run out', () => {
    assert.equal(+extendedDeadline(+at(60), 10, +at(50)), +at(70));
    assert.equal(+extendedDeadline(+at(60), 10, +at(63)), +at(73));
    for (const value of [0, -1, 1.5, 181, '10', null]) assert.equal(parseExtraMinutes(value), null);
    assert.equal(parseExtraMinutes(180), 180);
});

test('the recap explains why each remaining student has no score', () => {
    const student = (id: number) => ({ id, nama: 'S' + id, username: String(id), kelas: null });
    const attempt = (siswaId: number, more: object = {}) => ({ siswaId, sesiSusulanId: null, batasWaktu: at(60), waktuKirim: null, diterimaOffline: null, ...more });
    const rows = studentsWithoutScore([1, 2, 3, 4, 5, 6].map(student), new Set([1]),
        [attempt(2, { diterimaOffline: at(61) }), attempt(3, { batasWaktu: at(90), tambahanMenit: 30 }), attempt(4)],
        { waktuSelesai: at(60), susulan: [{ id: 9, waktuSelesai: at(300) }] }, new Map([[6, 9]]), +at(65));
    assert.deepEqual(rows.map(row => [row.siswa.id, row.status]), [
        [2, 'Menunggu tinjauan'], [3, 'Sedang mengerjakan'], [4, 'Sedang dikumpulkan'], [5, 'Tidak mengerjakan'], [6, 'Belum mengerjakan']
    ]);
});
