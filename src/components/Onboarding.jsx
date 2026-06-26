import { useState, useEffect, useRef } from 'react';
import * as store from '../lib/store.js';
import { callConnieStream } from '../lib/claude.js';
import ChatBubble from './ChatBubble.jsx';

// Onboarding phases
const PHASE_INTRO = 'intro';
const PHASE_SHARED = 'shared'; // relationship context
const PHASE_INDIVIDUAL = 'individual'; // private communication style
const PHASE_JOIN = 'join'; // join existing partner or create new
const PHASE_INVITE = 'invite'; // show invite code after creating

const SHARED_QUESTIONS = [
  { key: 'duration', q: 'How long have you two been together?' },
  { key: 'type', q: 'How would you describe your relationship right now — dating, engaged, married, long distance, or something else?' },
  { key: 'living', q: 'Do you live together?' },
  { key: 'children', q: 'Do you have children — either together or from previous relationships? If yes, I\'d love to know a bit more: how many, whose, and whether custody arrangements are part of your picture.' },
  { key: 'employment', q: 'How is the employment and financial side of things for you both? You don\'t need to share numbers — just the general dynamic.' },
  { key: 'culture', q: 'What are your cultural and racial backgrounds? Does that play a role in how you communicate or handle conflict together?' },
  { key: 'counseling', q: 'Have you tried couples counseling or relationship tools before? If so, what was helpful and what wasn\'t?' },
];

const INDIVIDUAL_QUESTIONS = [
  { key: 'communicationStyle', q: 'How would you describe your own communication style in a relationship? What comes naturally to you, and what do you find harder?' },
  { key: 'feelingHeard', q: 'What does feeling genuinely heard look like for you? What does a partner do — or say — that makes you feel truly seen?' },
  { key: 'conflictPattern', q: 'When conflict arises, what tends to happen for you? Do you tend to pursue — pushing for resolution right away — or withdraw, or does it depend? Do things escalate quickly, or do you shut down?' },
  { key: 'history', q: 'Is there anything from your past — your upbringing, previous relationships, or experiences — that shapes how you show up in conflict now? You can share as much or as little as feels right.' },
];

