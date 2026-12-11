import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const FONT_FILE_NAME = 'NotoSansDevanagari-Regular.ttf';
const FONT_BASE_NAME = 'ANZCRT+NotoSansDevanagari';
const FONT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/fonts');

const HELVETICA_WIDTHS = {
  32: 278, 33: 278, 34: 355, 35: 556, 36: 556, 37: 889, 38: 667, 39: 191,
  40: 333, 41: 333, 42: 389, 43: 584, 44: 278, 45: 333, 46: 278, 47: 278,
  48: 556, 49: 556, 50: 556, 51: 556, 52: 556, 53: 556, 54: 556, 55: 556,
  56: 556, 57: 556, 58: 278, 59: 278, 60: 584, 61: 584, 62: 584, 63: 556,
  64: 1015, 65: 667, 66: 667, 67: 722, 68: 722, 69: 667, 70: 611, 71: 778,
  72: 722, 73: 278, 74: 500, 75: 667, 76: 556, 77: 833, 78: 722, 79: 778,
  80: 667, 81: 778, 82: 722, 83: 667, 84: 611, 85: 722, 86: 667, 87: 944,
  88: 667, 89: 667, 90: 611, 91: 278, 92: 278, 93: 278, 94: 469, 95: 556,
  96: 333, 97: 556, 98: 556, 99: 500, 100: 556, 101: 556, 102: 278, 103: 556,
  104: 556, 105: 222, 106: 222, 107: 500, 108: 222, 109: 833, 110: 556, 111: 556,
  112: 556, 113: 556, 114: 333, 115: 500, 116: 278, 117: 556, 118: 500, 119: 722,
  120: 500, 121: 500, 122: 500, 123: 334, 124: 260, 125: 334, 126: 584,
};

let cachedFont = null;

function u16(buffer, offset) {
  return buffer.readUInt16BE(offset);
}

function u32(buffer, offset) {
  return buffer.readUInt32BE(offset);
}

function i16(buffer, offset) {
  return buffer.readInt16BE(offset);
}

function readTables(buffer) {
  const numTables = u16(buffer, 4);
  const tables = {};
  for (let index = 0; index < numTables; index += 1) {
    const offset = 12 + (index * 16);
    tables[buffer.subarray(offset, offset + 4).toString('ascii')] = {
      offset: u32(buffer, offset + 8),
      length: u32(buffer, offset + 12),
    };
  }
  return tables;
}

function parseCmap(buffer, table) {
  const map = new Map();
  const cmapOffset = table.offset;
  const numEncodings = u16(buffer, cmapOffset + 2);
  const encodings = [];
  for (let index = 0; index < numEncodings; index += 1) {
    const offset = cmapOffset + 4 + (index * 8);
    encodings.push({
      platform: u16(buffer, offset),
      encoding: u16(buffer, offset + 2),
      offset: u32(buffer, offset + 4),
    });
  }
  const record = encodings.find((item) => item.platform === 3 && item.encoding === 10)
    || encodings.find((item) => item.platform === 0 && u16(buffer, cmapOffset + item.offset) === 12)
    || encodings.find((item) => item.platform === 3 && item.encoding === 1)
    || encodings[0];
  if (!record) {
    return map;
  }
  const offset = cmapOffset + record.offset;
  const format = u16(buffer, offset);
  if (format === 12) {
    const groups = u32(buffer, offset + 12);
    for (let index = 0; index < groups; index += 1) {
      const group = offset + 16 + (index * 12);
      const start = u32(buffer, group);
      const end = u32(buffer, group + 4);
      const startGlyph = u32(buffer, group + 8);
      for (let code = start; code <= end; code += 1) {
        map.set(code, startGlyph + (code - start));
      }
    }
    return map;
  }
  if (format !== 4) {
    return map;
  }
  const segCount = u16(buffer, offset + 6) / 2;
  const endOffset = offset + 14;
  const startOffset = endOffset + 2 + (segCount * 2);
  const deltaOffset = startOffset + (segCount * 2);
  const rangeOffset = deltaOffset + (segCount * 2);
  for (let index = 0; index < segCount; index += 1) {
    const end = u16(buffer, endOffset + (index * 2));
    const start = u16(buffer, startOffset + (index * 2));
    const delta = i16(buffer, deltaOffset + (index * 2));
    const range = u16(buffer, rangeOffset + (index * 2));
    for (let code = start; code <= end; code += 1) {
      let glyph = 0;
      if (range === 0) {
        glyph = (code + delta) & 0xffff;
      } else {
        const glyphOffset = rangeOffset + (index * 2) + range + ((code - start) * 2);
        const value = u16(buffer, glyphOffset);
        glyph = value ? (value + delta) & 0xffff : 0;
      }
      if (glyph) {
        map.set(code, glyph);
      }
    }
  }
  return map;
}

