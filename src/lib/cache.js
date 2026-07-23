/**
 * Simple TTL cache for API responses to avoid redundant calls.
 * @template T
 */

/** @type {Map<string, { value: any, expiresAt: number }>} */
const store = new Map();

/**
 * Get a cached value, or undefined if missing/expired.
 * @param {string} key
 * @returns {any | undefined}
 */
export function cacheGet(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

/**
 * Store a value in cache with a TTL.
 * @param {string} key
 * @param {any} value
 * @param {number} ttlMs - Time to live in milliseconds (default 5 minutes)
 */
export function cacheSet(key, value, ttlMs = 5 * 60_000) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

/** Clear the entire cache. */
export function cacheClear() {
  store.clear();
}
