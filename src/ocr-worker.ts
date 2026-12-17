import { createWorker, OEM } from 'tesseract.js';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { MAX_RESUME_TEXT, type PdfWorkerResult, type WorkerReply } from './resume.js';

process.once('message', async (input: PdfWorkerResult) => {
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let reply: WorkerReply;
  try {
    const images = input.ocrImages ?? [];
    if (!images.length || images.length > 3 || !input.pageTexts) throw new Error('Invalid OCR input');
    const require = createRequire(import.meta.url);
    const langPath = dirname(require.resolve('@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'));
    worker = await createWorker('eng', OEM.LSTM_ONLY, { langPath, cacheMethod: 'none', gzip: true, errorHandler: () => undefined });
    const confidences: number[] = [];
    for (const image of images) {
      const result = await worker.recognize(Buffer.from(image.data, 'base64'));
      input.pageTexts[image.index] = result.data.text;
      confidences.push(result.data.confidence);
    }
    const text = input.pageTexts.join('\n\n').replace(/\u0000/g, '').trim();
    if (text.length > MAX_RESUME_TEXT) reply = { ok: false, code: 'PDF_TEXT_LIMIT' };
    else if ((text.match(/[\p{L}\p{N}]/gu) ?? []).length < 20) reply = { ok: false, code: 'PDF_NO_TEXT' };
    else reply = { ok: true, result: { text, pages: input.pages, method: 'pdf-ocr-and-rules', ocrPages: images.length,
      ocrConfidence: Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length), peakWorkerRssMb: Math.round(process.resourceUsage().maxRSS / 1024) } };
  } catch { reply = { ok: false, code: 'PDF_INVALID' }; }
  finally { await worker?.terminate().catch(() => undefined); }
  process.send?.(reply, () => process.disconnect());
});
