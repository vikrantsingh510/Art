import {
  buildUnicodeFontObjects,
  collectUnicodeUsage,
  extractCertificatePdfText,
  loadCertificateUnicodeFont,
  measureLatinText,
  splitLatinUnicodeRuns,
  unicodeShowOperators,
  utf16BeHex,
  wrapMixedText,
} from './pdf-unicode-font.js';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const LEFT = 72;
const RIGHT = PAGE_WIDTH - 72;
const MAX_TEXT_WIDTH = 430;
const STATEMENT_WIDTH = 318;
const URL_MAX_WIDTH = 318;
const IVORY = '0.976 0.961 0.941 rg';
const WHITE = '1 1 1 rg';
const GOLD_STROKE = '0.722 0.569 0.247 RG';
const GOLD_FILL = '0.722 0.569 0.247 rg';
const INK = '0.122 0.082 0.098 rg';
const MUTED = '0.427 0.369 0.388 rg';
const AUTHENTICITY_STATEMENT = [
  'This certificate confirms that Art Nzuri has recorded this artwork in its authenticity registry.',
  'Scan the QR code to verify the certificate\'s current status and recorded artwork details.',
].join(' ');
const PROVENANCE_STATEMENT = 'Registry verification does not independently prove the physical history or provenance of the artwork.';

