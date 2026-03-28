const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

// Usage:
// node scripts/print_subsections_pdf.js "http://localhost:3000/phase2#phase2-anchor-stability,http://localhost:3000/phase1#some-section"
// Or run with no args to print defaults (home and phase pages)

(async () => {
  try {
    const arg = process.argv[2] || '';
    const landscape = true; // user requested landscape pages
    const outDir = path.resolve(__dirname, '..', 'outputs');
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

    const defaults = [
      'http://localhost:3000/',
      'http://localhost:3000/phase1',
      'http://localhost:3000/phase2',
      'http://localhost:3000/phase3',
    ];

    const urls = arg ? arg.split(',').map((u) => u.trim()).filter(Boolean) : defaults;

    const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();

    // Desired pixel size per page (user-specified)
    const PAGE_WIDTH = 2537;
    const PAGE_HEIGHT = 989;

    // Set viewport to exactly the requested pixel dimensions so the PDF captures that frame
    await page.setViewport({ width: PAGE_WIDTH, height: PAGE_HEIGHT });
    await page.emulateMediaType('screen');

    for (const u of urls) {
      const name = u.replace(/https?:\/\//, '').replace(/[\/?#:&=]/g, '_');
      const targetPath = path.join(outDir, `${name}.pdf`);
      console.log(`Printing ${u} → ${targetPath} (${PAGE_WIDTH}x${PAGE_HEIGHT}, landscape=${landscape})`);
      const res = await page.goto(u, { waitUntil: 'networkidle2', timeout: 60000 });
      if (!res || !res.ok()) {
        console.warn(`Warning: got non-ok response for ${u}: ${res && res.status()}`);
      }
      // allow client-side scripts to stabilise
      await page.waitForTimeout(800);

      await page.pdf({
        path: targetPath,
        printBackground: true,
        width: `${PAGE_WIDTH}px`,
        height: `${PAGE_HEIGHT}px`,
        landscape,
        margin: { top: 0, right: 0, bottom: 0, left: 0 },
        preferCSSPageSize: false,
      });

      console.log(`Saved ${targetPath}`);
    }

    await browser.close();
    console.log('All PDFs generated in', outDir);
  } catch (err) {
    console.error('Error generating PDFs:', err);
    process.exitCode = 1;
  }
})();
