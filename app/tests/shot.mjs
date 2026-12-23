// node tests/shot.mjs <out> <hash> <width> <height> [js to run first]
import { chromium } from 'playwright-core';
const [, , out, hash, w, h, js] = process.argv; const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const b = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] }); const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CON', m.text()));
await p.goto('http://localhost:5116/' + hash); await p.waitForTimeout(700); if (js) { await p.evaluate(js); await p.waitForTimeout(700); }
await p.screenshot({ path: out, fullPage: process.env.FULL === '1' }); console.log('overflow', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await b.close();
