// scripts/export_phase_pdf.js
// Usage: node export_phase_pdf.js <url> <out.pdf> [--landscape] [--no-per-section]
// Example: node export_phase_pdf.js http://localhost:3000 app.pdf --landscape
// Per-subsection page breaks are ON by default. Pass --no-per-section to disable.

const puppeteer = require('puppeteer');

async function run() {
  const url = process.argv[2] || 'http://localhost:3000/';
  const out = process.argv[3] || 'site_export.pdf';
  // Optional flags
  const landscape = process.argv.includes('--landscape');
  // Per-subsection page breaks are ON by default; pass --no-per-section to disable.
  const perSection = !process.argv.includes('--no-per-section');

  const timeoutArg = process.argv.find(a => a.startsWith('--timeout='));
  const timeout = timeoutArg ? parseInt(timeoutArg.split('=')[1], 10) : 300000;
  const waitUntilArg = process.argv.find(a => a.startsWith('--waitUntil='));
  const waitUntil = waitUntilArg ? waitUntilArg.split('=')[1] : 'domcontentloaded';

  console.log(`Rendering ${url} → ${out} (landscape=${landscape}, perSection=${perSection})`);
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: puppeteer.executablePath(),
    protocolTimeout: 300000,
    timeout: 60000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    // Use 0 (no timeout) for navigation — domcontentloaded fires near-instantly on this app;
    // the post-load wait below handles actual JS/chart rendering time.
    page.setDefaultNavigationTimeout(0);
    page.setDefaultTimeout(0);
    await page.setViewport({ width: 1280, height: 900 });
    // Prefer screen media to ensure layout matches what you see in browser
    await page.emulateMediaType('screen');
    await page.goto(url, { waitUntil, timeout: 0 });

    // Wait for client-side charts to render
    await new Promise((res) => setTimeout(res, 12000));

    // Freeze all animations/transitions so Chrome isn't busy during pdf()
    await page.addStyleTag({ content: '*, *::before, *::after { animation: none !important; transition: none !important; }' });
    await new Promise((res) => setTimeout(res, 500));

    // Inject print-specific CSS (on by default).
    // Each <section> AND each direct subsection <div> tagged with an id starting
    // with "phase" gets its own PDF page, scaled to fit within the page bounds.
    if (perSection) {
      const printCss = `@media print {
        html, body { height: 100%; margin: 0; }
        body { margin: 0; }

        /* Every <section> = one page */
        section {
          display: block;
          box-sizing: border-box;
          break-after: page;
          page-break-after: always;
          break-inside: avoid;
          /* Scale content to fit the physical page */
          transform-origin: top left;
          overflow: hidden;
        }

        /* Every direct subsection div with an id (e.g. id starts with "phase") = one page */
        section > div[id],
        div[id^="phase"] > section,
        div[id^="phase"] > div[id] {
          display: block;
          box-sizing: border-box;
          break-after: page;
          page-break-after: always;
          break-inside: avoid;
          overflow: hidden;
        }

        /* Prevent images/SVGs/charts from overflowing */
        img, svg, canvas { max-width: 100% !important; height: auto !important; }
      }`;
      await page.addStyleTag({ content: printCss });
      // Give browser a moment to apply injected styles
      await page.evaluate(() => new Promise((r) => setTimeout(r, 300)));
    }

    // Optional: ensure the Phase 2 section is loaded (if you want specific anchor)
    // await page.waitForSelector('#phase2', { timeout: 10000 }).catch(() => null);

    // Create PDF (A4 by default). If landscape flag is passed, set landscape: true.
    await page.pdf({
      path: out,
      format: 'A4',
      landscape: landscape,
      printBackground: true,
      margin: { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
      preferCSSPageSize: true,
    });
    console.log('Saved PDF to', out);
  } catch (err) {
    console.error('Failed to render PDF:', err);
    process.exitCode = 2;
  } finally {
    await browser.close();
  }
}

run();
