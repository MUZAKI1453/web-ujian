// Cadangan otomatis database CBT di Hostinger. Dijalankan dari start-hostinger.cjs, tanpa cron:
// aplikasi berhenti saat sepi, dan selama aplikasi berhenti data memang tidak berubah.
// Saat aplikasi menyala, cadangan dibuat bila yang terakhir sudah berumur enam jam.
// Jalankan sekali secara manual (env sudah terisi): node backup-hostinger.cjs
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');

const HOUR = 3600000;
const INTERVAL = 6 * HOUR;
const KEEP_DAYS = 30;
const KEEP_MINIMUM = 10;
const pattern = /^cbt-\d{8}-\d{6}\.sql\.gz$/;

function backupDir() {
    const uploads = path.resolve(process.env.UPLOAD_DIR);
    return process.env.BACKUP_DIR || path.join(path.dirname(uploads), 'cadangan', path.basename(uploads));
}

function listBackups(dir) {
    return fs.readdirSync(dir).filter(name => pattern.test(name)).sort()
        .map(name => ({ name, time: fs.statSync(path.join(dir, name)).mtimeMs }));
}

async function dump(file) {
    const url = new URL(process.env.DATABASE_URL);
    const child = spawn('mysqldump', [
        '--host=' + url.hostname, '--port=' + (url.port || 3306), '--user=' + decodeURIComponent(url.username),
        '--single-transaction', '--quick', '--skip-lock-tables', '--no-tablespaces', '--hex-blob',
        '--default-character-set=utf8mb4', decodeURIComponent(url.pathname.slice(1)),
    ], { env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) }, stdio: ['ignore', 'pipe', 'pipe'] });
    let errors = '';
    let tail = '';
    child.stderr.on('data', chunk => { errors = (errors + chunk).slice(-500); });
    child.stdout.on('data', chunk => { tail = (tail + chunk.toString('latin1')).slice(-200); });
    const exit = new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
    const [code] = await Promise.all([exit, pipeline(child.stdout, zlib.createGzip(), fs.createWriteStream(file, { mode: 0o600 }))]);
    if (code !== 0) throw new Error('mysqldump gagal (' + code + '): ' + errors.trim());
    if (!tail.includes('Dump completed')) throw new Error('Hasil mysqldump tidak lengkap.');
}

// Nama gambar adalah hash isinya, jadi cukup menyalin yang belum ada.
async function copyImages(dir) {
    const source = process.env.UPLOAD_DIR;
    const target = path.join(dir, 'gambar');
    fs.mkdirSync(target, { recursive: true, mode: 0o700 });
    for (const entry of await fs.promises.readdir(source, { withFileTypes: true })) {
        if (!entry.isFile() || fs.existsSync(path.join(target, entry.name))) continue;
        const partial = path.join(target, entry.name + '.sebagian');
        await fs.promises.copyFile(path.join(source, entry.name), partial);
        await fs.promises.rename(partial, path.join(target, entry.name));
    }
}

function prune(dir) {
    const files = listBackups(dir);
    for (const file of files.slice(0, Math.max(0, files.length - KEEP_MINIMUM))) {
        if (Date.now() - file.time > KEEP_DAYS * 24 * HOUR) fs.unlinkSync(path.join(dir, file.name));
    }
}

async function backup({ force = false } = {}) {
    const dir = backupDir();
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const last = listBackups(dir).at(-1);
    if (!force && last && Date.now() - last.time < INTERVAL) return null;

    // Hostinger dapat menjalankan lebih dari satu salinan aplikasi; hanya satu yang membuat cadangan.
    const lock = path.join(dir, '.sedang-berjalan');
    if (fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs > HOUR) fs.unlinkSync(lock);
    try { fs.closeSync(fs.openSync(lock, 'wx', 0o600)); }
    catch (error) { if (error.code === 'EEXIST') return null; throw error; }

    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
    const file = path.join(dir, 'cbt-' + stamp + '.sql.gz');
    try {
        await dump(file + '.sebagian');
        fs.renameSync(file + '.sebagian', file);
        await copyImages(dir);
        prune(dir);
        return file;
    } finally {
        fs.rmSync(file + '.sebagian', { force: true });
        fs.rmSync(lock, { force: true });
    }
}

// Kegagalan cadangan dicatat di log dan tidak boleh mengganggu ujian.
function scheduleBackups() {
    const run = () => backup()
        .then(file => { if (file) console.log('Cadangan database tersimpan:', path.basename(file)); })
        .catch(error => console.error('Cadangan database gagal:', error.message));
    setTimeout(run, 5000).unref();
    setInterval(run, HOUR / 2).unref();
}

module.exports = { backup, scheduleBackups };

if (require.main === module) {
    backup({ force: true }).then(file => console.log(file ? 'Cadangan tersimpan: ' + file : 'Cadangan lain sedang berjalan.'))
        .catch(error => { console.error(error.message); process.exitCode = 1; });
}
