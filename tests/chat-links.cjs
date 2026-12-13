/* Run with Node and Playwright from the portfolio checkout. Only the browser UI is tested. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const root = path.resolve(process.argv[2] || '.');
const origin = 'http://127.0.0.1:8080/';
const targets = new Map([
  ['case-usnh', 'AI Systems Developer'],
  ['case-goalwright', 'Goalwright'],
  ['case-agroadvisor', 'AgroAdvisor AR']
]);

async function check(page, file, id, heading) {
  await page.goto('about:blank');
  await page.goto(origin + file + (file === 'index.html' ? '#contact' : ''));
  await page.click(file === 'index.html' ? '.ask-ai' : '#chat-bubble');
  await page.locator('.chip').first().click();
  await page.locator('.chat-msg--bot').filter({ hasText: 'CONTROL' }).waitFor();
  const links = page.locator('.chat-case-studies a');
  const hashes = await links.evaluateAll(nodes => nodes.map(node => node.hash.slice(1)));
  assert.deepEqual([...hashes].sort(), [...targets.keys()].sort());
  await links.nth(hashes.indexOf(id)).click();
  await page.waitForFunction(key => {
    const top = document.getElementById(key)?.getBoundingClientRect().top;
    return location.hash === `#${key}` && top >= 68 && top < innerHeight / 2 &&
      document.querySelector('#chat-panel').hidden;
  }, id);
  assert.equal(await page.locator(`#${id} h3`).first().innerText(), heading);
  assert.ok(await page.locator(`#${id}`).evaluate(article => {
    const header = document.querySelector('.ed-header').getBoundingClientRect();
    const previous = article.previousElementSibling;
    return (previous.matches('h2') ? previous : article).getBoundingClientRect().top >= header.bottom;
  }), 'Case study link should clear the sticky header');
}

async function run() {
  const browser = await chromium.launch({ args: ['--disable-webgl'] });
  try {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      page.setDefaultTimeout(5000);
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.hostname === 'portfolio-chatbot.taiwo-jegede.workers.dev') {
          return route.fulfill({
            headers: { 'access-control-allow-origin': '*' },
            json: { answer: 'CONTROL', caseStudyIds: [...targets.keys(), 'unknown', 'case-usnh', null] }
          });
        }
        const localFile = path.resolve(root, `.${url.pathname}`);
        if (!url.href.startsWith(origin) || !localFile.startsWith(root + path.sep) ||
            !fs.statSync(localFile, { throwIfNoEntry: false })?.isFile()) return route.abort();
        return route.fulfill({ path: localFile });
      });
      for (const file of ['index.html', 'about.html']) {
        for (const [id, heading] of targets) {
          await check(page, file, id, heading);
          console.log('PASS', width, file, id, heading);
        }
      }
      await page.goto(`${origin}index.html`);
      await page.waitForSelector('.ready');
      assert.equal(await page.locator('a[href$=".pdf"]:visible').count(), width === 390 ? 1 : 2);
      for (const [section, next] of [['work','.cap-step'], ['contact','.cap-email'], ['experience','.role-link']]) {
        await page.locator(`[data-nav="${section}"]`).press('Enter');
        await page.waitForSelector(`[data-caption="${section}"]:not([hidden])`);
        await page.keyboard.press('Tab');
        assert.ok(await page.locator(next).first().evaluate(el => el === document.activeElement), section);
      }
      assert.equal(await page.locator('.role-link').getAttribute('href'), 'about.html#case-usnh');
      assert.match(await page.locator('.role-meta').innerText(), /University System of New Hampshire/);
      await page.click('.world-wordmark');
      console.log('PASS', width, 'résumé, keyboard focus and current job');
      await page.click('.sound-toggle');
      await page.click('.cap-actions a');
      await page.waitForSelector('.cap-step:visible');
      assert.equal(await page.locator('.cap-step').count(), 2);
      for (const [i, expected] of ['Goalwright', 'AgroAdvisor AR'].entries()) {
        await page.locator('.cap-step').nth(i).click();
        await page.waitForFunction(title => document.querySelector('.project-title').textContent === title, expected);
        for (const step of [1, 2, 3]) {
          await page.click('.sample');
          assert.match(await page.locator('.project-result').innerText(), new RegExp(`${step} of 3`));
        }
        await page.click('.sample');
        assert.equal(await page.locator('.sample').innerText(), 'Try example');
      }
      await page.click('.study');
      await page.waitForURL('**/about.html#case-agroadvisor');
      await page.goBack();
      await page.waitForSelector('.cap-step:visible');
      assert.equal(await page.innerText('.project-title'), 'AgroAdvisor AR');
      console.log('PASS', width, 'Back preserves AgroAdvisor');
      await page.click('.archive-link');
      await page.waitForSelector('#archive[open]');
      assert.equal(await page.locator('.sound-toggle').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.archive img').count(), 4);
      for (const demo of await page.locator('.demo').all()) {
        for (const index of [1, 2, 0]) {
          await demo.locator('nav > button').click();
          assert.equal(await demo.locator('li:visible').count(), 1);
          assert.ok(await demo.locator('li').nth(index).isVisible());
        }
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(await page.locator('.contact-form').evaluate(form => !form.checkValidity()));
      console.log('PASS', width, 'project steps, archive, mute, demos, width and form validation');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
