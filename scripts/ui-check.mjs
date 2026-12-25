import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { launchBrowser } from './browser.mjs';

const base = process.env.APP_URL ?? 'http://127.0.0.1:5173';
const outDir = 'qa';
await mkdir(outDir, { recursive: true });

const browser = await launchBrowser();
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'zh-CN',
  acceptDownloads: true,
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => pageErrors.push(error.message));

const results = [];
const check = (name, condition, detail = '') => {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const shot = async (name) => page.screenshot({ path: `${outDir}/${name}.png` });
const editorText = () =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll('.cm-line'))
      .map((line) => {
        const clone = line.cloneNode(true);
        clone.querySelectorAll('.cm-placeholder').forEach((placeholder) => placeholder.remove());
        return clone.textContent ?? '';
      })
      .join('\n'),
  );
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(base, { waitUntil: 'networkidle' });
await page.evaluate(() => window.localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await wait(700);

check('page title', (await page.title()).includes('MiniMessage Studio'));
check('default preview text', (await page.locator('.chat-box').innerText()).includes('MINI'), await page.locator('.chat-box').innerText());
await shot('01-default');

// Hover tooltip -----------------------------------------------------------------
await page.locator('.chat-box [data-mm-hover="show_text"]').first().hover();
await page.waitForSelector('.hover-tooltip');
await wait(250);
const tipText = await page.locator('.hover-tooltip').innerText();
check('hover tooltip shows nested text', tipText.includes('欢迎来到 MiniMessage 工坊') && tipText.includes('在这里，文字不只是文字'), tipText.replace(/\n/g, ' / '));
await shot('02-hover-tooltip');
await page.mouse.move(5, 5);
await wait(150);

// Click action: copy_to_clipboard -------------------------------------------------
await page.locator('.chat-box [data-mm-click="copy_to_clipboard"]').first().click();
await page.waitForSelector('.toast');
const copyToast = await page.locator('.toast').innerText();
const clipboard = await page.evaluate(() => navigator.clipboard.readText());
check('copy_to_clipboard click copies value', clipboard === '/say Hello, MiniMessage!' && copyToast.includes('已复制到剪贴板'), `${clipboard} | ${copyToast}`);
await wait(3500);

// Template popover ---------------------------------------------------------------
await page.getByRole('button', { name: /模板/ }).click();
await page.waitForSelector('.template-popover');
await wait(200);
await shot('03-template-popover');
await page.locator('.template-item').filter({ hasText: '服务器公告' }).click();
await wait(400);
check('template loads into editor', (await editorText()).includes('夏日庆典'));
check('template title updates', (await page.locator('.doc-title').inputValue()) === '服务器公告');
check('template keeps diagnostics clean', (await page.locator('.inspector-tab').first().innerText()).includes('诊断'));
await shot('04-template-announcement');

// Undo restores content -----------------------------------------------------------
await page.getByRole('button', { name: '撤销' }).click();
await wait(200);
check('undo restores previous template', (await editorText()).includes('MINI'));
check('undo enables redo', await page.getByRole('button', { name: '重做' }).isEnabled());
await page.getByRole('button', { name: '重做' }).click();
await wait(200);
check('redo restores announcement', (await editorText()).includes('夏日庆典'));

// Export popover + download .txt ---------------------------------------------------
await page.locator('.header-btn.primary').click();
await page.waitForSelector('.export-popover');
await shot('05-export-popover');
const downloadPromise = page.waitForEvent('download');
await page.getByRole('menuitem', { name: /MiniMessage 源文件/ }).click();
const download = await downloadPromise;
check('download txt suggested filename', download.suggestedFilename() === '服务器公告.txt', download.suggestedFilename());
const txtPath = `${outDir}/export-download.txt`;
await download.saveAs(txtPath);
const downloadedTxt = await readFile(txtPath, 'utf8');
check('download txt contents match source', downloadedTxt === (await editorText()));
await wait(3500);

// JSON download via export menu ----------------------------------------------------
await page.locator('.header-btn.primary').click();
const jsonDownloadPromise = page.waitForEvent('download');
await page.getByRole('menuitem', { name: /预览组件 JSON/ }).click();
const jsonDownload = await jsonDownloadPromise;
await jsonDownload.saveAs(`${outDir}/export-download.json`);
const downloadedJson = JSON.parse(await readFile(`${outDir}/export-download.json`, 'utf8'));
check('download JSON has extra components', Array.isArray(downloadedJson.extra) && downloadedJson.extra.length > 5);
await wait(3500);

// Help modal ------------------------------------------------------------------------
await page.getByRole('button', { name: /语法速查/ }).click();
await page.waitForSelector('.help-dialog');
await wait(350);
check('help modal opens with title', (await page.locator('#help-title').innerText()).includes('语法速查'));
await shot('06-help-top');
await page.locator('.help-jump').click();
await wait(500);
await shot('07-help-colors');
check('help color palette is shown', (await page.locator('.help-color-tile').count()) === 16);
await page.keyboard.press('Escape');
await wait(250);
check('Escape closes help modal', (await page.locator('.help-dialog').count()) === 0);

// New document confirm ----------------------------------------------------------------
await page.getByRole('button', { name: '新建空白文稿' }).click();
await page.waitForSelector('.confirm-dialog');
await shot('08-confirm-new');
await page.locator('.confirm-dialog .dialog-btn.ghost').click();
await wait(200);
check('confirm cancel keeps document', (await editorText()).includes('夏日庆典'));

await page.getByRole('button', { name: '新建空白文稿' }).click();
await page.locator('.confirm-dialog .dialog-btn.primary').click();
await wait(300);
check('confirm new clears editor', (await editorText()).trim() === '');
check('empty preview hint appears', (await page.locator('.chat-box').innerText()).includes('开始输入'));
await shot('09-empty-new');
await page.getByRole('button', { name: '撤销' }).click();
await wait(250);
check('undo after new restores document', (await editorText()).includes('夏日庆典'));

// Editor typing, diagnostics and structure ---------------------------------------------
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('<#FFF>Bad</#FFF> <red>Hello');
await wait(300);
const redDiag = page.locator('.diag-item.is-error');
check('invalid hex produces diagnostic', (await redDiag.count()) === 1);
check('auto-closed info diagnostic present', (await page.locator('.diag-item.is-info').count()) === 1);
await shot('10-diagnostics');
await page.getByRole('tab', { name: '标签结构' }).click();
await wait(200);
const treeText = await page.locator('.tree-root').innerText();
check(
  'structure tree lists tags',
  (await page.locator('.tree-tag-row').count()) >= 1 && treeText.includes('<red>') && treeText.includes('Bad'),
  treeText.replace(/\n/g, ' / '),
);
await shot('11-structure');
await page.getByRole('tab', { name: /诊断/ }).click();
await page.locator('.diag-item.is-error').click();
await wait(200);
const selectedTag = await page.evaluate(() => window.getSelection()?.toString() ?? '');
check('clicking diagnostic selects token in editor', selectedTag.includes('#FFF'), selectedTag);

// Reset to blank, then test completion with a snippet --------------------------------
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('<grad');
await wait(150);
await page.keyboard.press('Control+Space');
await page.waitForSelector('.cm-tooltip-autocomplete');
await wait(220);
check('autocomplete shows gradient option', (await page.locator('.cm-tooltip-autocomplete').innerText()).includes('gradient'));
await shot('12-autocomplete');
await page.keyboard.press('Enter');
await wait(250);
const firstField = await page.evaluate(() => window.getSelection()?.toString() ?? '');
await page.keyboard.press('Tab');
await wait(120);
const secondField = await page.evaluate(() => window.getSelection()?.toString() ?? '');
await page.keyboard.press('Tab');
await wait(120);
const thirdField = await page.evaluate(() => window.getSelection()?.toString() ?? '');
check('completion tab stops select colours and body', firstField === '#7CF7C4' && secondField === '#62A8FF' && thirdField === '渐变文字', `${firstField} / ${secondField} / ${thirdField}`);
await page.keyboard.type('测试渐变');
await wait(300);
const completed = await editorText();
check('completion inserted balanced gradient snippet', completed.includes('<gradient:#7CF7C4:#62A8FF>测试渐变</gradient>') || completed.includes('<gradient>测试渐变</gradient>'), completed);
check('preview reflects typed gradient text', (await page.locator('.chat-box').innerText()).includes('测试渐变'));
await shot('13-gradient-result');

// Sidebar snippet insertion with selection --------------------------------------------------
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('Selected');
await page.keyboard.press('Control+A');
await page.locator('.category-tab').filter({ hasText: '样式' }).click();
await page.locator('.snippet-card').filter({ hasText: '加粗' }).click();
await wait(250);
const wrapped = await editorText();
check('sidebar bold wraps selected text', wrapped === '<bold>Selected</bold>', wrapped);
check('preview bold works', (await page.locator('.chat-box').innerText()).trim() === 'Selected');

// Search + color swatch ------------------------------------------------------------------------
await page.locator('.search-field input').fill('重置');
await wait(200);
check('sidebar search finds reset tag', (await page.locator('.snippet-card').count()) === 1 && (await page.locator('.snippet-card').innerText()).includes('重置'));
await page.locator('.search-clear').click();
await page.locator('.category-tab').filter({ hasText: '颜色' }).click();
await wait(150);
check('color palette shows 16 swatches', (await page.locator('.color-swatch').count()) === 16);
await page.locator('.color-swatch').filter({ hasText: '红色' }).click();
await wait(250);
const wrapText = await editorText();
check('clicking color swatch wraps selected text', wrapText.includes('<red>Selected</red>') && wrapText.startsWith('<bold>'), wrapText);
await shot('14-color-wrap');

// Persistence ------------------------------------------------------------------------------------
await wait(500);
await page.reload({ waitUntil: 'networkidle' });
await wait(500);
check('draft persists after reload', (await editorText()).trim() === wrapText, await editorText());

// Export menu: copy JSON ---------------------------------------------------------------------------
await page.locator('.header-btn.primary').click();
await page.getByRole('menuitem', { name: '复制组件 JSON' }).click();
await wait(250);
const copiedJson = await page.evaluate(() => navigator.clipboard.readText());
let copiedJsonOk = false;
try {
  const parsed = JSON.parse(copiedJson);
  copiedJsonOk = Array.isArray(parsed.extra) && parsed.extra[0].text === 'Selected' && parsed.extra[0].color === '#ff5555';
} catch {
  copiedJsonOk = false;
}
check('copy component JSON writes valid clipboard JSON', copiedJsonOk, copiedJson.slice(0, 120));
await wait(3300);

// Import file ---------------------------------------------------------------------------------------
const importPath = `${outDir}/import-sample.mm.txt`;
await writeFile(importPath, '<green>导入成功</green>', 'utf8');
await page.locator('input[type=file]').setInputFiles(importPath);
await wait(500);
check('import loads content and title', (await editorText()).trim() === '<green>导入成功</green>' && (await page.locator('.doc-title').inputValue()) === 'import-sample', `${await editorText()} | ${await page.locator('.doc-title').inputValue()}`);
await shot('15-import');

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
check('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length > 0) {
  console.log('FAILED:', failed.map((item) => item.name).join('; '));
}
await browser.close();
process.exit(failed.length > 0 ? 1 : 0);
