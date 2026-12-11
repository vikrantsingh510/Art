import { randomBytes } from 'node:crypto';

/** Crockford Base32 without I, L, O, U. */
export const CERTIFICATE_NUMBER_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const CERTIFICATE_PUBLIC_NUMBER_PATTERN = /^ANZ-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{6}$/;

const ENTROPY_BYTES = 16;
const ENCODED_LENGTH = 26;

export function generateCertificatePublicNumber(randomSource = randomBytes) {
  const bytes = randomSource(ENTROPY_BYTES);
  if (!Buffer.isBuffer(bytes) || bytes.length !== ENTROPY_BYTES) {
    throw new Error('Certificate numbers require 16 cryptographically random bytes.');
  }

  let bits = BigInt(`0x${bytes.toString('hex')}`);
  let encoded = '';
  for (let index = 0; index < ENCODED_LENGTH; index += 1) {
    encoded = CERTIFICATE_NUMBER_ALPHABET[Number(bits & 31n)] + encoded;
    bits >>= 5n;
  }

  return `ANZ-${encoded.slice(0, 5)}-${encoded.slice(5, 10)}-${encoded.slice(10, 15)}-${encoded.slice(15, 20)}-${encoded.slice(20)}`;
}

export function normalizeCertificatePublicNumber(value) {
  const compact = String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  return compact;
}

export function isCertificatePublicNumber(value) {
  return CERTIFICATE_PUBLIC_NUMBER_PATTERN.test(normalizeCertificatePublicNumber(value));
}

export default {
  CERTIFICATE_NUMBER_ALPHABET,
  CERTIFICATE_PUBLIC_NUMBER_PATTERN,
  generateCertificatePublicNumber,
  normalizeCertificatePublicNumber,
  isCertificatePublicNumber,
};
