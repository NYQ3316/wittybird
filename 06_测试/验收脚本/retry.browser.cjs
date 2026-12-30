const assert = require('node:assert/strict');
module.exports = async function checkRetry(page) {
  const again = page.locator('[data-action="again"]');
  assert.equal(await again.isEnabled(), true);
  await page.evaluate(() => {
    window.__settlementRetryMessages = [];
    window.addEventListener('message', event => {
      if (event.data?.type === 'wittybird-settlement' && event.data.action === 'again')
        window.__settlementRetryMessages.push(performance.now());
    });
  });
  const messageCount = () => page.evaluate(() => window.__settlementRetryMessages.length);
  await again.press('Enter');
  await again.click();
  await again.focus();
  await page.keyboard.down('Space');
  await page.waitForTimeout(450);
  await page.keyboard.up('Space');
  await page.waitForTimeout(650);
  assert.equal(await messageCount(), 0);
  const holdStartedAt = await page.evaluate(() => performance.now());
  await page.keyboard.down('Enter');
  await page.waitForFunction(() => window.__settlementRetryMessages.length > 0);
  const times = await page.evaluate(() => window.__settlementRetryMessages);
  assert.equal(times.length, 1);
  assert.ok(times[0] - holdStartedAt >= 1000);
  await page.keyboard.up('Enter');
  await page.waitForTimeout(650);
  assert.equal(await messageCount(), 1);
};
