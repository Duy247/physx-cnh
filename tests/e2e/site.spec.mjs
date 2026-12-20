import { test, expect } from '@playwright/test';
import { gzipSync } from 'node:zlib';

test('planetary scenes animate instead of freezing', async ({ page }) => {
  await page.goto('/physics');
  const scene = page.locator('[data-planetary]');
  await expect(scene).toHaveAttribute('data-animation-frame', /\d+/);
  const first = Number(await scene.getAttribute('data-animation-frame'));
  await expect.poll(async () => Number(await scene.getAttribute('data-animation-frame'))).toBeGreaterThan(first);
  await expect(page.locator('canvas')).toBeVisible();
});

test('physics label anchor dots remain tied to projected satellites', async ({ page }) => {
  await page.goto('/physics');
  const labels = page.locator('[data-satellite]');
  await expect(labels).toHaveCount(4);
  await expect(page.locator('[data-planetary="physics"]')).toHaveAttribute('data-spacecraft-count', '4');
  expect(await labels.evaluateAll(nodes => nodes.map(node => node.dataset.spacecraft))).toEqual(['VINASAT-1', 'VINASAT-2', 'VNREDSat-1', 'PicoDragon']);
  await expect(page.locator('[data-planetary="physics"]')).toHaveAttribute('data-earth-map', 'loaded');
  await expect(labels.first()).toHaveAttribute('data-anchor-x', /\d/);
  await expect(labels.first()).toHaveAttribute('style', /--label-offset-x/);
  await expect(labels.first()).toHaveAttribute('style', /--leader-length/);
  expect(await labels.evaluateAll(nodes => nodes.some(node => node.classList.contains('isLeft')))).toBe(false);
  const mapLabels = page.locator('[data-map-label]');
  await expect(mapLabels).toHaveCount(13);
  expect((await mapLabels.allTextContents()).slice(0,3)).toEqual(['Việt Nam', 'Hoàng Sa', 'Trường Sa']);
  const iphoLabels = page.locator('[data-ipho-year]');
  await expect(iphoLabels).toHaveCount(10);
  expect(await iphoLabels.evaluateAll(nodes => nodes.map(node => ({
    label: node.textContent.trim(),
    year: node.dataset.iphoYear,
    hasBreak: Boolean(node.querySelector('br')),
  })))).toEqual([
    { label:'ParisIPhO 2025', year:'2025', hasBreak:true },
    { label:'IsfahanIPhO 2024', year:'2024', hasBreak:true },
    { label:'TokyoIPhO 2023', year:'2023', hasBreak:true },
    { label:'VilniusIPhO 2021', year:'2021', hasBreak:true },
    { label:'Tel AvivIPhO 2019', year:'2019', hasBreak:true },
    { label:'LisbonIPhO 2018', year:'2018', hasBreak:true },
    { label:'YogyakartaIPhO 2017', year:'2017', hasBreak:true },
    { label:'ZurichIPhO 2016', year:'2016', hasBreak:true },
    { label:'MumbaiIPhO 2015', year:'2015', hasBreak:true },
    { label:'AstanaIPhO 2014', year:'2014', hasBreak:true },
  ]);
  const scene = page.locator('[data-planetary="physics"]');
  await expect(scene).toHaveAttribute('data-ipho-city-count', '10');
  const firstTourYear=await scene.getAttribute('data-active-ipho-year');
  let activeCityLayout;
  await expect.poll(async()=>{
    activeCityLayout=await iphoLabels.evaluateAll(nodes=>nodes.filter(node=>Number(getComputedStyle(node).opacity)>.2).map(node=>({
      anchorX:Number(node.dataset.anchorX),anchorY:Number(node.dataset.anchorY),
      labelX:Number(node.dataset.labelX),labelY:Number(node.dataset.labelY),
      leaderLength:parseFloat(node.style.getPropertyValue('--leader-length')),
    })));
    return activeCityLayout.length;
  }).toBe(1);
  expect(Math.abs(activeCityLayout[0].labelX-activeCityLayout[0].anchorX)).toBeLessThan(1.5);
  expect(activeCityLayout[0].leaderLength).toBeLessThan(Math.hypot(activeCityLayout[0].labelX-activeCityLayout[0].anchorX,activeCityLayout[0].labelY-activeCityLayout[0].anchorY));
  await expect.poll(async()=>scene.getAttribute('data-active-ipho-year'),{timeout:7000}).not.toBe(firstTourYear);
  await expect(mapLabels.first()).toHaveAttribute('style', /--leader-length/);
  const nationalLabelLayout = await mapLabels.evaluateAll(nodes => nodes.slice(0, 3).map(node => ({
    anchorX: Number(node.dataset.anchorX),
    anchorY: Number(node.dataset.anchorY),
    labelX: Number(node.dataset.labelX),
    labelY: Number(node.dataset.labelY),
    leaderLength: parseFloat(node.style.getPropertyValue('--leader-length')),
  })));
  nationalLabelLayout.forEach(({ anchorX, anchorY, labelX, labelY, leaderLength }) => {
    const leaderDistance = Math.hypot(labelX - anchorX, labelY - anchorY);
    expect(labelY).toBeLessThan(anchorY);
    expect(leaderLength).toBeLessThan(leaderDistance);
  });
  expect(Math.max(...nationalLabelLayout.map(({ labelY }) => labelY)) - Math.min(...nationalLabelLayout.map(({ labelY }) => labelY))).toBeLessThan(1.5);
  expect(Math.min(...nationalLabelLayout.map(({ labelY }) => labelY))).toBeGreaterThan(activeCityLayout[0].labelY);
  const clearanceRatios = await labels.evaluateAll(nodes => nodes.filter(node => node.dataset.constrained !== 'true').map(node => (
    Math.hypot(Number(node.dataset.labelX) - Number(node.dataset.anchorX), Number(node.dataset.labelY) - Number(node.dataset.anchorY))
    / Number(node.dataset.baseDistance)
  )));
  clearanceRatios.forEach((ratio) => {
    expect(ratio).toBeGreaterThan(.35);
    expect(ratio).toBeLessThan(.65);
  });
  const offsets = await labels.evaluateAll((nodes) => nodes.map((label) => {
    const host = label.closest('[data-planetary]').getBoundingClientRect();
    const marker = label.querySelector('i').getBoundingClientRect();
    return {
      x: Math.abs(marker.left + marker.width / 2 - host.left - Number(label.dataset.anchorX)),
      y: Math.abs(marker.top + marker.height / 2 - host.top - Number(label.dataset.anchorY)),
    };
  }));
  offsets.forEach(({ x, y }) => { expect(x).toBeLessThan(1.5); expect(y).toBeLessThan(1.5); });
});

