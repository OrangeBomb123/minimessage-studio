import { mkdir } from 'node:fs/promises';
import { launchBrowser } from './browser.mjs';

const base = process.env.APP_URL ?? 'http://127.0.0.1:5173';
const outDir = 'qa';
await mkdir(outDir, { recursive: true });
const browser = await launchBrowser();

const results = [];
const check = (name, condition, detail = '') => {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function withinViewport(page, locator, label) {
  const box = await locator.boundingBox();
  const vp = page.viewportSize();
  const ok = Boolean(box && vp && box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width + 0.5 && box.y + box.height <= vp.height + 0.5);
  check(`${label} stays inside viewport`, ok, box ? JSON.stringify({ x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height), vw: vp.width, vh: vp.height }) : 'no box');
  return box;
}

// Popover containment at key desktop widths --------------------------------------------
for (const [width, height] of [[1440, 900], [1280, 800], [1024, 768], [768, 1024], [640, 900], [521, 860]]) {
  const page = await browser.newPage({ viewport: { width, height }, locale: 'zh-CN' });
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(250);
  await page.locator('button[title="载入示例模板"]').click();
  await page.waitForSelector('.template-popover');
  await withinViewport(page, page.locator('.template-popover'), `template popover @ ${width}`);
  await page.keyboard.press('Escape');
  await page.locator('.header-btn.primary').click();
  await page.waitForSelector('.export-popover');
  await withinViewport(page, page.locator('.export-popover'), `export popover @ ${width}`);
  const metrics = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
    sh: document.documentElement.scrollHeight,
    ih: window.innerHeight,
  }));
  check(`no horizontal overflow @ ${width}`, metrics.sw <= metrics.iw, JSON.stringify(metrics));
  await page.close();
}

// Phone end-to-end -----------------------------------------------------------------------------
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', permissions: ['clipboard-read', 'clipboard-write'] });
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => window.localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(300);
await page.screenshot({ path: `${outDir}/m01-default-top.png` });
check('mobile undo/redo toolbar buttons visible', await page.locator('.mobile-tool-group .tool-btn').first().isVisible());
check('desktop history group hidden on mobile', !(await page.locator('.history-group').isVisible()));
const titleBox = await page.locator('.doc-title').boundingBox();
check('mobile title has usable width', Boolean(titleBox && titleBox.width >= 110), JSON.stringify(titleBox));

// Drawer
await page.getByRole('button', { name: '打开素材库' }).click();
await page.waitForSelector('.sidebar.is-open');
await page.waitForTimeout(320);
await withinViewport(page, page.locator('.sidebar'), 'mobile drawer');
await page.screenshot({ path: `${outDir}/m02-drawer.png` });
check('drawer lists common snippets', (await page.locator('.snippet-card').count()) >= 6);
await page.locator('.snippet-card').filter({ hasText: '渐变文字' }).click();
await page.waitForTimeout(350);
check('drawer closes after inserting snippet', (await page.locator('.sidebar.is-open').count()) === 0);
const lines = await page.evaluate(() => Array.from(document.querySelectorAll('.cm-line')).map((line) => {
  const clone = line.cloneNode(true);
  clone.querySelectorAll('.cm-placeholder').forEach((node) => node.remove());
  return clone.textContent ?? '';
}).join('\n'));
check('mobile snippet insertion works', lines.includes('<gradient:#7CF7C4:#62A8FF>渐变文字</gradient>'), lines.slice(0, 140));
check('mobile preview updates after insertion', (await page.locator('.chat-box').innerText()).includes('渐变文字'));
await page.locator('.preview-panel').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: `${outDir}/m03-preview.png` });

// Template popover on phone
await page.getByRole('button', { name: '打开素材库' }).click();
await page.waitForSelector('.sidebar.is-open');
await page.locator('.drawer-backdrop').click({ position: { x: 370, y: 400 } });
await page.waitForTimeout(300);
await page.locator('button[title="载入示例模板"]').click();
await page.waitForSelector('.template-popover');
await withinViewport(page, page.locator('.template-popover'), 'mobile template popover');
await page.screenshot({ path: `${outDir}/m04-template-popover.png` });
await page.locator('.template-item').filter({ hasText: '物品展示' }).click();
await page.waitForTimeout(400);
check('mobile template loads', (await page.locator('.doc-title').inputValue()) === '物品展示');
check('mobile template selection marker is visible in preview', (await page.locator('.chat-box').innerText()).includes('今日推荐装备'));

// Mobile help modal
await page.getByRole('button', { name: '打开素材库' }).click();
await page.waitForSelector('.sidebar.is-open');
await page.locator('.help-card').click();
await page.waitForSelector('.help-dialog');
await page.waitForTimeout(350);
await withinViewport(page, page.locator('.help-dialog'), 'mobile help dialog');
await page.screenshot({ path: `${outDir}/m05-help.png` });
await page.locator('.help-nav-item').filter({ hasText: '让文字可交互' }).click();
await page.waitForTimeout(450);
await page.screenshot({ path: `${outDir}/m06-help-interaction.png` });
await page.getByRole('button', { name: '关闭语法速查' }).click();
await page.waitForTimeout(200);
check('mobile help closes', (await page.locator('.help-dialog').count()) === 0);

// Canvas mode and immersive preview
await page.locator('.segmented button').filter({ hasText: '画布' }).click();
await page.waitForTimeout(250);
check('canvas mode hides scene HUD', (await page.locator('.hotbar-wrap').count()) === 0 && (await page.locator('.preview-stage.is-canvas').count()) === 1);
await page.locator('.preview-panel').scrollIntoViewIfNeeded();
await page.waitForTimeout(200);
await page.screenshot({ path: `${outDir}/m07-canvas.png` });
await page.locator('button[title="展开实时预览"]').click();
await page.waitForTimeout(300);
await withinViewport(page, page.locator('.preview-panel.is-expanded'), 'mobile expanded preview');
await page.screenshot({ path: `${outDir}/m08-expanded.png` });
await page.keyboard.press('Escape');
await page.waitForTimeout(250);
check('expanded preview closes with Escape', (await page.locator('.preview-panel.is-expanded').count()) === 0);

check('no mobile page errors', pageErrors.length === 0, pageErrors.join(' | '));
check('no mobile console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) console.log('FAILED:', failed.map((item) => item.name).join('; '));
await browser.close();
process.exit(failed.length ? 1 : 0);
