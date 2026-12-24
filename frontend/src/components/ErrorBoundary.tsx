import { Component, type ErrorInfo, type ReactNode } from 'react';

// Pengganti halaman kosong saat tampilan gagal dimuat.
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() { return { failed: true }; }

    componentDidCatch(error: Error, info: ErrorInfo) { console.error('Tampilan gagal dimuat:', error, info.componentStack); }

    render() {
        if (!this.state.failed) return this.props.children;
        return <main className="grid min-h-screen place-items-center bg-[var(--ui-canvas)] p-4">
            <section role="alert" className="ui-card w-full max-w-md space-y-4 p-6 text-center">
                <h1 className="ui-page-title">Halaman gagal ditampilkan</h1>
                <p className="text-sm text-slate-600">Muat ulang halaman untuk melanjutkan. Jika sedang ujian, jawaban yang sudah diisi tersimpan di perangkat ini dan waktu tetap berjalan.</p>
                <button type="button" className="ui-button ui-button-primary w-full" onClick={() => window.location.reload()}>Muat Ulang Halaman</button>
                <p className="text-xs text-slate-500">Jika terulang, beri tahu pengawas atau admin.</p>
            </section>
        </main>;
    }
}
