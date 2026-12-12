export const CERTIFICATE_NUMBER_PATTERN = /^ANZ-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{6}$/;

export function normalizeCertificateNumber(value) {
  return String(value || '').trim().toUpperCase().replace(/\s+/g, '');
}

export function isCertificateNumber(value) {
  return CERTIFICATE_NUMBER_PATTERN.test(normalizeCertificateNumber(value));
}

export function formatCertificateIssueDate(value) {
  if (!value) {
    return '';
  }
  const date = value instanceof Date ? value : new Date(value);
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

export function formatCertificateDimensions(dimensions) {
  if (!dimensions?.width || !dimensions?.height) {
    return null;
  }
  const size = dimensions.depth
    ? `${dimensions.width} × ${dimensions.height} × ${dimensions.depth}`
    : `${dimensions.width} × ${dimensions.height}`;
  return dimensions.unit ? `${size} ${dimensions.unit}` : size;
}

export function verificationStateFromError(error) {
  if (error?.status === 404) {
    return 'NOT_FOUND';
  }
  if (error?.status === 429 || error?.status === 503 || error?.status === 0) {
    return 'UNAVAILABLE';
  }
  return 'UNAVAILABLE';
}

export const VERIFICATION_DISCLAIMER = 'Verification confirms that this number exists in the Art Nzuri authenticity registry and that the details below match the snapshot recorded at issuance. It does not independently prove the physical history of the object, and the house registry does not publish a complete ownership chain.';