test('hub renders eight planets with Earth as the Physics space', async ({ page }) => {
  await page.goto('/');
  const gateway = page.getByRole('link', { name: 'Đi xa hơn đến không gian Thiên văn học' });
  await expect(gateway).toHaveAttribute('href', 'https://astronomy.physx-cnh.com');
  await expect(gateway.locator('.deepSpaceCore')).toHaveCount(1);
  await expect(gateway).toBeVisible();
  const gatewayMotion = await gateway.evaluate(node => ({
    animationName: getComputedStyle(node).animationName,
    width: node.getBoundingClientRect().width,
  }));
  expect(gatewayMotion.animationName).toContain('gateway-orbit');
  expect(gatewayMotion.width).toBeLessThanOrEqual(132);
  const planets = page.locator('[data-hub-planet]');
  await expect(planets).toHaveCount(4);
  await expect(page.locator('[data-planetary="hub"]')).toHaveAttribute('data-planet-count', '8');
  const spaces = page.getByRole('navigation', { name: 'Các không gian học tập' });
  await expect(spaces.getByRole('link', { name: 'Vật lý', exact: true })).toHaveAttribute('href', '/physics');
  await expect(spaces.getByRole('link', { name: 'Vật lý', exact: true })).toHaveAttribute('data-hub-planet', '2');
  await expect(spaces.getByRole('link', { name: 'Toán học', exact: true })).toHaveAttribute('href', '/math');
  await expect(spaces.getByRole('link', { name: 'Tin học', exact: true })).toHaveAttribute('href', '/it');
  await expect(spaces.getByRole('link', { name: 'Hóa học', exact: true })).toHaveAttribute('href', '/chemistry');
  await expect(planets.first()).toHaveAttribute('style', /--label-offset-x/);
  await expect(planets.first()).toHaveAttribute('style', /--leader-length/);
  expect(await planets.evaluateAll(links => links.some(link => link.classList.contains('isLeft')))).toBe(false);
  const planetClearanceRatios = await planets.evaluateAll(nodes => nodes.filter(node => node.dataset.constrained !== 'true').map(node => (
    Math.hypot(Number(node.dataset.labelX) - Number(node.dataset.anchorX), Number(node.dataset.labelY) - Number(node.dataset.anchorY))
    / Number(node.dataset.baseDistance)
  )));
  planetClearanceRatios.forEach((ratio) => {
    expect(ratio).toBeGreaterThan(.35);
    expect(ratio).toBeLessThan(.65);
  });
  const planetTargets = await planets.evaluateAll(links => links.map(link => {
    const marker = link.querySelector('i').getBoundingClientRect();
    return document.elementFromPoint(marker.left + marker.width / 2, marker.top + marker.height / 2)?.closest('a')?.getAttribute('href');
  }));
  expect(planetTargets).toEqual(['/math', '/physics', '/it', '/chemistry']);
  for (const route of ['/math', '/it', '/chemistry']) {
    const response = await page.goto(route);
    expect(response.status()).toBe(200);
    await expect(page.getByText('Chưa mở')).toBeVisible();
  }
});

