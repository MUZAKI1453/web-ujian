// Pembatas percobaan login, disimpan di memori proses.
// Satu sekolah sering berbagi satu IP publik, jadi batas utama dihitung per perangkat dan akun: siswa yang sengaja salah
// memasukkan password temannya hanya mengunci perangkatnya sendiri. Batas per akun tetap ada, lebih longgar, agar
// penebak tidak bisa lolos dengan mengganti-ganti identitas perangkat.
export const loginWindow = 60_000;
const IP_LIMIT = 1500;
export const DEVICE_LIMIT = 5;
export const ACCOUNT_LIMIT = 40;

const attempts = new Map<string, { count: number; expires: number }>();
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of attempts) {
        if (entry.expires <= now) attempts.delete(key);
    }
}, loginWindow).unref();

const accountName = (username: string) => username.trim().toLowerCase();
const accountKey = (username: string) => 'account:' + accountName(username);
const devicePrefix = (username: string) => 'device:' + JSON.stringify(accountName(username)) + ':';

function consume(key: string, limit: number, now: number) {
    let entry = attempts.get(key);
    if (!entry || entry.expires <= now) {
        if (!entry && attempts.size >= 50_000) return loginWindow;
        entry = { count: 0, expires: now + loginWindow };
        attempts.set(key, entry);
    }
    if (entry.count >= limit) return entry.expires - now;
    entry.count++;
    return 0;
}

function release(key: string) {
    const entry = attempts.get(key);
    if (entry && entry.count > 0 && --entry.count === 0) attempts.delete(key);
}

export function parseDevice(value: unknown) {
    return typeof value === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(value) ? value : '';
}

// Mengembalikan sisa waktu tunggu (ms); 0 berarti boleh mencoba.
export function consumeLogin(username: string, ip: string, device: string, now = Date.now()) {
    return consume('ip:' + ip, IP_LIMIT, now) ||
        consume(devicePrefix(username) + JSON.stringify([ip, device]), DEVICE_LIMIT, now) ||
        consume(accountKey(username), ACCOUNT_LIMIT, now);
}

export function releaseLogin(username: string, ip: string, device: string) {
    release(devicePrefix(username) + JSON.stringify([ip, device]));
    release(accountKey(username));
}

export function loginLocked(username: string, now = Date.now()) {
    const account = attempts.get(accountKey(username));
    if (account && account.expires > now && account.count >= ACCOUNT_LIMIT) return true;
    const prefix = devicePrefix(username);
    for (const [key, entry] of attempts) {
        if (key.startsWith(prefix) && entry.expires > now && entry.count >= DEVICE_LIMIT) return true;
    }
    return false;
}

// Dipakai pengawas, guru, dan admin untuk siswa yang terkunci karena salah password.
export function unlockLogin(username: string) {
    const prefix = devicePrefix(username);
    attempts.delete(accountKey(username));
    for (const key of attempts.keys()) if (key.startsWith(prefix)) attempts.delete(key);
}
