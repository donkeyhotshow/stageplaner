export const PLAY_TEXT_LIMIT = 350_000;
const MAX_FILE = 15_000_000;

async function readDocx(bytes: ArrayBuffer): Promise<string> {
  const view = new DataView(bytes);
  let end = view.byteLength - 22;
  for (; end >= Math.max(0, view.byteLength - 65_557); end--) {
    if (view.getUint32(end, true) === 0x06054b50 && end + 22 + view.getUint16(end + 20, true) === view.byteLength) break;
  }
  if (end < Math.max(0, view.byteLength - 65_557)) throw new Error('Не вдалося відкрити DOCX.');
  let cursor = view.getUint32(end + 16, true);
  const decoder = new TextDecoder();
  for (let index = 0; index < view.getUint16(end + 10, true); index++) {
    if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50) break;
    const nameLength = view.getUint16(cursor + 28, true);
    if (cursor + 46 + nameLength > end) break;
    const name = decoder.decode(new Uint8Array(bytes, cursor + 46, nameLength));
    if (name === 'word/document.xml') {
      const flags = view.getUint16(cursor + 8, true);
      const method = view.getUint16(cursor + 10, true);
      const size = view.getUint32(cursor + 20, true);
      const plainSize = view.getUint32(cursor + 24, true);
      const offset = view.getUint32(cursor + 42, true);
      if (flags & 1 || (method !== 0 && method !== 8) || plainSize > 5_000_000 || offset + 30 > bytes.byteLength ||
          view.getUint32(offset, true) !== 0x04034b50) break;
      const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
      if (start + size > bytes.byteLength || (method === 0 && size !== plainSize)) break;
      const data = new Uint8Array(bytes, start, size);
      let xml: string;
      if (method === 0) {
        xml = decoder.decode(data);
      } else {
        const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        let decoded = 0;
        const parts: string[] = [];
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            decoded += value.byteLength;
            if (decoded > plainSize) throw new Error('Пошкоджений або завеликий DOCX.');
            parts.push(decoder.decode(value, { stream: true }));
          }
        } finally {
          await reader.cancel().catch(() => {});
        }
        if (decoded !== plainSize) throw new Error('Пошкоджений DOCX.');
        xml = parts.join('') + decoder.decode();
      }
      if (/<!DOCTYPE/i.test(xml)) throw new Error('Не вдалося прочитати DOCX.');
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const ns = doc.documentElement.namespaceURI;
      if (!ns || doc.documentElement.localName !== 'document') break;
      return Array.from(doc.getElementsByTagNameNS(ns, 'p')).map(p =>
        Array.from(p.getElementsByTagNameNS(ns, '*')).map(el =>
          el.localName === 't' ? el.textContent : el.localName === 'tab' ? ' ' :
            ['br', 'cr'].includes(el.localName) ? '\n' : ''
        ).join('')
      ).join('\n');
    }
    cursor += 46 + nameLength + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
  }
  throw new Error('Не вдалося прочитати DOCX. Спробуйте зберегти п’єсу як TXT.');
}

export async function readPlayFile(file: File): Promise<string> {
  if (file.size > MAX_FILE) throw new Error('Файл завеликий. Максимум 15 МБ.');
  let text: string;
  if (/\.docx$/i.test(file.name)) {
    text = await readDocx(await file.arrayBuffer());
  } else if (/\.pdf$/i.test(file.name)) {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 200) throw new Error('PDF має містити не більше 200 сторінок.');
      const pages: string[] = [];
      let length = 0;
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        let lastY: number | undefined;
        let pageText = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = item.transform[5];
          if (lastY !== undefined && Math.abs(y - lastY) > 3 && !pageText.endsWith('\n')) pageText += '\n';
          pageText += item.str + (item.hasEOL ? '\n' : '');
          lastY = y;
        }
        page.cleanup();
        length += pageText.length + 1;
        if (length > PLAY_TEXT_LIMIT) throw new Error('П’єса завелика. Імпортуйте її частинами.');
        pages.push(pageText);
      }
      text = pages.join('\n');
    } finally {
      await task.destroy();
    }
  } else if (/\.(txt|md)$/i.test(file.name)) {
    text = await file.text();
  } else {
    throw new Error('Виберіть TXT, DOCX або текстовий PDF.');
  }
  if (!text.trim()) throw new Error('Тексту не знайдено. Для PDF-скану спочатку розпізнайте текст або вставте його вручну.');
  if (text.length > PLAY_TEXT_LIMIT) throw new Error('П’єса завелика. Імпортуйте її частинами.');
  return text;
}
