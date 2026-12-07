import type { FastifyRequest } from 'fastify';
import { ApiError } from './errors.js';

export const UPLOAD_TIMEOUT_MS = 20_000;
export const UPLOAD_IDLE_TIMEOUT_MS = 5_000;

// Bound body acquisition separately from the PDF parser's own deadline.
export async function readResumeUpload(request: FastifyRequest, deadlineMs = UPLOAD_TIMEOUT_MS, idleMs = UPLOAD_IDLE_TIMEOUT_MS) {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;
  let rejectPending: (error: Error) => void = () => {};
  const timeout = () => rejectPending(new ApiError(408, 'PDF_UPLOAD_TIMEOUT', 'Upload took too long or stopped making progress. Please retry your PDF.'));
  const resetIdle = () => { clearTimeout(idle); idle = setTimeout(timeout, idleMs); };
  const aborted = () => rejectPending(new ApiError(400, 'PDF_UPLOAD_ABORTED', 'The upload was interrupted. Please retry your PDF.'));
  const pending = new Promise<never>((_resolve, reject) => {
    rejectPending = reject;
    deadline = setTimeout(timeout, deadlineMs);
    resetIdle();
  });
  request.raw.on('data', resetIdle);
  request.raw.once('aborted', aborted);
  try {
    const reading = (async () => {
      let upload: { data: Buffer; name: string; mime: string; field: string } | undefined;
      for await (const part of request.parts()) {
        if (part.type !== 'file') throw new ApiError(400, 'PDF_UPLOAD_INVALID', 'Upload exactly one PDF file and no extra fields.');
        upload = { data: await part.toBuffer(), name: part.filename, mime: part.mimetype, field: part.fieldname };
      }
      return upload;
    })();
    return await Promise.race([reading, pending]);
  } finally {
    clearTimeout(deadline);
    clearTimeout(idle);
    request.raw.off('data', resetIdle);
    request.raw.off('aborted', aborted);
  }
}
