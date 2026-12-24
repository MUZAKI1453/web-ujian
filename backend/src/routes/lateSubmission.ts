// Penghitung waktu di perangkat baru mengirim setelah angka mencapai nol, jadi kiriman otomatis yang wajar
// selalu tiba sedikit setelah batas (jeda sinkronisasi 2,5 detik ditambah waktu jaringan).
export const LATE_TOLERANCE = 15_000;
// Setelah lima menit server mengumpulkan sendiri jawaban yang tersimpan (collectExpiredAttempts).
const OFFLINE_WINDOW = 300_000;

export type LateDecision = 'terima' | 'tersimpan' | 'tinjau' | 'habis';

// Menentukan nasib kiriman yang tiba setelah batas waktu.
// terima: proses seperti biasa; tersimpan: tidak ada yang berubah; tinjau: guru memutuskan; habis: ditolak.
export function lateDecision(input: {
    now: number; finish: number; kirim: boolean; antrean: boolean; versi: number; versiServer: number; sama: boolean;
}): LateDecision {
    const { now, finish, kirim, antrean, versi, versiServer, sama } = input;
    if (sama && kirim) return 'terima';
    if (sama && versi === versiServer) return 'tersimpan';
    if (versi <= versiServer || !antrean) return 'habis';
    if (now <= finish + LATE_TOLERANCE) return 'terima';
    return now <= finish + OFFLINE_WINDOW ? 'tinjau' : 'habis';
}