function coverageGlyphs(buffer, offset) {
  const format = u16(buffer, offset);
  const glyphs = [];
  if (format === 1) {
    const count = u16(buffer, offset + 2);
    for (let index = 0; index < count; index += 1) {
      glyphs.push(u16(buffer, offset + 4 + (index * 2)));
    }
    return glyphs;
  }
  if (format === 2) {
    const count = u16(buffer, offset + 2);
    for (let index = 0; index < count; index += 1) {
      const start = u16(buffer, offset + 4 + (index * 6));
      const end = u16(buffer, offset + 6 + (index * 6));
      for (let glyph = start; glyph <= end; glyph += 1) {
        glyphs.push(glyph);
      }
    }
  }
  return glyphs;
}

function coverageIndex(buffer, offset, glyph) {
  const format = u16(buffer, offset);
  if (format === 1) {
    const count = u16(buffer, offset + 2);
    for (let index = 0; index < count; index += 1) {
      if (u16(buffer, offset + 4 + (index * 2)) === glyph) {
        return index;
      }
    }
    return -1;
  }
  if (format === 2) {
    const count = u16(buffer, offset + 2);
    for (let index = 0; index < count; index += 1) {
      const start = u16(buffer, offset + 4 + (index * 6));
      const end = u16(buffer, offset + 6 + (index * 6));
      const startIndex = u16(buffer, offset + 8 + (index * 6));
      if (glyph >= start && glyph <= end) {
        return startIndex + (glyph - start);
      }
    }
  }
  return -1;
}

function readAnchor(buffer, offset) {
  if (!offset) {
    return null;
  }
  return { x: i16(buffer, offset + 2), y: i16(buffer, offset + 4) };
}

function collectMarkToBase(buffer, tables) {
  const pairs = new Map();
  const gpos = tables.GPOS;
  if (!gpos) {
    return pairs;
  }
  const major = u16(buffer, gpos.offset);
  const minor = u16(buffer, gpos.offset + 2);
  const lookupList = major === 1 && minor === 0
    ? gpos.offset + u16(buffer, gpos.offset + 8)
    : gpos.offset + u32(buffer, gpos.offset + 12);
  const lookupCount = u16(buffer, lookupList);

  function addSubtable(subtable) {
    if (u16(buffer, subtable) !== 1) {
      return;
    }
    const markCoverage = subtable + u16(buffer, subtable + 2);
    const baseCoverage = subtable + u16(buffer, subtable + 4);
    const classCount = u16(buffer, subtable + 6);
    const markArray = subtable + u16(buffer, subtable + 8);
    const baseArray = subtable + u16(buffer, subtable + 10);
    const marks = coverageGlyphs(buffer, markCoverage);
    const bases = coverageGlyphs(buffer, baseCoverage);
    for (const mark of marks) {
      const markIndex = coverageIndex(buffer, markCoverage, mark);
      if (markIndex < 0) {
        continue;
      }
      const markClass = u16(buffer, markArray + 2 + (markIndex * 4));
      const markAnchorOffset = u16(buffer, markArray + 4 + (markIndex * 4));
      const markAnchor = readAnchor(buffer, markArray + markAnchorOffset);
      if (!markAnchor) {
        continue;
      }
      for (const base of bases) {
        const key = `${base},${mark}`;
        if (pairs.has(key)) {
          continue;
        }
        const baseIndex = coverageIndex(buffer, baseCoverage, base);
        if (baseIndex < 0) {
          continue;
        }
        const baseAnchorOffset = u16(buffer, baseArray + 2 + (baseIndex * classCount * 2) + (markClass * 2));
        const baseAnchor = baseAnchorOffset ? readAnchor(buffer, baseArray + baseAnchorOffset) : null;
        if (!baseAnchor) {
          continue;
        }
        pairs.set(key, { dx: baseAnchor.x - markAnchor.x, dy: baseAnchor.y - markAnchor.y });
      }
    }
  }

  for (let index = 0; index < lookupCount; index += 1) {
    const lookup = lookupList + u16(buffer, lookupList + 2 + (index * 2));
    const type = u16(buffer, lookup);
    const subCount = u16(buffer, lookup + 4);
    for (let sub = 0; sub < subCount; sub += 1) {
      let subtable = lookup + u16(buffer, lookup + 6 + (sub * 2));
      let lookupType = type;
      if (type === 9) {
        lookupType = u16(buffer, subtable + 2);
        subtable += u32(buffer, subtable + 4);
      }
      if (lookupType === 4) {
        addSubtable(subtable);
      }
    }
  }
  return pairs;
}

