/**
 * Simple in-memory rate limiter for API calls.
 * Prevents users from spamming external API requests.
 */

/** @type {Map<string, number[]>} */
const buckets = new Map();

/**
 * Check if an action is within the allowed rate.
 * @param {string} key - Unique key for the rate-limited action (e.g. 'claude_api')
 * @param {number} maxCalls - Maximum number of calls allowed in the window
 * @param {number} windowMs - Time window in milliseconds
 * @returns {{ allowed: boolean, retryAfterMs: number }}
 */
export function checkRateLimit(key, maxCalls = 10, windowMs = 60_000) {
  const now = Date.now();
  const timestamps = (buckets.get(key) || []).filter(t => now - t < windowMs);

  if (timestamps.length >= maxCalls) {
    const oldest = timestamps[0];
    const retryAfterMs = windowMs - (now - oldest);
    return { allowed: false, retryAfterMs };
  }

  timestamps.push(now);
  buckets.set(key, timestamps);
  return { allowed: true, retryAfterMs: 0 };
}

/**
 * Throw if rate limit exceeded, with a human-readable message.
 * @param {string} key
 * @param {number} maxCalls
 * @param {number} windowMs
 */
export function assertRateLimit(key, maxCalls = 10, windowMs = 60_000) {
  const { allowed, retryAfterMs } = checkRateLimit(key, maxCalls, windowMs);
  if (!allowed) {
    const secs = Math.ceil(retryAfterMs / 1000);
    throw new Error(`Too many requests. Please wait ${secs} second${secs !== 1 ? 's' : ''} before trying again.`);
  }
}
