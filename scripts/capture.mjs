import { mkdir } from 'node:fs/promises';
import { launchBrowser } from './browser.mjs';

const outDir = process.argv[2] ?? 'qa';
const url = process.argv[3] ?? 'http://127.0.0.1:5173';
const width = Number(process.argv[4] ?? 1440);
const height = Number(process.argv[5] ?? 900);
const name = process.argv[6] ?? `desktop-${width}`;
await mkdir(outDir, { recursive: true });

const browser = await launchBrowser();
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 1,
  locale: 'zh-CN',
});
const page = await context.newPage();
const logs = [];
page.on('console', (message) => logs.push(`[${message.type()}] ${message.text()}`));
page.on('pageerror', (error) => logs.push(`[pageerror] ${error.message}`));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.screenshot({ path: `${outDir}/${name}.png`, fullPage: process.env.FULL_PAGE === '1' });
console.log(JSON.stringify({
  title: await page.title(),
  h1: await page.locator('h2').allTextContents(),
  logs,
  overflow: await page.evaluate(() => ({
    bodyScrollWidth: document.body.scrollWidth,
    bodyClientWidth: document.body.clientWidth,
    bodyScrollHeight: document.body.scrollHeight,
    bodyClientHeight: document.body.clientHeight,
  })),
}, null, 2));
await browser.close();
