import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCOUNT_LIMIT, consumeLogin, DEVICE_LIMIT, loginLocked, loginWindow, parseDevice, releaseLogin, unlockLogin } from '../src/middleware/loginLimiter';

test('wrong passwords lock only the device that typed them, even behind one school address', () => {
    const now = Date.now();
    for (let i = 0; i < DEVICE_LIMIT; i++) assert.equal(consumeLogin('1001', 'ip', 'perangkat-a', now), 0);
    assert.ok(consumeLogin('1001', 'ip', 'perangkat-a', now) > 0);
    assert.equal(loginLocked('1001', now), true);
    assert.equal(consumeLogin('1001', 'ip', 'perangkat-b', now), 0);
    assert.equal(consumeLogin('1001', 'ip', 'perangkat-a', now + loginWindow + 1), 0);
});

test('a proctor can lift the lock at once', () => {
    const now = Date.now();
    for (let i = 0; i <= DEVICE_LIMIT; i++) consumeLogin('1002', 'ip', 'perangkat-a', now);
    unlockLogin('1002');
    assert.equal(loginLocked('1002', now), false);
    assert.equal(consumeLogin('1002', 'ip', 'perangkat-a', now), 0);
});

test('changing the device identifier does not bypass the account limit', () => {
    const now = Date.now();
    let allowed = 0;
    for (let i = 0; i < 200; i++) if (!consumeLogin(i % 2 ? '1003' : ' 1003', 'ip' + i, 'perangkat-' + i, now)) allowed++;
    assert.equal(allowed, ACCOUNT_LIMIT);
    assert.equal(loginLocked('1003', now), true);
});

test('successful logins do not use up attempts and odd device headers are ignored', () => {
    const now = Date.now();
    for (let i = 0; i < 100; i++) { assert.equal(consumeLogin('1004', 'ip', '', now), 0); releaseLogin('1004', 'ip', ''); }
    assert.equal(parseDevice('abc'), '');
    assert.equal(parseDevice(['x']), '');
    assert.equal(parseDevice('0123456789abcdef'), '0123456789abcdef');
});
