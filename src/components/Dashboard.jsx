import { useState, useEffect } from 'react';
import * as store from '../lib/store.js';
import RelationshipPlant from './RelationshipPlant.jsx';

const BADGES = {
  first_repair: { label: 'First repair', emoji: '🌱', desc: 'Completed your first full Repair Summary together' },
  pattern_breaker: { label: 'Pattern breaker', emoji: '🔓', desc: 'A recurring pattern didn\'t appear where it previously would have' },
  heard_and_seen: { label: 'Heard & seen', emoji: '💙', desc: 'Both partners completed individual accounts and mutual pledges in full' },
  showed_up: { label: 'Showed up', emoji: '✅', desc: 'Returned for a follow-up check-in and reported honestly' },
  full_circle: { label: 'Full circle', emoji: '🌀', desc: 'Logged a conflict, completed repair, and follow-up confirmed commitments were honored' },
};

export default function Dashboard({ user, rel, userProfile, onNewConflict, onOpenConflict, onLogout, onRelUpdate }) {
  const [conflicts, setConflicts] = useState([]);
  const [partnerName, setPartnerName] = useState(null);
  const [tab, setTab] = useState('conflicts'); // conflicts | growth

  useEffect(() => {
    if (!rel) return;
    // Load conflicts
    const loaded = (rel.conflicts || []).map(id => store.getConflict(id)).filter(Boolean);
    setConflicts(loaded);
    // Find partner
    const partnerId = rel.members.find(m => m !== user.id);
    if (partnerId) {
      const users = store.getUsers();
      const partner = Object.values(users).find(u => u.id === partnerId);
      if (partner) setPartnerName(partner.name);
    }
  }, [rel, user.id]);

  const earnedBadges = (rel?.badges || []);
  const inviteCode = rel?.inviteCode;
  const hasPartner = rel?.members?.length >= 2;

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA' }}>
      {/* Header */}
      <header style={{
        background: '#fff', borderBottom: '1px solid #EEF6F6',
        padding: '0 24px', display: 'flex', alignItems: 'center',
        height: 56, position: 'sticky', top: 0, zIndex: 100,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
          <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🌿</div>
          <span style={{ fontWeight: 700, color: '#1C3A3A', fontSize: 17 }}>Connie</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span style={{ fontSize: 13, color: '#5C8080' }}>{user.name}</span>
          <button onClick={onLogout} style={{ background: 'none', border: '1px solid #EEF6F6', borderRadius: 8, padding: '5px 12px', fontSize: 12, color: '#5C8080', cursor: 'pointer' }}>
            Sign out
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px' }}>
        {/* Partner connection status */}
        {!hasPartner && inviteCode && (
          <div style={{ background: '#FFF9F6', border: '1px solid #E07B54', borderRadius: 14, padding: '16px 20px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#E07B54' }}>Waiting for your partner</p>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5C8080' }}>Share your invite code so they can join</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontWeight: 700, fontSize: 22, letterSpacing: 4, color: '#3DBDB8' }}>{inviteCode}</span>
              <button onClick={() => navigator.clipboard.writeText(inviteCode)} style={{ background: 'none', border: '1px solid #A8DEDE', borderRadius: 6, padding: '5px 12px', fontSize: 12, color: '#3DBDB8', cursor: 'pointer' }}>Copy</button>
            </div>
          </div>
        )}

        {/* Plant + quick stats */}
        <div style={{ background: '#fff', borderRadius: 16, padding: 24, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 24, border: '1px solid #EEF6F6', flexWrap: 'wrap' }}>
          <RelationshipPlant rel={rel} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <p style={{ margin: '0 0 4px', fontSize: 13, color: '#5C8080' }}>
              {hasPartner ? `${user.name} & ${partnerName || 'your partner'}` : 'Your relationship'}
            </p>
            <h2 style={{ margin: '0 0 12px', fontSize: 20, fontWeight: 700, color: '#1C3A3A' }}>
              {conflicts.length === 0 ? 'Just beginning' : `${conflicts.length} conflict${conflicts.length > 1 ? 's' : ''} logged`}
            </h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Chip label={`${conflicts.filter(c => c.status === 'resolved').length} resolved`} color="#2A9D8F" />
              <Chip label={`${earnedBadges.length} badges`} color="#3DBDB8" />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 0, marginBottom: 20, borderRadius: 10, overflow: 'hidden', border: '1px solid #EEF6F6', background: '#fff' }}>
          {[['conflicts', 'Conflicts'], ['growth', 'Growth']].map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)} style={{
              flex: 1, padding: '11px 0', border: 'none', cursor: 'pointer',
              background: tab === key ? '#3DBDB8' : 'transparent',
              color: tab === key ? '#fff' : '#5C8080',
              fontWeight: tab === key ? 600 : 400,
              fontSize: 14, fontFamily: 'Inter, sans-serif',
            }}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'conflicts' && (
          <div>
            <button onClick={onNewConflict} style={{
              width: '100%', padding: '16px 20px', marginBottom: 16,
              background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)',
              color: '#fff', border: 'none', borderRadius: 14,
              fontSize: 15, fontWeight: 600, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 10,
              fontFamily: 'Inter, sans-serif',
            }}>
              <span style={{ fontSize: 20 }}>+</span>
              Log a new conflict
            </button>

            {conflicts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px', color: '#5C8080' }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>🌿</div>
                <p style={{ margin: 0, fontSize: 15 }}>No conflicts logged yet.</p>
                <p style={{ margin: '8px 0 0', fontSize: 13 }}>When something comes up, Connie is here.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
          </div>
        )}

        {tab === 'growth' && (
          <div>
            <h3 style={{ margin: '0 0 16px', fontSize: 16, fontWeight: 600, color: '#1C3A3A' }}>Badges</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
              {Object.entries(BADGES).map(([key, badge]) => {
                const earned = earnedBadges.includes(key);
                return (
                  <div key={key} style={{
                    background: earned ? '#EEF6F6' : '#fff',
                    border: `1px solid ${earned ? '#A8DEDE' : '#EEF6F6'}`,
                    borderRadius: 12, padding: '14px 16px',
                    opacity: earned ? 1 : 0.5,
                  }}>
                    <div style={{ fontSize: 24, marginBottom: 6 }}>{badge.emoji}</div>
                    <div style={{ fontWeight: 600, fontSize: 13, color: '#1C3A3A', marginBottom: 4 }}>{badge.label}</div>
                    <div style={{ fontSize: 12, color: '#5C8080', lineHeight: 1.4 }}>{badge.desc}</div>
                  </div>
                );
              })}
            </div>

            <h3 style={{ margin: '24px 0 16px', fontSize: 16, fontWeight: 600, color: '#1C3A3A' }}>Your profile</h3>
            <div style={{ background: '#fff', borderRadius: 12, padding: 20, border: '1px solid #EEF6F6' }}>
              {userProfile?.communicationStyle && (
                <ProfileRow label="Communication style" value={userProfile.communicationStyle} />
              )}
              {userProfile?.feelingHeard && (
                <ProfileRow label="Feeling heard looks like" value={userProfile.feelingHeard} />
              )}
              {userProfile?.conflictPattern && (
                <ProfileRow label="In conflict, I tend to" value={userProfile.conflictPattern} />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function ConflictCard({ conflict, userId, onOpen }) {
  const myAccount = conflict.accounts?.[userId];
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

  return (
    <button onClick={onOpen} style={{
      width: '100%', background: '#fff', border: '1px solid #EEF6F6',
      borderRadius: 14, padding: '16px 20px', cursor: 'pointer',
      textAlign: 'left', fontFamily: 'Inter, sans-serif',
      transition: 'box-shadow 0.15s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: '#5C8080' }}>
          {new Date(conflict.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
        </span>
        <span style={{
          fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20,
          background: statusColor[conflict.status] + '20',
          color: statusColor[conflict.status],
        }}>
          {statusLabel[conflict.status] || conflict.status}
        </span>
      </div>
      <p style={{ margin: 0, fontSize: 14, color: '#1C3A3A', lineHeight: 1.4 }}>
        {conflict.synthesis
          ? conflict.synthesis.slice(0, 100) + '...'
          : myAccount?.summary
          ? myAccount.summary.slice(0, 100) + '...'
          : 'Tap to continue with Connie'}
      </p>
    </button>
  );
}

function Chip({ label, color }) {
  return (
    <span style={{
      display: 'inline-block', padding: '3px 10px', borderRadius: 20,
      background: color + '18', color, fontSize: 12, fontWeight: 500,
    }}>
      {label}
    </span>
  );
}

function ProfileRow({ label, value }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <p style={{ margin: '0 0 3px', fontSize: 12, fontWeight: 600, color: '#5C8080', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</p>
      <p style={{ margin: 0, fontSize: 14, color: '#1C3A3A', lineHeight: 1.5 }}>{value}</p>
    </div>
  );
}
