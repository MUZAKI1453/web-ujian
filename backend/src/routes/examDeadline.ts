// Batas akhir sebuah pengerjaan. Normalnya durasi siswa dibatasi waktu selesai sesi. Setelah guru memberi tambahan waktu
// kepada siswa tertentu, batasWaktu sudah memuat tambahan itu dan boleh melewati waktu selesai sesi.
export function attemptDeadline(attempt: { batasWaktu: Date; tambahanMenit?: number }, session: { waktuSelesai: Date }) {
    return attempt.tambahanMenit ? +attempt.batasWaktu : Math.min(+attempt.batasWaktu, +session.waktuSelesai);
}

export const MAX_EXTRA_MINUTES = 180;

export function parseExtraMinutes(value: unknown) {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_EXTRA_MINUTES ? value : null;
}

// Tambahan dihitung dari batas semula. Bila waktunya telanjur habis tetapi belum dikumpulkan, dihitung dari sekarang
// agar siswa benar-benar menerima menit yang diberikan.
export function extendedDeadline(deadline: number, minutes: number, now: number) {
    return new Date(Math.max(deadline, now) + minutes * 60000);
}