function pdfEscape(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function beginText(font, size, x, y, text, tracking = 0) {
  const spacing = tracking ? `${tracking.toFixed(2)} Tc ` : '';
  const reset = tracking ? ' 0 Tc' : '';
  return `BT /${font} ${size} Tf ${spacing}${x.toFixed(2)} ${y.toFixed(2)} Td (${pdfEscape(text)}) Tj${reset} ET`;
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
  const commands = [INK];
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
    return null;
  }
  const depth = payload?.dimensions?.depth;
  const size = depth ? `${width} x ${height} x ${depth}` : `${width} x ${height}`;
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

function wrapVerificationUrl(url, fontSize, maxWidth) {
  const source = String(url || '');
  if (!source) {
    return [];
  }
  if (measureLatinText(source, fontSize) <= maxWidth) {
    return [source];
  }
  const lines = [];
  let current = '';
  for (const part of source.split(/(?=\/)/)) {
    if (!part) {
      continue;
    }
    const trial = current + part;
    if (!current || measureLatinText(trial, fontSize) <= maxWidth) {
      current = trial;
      continue;
    }
    if (current) {
      lines.push(current);
    }
    if (measureLatinText(part, fontSize) <= maxWidth) {
      current = part;
    } else {
      lines.push(...wrapMixedText(part, fontSize, maxWidth));
      current = '';
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.length ? lines : [source];
}

function appendWrapped(lines, used, unicodeFont, {
  text,
  size,
  latinFont,
  color,
  lineHeight,
  cursor,
  maxWidth = MAX_TEXT_WIDTH,
}) {
  const wrapped = wrapMixedText(text, size, maxWidth, unicodeFont);
  for (const line of wrapped) {
    if (color) {
      lines.push(color);
    }
    lines.push(mixedLine(latinFont, size, LEFT, cursor.y, line, used, unicodeFont));
    cursor.y -= lineHeight;
  }
  return wrapped.length;
}

function appendField(lines, used, unicodeFont, cursor, label, value) {
  const text = String(value || '').trim();
  if (!text) {
    return;
  }
  lines.push(GOLD_FILL, beginText('H', 7.5, LEFT, cursor.y, label, 0.7));
  cursor.y -= 15;
  appendWrapped(lines, used, unicodeFont, {
    text,
    size: 12,
    latinFont: 'T',
    color: INK,
    lineHeight: 16,
    cursor,
  });
  cursor.y -= 16;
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
  verifyUrl,
  qrModules,
  issuerName = 'Art Nzuri',
} = {}) {
  if (!Array.isArray(qrModules) || qrModules.length === 0) {
    throw new Error('QR modules are required for the certificate PDF.');
  }

  const unicodeFont = loadCertificateUnicodeFont();
  const usedGlyphs = new Map();
  const title = String(payload?.title || '').trim();
  const artistName = String(payload?.artistName || '').trim();
  const medium = String(payload?.medium || '').trim();
  const technique = String(payload?.technique || '').trim();
  const certificateNumber = String(payload?.certificateNumber || '').trim();
  const issueDate = formatIssueDate(payload?.issuedAt);
  const dimensions = formatDimensions(payload);
  const qrSize = 124;
  const quietZone = 10;
  const moduleSize = qrSize / qrModules.length;
  const qrX = PAGE_WIDTH - 52 - quietZone - qrSize;
  const qrY = 52 + quietZone;
  const titleSize = wrapMixedText(title || 'Untitled artwork', 22, MAX_TEXT_WIDTH, unicodeFont).length > 3 ? 16 : 22;
  const titleLineHeight = titleSize === 22 ? 26 : 20;
  const cursor = { y: 698 };

  const lines = [
    IVORY,
    '0 0 595.28 841.89 re f',
    GOLD_STROKE,
    '0.85 w',
    '40 40 515.28 761.89 re S',
    '0.35 w',
    '46 46 503.28 749.89 re S',
    INK,
    beginText('T', 10, LEFT, 768, 'ART NZURI', 1.4),
    GOLD_STROKE,
    '0.4 w',
    `${LEFT} 754 m ${RIGHT} 754 l S`,
    GOLD_FILL,
    beginText('H', 8, LEFT, 738, 'CERTIFICATE OF AUTHENTICITY', 0.9),
  ];

  lines.push(INK);
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: title || 'Untitled artwork',
    size: titleSize,
    latinFont: 'TI',
    color: INK,
    lineHeight: titleLineHeight,
    cursor,
  });
  cursor.y -= 18;
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'ARTIST', artistName);
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'MEDIUM', medium);
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'TECHNIQUE', technique);
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'DIMENSIONS', dimensions);
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'CERTIFICATE NUMBER', certificateNumber);
  appendField(lines, usedGlyphs, unicodeFont, cursor, 'DATE OF ISSUE', issueDate);

  const footerTop = 300;
  if (cursor.y < footerTop + 18) {
    cursor.y = footerTop + 18;
  }
  lines.push(
    GOLD_STROKE,
    '0.3 w',
    `${LEFT} ${footerTop} m ${RIGHT} ${footerTop} l S`,
  );
  const statementCursor = { y: footerTop - 22 };
  lines.push(MUTED);
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: AUTHENTICITY_STATEMENT,
    size: 8.5,
    latinFont: 'H',
    color: MUTED,
    lineHeight: 12,
    cursor: statementCursor,
    maxWidth: STATEMENT_WIDTH,
  });
  statementCursor.y -= 6;
  appendWrapped(lines, usedGlyphs, unicodeFont, {
    text: PROVENANCE_STATEMENT,
    size: 8.5,
    latinFont: 'H',
    color: MUTED,
    lineHeight: 12,
    cursor: statementCursor,
    maxWidth: STATEMENT_WIDTH,
  });
  if (issuerName) {
    statementCursor.y -= 4;
    lines.push(MUTED, beginText('H', 8, LEFT, statementCursor.y, `Issued by ${issuerName}.`));
  }

  const urlLines = wrapVerificationUrl(verifyUrl || '', 8.5, URL_MAX_WIDTH);
  let urlY = 64;
  lines.push(INK);
  for (const line of urlLines) {
    lines.push(beginText('H', 8.5, LEFT, urlY, line));
    urlY -= 12;
  }
  lines.push(
    WHITE,
    `${(qrX - quietZone).toFixed(2)} ${(qrY - quietZone).toFixed(2)} ${(qrSize + (quietZone * 2)).toFixed(2)} ${(qrSize + (quietZone * 2)).toFixed(2)} re f`,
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
