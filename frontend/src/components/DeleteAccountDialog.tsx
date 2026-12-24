import ActionDialog from './ActionDialog';
import { useState } from 'react';
import Select from './ui/Select';
import api from '../services/api';

type Recipient = { id: number; nama: string | null; username: string; role: string };

interface Props {
    role: 'siswa' | 'guru' | 'kelas' | 'mapel' | 'jenis-ujian';
    ids: number[];
    onClose: () => void;
    onDeleted: () => void;
}

export default function DeleteAccountDialog({ role, ids, onClose, onDeleted }: Props) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState('');

    const [recipients, setRecipients] = useState<Recipient[] | null>(null);
    const [recipient, setRecipient] = useState('');
    const [examCount, setExamCount] = useState(0);

    async function remove() {
        if (recipients && !recipient) { setError('Pilih penerima ujian terlebih dahulu.'); return; }
        setPending(true);
        setError('');
        try {
            if (ids.length === 1) {
                await api.delete('/admin/' + role + '/' + ids[0], { params: recipients ? { penerima: recipient } : undefined });
            } else {
                await api.post('/admin/' + role + '/hapus-terpilih', { ids, ...(recipients && { penerimaId: Number(recipient) }) });
            }
            onDeleted();
            onClose();
        } catch (err: any) {
            if (err.response?.data?.code === 'PERLU_PENERIMA') {
                try {
                    const { data } = await api.get<{ data: Recipient[] }>('/admin/guru/penerima-ujian');
                    setExamCount(err.response.data.jumlahUjian);
                    setRecipients(data.data.filter(item => !ids.includes(item.id)));
                } catch { setError('Daftar penerima ujian gagal dimuat. Coba lagi.'); }
                return;
            }
            const message = err.response?.data?.message;
            setError(typeof message === 'string' && message
                ? message
                : err.response ? 'Gagal menghapus ' + getRoleLabel() + '.' : 'Server tidak dapat dijangkau. Cek koneksi, lalu coba lagi.');
        } finally {
            setPending(false);
        }
    }

    // Label dinamis untuk judul dialog
    const getRoleLabel = () => {
        if (role === 'siswa') return 'akun siswa';
        if (role === 'guru') return 'akun guru';
        if (role === 'kelas') return 'data kelas';
        if (role === 'jenis-ujian') return 'jenis ujian';
        return 'mata pelajaran';
    };

    const messages: Record<Props['role'], string> = {
        siswa: 'Riwayat pengerjaan dan jawaban ujian siswa terpilih juga akan terhapus.',
        guru: 'Akun guru yang dipilih akan dihapus. Jika ia memiliki ujian, Anda akan diminta memilih penerimanya.',
        kelas: 'Penugasan guru di kelas ini ikut terhapus. Jika ada kelas terpilih yang masih memiliki siswa atau ujian, seluruh penghapusan dibatalkan agar nilai tidak hilang.',
        mapel: 'Penugasan guru terkait ikut terhapus. Jika ada mata pelajaran terpilih yang masih memiliki ujian, seluruh penghapusan dibatalkan.',
        'jenis-ujian': 'Jika salah satu jenis ujian sudah digunakan, seluruh penghapusan dibatalkan.'
    };
    return <ActionDialog title={`Hapus ${ids.length} ${getRoleLabel()}?`} message={messages[role]} tone="danger"
        confirmLabel={pending ? 'Menghapus…' : recipients ? 'Pindahkan & Hapus' : 'Hapus'} pending={pending} onClose={onClose} onConfirm={() => void remove()}>
        {recipients && <div className="space-y-2">
            <p className="text-sm text-slate-700">{examCount} ujian beserta nilainya dipindahkan ke penerima ini sebelum akun dihapus.</p>
            <Select aria-label="Penerima ujian" className="w-full" value={recipient} onValueChange={value => { setRecipient(value); setError(''); }}>
                <option value="">Pilih penerima ujian</option>
                {recipients.map(item => <option key={item.id} value={item.id}>{(item.nama || item.username) + (item.role === 'admin' ? ' · Admin' : ' · NIP ' + item.username)}</option>)}
            </Select>
        </div>}
        {error && <p role="alert" className="ui-notice ui-notice-error">{error}</p>}
    </ActionDialog>;
}
