import { useState, useEffect, useCallback } from 'react';
import * as store from '../lib/store.js';
import RelationshipPlant from './RelationshipPlant.jsx';
import PrivacyModal from './PrivacyModal.jsx';

const PAGE_SIZE = 20;

const BADGES = {
  first_repair:    { label: 'First repair',    emoji: '🌱', desc: 'Completed your first full Repair Summary together' },
  pattern_breaker: { label: 'Pattern breaker', emoji: '🔓', desc: "A recurring pattern didn't appear where it previously would have" },
  heard_and_seen:  { label: 'Heard & seen',    emoji: '💙', desc: 'Both partners completed individual accounts and mutual pledges in full' },
  showed_up:       { label: 'Showed up',        emoji: '✅', desc: 'Returned for a follow-up check-in and reported honestly' },
  full_circle:     { label: 'Full circle',      emoji: '🌀', desc: 'Logged a conflict, completed repair, and follow-up confirmed commitments were honored' },
};

/**
 * @param {{ user: object, rel: object, userProfile: object, onNewConflict: () => void, onOpenConflict: (id: string) => void, onLogout: () => void, onRelUpdate: () => void }} props
 */
export default function Dashboard({ user, rel, userProfile, onNewConflict, onOpenConflict, onLogout, onRelUpdate }) {
  const [conflicts, setConflicts] = useState([]);
  const [conflictTotal, setConflictTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [partnerName, setPartnerName] = useState(null);
  const [tab, setTab] = useState('conflicts');
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);

  const earnedBadges = rel?.badges || [];
  const inviteCode = rel?.inviteCode;
  const hasPartner = rel?.members?.length >= 2;

  const loadConflicts = useCallback((pageNum = 0, append = false) => {
    if (!rel) return;
    const { conflicts: loaded, total, hasMore: more } = store.getConflictPage(rel.id, { page: pageNum, pageSize: PAGE_SIZE });
    setConflicts(prev => append ? [...prev, ...loaded] : loaded);
    setConflictTotal(total);
    setHasMore(more);
  }, [rel]);

  useEffect(() => {
    if (!rel) return;
    // Load conflicts and partner name in parallel
    loadConflicts(0);

    const partnerId = rel.members.find(m => m !== user.id);
    if (partnerId) {
      const users = store.getUsers();
      const partner = Object.values(users).find(u => u.id === partnerId);
      if (partner) setPartnerName(partner.name);
    }
  }, [rel, user.id, loadConflicts]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    const nextPage = page + 1;
    setPage(nextPage);
    loadConflicts(nextPage, true);
    setLoadingMore(false);
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      // Clipboard API unavailable — no-op, code is visible on screen
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{
        background: '#fff', borderBottom: '1px solid #EEF6F6',
        padding: '0 16px', display: 'flex', alignItems: 'center',
        height: 56, position: 'sticky', top: 0, zIndex: 100, gap: 8,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
          <div role="img" aria-label="Connie logo" style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>🌿</div>
          <span style={{ fontWeight: 700, color: '#1C3A3A', fontSize: 17 }}>Connie</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <span style={{ fontSize: 13, color: '#5C8080', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</span>
          <button
            onClick={onLogout}
            aria-label="Sign out of Connie"
            title="Sign out"
            style={{ background: 'none', border: '1px solid #EEF6F6', borderRadius: 8, padding: '0 12px', fontSize: 12, color: '#5C8080', cursor: 'pointer', minHeight: 44 }}
          >
            Sign out
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '20px 16px', flex: 1, width: '100%', boxSizing: 'border-box' }}>

        {/* Waiting for partner banner */}
        {!hasPartner && inviteCode && (
          <div role="status" style={{ background: '#FFF9F6', border: '1px solid #E07B54', borderRadius: 14, padding: '14px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 160 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#E07B54' }}>Waiting for your partner</p>
              <p style={{ margin: '3px 0 0', fontSize: 13, color: '#5C8080' }}>Share your invite code so they can join</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-label={`Invite code: ${inviteCode}`} style={{ fontWeight: 700, fontSize: 20, letterSpacing: 4, color: '#3DBDB8' }}>{inviteCode}</span>
              <button
                onClick={handleCopyInvite}
                aria-label={copySuccess ? 'Invite code copied' : 'Copy invite code'}
                title={copySuccess ? 'Copied!' : 'Copy invite code'}
                style={{ background: 'none', border: '1px solid #A8DEDE', borderRadius: 6, padding: '5px 12px', fontSize: 12, color: copySuccess ? '#2A9D8F' : '#3DBDB8', cursor: 'pointer', minHeight: 44 }}
              >
                {copySuccess ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {/* Plant + stats */}
        <div style={{ background: '#fff', borderRadius: 16, padding: '20px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 20, border: '1px solid #EEF6F6', flexWrap: 'wrap' }}>
          <RelationshipPlant rel={rel} />
          <div style={{ flex: 1, minWidth: 180 }}>
            <p style={{ margin: '0 0 4px', fontSize: 13, color: '#5C8080' }}>
              {hasPartner ? `${user.name} & ${partnerName || 'your partner'}` : 'Your relationship'}
            </p>
            <h2 style={{ margin: '0 0 10px', fontSize: 19, fontWeight: 700, color: '#1C3A3A' }}>
              {conflictTotal === 0 ? 'Just beginning' : `${conflictTotal} conflict${conflictTotal !== 1 ? 's' : ''} logged`}
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Chip label={`${conflicts.filter(c => c.status === 'resolved').length} resolved`} color="#2A9D8F" />
              <Chip label={`${earnedBadges.length} badge${earnedBadges.length !== 1 ? 's' : ''}`} color="#3DBDB8" />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div role="tablist" style={{ display: 'flex', marginBottom: 16, borderRadius: 10, overflow: 'hidden', border: '1px solid #EEF6F6', background: '#fff' }}>
          {[['conflicts', 'Conflicts'], ['growth', 'Growth']].map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              style={{
                flex: 1, padding: '12px 0', border: 'none', cursor: 'pointer',
                background: tab === key ? '#3DBDB8' : 'transparent',
                color: tab === key ? '#fff' : '#5C8080',
                fontWeight: tab === key ? 600 : 400,
                fontSize: 14, fontFamily: 'Inter, sans-serif', minHeight: 44,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Conflicts tab */}
        {tab === 'conflicts' && (
          <div>
            <button
              onClick={onNewConflict}
              style={{
                width: '100%', padding: '16px 20px', marginBottom: 12,
                background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)',
                color: '#fff', border: 'none', borderRadius: 14,
                fontSize: 15, fontWeight: 600, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 10,
                fontFamily: 'Inter, sans-serif', minHeight: 56,
                boxSizing: 'border-box',
              }}
            >
              <span aria-hidden="true" style={{ fontSize: 20 }}>+</span>
              Log a new conflict
            </button>

            {conflicts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px', color: '#5C8080' }}>
                <div aria-hidden="true" style={{ fontSize: 40, marginBottom: 12 }}>🌿</div>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 500 }}>No conflicts logged yet.</p>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>When something comes up, tap above and Connie will walk you through it.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {conflicts.map(c => (
                  <ConflictCard
                    key={c.id}
                    conflict={c}
                    userId={user.id}
                    onOpen={() => onOpenConflict(c.id)}
                  />
                ))}
              </div>
            )}

            {hasMore && (
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                aria-busy={loadingMore}
                style={{
                  width: '100%', marginTop: 12, padding: '12px 0', minHeight: 44,
                  background: 'transparent', border: '1px solid #EEF6F6', borderRadius: 10,
                  fontSize: 14, color: '#5C8080', cursor: 'pointer',
                  fontFamily: 'Inter, sans-serif',
                }}
              >
                {loadingMore ? 'Loading…' : `Load more (${conflictTotal - conflicts.length} remaining)`}
              </button>
            )}
          </div>
        )}

        {/* Growth tab */}
        {tab === 'growth' && (
          <div>
            {/* AI disclosure */}
            <div style={{ background: '#EEF6F6', border: '1px solid #A8DEDE', borderRadius: 10, padding: '10px 14px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span aria-hidden="true" style={{ fontSize: 16 }}>🤖</span>
              <p style={{ margin: 0, fontSize: 12, color: '#5C8080', lineHeight: 1.5 }}>
                <strong style={{ color: '#1C3A3A' }}>AI-powered insights.</strong> Badge recognition and pattern analysis are generated by Claude AI (Anthropic). They reflect the conversations you've had with Connie, not a clinical assessment.
              </p>
            </div>

            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600, color: '#1C3A3A' }}>Badges</h3>
            {earnedBadges.length === 0 ? (
              <p style={{ color: '#5C8080', fontSize: 14, margin: '0 0 20px' }}>Complete your first conflict and repair to earn badges.</p>
            ) : null}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10, marginBottom: 24 }}>
              {Object.entries(BADGES).map(([key, badge]) => {
                const earned = earnedBadges.includes(key);
                return (
                  <div
                    key={key}
                    aria-label={`${badge.label} badge${earned ? ' — earned' : ' — not yet earned'}`}
                    style={{
                      background: earned ? '#EEF6F6' : '#fff',
                      border: `1px solid ${earned ? '#A8DEDE' : '#EEF6F6'}`,
                      borderRadius: 12, padding: '14px 14px',
                      opacity: earned ? 1 : 0.45,
                    }}
                  >
                    <div aria-hidden="true" style={{ fontSize: 22, marginBottom: 6 }}>{badge.emoji}</div>
                    <div style={{ fontWeight: 600, fontSize: 12, color: '#1C3A3A', marginBottom: 3 }}>{badge.label}</div>
                    <div style={{ fontSize: 11, color: '#5C8080', lineHeight: 1.4 }}>{badge.desc}</div>
                  </div>
                );
              })}
            </div>

            <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600, color: '#1C3A3A' }}>Your profile</h3>
            <div style={{ background: '#fff', borderRadius: 12, padding: 20, border: '1px solid #EEF6F6' }}>
              {!userProfile?.communicationStyle && !userProfile?.feelingHeard && !userProfile?.conflictPattern ? (
                <p style={{ margin: 0, color: '#5C8080', fontSize: 14 }}>Complete onboarding to see your profile here.</p>
              ) : (
                <>
                  {userProfile?.communicationStyle && <ProfileRow label="Communication style" value={userProfile.communicationStyle} />}
                  {userProfile?.feelingHeard && <ProfileRow label="Feeling heard looks like" value={userProfile.feelingHeard} />}
                  {userProfile?.conflictPattern && <ProfileRow label="In conflict, I tend to" value={userProfile.conflictPattern} />}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer with privacy */}
      <footer style={{ padding: '16px', textAlign: 'center', borderTop: '1px solid #EEF6F6', background: '#fff' }}>
        <button
          onClick={() => setShowPrivacy(true)}
          style={{ background: 'none', border: 'none', color: '#A8DEDE', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', minHeight: 44, fontFamily: 'Inter, sans-serif' }}
        >
          Privacy Policy
        </button>
        <span style={{ color: '#A8DEDE', fontSize: 12, margin: '0 8px' }}>·</span>
        <span style={{ color: '#A8DEDE', fontSize: 12 }}>© 2026 Connie</span>
      </footer>

      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}

/** @param {{ conflict: object, userId: string, onOpen: () => void }} props */
function ConflictCard({ conflict, userId, onOpen }) {
  const statusLabel = {
    logging: 'In progress',
    partner_invited: 'Waiting for partner',
    synthesizing: 'Both accounts in',
    repair: 'In repair',
    resolved: 'Resolved',
  };
  const statusColor = {
    logging: '#5C8080',
    partner_invited: '#E07B54',
    synthesizing: '#3DBDB8',
    repair: '#2A9D8F',
    resolved: '#2A9D8F',
  };
  const status = conflict.status;
  const preview = conflict.synthesis
    ? conflict.synthesis.slice(0, 100) + '…'
    : conflict.accounts?.[userId]?.summary
    ? conflict.accounts[userId].summary.slice(0, 100) + '…'
    : 'Tap to continue with Connie';

  return (
    <button
      onClick={onOpen}
      aria-label={`Conflict from ${new Date(conflict.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} — ${statusLabel[status] || status}`}
      style={{
        width: '100%', background: '#fff', border: '1px solid #EEF6F6',
        borderRadius: 14, padding: '14px 16px', cursor: 'pointer',
        textAlign: 'left', fontFamily: 'Inter, sans-serif',
        minHeight: 72, boxSizing: 'border-box',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, flexWrap: 'wrap', gap: 4 }}>
        <span style={{ fontSize: 12, color: '#5C8080' }}>
          {new Date(conflict.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
        <span style={{
          fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
          background: (statusColor[status] || '#5C8080') + '20',
          color: statusColor[status] || '#5C8080',
          whiteSpace: 'nowrap',
        }}>
          {statusLabel[status] || status}
        </span>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: '#1C3A3A', lineHeight: 1.45 }}>{preview}</p>
    </button>
  );
}

function Chip({ label, color }) {
  return (
    <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 20, background: color + '18', color, fontSize: 12, fontWeight: 500 }}>
      {label}
    </span>
  );
}

function ProfileRow({ label, value }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <p style={{ margin: '0 0 3px', fontSize: 11, fontWeight: 600, color: '#5C8080', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</p>
      <p style={{ margin: 0, fontSize: 14, color: '#1C3A3A', lineHeight: 1.5 }}>{value}</p>
    </div>
  );
}
