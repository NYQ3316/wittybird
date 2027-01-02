'use strict';

// Capture the deployed game through normal keyboard input. A failed run must never be published.
const { chromium } = require('playwright');
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');

async function capture(url, out, version) {
  assert(url && out && /^v?\d+(?:\.\d+)+$/.test(version), 'Expected URL, directory and version');
  const expected = version.replace(/^v/, '');
  const browser = await chromium.launch({ channel: process.env.WB_CHANNEL || undefined });
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}, deviceScaleFactor:1});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(90000);
    const response = await page.goto(url, {waitUntil:'domcontentloaded'});
    assert(response && response.ok(), 'Unable to open release');
    assert.equal((await response.text()).match(/\bVERSION:\s*['"]([\d.]+)['"]/)?.[1], expected);
    await page.locator('#lakeStart').waitFor();
    await page.locator('#startupVideo').waitFor({state:'hidden'});
    await page.waitForFunction(() => !document.querySelector('#lakeStart').inert);

    const shots = [];
    for (const phase of ['cover','home','rounds','grade','players','ready']) {
      const selector = phase === 'cover' ? '#lakeCover' : '#lobbyScreen[data-phase="'+phase+'"]';
      console.log('Verifying', phase);
      if (phase !== 'cover') {
        await page.keyboard.press('Enter');
        // Autoplay restrictions may consume the first Enter to start the opening movie.
        if (phase === 'home') {
          await page.waitForFunction(() =>
            document.querySelector('#lobbyScreen').dataset.phase === 'home' ||
            document.querySelector('#lakeStart').inert);
          if (await page.locator('#lakeStart').evaluate(el => el.inert)) {
            await page.locator('#startupVideo').waitFor({state:'hidden'});
            await page.keyboard.press('Enter');
          }
          await page.locator('#lakeCover').waitFor({state:'hidden'});
        }
      }
      await page.locator(selector).waitFor();
      await page.waitForTimeout(1500);
      await page.waitForFunction(root => {
        const node = document.querySelector(root);
        if (!node) return false;
        const shown = [...node.querySelectorAll('img')].filter(img => img.getClientRects().length);
        return shown.length > 0 && shown.every(img => img.complete && img.naturalWidth > 0);
      }, selector);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.waitForTimeout(900);
      assert(await page.locator(selector).isVisible(), 'Unexpected phase: ' + phase);
      const jpeg = await page.screenshot({type:'jpeg',quality:88});
      assert(jpeg.length > 8192 && !shots.some(other => jpeg.equals(other)), 'Empty or duplicate: ' + phase);
      assert.deepEqual(errors, []);
      shots.push(jpeg);
    }
    await mkdir(out, {recursive:true});
    for (const [index,jpeg] of shots.entries()) await writeFile(path.join(out, index+'.jpg'), jpeg);
    console.log('Verified six screenshots for v' + expected);
  } finally {
    await browser.close();
  }
}
capture(...process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
