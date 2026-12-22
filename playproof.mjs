import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
async function proof(hub, idx, shot) {
  await p.goto(`http://127.0.0.1:8099${hub}`, { waitUntil: 'load' });
  const btn = p.locator('a.vid').nth(idx);
  const href = await btn.getAttribute('href');
  await btn.click();
  await p.waitForLoadState('load');
  const url = p.url();
  const title = (await p.title()).trim();
  const handle = await p.waitForSelector('iframe', { timeout: 15000 });
  await handle.scrollIntoViewIfNeeded();
  let frame = null;
  for (let i = 0; i < 20 && !frame; i++) {
    frame = await handle.contentFrame();
    if (!frame) await p.waitForTimeout(500);
  }
  await p.waitForTimeout(1500);
  const srcAttr = await handle.getAttribute('src');
  const vid = srcAttr ? srcAttr.split('/embed/')[1]?.split('?')[0] : null;
  let t1 = null, t2 = null;
  if (frame) {
    try { await frame.locator('button.ytp-large-play-button').click({ timeout: 15000 }); } catch {}
    await p.waitForTimeout(4000);
    const read = async () => { try { return await frame.evaluate(() => document.querySelector('video')?.currentTime ?? -1); } catch { return null; } };
    t1 = await read(); await p.waitForTimeout(4000); t2 = await read();
  }
  await p.screenshot({ path: shot });
  console.log(JSON.stringify({ hub, href, url, title: title.slice(0, 70), vid, t1, t2, playing: typeof t1 === 'number' && typeof t2 === 'number' && t2 > t1 }));
}
await proof('/articles/grade-9/', 0, '/downloads/proof-g9-play.png');
await proof('/articles/grade-7/', 3, '/downloads/proof-g7-play.png');
await b.close();
