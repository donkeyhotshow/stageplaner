// Small real OOXML and PDF fixtures generated in memory so the import tests
// exercise the exact production readers without storing copyrighted scripts.
import { deflateRawSync } from 'node:zlib';

function crc32(data: Buffer) {
  let crc = 0xffffffff;
  for (const b of data) {
    crc ^= b;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function makeDocx() {
  const files = {
    '[Content_Types].xml': '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Ява 1. Корчма</w:t></w:r></w:p><w:p><w:r><w:t>Одарка: Заходь!</w:t></w:r></w:p><w:p><w:r><w:t>Ява 2. Поле</w:t></w:r></w:p><w:p><w:r><w:t>Марко: Уже світло.</w:t></w:r></w:p></w:body></w:document>',
  };
  const local: Buffer[] = [], entries: Buffer[] = [];
  let offset = 0;
  for (const [filename, contents] of Object.entries(files)) {
    const raw = Buffer.from(contents);
    const data = deflateRawSync(raw);
    const name = Buffer.from(filename);
    const file = Buffer.alloc(30);
    file.writeUInt32LE(0x04034b50); file.writeUInt16LE(20, 4); file.writeUInt16LE(8, 8);
    file.writeUInt32LE(crc32(raw), 14); file.writeUInt32LE(data.length, 18);
    file.writeUInt32LE(raw.length, 22); file.writeUInt16LE(name.length, 26);
    local.push(file, name, data);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(8, 10); entry.writeUInt32LE(crc32(raw), 16); entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(offset, 42);
    entries.push(entry, name);
    offset += file.length + name.length + data.length;
  }
  const dir = Buffer.concat(entries), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length / 2, 8); end.writeUInt16LE(entries.length / 2, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dir, end]);
}

export function makePdf(withText = true) {
  const stream = withText
    ? 'BT /F1 16 Tf 30 700 Td (Scene 1. Inn) Tj 0 -20 Td (Anna: Hello.) Tj 0 -20 Td (Scene 2. Field) Tj 0 -20 Td (Mark: Good morning.) Tj ET'
    : '10 10 50 50 re f';
  const values = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  values.forEach((value, i) => { offsets.push(body.length); body += `${i+1} 0 obj\n${value}\nendobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${offsets.length}\n0000000000 65535 f \n${offsets.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}`;
  return Buffer.from(body + `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
}
