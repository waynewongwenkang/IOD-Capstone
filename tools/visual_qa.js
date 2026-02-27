const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

async function run() {
  const outDir = path.resolve(__dirname, '..', 'tmp_screenshots');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  const url = 'http://localhost:3000/';

  const viewports = [
    { name: 'mobile-375', width: 375, height: 800 },
    { name: 'tablet-768', width: 768, height: 1024 },
    { name: 'desktop-1200', width: 1200, height: 900 },
  ];

  for (const vp of viewports) {
    await page.setViewport({ width: vp.width, height: vp.height });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    // wait a short time for animations
    await new Promise((r) => setTimeout(r, 600));
    const file = path.join(outDir, `${vp.name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log('Saved', file);
  }

  await browser.close();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
