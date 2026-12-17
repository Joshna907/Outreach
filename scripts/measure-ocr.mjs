import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { extractPdf } from '../dist/resume.js';
import { buildApp } from '../dist/app.js';
const app = await buildApp({ databasePath: ':memory:', ai: { enabled: false } });
const results = [];
try {
  for (const pages of [1, 3]) {
    let parentPeak = process.memoryUsage().rss;
    const timer = setInterval(() => { parentPeak = Math.max(parentPeak, process.memoryUsage().rss); }, 50);
    const started = Date.now();
    try {
      const result = await extractPdf(await readFile(`tmp/ocr-${pages}.pdf`));
      assert.equal(result.ocrPages, pages);
      assert.match(result.text, /Demo Candidate/);
      results.push({ scannedPages: pages, elapsedMs: Date.now() - started, confidence: result.ocrConfidence,
        parentPeakRssMb: Math.round(parentPeak / 1024 / 1024), workerPeakRssMb: result.peakWorkerRssMb,
        conservativeCombinedMb: Math.round(parentPeak / 1024 / 1024) + result.peakWorkerRssMb });
    } finally { clearInterval(timer); }
  }
} finally { await app.close(); }
const report = { checkedAt: new Date().toISOString(), platform: process.platform, node: process.version,
  method: 'Compiled production modules; Fastify application loaded; synthetic one- and three-page scans. Parent peak RSS plus highest sequential worker RSS is an upper-bound estimate, not a Render/Linux memory certification.',
  apiCostUsd: 0, runtimeNetworkDownloads: false, results };
await writeFile('submission/ocr-verification.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
