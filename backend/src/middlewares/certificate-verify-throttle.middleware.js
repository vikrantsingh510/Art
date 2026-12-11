import { createHash } from 'node:crypto';
import { and, count, eq, gte, lt } from 'drizzle-orm';
import { db } from '../config/database.js';
import { certificateVerifyAttempts } from '../db/schema/index.js';
import { ApiError } from '../utils/ApiError.js';

export const CERTIFICATE_VERIFY_WINDOW_MS = 10 * 60 * 1000;
export const CERTIFICATE_VERIFY_MAX_ATTEMPTS = 30;

function maxAttempts() {
  const parsed = Number(process.env.CERTIFICATE_VERIFY_MAX_ATTEMPTS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return CERTIFICATE_VERIFY_MAX_ATTEMPTS;
}

function clientKeyFromRequest(req) {
  const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
  return createHash('sha256').update(`verify:${ip}`).digest('hex');
}

export async function enforceCertificateVerifyThrottle(req, res, next) {
  try {
    const clientKey = clientKeyFromRequest(req);
    const now = new Date();
    const windowStart = new Date(now.getTime() - CERTIFICATE_VERIFY_WINDOW_MS);
    await db.insert(certificateVerifyAttempts).values({ clientKey, createdAt: now });
    await db.delete(certificateVerifyAttempts).where(
      lt(certificateVerifyAttempts.createdAt, new Date(now.getTime() - (60 * 60 * 1000))),
    );
    const [row] = await db
      .select({ total: count() })
      .from(certificateVerifyAttempts)
      .where(and(
        eq(certificateVerifyAttempts.clientKey, clientKey),
        gte(certificateVerifyAttempts.createdAt, windowStart),
      ));
    if (Number(row?.total || 0) > maxAttempts()) {
      res.setHeader('Retry-After', String(Math.ceil(CERTIFICATE_VERIFY_WINDOW_MS / 1000)));
      next(new ApiError(429, 'Too many verification requests. Try again later.'));
      return;
    }
    next();
  } catch {
    next(new ApiError(503, 'Certificate verification is temporarily unavailable.'));
  }
}

export default enforceCertificateVerifyThrottle;
