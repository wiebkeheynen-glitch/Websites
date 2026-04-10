/**
 * screenshot.mjs — Take screenshots of the site using puppeteer-core + local Chrome
 * Usage: node screenshot.mjs <url> [label]
 * Example: node screenshot.mjs http://localhost:3000
 *          node screenshot.mjs http://localhost:3000 hero
 */
import puppeteer from 'puppeteer-core';
import { writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const URL_ARG   = process.argv[2] || 'http://localhost:3000';
const LABEL_ARG = process.argv[3] || '';

// macOS Chrome path
const CHROME_PATHS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
];

const chromePath = CHROME_PATHS.find(p => existsSync(p));
if (!chromePath) {
  console.error('Could not find Chrome/Chromium. Install Google Chrome and retry.');
  process.exit(1);
}

// Auto-increment screenshot filename
const screenshotDir = join(__dirname, 'temporary screenshots');
await mkdir(screenshotDir, { recursive: true });

async function nextScreenshotNumber() {
  const { readdirSync } = await import('fs');
  try {
    const files = readdirSync(screenshotDir)
      .filter(f => f.startsWith('screenshot-') && f.endsWith('.png'))
      .map(f => parseInt(f.match(/screenshot-(\d+)/)?.[1] || '0'))
      .filter(n => !isNaN(n));
    return files.length > 0 ? Math.max(...files) + 1 : 1;
  } catch { return 1; }
}

const n       = await nextScreenshotNumber();
const suffix  = LABEL_ARG ? `-${LABEL_ARG}` : '';
const outFile = join(screenshotDir, `screenshot-${n}${suffix}.png`);

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

console.log(`  Navigating to ${URL_ARG} …`);
await page.goto(URL_ARG, { waitUntil: 'networkidle2', timeout: 30000 });
await new Promise(r => setTimeout(r, 2000)); // let animations settle

await page.screenshot({ path: outFile, fullPage: false });
console.log(`  Screenshot saved → temporary screenshots/screenshot-${n}${suffix}.png`);

await browser.close();
