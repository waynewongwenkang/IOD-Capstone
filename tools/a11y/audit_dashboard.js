#!/usr/bin/env node
const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {
  try {
    const url = process.env.URL || 'http://localhost:3000/dashboard';
    console.log(`Opening ${url} ...`);
    const browser = await puppeteer.launch({ args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });

    // inject axe
    const axe = require('axe-core');
    await page.addScriptTag({ content: axe.source });

    const results = await page.evaluate(async () => {
      // run a11y checks for WCAG 2.0/2.1 A and AA
      return await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } });
    });

    const outPath = 'tmp_a11y_report.json';
    fs.writeFileSync(outPath, JSON.stringify(results, null, 2), 'utf8');
    console.log(`Wrote accessibility report to ${outPath}`);

    const violations = results.violations || [];
    console.log(`Accessibility violations found: ${violations.length}`);
    if (violations.length > 0) {
      violations.forEach((v, i) => {
        console.log(`\n${i + 1}) ${v.id} — ${v.impact} — ${v.help}`);
        v.nodes.slice(0, 5).forEach((n, j) => {
          console.log(`   - target[${j}]: ${n.target.join(' | ')}`);
        });
      });
      // keep non-zero exit so CI can catch issues
      process.exitCode = 2;
    }

    await browser.close();
  } catch (err) {
    console.error('Audit failed:', err);
    process.exit(1);
  }
})();
