const buckets = new Map();

export function artDnaRateLimit({ windowMs = 60_000, max = 20 } = {}) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    const current = buckets.get(key);
    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    current.count += 1;
    if (current.count > max) {
      res.setHeader('Retry-After', Math.ceil((current.resetAt - now) / 1000));
      return res.status(429).json({
        success: false,
        status: 'error',
        error: { message: 'Too many Art DNA requests. Please wait a moment.' },
      });
    }
    return next();
  };
}

export function resetArtDnaRateLimit() {
  buckets.clear();
}

export default artDnaRateLimit;