export default function Onboarding({ user, existingRel, onComplete, onRelUpdate }) {
  const [phase, setPhase] = useState(() => {
    const hasPartner = existingRel && existingRel.members.length > 1;
    return hasPartner || existingRel ? PHASE_INDIVIDUAL : PHASE_SHARED;
  });
  const [messages, setMessages] = useState(() => {
    const hasPartner = existingRel && existingRel.members.length > 1;
    if (hasPartner) {
      return [{ role: 'assistant', content: `Hi ${user.name} — welcome. Your partner has already set things up, so I'm ready to get to know you individually. This is your private space, and nothing you share here will be sent to your partner without your knowledge.\n\nLet's start gently. ${INDIVIDUAL_QUESTIONS[0].q}` }];
    } else if (existingRel) {
      return [{ role: 'assistant', content: `That's everything I need from a shared perspective. Now I want to get to know you individually — this part is just between us.\n\n${INDIVIDUAL_QUESTIONS[0].q}` }];
    } else {
      return [{ role: 'assistant', content: `Hi ${user.name}. I'm Connie.\n\nI'm going to get to know you and your relationship before we do anything else — not because I need to check boxes, but because the more I understand about where you're both coming from, the more useful I can actually be.\n\nThis first part covers your relationship as a whole. Take your time. There's no wrong answer.\n\n${SHARED_QUESTIONS[0].q}` }];
    }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [sharedAnswers, setSharedAnswers] = useState({});
  const [individualAnswers, setIndividualAnswers] = useState({});
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const addMessage = (role, text) => {
    setMessages(prev => [...prev, { role, content: text }]);
  };

  const handleSharedAnswer = async (answer) => {
    const current = SHARED_QUESTIONS[qIndex];
    const updated = { ...sharedAnswers, [current.key]: answer };
    setSharedAnswers(updated);
    addMessage('user', answer);

    if (qIndex + 1 < SHARED_QUESTIONS.length) {
      setQIndex(qIndex + 1);
      const next = SHARED_QUESTIONS[qIndex + 1];
      setLoading(true);
      setStreamingText('');
      try {
        const history = [...messages, { role: 'user', content: answer }];
        const bridgePrompt = `The user answered "${answer}" to the question "${current.q}". Briefly acknowledge their answer in 1-2 warm sentences, then transition naturally to this next question: "${next.q}" — do not number the question.`;
        const text = await callConnieStream({
          messages: [...history, { role: 'user', content: bridgePrompt }],
          onChunk: t => setStreamingText(t),
        });
        setStreamingText('');
        addMessage('assistant', text);
      } catch (err) {
        addMessage('assistant', SHARED_QUESTIONS[qIndex + 1].q);
      } finally {
        setLoading(false);
      }
    } else {
      // Done with shared questions — ask about partner
      setQIndex(0);
      setPhase(PHASE_JOIN);
      setLoading(true);
      setStreamingText('');
      try {
        const history = [...messages, { role: 'user', content: answer }];
        const text = await callConnieStream({
          messages: [...history, { role: 'user', content: `The user just finished answering all the shared relationship questions. Acknowledge this warmly in 2-3 sentences, then ask whether their partner has already set up an account on Connie (in which case they'll have an invite code to share), or whether this person is the first one creating the relationship profile. Keep it simple and warm.` }],
          onChunk: t => setStreamingText(t),
        });
        setStreamingText('');
        addMessage('assistant', text);
      } catch {
        addMessage('assistant', `Thank you for sharing all of that. One more thing — has your partner already created an account here, or are you setting things up first?`);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleIndividualAnswer = async (answer) => {
    const current = INDIVIDUAL_QUESTIONS[qIndex];
    const updated = { ...individualAnswers, [current.key]: answer };
    setIndividualAnswers(updated);
    addMessage('user', answer);

    if (qIndex + 1 < INDIVIDUAL_QUESTIONS.length) {
      setQIndex(qIndex + 1);
      const next = INDIVIDUAL_QUESTIONS[qIndex + 1];
      setLoading(true);
      setStreamingText('');
      try {
        const history = [...messages, { role: 'user', content: answer }];
        const text = await callConnieStream({
          messages: [...history, { role: 'user', content: `Acknowledge their answer to "${current.q}" warmly in 1-2 sentences, then ask: "${next.q}" — naturally, not as a numbered list item.` }],
          onChunk: t => setStreamingText(t),
        });
        setStreamingText('');
        addMessage('assistant', text);
      } catch {
        addMessage('assistant', INDIVIDUAL_QUESTIONS[qIndex + 1].q);
      } finally {
        setLoading(false);
      }
    } else {
      // All done — save everything
      finishOnboarding(updated);
    }
  };

  const finishOnboarding = async (indAnswers) => {
    // Save individual profile
    const profile = {
      ...indAnswers,
      onboardingComplete: true,
      completedAt: Date.now(),
    };
    store.setUserProfile(user.id, profile);

    // Save shared profile to relationship
    let rel = existingRel;
    if (!rel || !store.getUserRelationship(user.id)) {
      // shouldn't happen normally but safeguard
    } else {
      const relData = store.getRelationship(rel.id);
      if (relData && Object.keys(sharedAnswers).length > 0) {
        relData.sharedProfile = sharedAnswers;
        store.setRelationship(relData);
      }
      rel = store.getRelationship(rel.id);
    }

    setLoading(true);
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [
          ...messages,
          { role: 'user', content: indAnswers[INDIVIDUAL_QUESTIONS[INDIVIDUAL_QUESTIONS.length - 1].key] || '' },
          { role: 'user', content: `The user has completed all onboarding questions. Give them a warm, personal closing message (3-4 sentences) that reflects something specific from what they shared — acknowledge who they are and what they brought to this, let them know you'll hold all of it, and tell them you're ready whenever they need you.` },
        ],
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      addMessage('assistant', text);
    } catch {
      addMessage('assistant', `I'm glad you took the time to share all of that. I'll hold everything you've told me, and I'll be here whenever you need me.`);
    } finally {
      setLoading(false);
      setTimeout(() => onComplete(profile, rel), 3000);
    }
  };

  const handleCreateRelationship = () => {
    const rel = store.createRelationship(user.id);
    store.linkUserToRelationship(user.id, rel.id);
    setInviteCode(rel.inviteCode);
    setPhase(PHASE_INVITE);
    // Now do individual questions
    addMessage('assistant', `I've created your relationship profile. Your invite code is **${rel.inviteCode}** — share that with your partner so they can join.\n\nWhile you're both getting set up, let's continue with you individually. This part is just for you — your partner won't see it.\n\n${INDIVIDUAL_QUESTIONS[0].q}`);
    onRelUpdate();
    setTimeout(() => setPhase(PHASE_INDIVIDUAL), 100);
    // Store rel in component state via onRelUpdate
  };

  const handleJoinRelationship = () => {
    setJoinError('');
    try {
      const rel = store.joinRelationship(user.id, joinCode);
      store.linkUserToRelationship(user.id, rel.id);
      setPhase(PHASE_INDIVIDUAL);
      addMessage('assistant', `You're in. I've connected you to your partner's relationship profile.\n\nNow let's get to know you individually. This is your private space — none of this will be shared with your partner without your knowledge.\n\n${INDIVIDUAL_QUESTIONS[0].q}`);
      onRelUpdate();
    } catch (err) {
      setJoinError(err.message);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');
    if (phase === PHASE_SHARED) handleSharedAnswer(text);
    else if (phase === PHASE_INDIVIDUAL || phase === PHASE_INVITE) handleIndividualAnswer(text);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ padding: '16px 24px', borderBottom: '1px solid #EEF6F6', background: '#fff', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🌿</div>
        <span style={{ fontWeight: 600, color: '#1C3A3A', fontSize: 16 }}>Connie</span>
        <span style={{ color: '#5C8080', fontSize: 13, marginLeft: 4 }}>— getting to know you</span>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 16px', maxWidth: 680, width: '100%', margin: '0 auto' }}>
        {messages.map((m, i) => (
          <ChatBubble key={i} role={m.role} content={m.content} userName={user.name} />
        ))}
        {streamingText && <ChatBubble role="assistant" content={streamingText} streaming />}
        {loading && !streamingText && (
          <div style={{ display: 'flex', gap: 4, padding: '12px 0', alignItems: 'center' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#A8DEDE', animation: 'pulse 1.2s ease-in-out infinite' }} />
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#A8DEDE', animation: 'pulse 1.2s ease-in-out 0.2s infinite' }} />
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#A8DEDE', animation: 'pulse 1.2s ease-in-out 0.4s infinite' }} />
          </div>
        )}

        {/* JOIN UI */}
        {phase === PHASE_JOIN && !loading && (
          <div style={{ background: '#EEF6F6', borderRadius: 16, padding: 20, margin: '16px 0' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button onClick={handleCreateRelationship} style={btnPrimary}>
                I'm setting this up first — create a new relationship profile
              </button>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={joinCode}
                  onChange={e => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Enter invite code"
                  maxLength={6}
                  style={{ ...inputStyle, flex: 1, textTransform: 'uppercase', letterSpacing: 3, textAlign: 'center', fontWeight: 600 }}
                />
                <button onClick={handleJoinRelationship} disabled={joinCode.length < 6} style={{
                  ...btnPrimary, padding: '11px 20px', width: 'auto',
                  opacity: joinCode.length < 6 ? 0.5 : 1,
                }}>
                  Join
                </button>
              </div>
              {joinError && <p style={{ color: '#E07B54', fontSize: 13, margin: 0 }}>{joinError}</p>}
            </div>
          </div>
        )}

        {/* INVITE CODE display */}
        {inviteCode && (
          <div style={{ background: '#EEF6F6', borderRadius: 12, padding: '14px 18px', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: '#5C8080' }}>Your invite code:</span>
            <span style={{ fontWeight: 700, fontSize: 20, letterSpacing: 4, color: '#3DBDB8' }}>{inviteCode}</span>
            <button onClick={() => navigator.clipboard.writeText(inviteCode)} style={{ background: 'none', border: '1px solid #A8DEDE', borderRadius: 6, padding: '4px 10px', color: '#3DBDB8', fontSize: 12, cursor: 'pointer' }}>
              Copy
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {(phase === PHASE_SHARED || phase === PHASE_INDIVIDUAL || phase === PHASE_INVITE) && (
        <div style={{ padding: '16px', borderTop: '1px solid #EEF6F6', background: '#fff' }}>
          <form onSubmit={handleSend} style={{ maxWidth: 680, margin: '0 auto', display: 'flex', gap: 10 }}>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
              placeholder="Share whatever feels right..."
              rows={2}
              disabled={loading}
              style={{
                flex: 1, padding: '12px 14px', border: '1.5px solid #EEF6F6',
                borderRadius: 12, fontSize: 14, resize: 'none', color: '#1C3A3A',
                background: '#F7FAFA', fontFamily: 'Inter, sans-serif',
              }}
            />
            <button type="submit" disabled={!input.trim() || loading} style={{
              background: '#3DBDB8', border: 'none', borderRadius: 12,
              width: 48, cursor: 'pointer', display: 'flex', alignItems: 'center',
              justifyContent: 'center', flexShrink: 0,
              opacity: !input.trim() || loading ? 0.5 : 1,
            }}>
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

const btnPrimary = {
  width: '100%', padding: '12px 16px', background: '#3DBDB8',
  color: '#fff', border: 'none', borderRadius: 10, fontSize: 14,
  fontWeight: 500, cursor: 'pointer', textAlign: 'left',
  fontFamily: 'Inter, sans-serif',
};

const inputStyle = {
  padding: '11px 14px', border: '1.5px solid #EEF6F6', borderRadius: 10,
  fontSize: 14, color: '#1C3A3A', background: '#fff',
  fontFamily: 'Inter, system-ui, sans-serif',
};

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}
