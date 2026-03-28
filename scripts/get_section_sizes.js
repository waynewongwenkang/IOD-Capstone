const puppeteer = require('puppeteer');

async function getSizes(url) {
  const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1200 });
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
  // small delay to allow client-side scripts to render
  await new Promise((r) => setTimeout(r, 500));

  const selectors = ['#introduction', '#introduction > div', '#introduction #intro-content', '#problem-statement', '#phase1', '#phase1-methodology', '#phase1-analysis'];
  const results = {};
  for (const sel of selectors) {
    const exists = await page.$(sel);
    if (!exists) {
      results[sel] = null;
      continue;
    }
    const rect = await page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        minHeight: window.getComputedStyle(el).minHeight,
        paddingTop: window.getComputedStyle(el).paddingTop,
        paddingBottom: window.getComputedStyle(el).paddingBottom,
      };
    }, sel);
    results[sel] = rect;
  }

  await browser.close();
  return results;
}

(async () => {
  const url = process.argv[2] || 'http://localhost:3000';
  try {
    const res = await getSizes(url);
    console.log('Section sizes for', url);
    console.log(JSON.stringify(res, null, 2));
  } catch (err) {
    console.error('Error:', err);
    process.exit(2);
  }
})();