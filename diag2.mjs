import { chromium } from 'playwright';
const UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
  args: ['--headless=new','--autoplay-policy=no-user-gesture-required','--disable-blink-features=AutomationControlled'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, userAgent: UA, locale: 'ar-EG' });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:8099/watch/p3-t1-u1-l1/', { waitUntil: 'load' });
const h = await p.waitForSelector('iframe');
await h.scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
const frame = await h.contentFrame();
const box = await h.boundingBox();
await p.mouse.click(box.x + box.width/2, box.y + box.height/2);
await p.waitForTimeout(4000);
const read = async () => frame.evaluate(() => { const v=document.querySelector('video'); return { t: v?.currentTime, paused: v?.paused, ready: v?.readyState, body: document.body.innerText.slice(0,80) }; }).catch(e=>({err:String(e).slice(0,80)}));
const a = await read(); await p.waitForTimeout(4000); const c = await read();
console.log(JSON.stringify({ a, c, playing: c.t > a.t }));
await p.screenshot({ path: '/downloads/diag-player2.png' });
await b.close();
