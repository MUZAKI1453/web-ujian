import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSplitScreen } from '../../frontend/src/pages/siswa/splitScreen';

const full = { screenWidth: 1920, screenHeight: 1080, innerWidth: 1920, innerHeight: 1080, outerWidth: 1920, outerHeight: 1080 };

test('browser zoom in fullscreen or a maximised window is not a split screen', () => {
    for (const zoom of [1, 1.25, 1.5, 2, 3]) {
        assert.equal(isSplitScreen({ ...full, innerWidth: 1920 / zoom, innerHeight: 1080 / zoom }), false, 'fullscreen ' + zoom);
        assert.equal(isSplitScreen({ ...full, innerWidth: 1920 / zoom, innerHeight: 950 / zoom }), false, 'maximised ' + zoom);
    }
});

test('zoom is still recognised when the browser does not report the window size', () => {
    assert.equal(isSplitScreen({ ...full, innerWidth: 1280, innerHeight: 720, outerWidth: 0, outerHeight: 0 }), false);
    assert.equal(isSplitScreen({ ...full, innerWidth: 960, outerWidth: 0, outerHeight: 0 }), true);
});

test('a narrowed window or a docked side panel still counts, also when zoomed', () => {
    assert.equal(isSplitScreen({ ...full, innerWidth: 960, outerWidth: 960 }), true);
    assert.equal(isSplitScreen({ ...full, innerWidth: 640, innerHeight: 720, outerWidth: 960 }), true);
    assert.equal(isSplitScreen({ ...full, innerWidth: 1200 }), true);
    assert.equal(isSplitScreen({ ...full, innerWidth: 800, innerHeight: 720 }), true);
});

test('phones and tablets with an open keyboard are not flagged', () => {
    assert.equal(isSplitScreen({ screenWidth: 390, screenHeight: 844, innerWidth: 390, innerHeight: 400, outerWidth: 390, outerHeight: 844 }), false);
    assert.equal(isSplitScreen({ screenWidth: 1024, screenHeight: 768, innerWidth: 1024, innerHeight: 400, outerWidth: 1024, outerHeight: 768 }), false);
});