export function certificateUnicodeFontPath() {
  return path.join(FONT_DIR, FONT_FILE_NAME);
}

export function loadCertificateUnicodeFont() {
  if (cachedFont) {
    return cachedFont;
  }
  const filePath = certificateUnicodeFontPath();
  const buffer = fs.readFileSync(filePath);
  if (buffer.length < 12 || buffer.readUInt32BE(0) !== 0x00010000) {
    throw new Error(`Certificate Unicode font is not a TrueType file: ${filePath}`);
  }
  const tables = readTables(buffer);
  const head = tables.head.offset;
  const hhea = tables.hhea.offset;
  const maxp = tables.maxp.offset;
  const numberOfHMetrics = u16(buffer, hhea + 34);
  const hmtx = tables.hmtx.offset;
  const cmap = parseCmap(buffer, tables.cmap);
  cachedFont = {
    fileName: FONT_FILE_NAME,
    baseName: FONT_BASE_NAME,
    license: 'SIL Open Font License 1.1',
    source: 'https://github.com/notofonts/notofonts.github.io (hinted/ttf NotoSansDevanagari-Regular.ttf)',
    upstream: 'https://github.com/notofonts/devanagari',
    buffer,
    cmap,
    unitsPerEm: u16(buffer, head + 18),
    xMin: i16(buffer, head + 36),
    yMin: i16(buffer, head + 38),
    xMax: i16(buffer, head + 40),
    yMax: i16(buffer, head + 42),
    ascent: i16(buffer, hhea + 4),
    descent: i16(buffer, hhea + 6),
    numGlyphs: u16(buffer, maxp + 4),
    markToBase: collectMarkToBase(buffer, tables),
    advance(glyph) {
      if (glyph < numberOfHMetrics) {
        return u16(buffer, hmtx + (glyph * 4));
      }
      return u16(buffer, hmtx + ((numberOfHMetrics - 1) * 4));
    },
  };
  return cachedFont;
}

export function isWinAnsiCodePoint(codePoint) {
  return codePoint === 0x09 || (codePoint >= 0x20 && codePoint <= 0x7E);
}

export function splitLatinUnicodeRuns(text) {
  const runs = [];
  for (const character of String(text || '')) {
    const last = runs[runs.length - 1];
    if (/\s/.test(character) && last) {
      last.text += character;
      continue;
    }
    const kind = isWinAnsiCodePoint(character.codePointAt(0)) ? 'latin' : 'unicode';
    if (last && last.kind === kind) {
      last.text += character;
    } else {
      runs.push({ kind, text: character });
    }
  }
  if (runs.length >= 2 && /^\s+$/.test(runs[0].text)) {
    runs[1].text = `${runs[0].text}${runs[1].text}`;
    runs.shift();
  }
  return runs;
}

export function layoutUnicodeGlyphs(text, font = loadCertificateUnicodeFont()) {
  const glyphs = [];
  for (const character of String(text || '')) {
    const codePoint = character.codePointAt(0);
    const mapped = font.cmap.get(codePoint);
    const missing = mapped == null || mapped === 0;
    const gid = missing ? 0 : mapped;
    glyphs.push({
      codePoint,
      gid,
      missing,
      advance: font.advance(gid),
      xOffset: 0,
      yOffset: 0,
      isMark: !missing && font.advance(gid) === 0 && gid !== 0,
    });
  }
  let lastBase = -1;
  for (let index = 0; index < glyphs.length; index += 1) {
    const glyph = glyphs[index];
    if (!glyph.isMark) {
      lastBase = index;
      continue;
    }
    if (lastBase < 0) {
      continue;
    }
    const base = glyphs[lastBase];
    const positioned = font.markToBase.get(`${base.gid},${glyph.gid}`);
    glyph.baseAdvance = base.advance;
    if (positioned) {
      glyph.xOffset = positioned.dx;
      glyph.yOffset = positioned.dy;
    } else {
      glyph.xOffset = Math.round(base.advance * 0.65);
      glyph.yOffset = 0;
    }
  }
  return glyphs;
}

