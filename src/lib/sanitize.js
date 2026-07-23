/**
 * Input sanitization utilities.
 * All user-supplied strings must pass through these before storage or display.
 */

/**
 * Strip HTML tags and trim whitespace. Prevents XSS in rendered content.
 * @param {string} str
 * @returns {string}
 */
export function sanitizeText(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/<[^>]*>/g, '')   // strip HTML tags
    .replace(/javascript:/gi, '') // strip js: URIs
    .trim();
}

/**
 * Validate and normalise an email address.
 * @param {string} email
 * @returns {{ valid: boolean, value: string, error: string }}
 */
export function validateEmail(email) {
  const value = sanitizeText(email).toLowerCase();
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!value) return { valid: false, value: '', error: 'Email is required.' };
  if (!re.test(value)) return { valid: false, value, error: 'Please enter a valid email address.' };
  if (value.length > 254) return { valid: false, value, error: 'Email address is too long.' };
  return { valid: true, value, error: '' };
}

/**
 * Validate a display name.
 * @param {string} name
 * @returns {{ valid: boolean, value: string, error: string }}
 */
export function validateName(name) {
  const value = sanitizeText(name);
  if (!value) return { valid: false, value: '', error: 'Name is required.' };
  if (value.length < 1) return { valid: false, value, error: 'Name is too short.' };
  if (value.length > 60) return { valid: false, value, error: 'Name must be 60 characters or fewer.' };
  return { valid: true, value, error: '' };
}

/**
 * Validate a password.
 * @param {string} password
 * @returns {{ valid: boolean, error: string }}
 */
export function validatePassword(password) {
  if (!password) return { valid: false, error: 'Password is required.' };
  if (password.length < 8) return { valid: false, error: 'Password must be at least 8 characters.' };
  if (password.length > 128) return { valid: false, error: 'Password is too long.' };
  return { valid: true, error: '' };
}

/**
 * Validate a 6-character invite code.
 * @param {string} code
 * @returns {{ valid: boolean, value: string, error: string }}
 */
export function validateInviteCode(code) {
  const value = sanitizeText(code).toUpperCase();
  if (!value) return { valid: false, value: '', error: 'Invite code is required.' };
  if (!/^[A-Z0-9]{6}$/.test(value)) return { valid: false, value, error: 'Invite code must be 6 characters (letters and numbers).' };
  return { valid: true, value, error: '' };
}

/**
 * Sanitize a free-text message before passing to the API.
 * Keeps content but strips dangerous patterns.
 * @param {string} text
 * @returns {string}
 */
export function sanitizeMessage(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, 4000); // hard cap per message
}
