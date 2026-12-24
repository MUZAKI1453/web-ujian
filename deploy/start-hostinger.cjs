const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');

// Paket Hostinger membatasi 120 proses untuk seluruh akun dan setiap thread dihitung. Mesin Prisma membuka satu thread
// per inti CPU server, jadi beberapa aplikasi yang menyala bersamaan bisa menghabiskan jatah itu dan gagal.
process.env.TOKIO_WORKER_THREADS ??= '2';
const { PrismaClient } = require('@prisma/client');

async function start() {
    const school = process.env.SEKOLAH_NAMA;
    const logo = process.env.SEKOLAH_LOGO;
    if (!school || !['smpip', 'smaip'].includes(logo)) {
        throw new Error('Identitas sekolah belum dikonfigurasi.');
    }
    if (!process.env.DATABASE_URL || !process.env.JWT_SECRET || !process.env.UPLOAD_DIR) {
        throw new Error('Konfigurasi database, sesi, atau penyimpanan gambar belum lengkap.');
    }

    // LiteSpeed di Hostinger adalah satu-satunya proxy di depan aplikasi. Tanpa ini, batas login per alamat, alamat di
    // Log Audit, dan header HSTS tidak memakai data pengunjung yang sebenarnya.
    process.env.TRUST_PROXY ??= '1';

    const schema = path.join(__dirname, 'backend/prisma/schema.prisma');
    execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy', '--schema', schema], {
        cwd: __dirname,
        stdio: 'inherit',
    });
    mkdirSync(process.env.UPLOAD_DIR, { recursive: true, mode: 0o700 });

    const prisma = new PrismaClient();
    try {
        await prisma.$transaction(async (db) => {
            const admin = await db.user.findFirst({ where: { role: 'admin' }, select: { id: true } });
            if (!admin) {
                const passwordHash = process.env.CBT_ADMIN_PASSWORD_HASH;
                if (!passwordHash || !/^\$2[ab]\$12\$[./A-Za-z0-9]{53}$/.test(passwordHash)) {
                    throw new Error('Hash sandi admin awal belum dikonfigurasi dengan benar.');
                }
                await db.user.upsert({
                    where: { username: 'admin' },
                    update: {},
                    create: { username: 'admin', password: passwordHash, role: 'admin', nama: 'Administrator Utama' },
                });
            }
            await db.navbarSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1, text: school, logo } });
        });
    } finally {
        await prisma.$disconnect();
    }
    require('./backend/dist/server.js');
    require('./backup-hostinger.cjs').scheduleBackups();
    keepAwake();
}

// Hostinger menghentikan aplikasi yang tidak dibuka selama beberapa waktu, sehingga pengunjung berikutnya menunggu
// aplikasi menyala. Permintaan ringan ke alamat sendiri tiap empat menit mencegahnya.
function keepAwake() {
    const host = process.env.SITUS_HOST || __dirname.match(/\/domains\/([a-z0-9.-]+)\//i)?.[1];
    if (!host) return;
    setInterval(() => {
        fetch('https://' + host + '/api/navbar', { signal: AbortSignal.timeout(20_000) })
            .then((response) => response.arrayBuffer())
            .catch((error) => console.warn('Penjaga aplikasi:', error.message));
    }, 4 * 60_000).unref();
}

start().catch((error) => {
    console.error('Inisialisasi CBT gagal:', error.message);
    process.exitCode = 1;
});
