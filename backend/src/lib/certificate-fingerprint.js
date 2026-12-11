import { createHash } from 'node:crypto';

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
}

function snapshotText(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

function snapshotDecimal(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return String(value);
}

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function buildCertificateFingerprintPayload({
  artwork,
  certificateNumber,
  imageSha256,
  issuedAt,
} = {}) {
  return {
    artistId: artwork?.artistId || null,
    artistName: snapshotText(artwork?.artistName),
    artworkId: artwork?.id || null,
    certificateNumber: snapshotText(certificateNumber),
    dimensions: {
      depth: snapshotDecimal(artwork?.depth),
      height: snapshotDecimal(artwork?.height),
      unit: snapshotText(artwork?.dimensionUnit),
      width: snapshotDecimal(artwork?.width),
    },
    imageSha256: snapshotText(imageSha256),
    issuedAt: issuedAt instanceof Date ? issuedAt.toISOString() : snapshotText(issuedAt),
    medium: snapshotText(artwork?.medium),
    technique: snapshotText(artwork?.technique),
    title: snapshotText(artwork?.title),
  };
}

export function serializeCertificateFingerprintPayload(payload) {
  return canonicalJson(payload);
}

export function fingerprintCertificatePayload(payload) {
  const canonical = serializeCertificateFingerprintPayload(payload);
  return {
    canonical,
    sha256: sha256Hex(canonical),
  };
}

export function abbreviateFingerprint(sha256, { visible = 16 } = {}) {
  const hex = String(sha256 || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) {
    return null;
  }
  return `${hex.slice(0, visible)}…${hex.slice(-8)}`;
}

export default {
  sha256Hex,
  buildCertificateFingerprintPayload,
  serializeCertificateFingerprintPayload,
  fingerprintCertificatePayload,
  abbreviateFingerprint,
};
