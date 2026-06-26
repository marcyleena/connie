// localStorage-based persistence layer (Supabase-ready structure)

const PREFIX = 'connie_';

export function get(key, def = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : def;
  } catch {
    return def;
  }
}

export function set(key, value) {
  localStorage.setItem(PREFIX + key, JSON.stringify(value));
}

export function remove(key) {
  localStorage.removeItem(PREFIX + key);
}

// Auth helpers
export function getCurrentUser() {
  return get('currentUser', null);
}

export function setCurrentUser(user) {
  set('currentUser', user);
}

export function getUsers() {
  return get('users', {});
}

export function createUser({ name, email, password }) {
  const users = getUsers();
  if (users[email]) throw new Error('An account with that email already exists.');
  const id = crypto.randomUUID();
  const user = { id, name, email, password, createdAt: Date.now() };
  users[email] = user;
  set('users', users);
  return user;
}

export function loginUser({ email, password }) {
  const users = getUsers();
  const user = users[email];
  if (!user) throw new Error('No account found with that email.');
  if (user.password !== password) throw new Error('Incorrect password.');
  return user;
}

// Relationship profile
export function getRelationship(relationshipId) {
  return get(`rel_${relationshipId}`, null);
}

export function setRelationship(rel) {
  set(`rel_${rel.id}`, rel);
}

export function getUserRelationship(userId) {
  const links = get('rel_links', {});
  return links[userId] || null;
}

export function linkUserToRelationship(userId, relationshipId) {
  const links = get('rel_links', {});
  links[userId] = relationshipId;
  set('rel_links', links);
}

export function createRelationship(creatorId) {
  const id = crypto.randomUUID();
  const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
  const rel = {
    id,
    inviteCode,
    members: [creatorId],
    sharedProfile: null,
    conflicts: [],
    patterns: [],
    badges: [],
    createdAt: Date.now(),
  };
  set(`rel_${id}`, rel);
  // index invite codes
  const codes = get('invite_codes', {});
  codes[inviteCode] = id;
  set('invite_codes', codes);
  return rel;
}

export function getRelationshipByInviteCode(code) {
  const codes = get('invite_codes', {});
  const relId = codes[code.toUpperCase()];
  if (!relId) return null;
  return getRelationship(relId);
}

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

// Individual onboarding profile (private per user)
export function getUserProfile(userId) {
  return get(`profile_${userId}`, null);
}

export function setUserProfile(userId, profile) {
  set(`profile_${userId}`, profile);
}

// Conflicts
export function getConflict(conflictId) {
  return get(`conflict_${conflictId}`, null);
}

export function setConflict(conflict) {
  set(`conflict_${conflict.id}`, conflict);
}

export function createConflict(relationshipId, creatorId) {
  const id = crypto.randomUUID();
  const conflict = {
    id,
    relationshipId,
    createdAt: Date.now(),
    status: 'logging', // logging | partner_invited | synthesizing | repair | resolved
    accounts: {}, // { userId: { messages, evidence, summary, submitted } }
    synthesis: null,
    repairSummary: null,
    followUp: null,
  };
  set(`conflict_${id}`, conflict);
  // Add to relationship conflict list
  const rel = getRelationship(relationshipId);
  if (rel) {
    rel.conflicts = [id, ...(rel.conflicts || [])];
    setRelationship(rel);
  }
  return conflict;
}
