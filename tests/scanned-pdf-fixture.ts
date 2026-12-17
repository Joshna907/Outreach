import { createCanvas } from '@napi-rs/canvas';

// Synthetic image-only PDF. It deliberately has no text layer for the parser.
export function scannedPdfFixture(lines: string[], pageCount = 1, textLastPage?: string[]): Buffer {
  const canvas = createCanvas(1200, 1552);
  const context = canvas.getContext('2d');
  context.fillStyle = 'white'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = 'black'; context.font = '36px Arial';
  lines.forEach((line, index) => context.fillText(line, 80, 120 + index * 65));
  const jpeg = canvas.toBuffer('image/jpeg');
  const drawing = Buffer.from('q 612 0 0 792 0 0 cm /Scan Do Q');
  const total = pageCount + (textLastPage ? 1 : 0);
  const fontId = 5 + total;
  const textStream = textLastPage ? Buffer.from(`BT /F1 12 Tf 50 760 Td 16 TL ${textLastPage.map(line => `(${line.replace(/[\\()]/g, '\\$&')}) Tj T*`).join('\n')} ET`) : null;
  const objects: Buffer[] = [
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from(`<< /Type /Pages /Kids [${Array.from({ length: total }, (_, i) => `${i + 5} 0 R`).join(' ')}] /Count ${total} >>`),
    Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width 1200 /Height 1552 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, Buffer.from('\nendstream')]),
    Buffer.concat([Buffer.from(`<< /Length ${drawing.length} >>\nstream\n`), drawing, Buffer.from('\nendstream')]),
    ...Array.from({ length: pageCount }, () => Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Scan 3 0 R >> >> /Contents 4 0 R >>')),
    ...(textStream ? [Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${fontId + 1} 0 R >>`),
      Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
      Buffer.concat([Buffer.from(`<< /Length ${textStream.length} >>\nstream\n`), textStream, Buffer.from('\nendstream')])] : []),
  ];
  const chunks = [Buffer.from('%PDF-1.4\n')];
  const offsets: number[] = [];
  let length = chunks[0]!.length;
  for (const [index, object] of objects.entries()) {
    offsets.push(length);
    const chunk = Buffer.concat([Buffer.from(`${index + 1} 0 obj\n`), object, Buffer.from('\nendobj\n')]);
    chunks.push(chunk); length += chunk.length;
  }
  const rows = offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  chunks.push(Buffer.from(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`));
  return Buffer.concat(chunks);
}
