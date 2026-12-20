import { chromium, devices } from '@playwright/test';
import { mkdir, readFile, appendFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const base = 'http://127.0.0.1:8787';
await mkdir('web-audit', { recursive:true });
const browser = await chromium.launch();
try {
  for (const [profile, device] of [['desktop', 'Desktop Chrome'], ['mobile', 'Pixel 5']]) {
    const page = await browser.newPage(devices[device]);
    for (const [route, name, ready] of [
      ['/', 'hub', '[data-animation-frame],.isFallback'],
      ['/physics', 'physics', '[data-animation-frame],.isFallback'],
      ['/library', 'library', '[data-ready]'],
      ['/library?kind=paper&competition=ipho&year=2024', 'papers', '.paperGroup'],
      ['/guides/roadmap', 'guide', '.outlineToggle']
    ]) {
      await page.goto(base + route);
      await page.locator(ready).first().waitFor();
      if (name === 'guide' && profile === 'desktop') await page.locator('[data-diagram] canvas').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      if (name === 'hub' || name === 'physics') {
        const width = page.viewportSize().width;
        await page.waitForFunction(limit => [...document.querySelectorAll('[data-hub-planet] span,[data-satellite] span')].every(el => {
          const box = el.getBoundingClientRect();
          return box.left >= 0 && box.right <= limit;
        }), width);
      }
      await page.screenshot({ path: 'web-audit/' + profile + '-' + name + '.png' });
    }
    await page.close();
  }
} finally {
  await browser.close();
}

for (const profile of ['mobile','desktop']) {
  const path = 'web-audit/' + profile + '-lighthouse';
  execFileSync('npx', ['--yes','lighthouse@12.6.0',base + '/library',
    '--chrome-flags=--headless --no-sandbox', '--only-categories=performance,accessibility',
    '--output=json','--output=html','--output-path=' + path, '--quiet',
    ...(profile === 'desktop' ? ['--preset=desktop'] : [])
  ], { stdio:'inherit', timeout:120000 });
  const { categories, audits } = JSON.parse(await readFile(path + '.report.json','utf8'));
  const scores = Object.entries(categories).map(([k,v]) => k + ' ' + Math.round(100*v.score));
  const metrics = ['largest-contentful-paint','cumulative-layout-shift','total-blocking-time']
    .map(k => k + ' ' + audits[k].displayValue);
  const summary = 'Library lab ' + profile + ' · ' + [...scores,...metrics].join(' · ');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary + '\n\n');
  for (const ref of categories.accessibility.auditRefs) {
    const audit = audits[ref.id];
    if (audit.score === 0) console.log('A11y', ref.id, audit.details?.items?.slice(0,2).map(i=>i.node?.selector));
  }
}
