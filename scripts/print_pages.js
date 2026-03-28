const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

(async () => {
  try {
    const landscape = process.argv.includes('--landscape');
    const outDir = path.resolve(__dirname, '..', 'outputs');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    const pages = [
      { url: 'http://localhost:3000/', name: 'intro' },
      { url: 'http://localhost:3000/phase1', name: 'phase1' },
      { url: 'http://localhost:3000/phase2', name: 'phase2' },
      { url: 'http://localhost:3000/phase3', name: 'phase3' },
    ];

    const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.setViewport({ width: landscape ? 1440 : 1200, height: 900 });
    await page.emulateMediaType('screen');

    for (const p of pages) {
      const suffix = landscape ? '_landscape' : '';
      const targetPath = path.join(outDir, `${p.name}${suffix}.pdf`);
      console.log(`Printing ${p.url} → ${targetPath} (landscape=${landscape})`);
      const response = await page.goto(p.url, { waitUntil: 'networkidle2', timeout: 60000 });
      if (!response || !response.ok()) {
        console.warn(`Warning: got non-ok response for ${p.url}: ${response && response.status()}`);
      }
      // small delay to allow any client-side layout
      await new Promise((res) => setTimeout(res, 1000));
      await page.pdf({
        path: targetPath,
        format: 'A4',
        landscape,
        printBackground: true,
        margin: { top: '16mm', right: '12mm', bottom: '16mm', left: '12mm' },
        preferCSSPageSize: true,
      });
      console.log(`Saved ${targetPath}`);
    }

    await browser.close();
    console.log('All PDFs generated in', outDir);
  } catch (err) {
    console.error('Error generating PDFs:', err);
    process.exit(1);
  }
})();