test('legacy activity reel moves automatically without controls', async ({ page }) => {
  await page.goto('/');
  const showcase = page.locator('[data-showcase]');
  await expect(showcase).toBeVisible();
  await expect(showcase.locator('img')).toHaveCount(20);
  await expect(showcase.locator('figcaption, button')).toHaveCount(0);
  const track = showcase.locator('.showcaseTrack');
  const firstTransform = await track.evaluate((node) => getComputedStyle(node).transform);
  await page.waitForTimeout(250);
  expect(await track.evaluate((node) => getComputedStyle(node).transform)).not.toBe(firstTransform);
});

test('activity reel leads to the personal introduction', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.aboutLink span').evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBeGreaterThanOrEqual(12);
  await page.locator('.aboutLink').click();
  await expect(page).toHaveURL('/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chào, mình là Duy.');
  await expect(page.getByText('DUY / DUY247', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /GitHub \/ Duy247/i })).toHaveAttribute('href', 'https://github.com/Duy247/physx-cnh');
});

test('field cards orbit a left-side pivot as the page scrolls', async ({ page }) => {
  await page.goto('/');
  const orbit = page.locator('[data-field-orbit]');
  const cards = orbit.locator('[data-field-card]');
  await expect(cards).toHaveCount(4);
  await orbit.evaluate((node) => scrollTo(0, node.offsetTop));
  await expect(orbit).toHaveAttribute('data-field-index', '0');
  const firstTransform = await cards.first().evaluate((node) => node.style.transform);
  await orbit.evaluate((node) => scrollTo(0, node.offsetTop + (node.offsetHeight - innerHeight) / 3));
  await expect(orbit).toHaveAttribute('data-field-index', '1');
  expect(Math.abs(await orbit.locator('.fieldStage').evaluate((node) => node.getBoundingClientRect().top))).toBeLessThan(2);
  expect(await cards.first().evaluate((node) => node.style.transform)).not.toBe(firstTransform);
});

test('orbit link scopes books and allows changing kind', async ({ page }) => {
  await page.goto('/physics');
  const orbitLink = page.getByRole('link', { name: /Sách chuyên Vật lý/i });
  await expect(orbitLink).toHaveAttribute('href', '/library?kind=book&orbit=1');
  await page.goto('/library?kind=book&orbit=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sách');
  const bookCount = (await (await page.request.get('/library?index=1')).json()).filter(d => d.kind === 'book').length;
  await expect(page.locator('[data-result-count]')).toHaveText(String(bookCount));
  await page.locator('[data-ready]').waitFor();
  if (await page.locator('[data-open]').isVisible()) await page.locator('[data-open]').click();
  await page.locator('[data-kind]').selectOption('paper');
  await expect(page).toHaveURL(/kind=paper/);
  await expect(page).not.toHaveURL(/orbit=1/);
});

test('lesson documents are absent and old lesson filters recover to the full library', async ({ page }) => {
  await page.goto('/library?kind=lesson&orbit=1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thư viện Vật lý');
  const documents = await (await page.request.get('/library?index=1')).json();
  await expect(page.locator('[data-result-count]')).toHaveText(String(documents.length));
  await expect(page.locator('[data-kind] option')).toHaveCount(5);
  await expect(page.locator('[data-kind]')).not.toContainText('Bài học');
  await expect(page).not.toHaveURL(/kind=lesson|orbit=1/);
  const kinds = [...new Set(documents.map(d => d.kind))];
  expect(kinds.sort()).toEqual(['book', 'magazine', 'material', 'paper']);
});

