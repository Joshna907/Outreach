import { PDFParse, PasswordException } from 'pdf-parse';
import { MAX_RESUME_PAGES, MAX_RESUME_TEXT, type WorkerReply } from './resume.js';

process.once('message', async (message: { data: string }) => {
  const parser = new PDFParse({
    data: new Uint8Array(Buffer.from(message.data, 'base64')),
    isEvalSupported: false,
    verbosity: 0,
    maxImageSize: 12_000_000,
    canvasMaxAreaInBytes: 8_000_000,
  });
  let reply: WorkerReply;
  try {
    const info = await parser.getInfo();
    if (info.total > MAX_RESUME_PAGES) reply = { ok: false, code: 'PDF_PAGE_LIMIT' };
    else {
      const result = await parser.getText();
      const scanned = result.pages.filter(page => (page.text.match(/[\p{L}\p{N}]/gu) ?? []).length < 20);
      if (scanned.length > 3) { process.send?.({ ok: false, code: 'PDF_OCR_PAGE_LIMIT' }, () => process.disconnect()); return; }
      const ocrImages: { index: number; data: string }[] = [];
      if (scanned.length) {
        const geometry = await parser.getInfo({ parsePageInfo: true });
        for (const page of scanned) {
          const size = geometry.pages.find(p => p.pageNumber === page.num)!;
          if (!size || !Number.isFinite(size.width / size.height) || size.width <= 0 || size.height <= 0 || Math.max(size.width / size.height, size.height / size.width) > 5) {
            throw new Error('PDF_OCR_IMAGE_LIMIT');
          }
          const desiredWidth = Math.floor(Math.min(1400, Math.sqrt(2_000_000 * size.width / size.height)));
          const rendered = await parser.getScreenshot({ partial: [page.num], desiredWidth, imageBuffer: true, imageDataUrl: false });
          ocrImages.push({ index: page.num - 1, data: Buffer.from(rendered.pages[0]!.data).toString('base64') });
        }
      }
      const text = result.pages.map(page => page.text).join('\n\n')
        .replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
      if (text.length > MAX_RESUME_TEXT) reply = { ok: false, code: 'PDF_TEXT_LIMIT' };
      else reply = { ok: true, result: { text, pages: info.total, method: 'pdf-text-and-rules',
        ...(ocrImages.length ? { pageTexts: result.pages.map(page => page.text), ocrImages } : {}),
        peakWorkerRssMb: Math.round(process.resourceUsage().maxRSS / 1024) } };
    }
  } catch (error) {
    reply = { ok: false, code: error instanceof PasswordException ? 'PDF_PASSWORD_REQUIRED' : error instanceof Error && error.message === 'PDF_OCR_IMAGE_LIMIT' ? 'PDF_OCR_IMAGE_LIMIT' : 'PDF_INVALID' };
  } finally {
    await parser.destroy().catch(() => undefined);
  }
  process.send?.(reply, () => process.disconnect());
});