export function measureLatinText(text, fontSize) {
  let width = 0;
  for (const character of String(text || '')) {
    const code = character.codePointAt(0);
    width += (HELVETICA_WIDTHS[code] || 600) * fontSize / 1000;
  }
  return width;
}

export function measureUnicodeText(text, fontSize, font = loadCertificateUnicodeFont()) {
  const scale = fontSize / font.unitsPerEm;
  return layoutUnicodeGlyphs(text, font).reduce((width, glyph) => width + (glyph.advance * scale), 0);
}

export function measureMixedText(text, fontSize, font = loadCertificateUnicodeFont()) {
  return splitLatinUnicodeRuns(text).reduce((width, run) => (
    width + (run.kind === 'latin'
      ? measureLatinText(run.text, fontSize)
      : measureUnicodeText(run.text, fontSize, font))
  ), 0);
}

function graphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    return [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(text)].map((item) => item.segment);
  }
  return [...String(text || '')];
}

export function wrapMixedText(text, fontSize, maxWidth, font = loadCertificateUnicodeFont()) {
  const source = String(text || '');
  if (!source) {
    return [''];
  }
  const widthOf = (value) => measureMixedText(value, fontSize, font);
  const lines = [];
  let current = '';

  function pushCurrent() {
    const trimmed = current.replace(/[ \t]+$/g, '');
    if (trimmed) {
      lines.push(trimmed);
    }
    current = '';
  }

  function appendOverflow(part) {
    let chunk = '';
    for (const cluster of graphemes(part)) {
      if (chunk && widthOf(chunk + cluster) > maxWidth) {
        lines.push(chunk);
        chunk = cluster;
      } else {
        chunk += cluster;
      }
    }
    current = chunk;
  }

  for (const part of source.split(/(\s+)/)) {
    if (!part) {
      continue;
    }
    const trial = current + part;
    if (!current || widthOf(trial) <= maxWidth) {
      current = trial;
      continue;
    }
    pushCurrent();
    if (widthOf(part) > maxWidth) {
      appendOverflow(part.replace(/^[ \t]+/g, ''));
    } else {
      current = part.replace(/^[ \t]+/g, '');
    }
  }
  pushCurrent();
  return lines.length ? lines : [''];
}

export function utf16BeHex(text) {
  const units = [];
  for (const character of String(text || '')) {
    const codePoint = character.codePointAt(0);
    if (codePoint > 0xffff) {
      const value = codePoint - 0x10000;
      units.push(0xd800 + (value >> 10), 0xdc00 + (value & 0x3ff));
    } else {
      units.push(codePoint);
    }
  }
  return `FEFF${units.map((unit) => unit.toString(16).toUpperCase().padStart(4, '0')).join('')}`;
}

export function gidHex(gid) {
  return Math.max(0, gid).toString(16).toUpperCase().padStart(4, '0');
}

export function unicodeShowOperators(text, fontSize, font = loadCertificateUnicodeFont()) {
  const glyphs = layoutUnicodeGlyphs(text, font);
  const operators = [];
  let index = 0;
  while (index < glyphs.length) {
    const glyph = glyphs[index];
    if (glyph.isMark) {
      const baseAdvance = glyph.baseAdvance || 0;
      const scale = fontSize / font.unitsPerEm;
      const moveX = (glyph.xOffset * scale) - (baseAdvance * scale);
      const moveY = glyph.yOffset * scale;
      operators.push(
        `${moveX.toFixed(2)} ${moveY.toFixed(2)} Td <${gidHex(glyph.gid)}> Tj ${(-moveX).toFixed(2)} ${(-moveY).toFixed(2)} Td`,
      );
      index += 1;
      continue;
    }
    let hex = '';
    while (index < glyphs.length && !glyphs[index].isMark) {
      hex += gidHex(glyphs[index].gid);
      index += 1;
    }
    operators.push(`<${hex}> Tj`);
  }
  return operators;
}

export function collectUnicodeUsage(text, used, font = loadCertificateUnicodeFont()) {
  for (const glyph of layoutUnicodeGlyphs(text, font)) {
    if (!used.has(glyph.gid)) {
      used.set(glyph.gid, glyph.codePoint);
    }
  }
}