test('paper archive filters by competition and year', async ({ page }) => {
  await page.goto('/library?kind=paper&competition=ipho&year=2024');
  await page.locator('[data-ready]').waitFor();
  if (await page.locator('[data-open]').isVisible()) await page.locator('[data-open]').click();
  await expect(page.locator('[data-competition]')).toBeVisible();
  await expect(page.locator('[data-competition]')).toHaveValue('ipho');
  await expect(page.locator('[data-year]')).toHaveValue('2024');
  await expect(page.locator('.paperGroup > h2')).toContainText('IPhO');
  await expect(page.locator('[data-result-count]')).not.toHaveText('0');
});

test('library never fetches PDFs to render cards and preserves Back state', async ({ page }) => {
  const pdfRequests = [];
  page.on('request', request => {
    if (/\.pdf(?:$|\?)/i.test(request.url())) pdfRequests.push(request.url());
  });
  await page.goto('/library?kind=book&orbit=1');
  const firstMeta = page.locator('.meta').first();
  await expect(firstMeta).toContainText(/\d+ trang/);
  await expect(firstMeta).toContainText(/thêm \d{2}\/\d{2}\/\d{4}/i);
  await expect(firstMeta).not.toContainText(/\b(?:KB|MB|GB)\b/i);
  const prepared = await (await page.request.get('/library?index=1')).json();
  expect(prepared.every((document) => document.addedAt && (document.pages || document.cover === null))).toBe(true);
  expect(prepared.every((document) => !Object.hasOwn(document, 'bytes'))).toBe(true);
  const search = page.getByRole('searchbox');
  await search.fill('Irodov');
  await expect(page).toHaveURL(/q=Irodov/);
  await expect(page.locator('[data-result-count]')).toContainText('4');
  expect(pdfRequests).toEqual([]);

  await page.getByRole('link', { name: /Problems in General Physics/i }).first().click();
  await expect(page).toHaveURL(/\/assets\/v2\/pdfjs\/web\/viewer\.html/);
  await page.goBack();
  await expect(search).toHaveValue('Irodov');
  await expect(page).toHaveURL(/kind=book.*orbit=1.*q=Irodov/);
  await expect(page.locator('[data-result-count]')).toContainText('4');
});

test('relay expands with Vietnamese copy and a stable session source', async ({ page }) => {
  await page.goto('/physics');
  const relay = page.locator('[data-relay]');
  const source = await relay.locator('[data-relay-source]').textContent();
  await relay.locator('summary').click();
  await expect(relay).toHaveAttribute('open', '');
  await expect(relay).toContainText('Tài liệu mới vào quỹ đạo');
  await expect(relay.locator('.transmission li')).toHaveCount(4);
  await expect(relay).not.toContainText('Bài học');
  await page.reload();
  await expect(relay.locator('[data-relay-source]')).toHaveText(source.trim());
});

test('mobile menu closes after navigation', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'Mobile-only navigation behavior.');
  await page.goto('/physics');
  const menu = page.locator('.mobile-menu');
  await menu.locator('summary').click();
  await expect(menu.locator('nav')).toBeVisible();
  await page.getByRole('link', { name: 'Thư viện', exact: true }).last().click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.locator('.mobile-menu nav')).not.toBeVisible();
});

test('locally bundled fonts, covers, scripts and graphs have no missing assets', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One asset pass is sufficient.');
  const missing = [];
  page.on('response', response => {
    if (response.status() === 404) missing.push(response.url());
  });
  for (const path of ['/', '/physics', '/library', '/guides/roadmap', '/guides/research']) {
    await page.goto(path);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(500);
  }
  expect(missing).toEqual([]);
});

test('standard PDF.js viewer reaches late pages', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One PDF engine pass is sufficient.');
  test.skip(Boolean(process.env.PHYSX_SKIP_PDF_TEST), 'PDF blobs are intentionally absent from sparse CI checkout.');
  await page.goto('/document/problems-in-general-physics');
  await expect(page).toHaveURL(/\/assets\/v2\/pdfjs\/web\/viewer\.html/);
  await expect(page.locator('#numPages')).toContainText('402', { timeout: 20_000 });
  await page.waitForFunction(() => window.PDFViewerApplication?.pdfViewer?.pagesCount === 402);
  await page.evaluate(() => { window.PDFViewerApplication.pdfViewer.currentPageNumber = 400; });
  await expect(page.locator('.page[data-page-number="400"] canvas')).toBeVisible({ timeout: 20_000 });
});

