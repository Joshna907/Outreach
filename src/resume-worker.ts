import { PDFParse, PasswordException } from 'pdf-parse';
import { MAX_RESUME_PAGES, MAX_RESUME_TEXT, type WorkerReply } from './resume.js';

process.once('message', async (message: { data: string }) => {
  const parser = new PDFParse({
    data: new Uint8Array(Buffer.from(message.data, 'base64')),
    isEvalSupported: false,
    verbosity: 0,
  });
  let reply: WorkerReply;
  try {
    const info = await parser.getInfo();
    if (info.total > MAX_RESUME_PAGES) reply = { ok: false, code: 'PDF_PAGE_LIMIT' };
    else {
      const result = await parser.getText();
      const text = result.pages.map(page => page.text).join('\n\n')
        .replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
      if (text.length > MAX_RESUME_TEXT) reply = { ok: false, code: 'PDF_TEXT_LIMIT' };
      else if ((text.match(/[\p{L}\p{N}]/gu) ?? []).length < 20) reply = { ok: false, code: 'PDF_NO_TEXT' };
      else reply = { ok: true, result: { text, pages: info.total } };
    }
  } catch (error) {
    reply = { ok: false, code: error instanceof PasswordException ? 'PDF_PASSWORD_REQUIRED' : 'PDF_INVALID' };
  } finally {
    await parser.destroy().catch(() => undefined);
  }
  process.send?.(reply, () => process.disconnect());
});