function toUnicodeCmap(used) {
  const entries = [...used.entries()]
    .filter(([gid]) => gid > 0)
    .map(([gid, codePoint]) => `<${gidHex(gid)}> <${utf16BeHex(String.fromCodePoint(codePoint)).slice(4)}>`);
  const chunks = [];
  for (let index = 0; index < entries.length; index += 100) {
    const slice = entries.slice(index, index + 100);
    chunks.push(`${slice.length} beginbfchar\n${slice.join('\n')}\nendbfchar`);
  }
  const body = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    chunks.join('\n') || '0 beginbfchar\nendbfchar',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');
  return body;
}

export function buildUnicodeFontObjects(firstNumber, used, font = loadCertificateUnicodeFont()) {
  const type0 = firstNumber;
  const cid = firstNumber + 1;
  const descriptor = firstNumber + 2;
  const fontFile = firstNumber + 3;
  const toUnicode = firstNumber + 4;
  const widths = [];
  for (let glyph = 0; glyph < font.numGlyphs; glyph += 1) {
    widths.push(font.advance(glyph));
  }
  const compressed = zlib.deflateSync(font.buffer, { level: 9 });
  const fontFileBody = Buffer.concat([
    Buffer.from(
      `<< /Length ${compressed.length} /Filter /FlateDecode /Length1 ${font.buffer.length} >>\nstream\n`,
      'latin1',
    ),
    compressed,
    Buffer.from('\nendstream', 'latin1'),
  ]);
  const cmapBody = toUnicodeCmap(used);
  return [
    `<< /Type /Font /Subtype /Type0 /BaseFont /${font.baseName} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${toUnicode} 0 R >>`,
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${font.baseName} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 500 /W [0 [${widths.join(' ')}]] /CIDToGIDMap /Identity >>`,
    `<< /Type /FontDescriptor /FontName /${font.baseName} /Flags 4 /FontBBox [${font.xMin} ${font.yMin} ${font.xMax} ${font.yMax}] /ItalicAngle 0 /Ascent ${font.ascent} /Descent ${font.descent} /CapHeight ${font.ascent} /StemV 80 /FontFile2 ${fontFile} 0 R >>`,
    fontFileBody,
    `<< /Length ${Buffer.byteLength(cmapBody, 'utf8')} >>\nstream\n${cmapBody}\nendstream`,
  ];
}

function decodeUtf16BeHex(hex) {
  const bytes = Buffer.from(hex, 'hex');
  let offset = 0;
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    offset = 2;
  }
  const points = [];
  for (let index = offset; index + 1 < bytes.length; index += 2) {
    const unit = bytes.readUInt16BE(index);
    if (unit >= 0xd800 && unit <= 0xdbff && index + 3 < bytes.length) {
      const next = bytes.readUInt16BE(index + 2);
      points.push(0x10000 + ((unit - 0xd800) << 10) + (next - 0xdc00));
      index += 2;
    } else if (unit !== 0xfeff) {
      points.push(unit);
    }
  }
  return String.fromCodePoint(...points);
}

function unescapePdfLiteral(value) {
  return value
    .replace(/\\\\/g, '\\')
    .replace(/\\\)/g, ')')
    .replace(/\\\(/g, '(')
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t');
}

export function extractCertificatePdfText(pdf) {
  const raw = Buffer.isBuffer(pdf) ? pdf.toString('latin1') : String(pdf);
  const contentsMatch = raw.match(/9 0 obj\n<< \/Length \d+ >>\nstream\n([\s\S]*?)\nendstream/);
  const contents = contentsMatch ? contentsMatch[1] : raw.split('/FontFile2')[0];
  const parts = [];
  const pattern = /\/ActualText\s*<([0-9A-Fa-f]+)>|\(((?:\\.|[^\\)])*)\)\s*Tj/g;
  let match = pattern.exec(contents);
  while (match) {
    if (match[1]) {
      parts.push(decodeUtf16BeHex(match[1]));
    } else if (match[2] != null) {
      parts.push(unescapePdfLiteral(match[2]));
    }
    match = pattern.exec(contents);
  }
  return parts.join('\n');
}

export default {
  loadCertificateUnicodeFont,
  layoutUnicodeGlyphs,
  wrapMixedText,
  measureLatinText,
  extractCertificatePdfText,
};