test('library appends results and preserves the first card', async ({ page }) => {
  await page.goto('/library');
  await page.locator('[data-ready]').waitFor();
  const first = await page.locator('.card').first().elementHandle();
  await page.locator('[data-more]').click();
  await expect(page.locator('.card')).toHaveCount(60);
  expect(await first.evaluate(node => node.isConnected)).toBe(true);
  await page.locator('[data-view]').click();
  await expect(page.locator('[data-results]')).toHaveClass(/list/);
});

test('reduced motion keeps navigation without loading Three.js', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const modules = [];
  page.on('request', request => { if (request.url().includes('three.module')) modules.push(request.url()); });
  await page.goto('/physics');
  await expect(page.locator('.isFallback [data-satellite]').first()).toBeVisible();
  expect(modules).toEqual([]);
});

test('a missing index preserves server-rendered links', async ({ page }) => {
  await page.route('**/library?index=1', route => route.abort());
  await page.goto('/library');
  await expect(page.locator('[data-loading] button')).toBeVisible();
  await expect(page.locator('.preview a')).toHaveCount(12);
});

test('library HTML, index cache and search responsiveness', async ({ page }, testInfo) => {
  const response = await page.goto('/library');
  const html = await response.body();
  expect(html.length).toBeLessThan(100000);
  expect(html.toString()).not.toContain('id="library-data"');
  await page.locator('[data-ready]').waitFor();
  const index = await page.request.get('/library?index=1');
  const encoded = await page.request.get('/library?index=1', { headers: { 'Accept-Encoding':'gzip' } });
  expect(encoded.headers()['content-encoding']).toBe('gzip');
  expect(await encoded.json()).toEqual(await index.json());
  const etag = index.headers().etag;
  expect(etag).toBeTruthy();
  const cached = await page.request.get('/library?index=1', { headers: { 'If-None-Match': etag } });
  expect(cached.status()).toBe(304);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy();
  const timings = await page.evaluate(() => {
    const field = document.querySelector('[data-search]');
    const samples = [];
    for (const q of ['Irodov','IPHO','dien','điện','Irodov']) {
      field.value = q;
      const start = performance.now();
      field.dispatchEvent(new KeyboardEvent('keydown', { key:'Enter' }));
      samples.push({ q, ms:Math.round(performance.now()-start), count:document.querySelector('[data-result-count]').textContent });
    }
    return samples;
  });
  expect(timings[2].count).toEqual(timings[3].count);
  expect(Number(timings[4].count)).toBeGreaterThan(0);
  console.log('Library benchmark', testInfo.project.name, JSON.stringify({
    htmlBytes:html.length, indexBytes:(await index.body()).length, gzipIndexBytes:gzipSync(await index.body()).length, timings
  }));
});

test('guide outline works independently of canvas', async ({ page }) => {
  const scripts = [];
  page.on('request', req => { if (req.url().includes('/vendor/go.js')) scripts.push(req.url()); });
  await page.goto('/guides/roadmap');
  if (page.viewportSize().width > 760) {
    await page.getByRole('button', { name:'Xem danh sách' }).click();
  } else {
    await expect(page.locator('.studyOutline')).toBeVisible();
    expect(scripts).toHaveLength(0);
  }
  await page.locator('.studyOutline summary').first().click();
  await expect(page.locator('.studyOutline details').first().getByText('Tìm trong thư viện')).toBeVisible();
  await page.locator('.outlineToggle').click();
  await expect(page.locator('[data-diagram] canvas').first()).toBeVisible();
  expect(scripts).toHaveLength(1);
});

test('reader saves the page locally and reopens it from the shelf', async ({ page }) => {
  // The sparse CI checkout does not ship the archive's PDF files.
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    ...Array(2).fill('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << >> >>')
  ];
  let pdf = '%PDF-1.4\n';
  let xref = 'xref\n0 5\n0000000000 65535 f \n';
  objects.forEach((obj, i) => {
    xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
    pdf += (i+1) + ' 0 obj\n' + obj + '\nendobj\n';
  });
  pdf += xref + 'trailer\n<< /Root 1 0 R /Size 5 >>\nstartxref\n' + pdf.length + '\n%%EOF\n';
  await page.route('**/physics/fixture.pdf', route => route.fulfill({ contentType:'application/pdf', body:pdf }));
  await page.goto('/assets/v2/pdfjs/web/viewer.html?file=%2Fphysics%2Ffixture.pdf#page=2');
  await expect(page.locator('#pageNumber')).toHaveValue('2', { timeout:15000 });
  await page.locator('#studyMenu summary').click();
  await page.getByRole('button', {name:'Đánh dấu trang'}).click();
  await expect(page.getByRole('button', {name:'Bỏ dấu trang'})).toBeVisible();
  await page.locator('[data-focus]').click();
  await expect(page.locator('#mainContainer > .toolbar')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mainContainer > .toolbar')).toBeVisible();
  await page.evaluate(() => { window.PDFViewerApplication.pdfViewer.currentPageNumber = 1; });
  await expect(page.locator('#pageNumber')).toHaveValue('1');
  await page.locator('#studyMenu summary').click();
  await page.locator('#studyMenu nav button').click();
  await expect(page.locator('#pageNumber')).toHaveValue('2');
  await page.goto('/library');
  const link = page.locator('[data-shelf] a').first();
  await expect(link).toHaveText('fixture · Trang 2');
  await link.click();
  await expect(page.locator('#pageNumber')).toHaveValue('2');
});

