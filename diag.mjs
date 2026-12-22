import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
await p.goto('http://127.0.0.1:8099/watch/p3-t1-u1-l1/', { waitUntil: 'load' });
const h = await p.waitForSelector('iframe');
await h.scrollIntoViewIfNeeded();
await p.waitForTimeout(2000);
const frame = await h.contentFrame();
const box = await h.boundingBox();
console.log('box', JSON.stringify(box));
await p.mouse.click(box.x + box.width/2, box.y + box.height/2);
await p.waitForTimeout(3000);
const state = async () => frame.evaluate(() => {
  const v = document.querySelector('video');
  return { t: v?.currentTime, paused: v?.paused, ready: v?.readyState,
    play: document.querySelector('.ytp-play-button')?.getAttribute('aria-label'),
    err: document.querySelector('.ytp-error')?.textContent?.slice(0,120) || null,
    body: document.body.innerText.slice(0,150) };
}).catch(e => ({ evalErr: String(e).slice(0,120) }));
console.log('after click', JSON.stringify(await state()));
await p.waitForTimeout(4000);
console.log('4s later  ', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/diag-player.png' });
await b.close();
