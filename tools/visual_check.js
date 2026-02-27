const puppeteer = require('puppeteer');

async function check() {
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
    await new Promise((r) => setTimeout(r, 300));

    const results = {};
    results.viewport = vp.name;
    results.h1 = await page.$eval('h1', (el) => el.textContent?.trim().slice(0, 60));
    results.heroFigure = await page.$$eval('svg', (svgs) => svgs.length);
    results.datasetBadge = await page.$eval('#intro-content p', (p) => p.textContent?.trim());
    const bodyText = await page.evaluate(() => document.body.innerText || '');
    results.datasetBadgePresent = bodyText.includes('9,361,444') || bodyText.includes('9,361,444 patents');
    results.navPresent = await page.$$eval('nav, .nav-inner', (n) => n.length > 0);

    console.log(JSON.stringify(results));
  }

  await browser.close();
}

check().catch((err) => { console.error(err); process.exit(1); });
