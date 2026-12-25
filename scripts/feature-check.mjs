import { mkdir } from 'node:fs/promises';
import { launchBrowser } from './browser.mjs';

const base = process.env.APP_URL ?? 'http://127.0.0.1:5173';
const outDir = 'qa';
await mkdir(outDir, { recursive: true });
const browser = await launchBrowser();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'zh-CN',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
const results = [];
const check = (name, condition, detail = '') => {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => page.waitForTimeout(ms);
const shot = (name) => page.screenshot({ path: `${outDir}/${name}.png` });
const editorText = () =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('.cm-line'))
      .map((line) => {
        const clone = line.cloneNode(true);
        clone.querySelectorAll('.cm-placeholder').forEach((node) => node.remove());
        return clone.textContent ?? '';
      })
      .join('\n'),
  );
const openTemplate = async (name) => {
  await page.locator('button[title="载入示例模板"]').click();
  await page.waitForSelector('.template-popover');
  await page.locator('.template-item').filter({ hasText: name }).click();
  await wait(450);
};

await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => window.localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await wait(500);

// Every template must load, preview, and be diagnosis-clean ----------------------------
for (const [name, file] of [
  ['欢迎使用', 'welcome'],
  ['服务器公告', 'announcement'],
  ['物品展示', 'item'],
  ['彩虹派对', 'rainbow'],
  ['交互菜单', 'menu'],
]) {
  await openTemplate(name);
  const errors = await page.locator('.diag-item.is-error, .diag-item.is-warning').count();
  const preview = await page.locator('.chat-box').innerText();
  check(`template「${name}」diagnostics clean`, errors === 0, `${errors} warnings/errors`);
  check(`template「${name}」has visible preview`, preview.trim().length > 10, preview.slice(0, 60).replace(/\n/g, ' / '));
  const fits = await page.evaluate(() => {
    const box = document.querySelector('.chat-box');
    if (!box) return null;
    return { scrollH: box.scrollHeight, clientH: box.clientHeight, scrollW: box.scrollWidth, clientW: box.clientWidth };
  });
  console.log(`      chat box ${JSON.stringify(fits)}`);
  if (file !== 'welcome') await shot(`tpl-${file}`);
}

// show_item hover tooltip -----------------------------------------------------------------
await openTemplate('物品展示');
await page.locator('.chat-box [data-mm-hover="show_item"]').first().hover();
await page.waitForSelector('.hover-tooltip');
await wait(250);
const itemTip = await page.locator('.hover-tooltip').innerText();
check('show_item tooltip renders item card', itemTip.includes('钻石剑') && itemTip.includes('enchantments'), itemTip.replace(/\n/g, ' / '));
await shot('item-tooltip');
await page.mouse.move(4, 4);
await wait(200);

// run_command click -> preview toast, no navigation ------------------------------------------
await openTemplate('交互菜单');
const urlBefore = page.url();
await page.locator('.chat-box [data-mm-click="run_command"]').first().click();
await wait(250);
const runToast = await page.locator('.toast').innerText();
check('run_command click is simulated, not executed', runToast.includes('没有发送到服务器') && page.url() === urlBefore, runToast);
await wait(3400);

// shift-click insertion -----------------------------------------------------------------------
await page.locator('.chat-box [data-mm-insert="true"]').first().click({ modifiers: ['Shift'] });
await wait(250);
const insertionClipboard = await page.evaluate(() => navigator.clipboard.readText());
const insertToast = await page.locator('.toast').innerText();
check('shift-click insertion copies the insert text', insertionClipboard === '/event join' && insertToast.includes('已复制插入文本'), `${insertionClipboard} | ${insertToast}`);
await wait(3400);

// Toolbar wrap and unwrap --------------------------------------------------------------------------
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('hello');
await page.keyboard.press('Control+A');
await page.getByRole('button', { name: '加粗', exact: true }).click();
await wait(200);
check('bold toolbar button wraps selection', (await editorText()).trim() === '<bold>hello</bold>', await editorText());
await page.getByRole('button', { name: '加粗', exact: true }).click();
await wait(200);
check('bold toolbar button unwraps when clicked again', (await editorText()).trim() === 'hello', await editorText());

// No selection insert, placeholder selection, and typing replacement
await page.locator('.cm-content').click();
await page.keyboard.press('Control+End');
await page.getByRole('button', { name: '斜体', exact: true }).click();
await wait(200);
check('toolbar inserts a template when selection is empty', (await editorText()).includes('<italic>斜体文字</italic>'), await editorText());
await page.keyboard.type('斜体');
await wait(200);
check('placeholder is selected and replaced by typing', (await editorText()).includes('<italic>斜体</italic>'), await editorText());

// Save shortcut -------------------------------------------------------------------------------------
await page.keyboard.press('Control+s');
await wait(250);
const saveToast = await page.locator('.toast').innerText();
check('Ctrl+S saves and confirms', saveToast.includes('文稿已保存到本机'), saveToast);
await wait(3400);

// Desktop canvas mode ----------------------------------------------------------------------------------
await openTemplate('欢迎使用');
await page.locator('.segmented button').filter({ hasText: '画布' }).click();
await wait(300);
check('desktop canvas mode active', (await page.locator('.preview-stage.is-canvas').count()) === 1);
await shot('canvas-desktop');
await page.locator('button[title="展开实时预览"]').click();
await wait(350);
const expandedBox = await page.locator('.preview-panel.is-expanded').boundingBox();
check('desktop expanded preview fills viewport inset', Boolean(expandedBox && Math.abs(expandedBox.x - 14) < 1 && Math.abs(expandedBox.y - 14) < 1 && Math.abs(expandedBox.x + expandedBox.width - 1426) < 1 && Math.abs(expandedBox.y + expandedBox.height - 886) < 1), JSON.stringify(expandedBox));
await shot('expanded-desktop');
await page.keyboard.press('Escape');
await wait(250);
check('desktop expanded closes with Escape', (await page.locator('.preview-panel.is-expanded').count()) === 0);

// Fullscreen (scene) screenshot ------------------------------------------------------------------------
await page.locator('.segmented button').filter({ hasText: '场景' }).click();
await page.locator('button[title="展开实时预览"]').click();
await wait(350);
await shot('expanded-scene-desktop');
await page.keyboard.press('Escape');

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) console.log('FAILED:', failed.map((item) => item.name).join('; '));
await browser.close();
process.exit(failed.length ? 1 : 0);