test('secondary pages fit the viewport and broken links offer recovery', async ({ page }) => {
  for (const path of ['/about', '/donate', '/donators', '/legal', '/math', '/not-a-physx-page']) {
    const response = await page.goto(path);
    expect(response.status()).toBe(path === '/not-a-physx-page' ? 404 : 200);
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.locator('main h1, main a, main button').evaluateAll(nodes => nodes.every(el => { const box = el.getBoundingClientRect(); return box.left >= -1 && box.right <= innerWidth + 1; })), path).toBe(true);
  }
  await page.getByRole('searchbox').fill('Irodov');
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/library\?q=Irodov/);
});

test('stale links recover and clearing filters retains the query on mobile', async ({ page }) => {
  await page.goto('/library?kind=paper&year=nosuchyear&language=old&competition=old&q=IPhO');
  await page.locator('[data-ready]').waitFor();
  await expect(page).not.toHaveURL(/year=|language=|competition=/);
  await expect(page.locator('[data-result-count]')).not.toHaveText('0');
  if (page.viewportSize().width <= 760) {
    await page.locator('[data-open]').click();
    await page.locator('[data-filter-clear]').click();
    await expect(page.locator('[data-close]')).toHaveText(/Xem kết quả \(\d+\)/);
    await page.locator('[data-close]').click();
    await expect(page.locator('[data-search]')).toHaveValue('IPhO');
    await expect(page).not.toHaveURL(/kind=/);
  }
});

test('planet and satellite labels fit inside the stage', async ({page}) => {
  for (const path of ['/', '/physics']) {
    await page.goto(path);
    await page.locator('[data-animation-frame]').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const labels = page.locator('[data-satellite] span, [data-hub-planet] span');
    await expect(labels).toHaveCount(4);
    await expect.poll(() => labels.evaluateAll(nodes => nodes.every(el => {
      const rect = el.getBoundingClientRect();
      return rect.left >= 0 && rect.right <= Math.min(document.documentElement.clientWidth, visualViewport.width);
    }))).toBe(true);
  }
});

test('library reuses the initial document links when the index arrives', async ({page}) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/library?index=1', async route => { await gate; await route.continue(); });
  await page.goto('/library', {waitUntil:'domcontentloaded'});
  const first = await page.locator('.preview a').first().elementHandle();
  release();
  await page.locator('[data-ready]').waitFor();
  expect(await first.evaluate(el => el.isConnected)).toBe(true);
  await expect(page.locator('.card')).toHaveCount(30);
});

test('landing shortcuts and IPhO years lead to matching records', async ({page}) => {
  await page.goto('/');
  await page.locator('.atlasPrimary').click();
  await expect(page).toHaveURL('/library');
  await page.goto('/physics');
  const year = page.locator('.atlasYears a').first();
  const selected = (await year.innerText()).match(/\d{4}/)[0];
  await year.click();
  await page.locator('[data-ready]').waitFor();
  await expect(page.locator('.paperGroup > h2').first()).toContainText(selected);
  await expect(page.locator('[data-result-count]')).not.toHaveText('0');
});

test('share links keep exam roles and allow switching between problems and solutions', async ({page}) => {
  await page.goto('/library?kind=paper&competition=ipho&year=2024');
  for (const role of ['problem','solution']) {
    await page.locator('[data-role=' + role + ']').click();
    await expect(page).toHaveURL(new RegExp('role=' + role));
    await page.reload();
    await expect(page.locator('[data-role=' + role + ']')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.paperGroup .card').first()).toHaveAttribute('data-part', role);
    await expect(page.locator('.paperGroup .card:not([data-part=' + role + '])')).toHaveCount(0);
  }
});
