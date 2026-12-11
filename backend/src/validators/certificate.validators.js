import { z } from 'zod';
import {
  CERTIFICATE_PUBLIC_NUMBER_PATTERN,
  normalizeCertificatePublicNumber,
} from '../lib/certificate-number.js';

export const certificatePublicNumberParam = z.object({
  publicNumber: z.preprocess(
    (value) => normalizeCertificatePublicNumber(value),
    z.string().regex(CERTIFICATE_PUBLIC_NUMBER_PATTERN, 'Certificate number is invalid.'),
  ),
});

export const certificateRevokeBody = z.object({
  reason: z.string().trim().min(8, 'A revocation reason is required.').max(500),
});

export default {
  certificatePublicNumberParam,
  certificateRevokeBody,
};
