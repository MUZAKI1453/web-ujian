export function participantStatus(attempt: { waktuKirim: string | null; batasWaktu: string; tambahanMenit?: number } | undefined, submitted: boolean, end: string, now: number) {
    if (attempt?.waktuKirim || submitted) return 'Sudah mengirim';
    if (!attempt) return 'Belum mulai';
    // Dengan tambahan waktu dari guru, batas siswa boleh melewati waktu selesai sesi.
    const deadline = +new Date(attempt.batasWaktu);
    return (attempt.tambahanMenit ? deadline : Math.min(deadline, +new Date(end))) <= now ? 'Waktu habis' : 'Mengerjakan';
}

export function sessionExpanded(status: string, saved?: { status: string; open: boolean }) {
    return saved?.status === status ? saved.open : status === 'Berlangsung';
}
