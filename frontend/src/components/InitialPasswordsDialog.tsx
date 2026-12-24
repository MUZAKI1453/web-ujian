import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { KeyRound, Printer } from 'lucide-react';
import { isAxiosError } from 'axios';
import api from '../services/api';
import ModalOverlay from './ModalOverlay';

type Row = { id: number; username: string; nama: string | null; password: string | null };

const today = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' });

// Password awal guru buatan sistem yang belum diganti. Baris hilang sendiri setelah guru membuat password sendiri.
export default function InitialPasswordsDialog({ schoolName, onClose }: { schoolName: string; onClose: () => void }) {
    const [rows, setRows] = useState<Row[] | null>(null);
    const [error, setError] = useState('');
    const [printing, setPrinting] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        api.get<{ data: Row[] }>('/admin/guru/password-awal', { signal: controller.signal })
            .then(({ data }) => setRows(data.data))
            .catch(err => {
                if (!controller.signal.aborted) setError(isAxiosError(err) && err.response?.data?.message || 'Password awal gagal dimuat. Tutup, lalu coba lagi.');
            });
        return () => controller.abort();
    }, []);

    function print() {
        flushSync(() => setPrinting(true));
        window.print();
        setPrinting(false);
    }

    return <ModalOverlay label="Password awal guru" onClose={onClose}>
        <section className="ui-dialog-panel max-w-2xl space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><KeyRound size={22} className="shrink-0 text-blue-600" aria-hidden="true" />Password Awal Guru</h2>
            <p className="text-sm leading-relaxed text-slate-600">Sampaikan langsung kepada tiap guru. Password ini wajib diganti saat login pertama, lalu hilang dari daftar.</p>
            {error && <p role="alert" className="ui-notice ui-notice-error">{error}</p>}
            {!rows && !error && <p role="status" className="text-sm text-slate-500">Memuat password…</p>}
            {rows && (rows.length ? <div className="max-h-[50vh] overflow-auto">
                <table className="ui-table">
                    <thead><tr><th>NIP</th><th>Nama</th><th>Password awal</th></tr></thead>
                    <tbody>{rows.map(row => <tr key={row.id}>
                        <td className="font-mono font-semibold">{row.username}</td>
                        <td className="font-semibold text-slate-800">{row.nama || '—'}</td>
                        <td>{row.password ? <span className="select-all font-mono text-base font-bold tracking-widest text-slate-900">{row.password}</span>
                            : <span className="text-xs italic text-slate-500">Tidak dapat ditampilkan. Reset password guru ini.</span>}</td>
                    </tr>)}</tbody>
                </table>
            </div> : <p className="text-sm text-slate-600">Semua guru sudah memakai password sendiri.</p>)}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                {!!rows?.some(row => row.password) && <button type="button" className="ui-button ui-button-secondary" onClick={print}><Printer size={17} aria-hidden="true" />Cetak daftar</button>}
                <button type="button" className="ui-button ui-button-primary" onClick={onClose}>Tutup</button>
            </div>
        </section>
        {printing && rows && createPortal(<div className="print-sheet">
            <h1>{schoolName}</h1>
            <h2>Password Awal Guru</h2>
            <p className="print-note">Dicetak {today.format(new Date())}. Dokumen rahasia: potong per baris dan serahkan langsung kepada guru yang bersangkutan.</p>
            <table>
                <thead><tr><th>NIP (username)</th><th>Nama</th><th>Password awal</th></tr></thead>
                <tbody>{rows.filter(row => row.password).map(row => <tr key={row.id}>
                    <td className="print-mono">{row.username}</td><td>{row.nama}</td><td className="print-mono">{row.password}</td>
                </tr>)}</tbody>
            </table>
        </div>, document.body)}
    </ModalOverlay>;
}
