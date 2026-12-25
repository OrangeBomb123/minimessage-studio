import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchBrowser } from './browser.mjs';

const outDir = 'qa';
await mkdir(outDir, { recursive: true });
const fileUrl = pathToFileURL(path.resolve('dist/index.html')).href;
const browser = await launchBrowser();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const page = await context.newPage();
const errors = [];
const consoleErrors = [];
const requests = [];
const failedRequests = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('request', (request) => requests.push(request.url()));
page.on('requestfailed', (request) => failedRequests.push(`${request.url()} — ${request.failure()?.errorText}`));

const results = [];
const check = (name, condition, detail = '') => {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

await page.goto(fileUrl, { waitUntil: 'networkidle' });
await page.waitForTimeout(700);

check('offline single file renders', (await page.locator('.chat-box').innerText()).includes('MINI MESSAGE') && (await page.locator('.cm-content').innerText()).includes('gradient'));
check('offline file has no external page requests', requests.every((url) => url.startsWith('file:') || url.startsWith('data:') || url.startsWith('blob:')), requests.filter((url) => !url.startsWith('file:') && !url.startsWith('data:') && !url.startsWith('blob:')).join(' | '));
check('no failed requests', failedRequests.length === 0, failedRequests.join(' | '));
check('bundled fonts are available offline', await page.evaluate(() => document.fonts.check('500 16px "Pixelify Sans"') && document.fonts.check('14px "JetBrains Mono Variable"') && document.fonts.check('14px "Space Grotesk Variable"')));
await page.waitForTimeout(500);
check('localStorage draft saves on file://', (await page.locator('.save-state').innerText()).includes('已保存到本机'), await page.locator('.save-state').innerText());
await page.screenshot({ path: `${outDir}/offline-default.png` });

// Clipboard + download from a file:// page
await page.getByRole('button', { name: '复制 MiniMessage' }).click();
await page.waitForTimeout(350);
const copyToast = await page.locator('.toast').innerText().catch(() => '');
check('copy works from offline file', copyToast.includes('已复制 MiniMessage 源文本'), copyToast);
await page.waitForTimeout(3400);

const downloadPromise = page.waitForEvent('download');
await page.locator('.header-btn.primary').click();
await page.getByRole('menuitem', { name: /MiniMessage 源文件/ }).click();
const download = await downloadPromise;
await download.saveAs(`${outDir}/offline-export.txt`);
const exported = await readFile(`${outDir}/offline-export.txt`, 'utf8');
check('download works from offline file', download.suggestedFilename() === '欢迎使用 MiniMessage.txt' && exported.includes('<gradient:#7CF7C4:#62A8FF>'), download.suggestedFilename());
await page.waitForTimeout(3400);

// Edit, wait for autosave, reload and confirm persistence.
await page.locator('.cm-content').click();
await page.keyboard.press('Control+A');
await page.keyboard.type('<bold>离线测试</bold>');
await page.waitForTimeout(700);
check('autosave after editing offline file', (await page.locator('.save-state').innerText()).includes('已保存到本机'), await page.locator('.save-state').innerText());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(600);
const afterReload = await page.evaluate(() => Array.from(document.querySelectorAll('.cm-line')).map((line) => {
  const clone = line.cloneNode(true);
  clone.querySelectorAll('.cm-placeholder').forEach((node) => node.remove());
  return clone.textContent ?? '';
}).join('\n'));
check('offline draft persists after reload', afterReload.trim() === '<bold>离线测试</bold>' && (await page.locator('.chat-box').innerText()).trim() === '离线测试', `${afterReload} | ${await page.locator('.chat-box').innerText()}`);
check('offline file has no page errors', errors.length === 0, errors.join(' | '));
check('offline file has no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((item) => !item.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) console.log('FAILED:', failed.map((item) => item.name).join('; '));
await browser.close();
process.exit(failed.length ? 1 : 0);
