/**
 * localStorage-based persistence layer (Supabase-ready structure).
 * All localStorage calls are wrapped in try/catch — localStorage can fail
 * in private browsing mode and when storage is full.
 */

const PREFIX = 'connie_';

/** @type {boolean} */
let storageAvailable = true;

/** Test whether localStorage is usable. */
function testStorage() {
  try {
    const key = '__connie_test__';
    localStorage.setItem(key, '1');
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
storageAvailable = testStorage();

/**
 * Read a value from storage.
 * @template T
 * @param {string} key
 * @param {T} def
 * @returns {T}
 */
export function get(key, def = null) {
  if (!storageAvailable) return def;
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw !== null ? JSON.parse(raw) : def;
  } catch {
    return def;
  }
}

/**
 * Write a value to storage.
 * @param {string} key
 * @param {any} value
 * @returns {boolean} true if write succeeded
 */
export function set(key, value) {
  if (!storageAvailable) return false;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    // QuotaExceededError or SecurityError
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error('[store] write failed', { key, error: err?.name });
    }
    return false;
  }
}

/**
 * Remove a key from storage.
 * @param {string} key
 */
export function remove(key) {
  if (!storageAvailable) return;
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {}
}

// ─── Auth ────────────────────────────────────────────────────────────────────

/** @returns {import('./types').User | null} */
export function getCurrentUser() {
  return get('currentUser', null);
}

/** @param {import('./types').User | null} user */
export function setCurrentUser(user) {
  if (user === null) {
    remove('currentUser');
  } else {
    set('currentUser', user);
  }
}

/** @returns {Record<string, import('./types').User>} */
export function getUsers() {
  return get('users', {});
}

/**
 * Create a new user account.
 * @param {{ name: string, email: string, password: string }} param
 * @returns {import('./types').User}
 */
export function createUser({ name, email, password }) {
  const users = getUsers();
  if (users[email]) throw new Error('An account with that email already exists.');
  const id = crypto.randomUUID();
  // NOTE: passwords are stored hashed only in a production backend.
  // This localStorage implementation is for MVP only.
  const user = { id, name, email, password, createdAt: Date.now() };
  users[email] = user;
  set('users', users);
  return user;
}

/**
 * Authenticate a user.
 * @param {{ email: string, password: string }} param
 * @returns {import('./types').User}
 */
export function loginUser({ email, password }) {
  const users = getUsers();
  const user = users[email];
  if (!user) throw new Error('No account found with that email.');
  if (user.password !== password) throw new Error('Incorrect password.');
  return user;
}

// ─── Relationship ─────────────────────────────────────────────────────────────

/**
 * @param {string} relationshipId
 * @returns {import('./types').Relationship | null}
 */
export function getRelationship(relationshipId) {
  return get(`rel_${relationshipId}`, null);
}

/** @param {import('./types').Relationship} rel */
export function setRelationship(rel) {
  set(`rel_${rel.id}`, rel);
}

/**
 * @param {string} userId
 * @returns {string | null}
 */
export function getUserRelationship(userId) {
  const links = get('rel_links', {});
  return links[userId] || null;
}

/**
 * @param {string} userId
 * @param {string} relationshipId
 */
export function linkUserToRelationship(userId, relationshipId) {
  const links = get('rel_links', {});
  links[userId] = relationshipId;
  set('rel_links', links);
}

/**
 * Create a new relationship profile.
 * @param {string} creatorId
 * @returns {import('./types').Relationship}
 */
export function createRelationship(creatorId) {
  const id = crypto.randomUUID();
  const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  /** @type {import('./types').Relationship} */
  const rel = {
    id,
    inviteCode,
    members: [creatorId],
    sharedProfile: null,
    conflicts: [],
    patterns: [],
    badges: [],
    resolvedConflicts: 0,
    createdAt: Date.now(),
  };
  set(`rel_${id}`, rel);
  const codes = get('invite_codes', {});
  codes[inviteCode] = id;
  set('invite_codes', codes);
  return rel;
}

/**
 * @param {string} code
 * @returns {import('./types').Relationship | null}
 */
export function getRelationshipByInviteCode(code) {
  const codes = get('invite_codes', {});
  const relId = codes[code.toUpperCase()];
  if (!relId) return null;
  return getRelationship(relId);
}

/**
 * Join an existing relationship via invite code.
 * @param {string} userId
 * @param {string} inviteCode
 * @returns {import('./types').Relationship}
 */
export function joinRelationship(userId, inviteCode) {
  const rel = getRelationshipByInviteCode(inviteCode);
  if (!rel) throw new Error('Invalid invite code. Please check and try again.');
  if (rel.members.includes(userId)) throw new Error('You are already in this relationship.');
  if (rel.members.length >= 2) throw new Error('This relationship already has two partners.');
  rel.members.push(userId);
  setRelationship(rel);
  linkUserToRelationship(userId, rel.id);
  return rel;
}

// ─── User profile ─────────────────────────────────────────────────────────────

/**
 * @param {string} userId
 * @returns {import('./types').UserProfile | null}
 */
export function getUserProfile(userId) {
  return get(`profile_${userId}`, null);
}

/**
 * @param {string} userId
 * @param {import('./types').UserProfile} profile
 */
export function setUserProfile(userId, profile) {
  set(`profile_${userId}`, profile);
}

// ─── Conflicts ────────────────────────────────────────────────────────────────

/**
 * @param {string} conflictId
 * @returns {import('./types').Conflict | null}
 */
export function getConflict(conflictId) {
  return get(`conflict_${conflictId}`, null);
}

/** @param {import('./types').Conflict} conflict */
export function setConflict(conflict) {
  set(`conflict_${conflict.id}`, conflict);
}

/**
 * Create a new conflict log.
 * @param {string} relationshipId
 * @param {string} creatorId
 * @returns {import('./types').Conflict}
 */
export function createConflict(relationshipId, creatorId) {
  const id = crypto.randomUUID();
  /** @type {import('./types').Conflict} */
  const conflict = {
    id,
    relationshipId,
    creatorId,
    createdAt: Date.now(),
    status: 'logging',
    accounts: {},
    synthesis: null,
    repairSummary: null,
    followUp: null,
  };
  set(`conflict_${id}`, conflict);
  const rel = getRelationship(relationshipId);
  if (rel) {
    rel.conflicts = [id, ...(rel.conflicts || [])];
    setRelationship(rel);
  }
  return conflict;
}

/**
 * Return a paginated slice of conflicts for a relationship.
 * @param {string} relationshipId
 * @param {{ page?: number, pageSize?: number }} options
 * @returns {{ conflicts: import('./types').Conflict[], total: number, hasMore: boolean }}
 */
export function getConflictPage(relationshipId, { page = 0, pageSize = 20 } = {}) {
  const rel = getRelationship(relationshipId);
  if (!rel) return { conflicts: [], total: 0, hasMore: false };
  const allIds = rel.conflicts || [];
  const total = allIds.length;
  const slice = allIds.slice(page * pageSize, (page + 1) * pageSize);
  const conflicts = slice.map(id => getConflict(id)).filter(Boolean);
  return { conflicts, total, hasMore: (page + 1) * pageSize < total };
}
