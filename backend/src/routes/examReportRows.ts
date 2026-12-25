import { compareNames } from '../controllers/displayOrder';
import { attemptDeadline } from './examDeadline';

export type RosterStudent = { id: number; nama: string | null; username: string; kelas: { namaKelas: string } | null };
type Attempt = { siswaId: number; sesiSusulanId: number | null; batasWaktu: Date; tambahanMenit?: number; waktuKirim: Date | null; diterimaOffline: Date | null };

// Siswa yang terdaftar di ujian tetapi belum punya nilai, beserta alasannya, agar yang absen terlihat di rekap.
export function studentsWithoutScore(roster: RosterStudent[], scored: Set<number>, attempts: Attempt[],
    exam: { waktuSelesai: Date; susulan: { id: number; waktuSelesai: Date }[] }, makeup: Map<number, number>, now: number) {
    const byStudent = new Map(attempts.map(attempt => [attempt.siswaId, attempt]));
    return roster.filter(student => !scored.has(student.id)).map(student => {
        const attempt = byStudent.get(student.id);
        const sessionId = attempt ? attempt.sesiSusulanId : makeup.get(student.id) ?? null;
        const session = exam.susulan.find(item => item.id === sessionId) ?? exam;
        const status = attempt?.diterimaOffline ? 'Menunggu tinjauan'
            : attempt ? !attempt.waktuKirim && attemptDeadline(attempt, session) > now ? 'Sedang mengerjakan' : 'Sedang dikumpulkan'
                : +session.waktuSelesai > now ? 'Belum mengerjakan' : 'Tidak mengerjakan';
        return { siswa: student, status };
    });
}

export function byClassThenName(a: RosterStudent, b: RosterStudent) {
    return compareNames(a.kelas?.namaKelas, b.kelas?.namaKelas) || compareNames(a.nama, b.nama) || a.id - b.id;
}
