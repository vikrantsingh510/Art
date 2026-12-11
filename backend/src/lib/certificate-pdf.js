import { abbreviateFingerprint } from './certificate-fingerprint.js';
import {
  buildUnicodeFontObjects,
  collectUnicodeUsage,
  extractCertificatePdfText,
  loadCertificateUnicodeFont,
  splitLatinUnicodeRuns,
  unicodeShowOperators,
  utf16BeHex,
  wrapMixedText,
} from './pdf-unicode-font.js';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const LEFT = 72;
const MAX_TEXT_WIDTH = 451.28;
const DISCLAIMER_TOP = 258;

function pdfEscape(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function beginText(font, size, x, y, text) {
  return `BT /${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj ET`;
}

function mixedLine(fontName, size, x, y, text, used, unicodeFont) {
  const source = String(text || '');
  const runs = splitLatinUnicodeRuns(source);
  if (runs.length === 1 && runs[0].kind === 'latin') {
    return beginText(fontName, size, x, y, source);
  }
  const operators = [`BT ${x.toFixed(2)} ${y.toFixed(2)} Td`];
  for (const run of runs) {
    if (run.kind === 'latin') {
      operators.push(`/${fontName} ${size} Tf (${pdfEscape(run.text)}) Tj`);
      continue;
    }
    collectUnicodeUsage(run.text, used, unicodeFont);
    operators.push(`/U ${size} Tf`);
    operators.push(`/Span << /ActualText <${utf16BeHex(run.text)}> >> BDC`);
    operators.push(...unicodeShowOperators(run.text, size, unicodeFont));
    operators.push('EMC');
  }
  operators.push('ET');
  return operators.join('\n');
}

function qrContent(modules, originX, originY, moduleSize) {
  const commands = ['0.122 0.082 0.098 rg'];
  for (let y = 0; y < modules.length; y += 1) {
    for (let x = 0; x < modules[y].length; x += 1) {
      if (!modules[y][x]) {
        continue;
      }
      const left = originX + (x * moduleSize);
      const bottom = originY + ((modules.length - 1 - y) * moduleSize);
      commands.push(`${left.toFixed(2)} ${bottom.toFixed(2)} ${moduleSize.toFixed(3)} ${moduleSize.toFixed(3)} re f`);
    }
  }
  return commands.join('\n');
}

function formatDimensions(payload) {
  const width = payload?.dimensions?.width;
  const height = payload?.dimensions?.height;
  const unit = payload?.dimensions?.unit || '';
  if (!width || !height) {
    return 'Dimensions not recorded at issuance';
  }
  const depth = payload?.dimensions?.depth;
  const size = depth ? `${width} × ${height} × ${depth}` : `${width} × ${height}`;
  return unit ? `${size} ${unit}` : size;
}

function formatIssueDate(issuedAt) {
  const date = issuedAt instanceof Date ? issuedAt : new Date(issuedAt);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function appendWrapped(lines, used, unicodeFont, {
  text,
  size,
  latinFont,
  color,
  lineHeight,
  cursor,
}) {
  const wrapped = wrapMixedText(text, size, MAX_TEXT_WIDTH, unicodeFont);
  for (const line of wrapped) {
    if (color) {
      lines.push(color);
    }
    lines.push(mixedLine(latinFont, size, LEFT, cursor.y, line, used, unicodeFont));
    cursor.y -= lineHeight;
  }
  return wrapped.length;
}

function assemblePdf(objects) {
  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1')];
  const offsets = [0];
  let size = chunks[0].length;
  objects.forEach((body, index) => {
    offsets.push(size);
    const prefix = Buffer.from(`${index + 1} 0 obj\n`, 'latin1');
    const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'latin1');
    const suffix = Buffer.from('\nendobj\n', 'latin1');
    const objectBytes = Buffer.concat([prefix, payload, suffix]);
    chunks.push(objectBytes);
    size += objectBytes.length;
  });
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  const xrefOffset = size;
  const trailer = Buffer.from(
    `${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
    'latin1',
  );
  chunks.push(trailer);
  return Buffer.concat(chunks);
}

export function buildCertificatePdf({
  payload,
  fingerprintSha256,
  verifyUrl,
  qrModules,
  issuerName = 'Art Nzuri',
} = {}) {
  if (!Array.isArray(qrModules) || qrModules.length === 0) {
    throw new Error('QR modules are required for the certificate PDF.');
  }

  const unicodeFont = loadCertificateUnicodeFont();
  const usedGlyphs = new Map();
  const title = payload?.title || 'Untitled artwork';
  const artistName = payload?.artistName || 'Artist not recorded';
  const medium = payload?.medium || 'Medium not recorded at issuance';
  const technique = payload?.technique;
  const certificateNumber = payload?.certificateNumber || '';
  const issueDate = formatIssueDate(payload?.issuedAt);
  const fingerprint = abbreviateFingerprint(fingerprintSha256) || fingerprintSha256;
  const qrSize = 108;
  const moduleSize = qrSize / qrModules.length;
  const qrX = PAGE_WIDTH - 72 - qrSize;
  const qrY = 92;
  const titleSize = wrapMixedText(title, 22, MAX_TEXT_WIDTH, unicodeFont).length > 3 ? 16 : 22;
  const titleLineHeight = titleSize === 22 ? 26 : 20;
  const cursor = { y: 700 };

  const lines = [
    '0.980 0.973 0.957 rg',
    '0 0 595.28 841.89 re f',
    '0.722 0.569 0.247 RG',
    '1.5 w',
    '36 36 523.28 769.89 re S',
    '0.722 0.569 0.247 RG',
    '0.6 w',
    '44 44 507.28 753.89 re S',
    '0.169 0.082 0.188 rg',
    beginText('T', 11, LEFT, 760, 'ART NZURI'),
    '0.722 0.569 0.247 rg',
    beginText('H', 8, LEFT, 744, 'CERTIFICATE OF AUTHENTICITY'),
    '0.122 0.082 0.098 rg',
    beginText('TB', 26, LEFT, cursor.y, 'Certificate of Authenticity'),
  ];
  cursor.y -= 42;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: title,
    size: titleSize,
    latinFont: 'TI',
    color: '0.122 0.082 0.098 rg',
    lineHeight: titleLineHeight,
    cursor,
  });
  cursor.y -= 8;
  lines.push('0.122 0.082 0.098 rg', beginText('H', 10, LEFT, cursor.y, 'ARTIST'));
  cursor.y -= 18;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: artistName,
    size: 14,
    latinFont: 'T',
    lineHeight: 18,
    cursor,
  });
  cursor.y -= 12;
  lines.push(beginText('H', 10, LEFT, cursor.y, 'MEDIUM'));
  cursor.y -= 18;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: medium,
    size: 12,
    latinFont: 'T',
    lineHeight: 16,
    cursor,
  });
  if (technique) {
    cursor.y -= 14;
    lines.push(beginText('H', 10, LEFT, cursor.y, 'TECHNIQUE'));
    cursor.y -= 18;
    appendWrapped(lines, usedGlyphs, unicodeFont, {
      text: technique,
      size: 12,
      latinFont: 'T',
      lineHeight: 16,
      cursor,
    });
  }
  cursor.y -= 14;
  lines.push(beginText('H', 10, LEFT, cursor.y, 'DIMENSIONS'));
  cursor.y -= 18;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: formatDimensions(payload),
    size: 12,
    latinFont: 'T',
    lineHeight: 16,
    cursor,
  });
  cursor.y -= 14;
  lines.push(beginText('H', 10, LEFT, cursor.y, 'CERTIFICATE NUMBER'));
  cursor.y -= 18;
  lines.push(beginText('HB', 12, LEFT, cursor.y, certificateNumber));
  cursor.y -= 30;
  lines.push(beginText('H', 10, LEFT, cursor.y, 'DATE OF ISSUE'));
  cursor.y -= 18;
  lines.push(beginText('T', 12, LEFT, cursor.y, issueDate));
  cursor.y -= 30;
  lines.push(beginText('H', 10, LEFT, cursor.y, 'REGISTRY FINGERPRINT  SHA-256'));
  cursor.y -= 18;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: fingerprint,
    size: 9,
    latinFont: 'H',
    lineHeight: 14,
    cursor,
  });

  const disclaimerY = Math.min(cursor.y - 40, DISCLAIMER_TOP);
  lines.push(
    beginText('H', 9, LEFT, disclaimerY, 'This document confirms that Art Nzuri recorded the named work in its'),
    beginText('H', 9, LEFT, disclaimerY - 14, 'authenticity registry on the issue date, with a SHA-256 fingerprint of the'),
    beginText('H', 9, LEFT, disclaimerY - 28, 'issuance snapshot and the original catalogue image bytes. It does not'),
    beginText('H', 9, LEFT, disclaimerY - 42, 'independently prove the physical history of the object beyond that record.'),
    beginText('H', 9, LEFT, disclaimerY - 64, `Issued by ${issuerName}. Scan the QR code to open the public verification page.`),
    beginText('H', 8, LEFT, 64, verifyUrl || ''),
    qrContent(qrModules, qrX, qrY, moduleSize),
  );

  const content = lines.filter(Boolean).join('\n');
  const unicodeObjects = buildUnicodeFontObjects(10, usedGlyphs, unicodeFont);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /T 4 0 R /TI 5 0 R /TB 6 0 R /H 7 0 R /HB 8 0 R /U 10 0 R >> >> /Contents 9 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
    `<< /Length ${Buffer.byteLength(content, 'utf8')} >>\nstream\n${content}\nendstream`,
    ...unicodeObjects,
  ];

  return assemblePdf(objects);
}

export { extractCertificatePdfText };

export default {
  buildCertificatePdf,
  extractCertificatePdfText,
};
