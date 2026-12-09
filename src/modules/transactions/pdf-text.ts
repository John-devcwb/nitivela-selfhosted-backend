import { BadRequestError } from '../../shared/errors/index.js';
import type { PdfTextItem } from './bank-import.js';

/**
 * PDF text extraction for invoice import (REC-011). The file is hostile
 * input: bounded size/pages/items, no font loading, no eval, no embedded
 * content execution — pdfjs only reads the text layer. Scanned/image PDFs
 * yield no text and are rejected by the adapters as unrecognized layout.
 */
export const MAX_PDF_BYTES = 5_000_000;
export const MAX_PDF_PAGES = 20;
export const MAX_PDF_ITEMS = 20_000;

export async function extractPdfPages(base64: string): Promise<PdfTextItem[][]> {
  let data: Buffer;
  try {
    data = Buffer.from(base64, 'base64');
  } catch {
    throw new BadRequestError('Invalid PDF payload');
  }
  if (data.length === 0 || data.length > MAX_PDF_BYTES) {
    throw new BadRequestError(`PDF must be between 1 and ${MAX_PDF_BYTES} bytes`);
  }
  if (!data.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new BadRequestError('File is not a PDF');
  }

  // Dynamic import: pdfjs is only loaded when a PDF import actually runs.
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  let doc;
  try {
    doc = await getDocument({
      data: new Uint8Array(data),
      disableFontFace: true,
      useSystemFonts: false,
      isEvalSupported: false,
    }).promise;
  } catch {
    throw new BadRequestError('Could not read PDF');
  }
  try {
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new BadRequestError(`PDF has too many pages (max ${MAX_PDF_PAGES})`);
    }
    const pages: PdfTextItem[][] = [];
    let totalItems = 0;
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      totalItems += content.items.length;
      if (totalItems > MAX_PDF_ITEMS) {
        throw new BadRequestError('PDF has too much text content');
      }
      pages.push(
        content.items
          .filter((item) => 'str' in item && item.str.trim() !== '')
          .map((item) => {
            const textItem = item as { str: string; transform: number[] };
            return { x: textItem.transform[4], y: textItem.transform[5], str: textItem.str };
          }),
      );
    }
    return pages;
  } finally {
    await doc.destroy();
  }
}

/** Group positioned items into text lines (top to bottom, left to right). */
export function pdfPagesToLines(pages: PdfTextItem[][]): string[] {
  const lines: string[] = [];
  for (const items of pages) {
    const byRow = new Map<number, PdfTextItem[]>();
    for (const item of items) {
      const y = Math.round(item.y);
      const key = [...byRow.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      if (!byRow.has(key)) byRow.set(key, []);
      byRow.get(key)!.push(item);
    }
    for (const [, rowItems] of [...byRow.entries()].sort((a, b) => b[0] - a[0])) {
      rowItems.sort((a, b) => a.x - b.x);
      lines.push(rowItems.map((i) => i.str.trim()).join(' '));
    }
  }
  return lines;
}
