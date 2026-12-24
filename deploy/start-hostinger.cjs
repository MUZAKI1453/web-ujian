const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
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
}

start().catch((error) => {
    console.error('Inisialisasi CBT gagal:', error.message);
    process.exitCode = 1;
});
