import { useState, useEffect, useRef } from 'react';
import * as store from '../lib/store.js';
import { callConnieStream } from '../lib/claude.js';
import { sanitizeMessage, validateInviteCode } from '../lib/sanitize.js';
import ChatBubble from './ChatBubble.jsx';

const PHASE_SHARED = 'shared';
const PHASE_INDIVIDUAL = 'individual';
const PHASE_JOIN = 'join';
const PHASE_INVITE = 'invite';

const SHARED_QUESTIONS = [
  { key: 'duration',    q: 'How long have you two been together?' },
  { key: 'type',        q: 'How would you describe your relationship right now — dating, engaged, married, long distance, or something else?' },
  { key: 'living',      q: 'Do you live together?' },
  { key: 'children',    q: "Do you have children — either together or from previous relationships? If yes, I'd love to know a bit more: how many, whose, and whether custody arrangements are part of your picture." },
  { key: 'employment',  q: "How is the employment and financial side of things for you both? You don't need to share numbers — just the general dynamic." },
  { key: 'culture',     q: 'What are your cultural and racial backgrounds? Does that play a role in how you communicate or handle conflict together?' },
  { key: 'counseling',  q: "Have you tried couples counselling or relationship tools before? If so, what was helpful and what wasn't?" },
];

const INDIVIDUAL_QUESTIONS = [
  { key: 'communicationStyle', q: 'How would you describe your own communication style in a relationship? What comes naturally to you, and what do you find harder?' },
  { key: 'feelingHeard',       q: 'What does feeling genuinely heard look like for you? What does a partner do — or say — that makes you feel truly seen?' },
  { key: 'conflictPattern',    q: 'When conflict arises, what tends to happen for you? Do you tend to pursue — pushing for resolution right away — or withdraw, or does it depend?' },
  { key: 'history',            q: 'Is there anything from your past — your upbringing, previous relationships, or experiences — that shapes how you show up in conflict now? Share as much or as little as feels right.' },
];

/**
 * @param {{ user: object, existingRel: object|null, onComplete: (profile: object, rel: object) => void, onRelUpdate: () => void }} props
 */
export default function Onboarding({ user, existingRel, onComplete, onRelUpdate }) {
  const [phase, setPhase] = useState(() => {
    if (!existingRel) return PHASE_SHARED;
    return PHASE_INDIVIDUAL;
  });

  const [messages, setMessages] = useState(() => {
    const hasPartner = existingRel?.members?.length > 1;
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
  const [apiError, setApiError] = useState('');
  const [qIndex, setQIndex] = useState(0);
  const [sharedAnswers, setSharedAnswers] = useState({});
  const [inviteCode, setInviteCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [copySuccess, setCopySuccess] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  const addMessage = (role, text) => setMessages(prev => [...prev, { role, content: text }]);

  /** Bridge between questions with a warm Connie response. */
  const bridgeToNext = async (prevQ, answer, nextQ, history) => {
    setLoading(true);
    setApiError('');
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [...history, { role: 'user', content: `Acknowledge their answer to "${prevQ}" warmly in 1–2 sentences, then naturally ask: "${nextQ}" — no numbering.` }],
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      addMessage('assistant', text);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
      addMessage('assistant', nextQ);
    } finally {
      setLoading(false);
    }
  };

  const handleSharedAnswer = async (answer) => {
    const current = SHARED_QUESTIONS[qIndex];
    const updated = { ...sharedAnswers, [current.key]: answer };
    setSharedAnswers(updated);
    addMessage('user', answer);
    const history = [...messages, { role: 'user', content: answer }];

    if (qIndex + 1 < SHARED_QUESTIONS.length) {
      setQIndex(qIndex + 1);
      await bridgeToNext(current.q, answer, SHARED_QUESTIONS[qIndex + 1].q, history);
    } else {
      // Transition to join/create
      setQIndex(0);
      setPhase(PHASE_JOIN);
      setLoading(true);
      setStreamingText('');
      try {
        const text = await callConnieStream({
          messages: [...history, { role: 'user', content: `The user finished the shared relationship questions. Acknowledge warmly in 2–3 sentences, then ask whether their partner already has an account on Connie (in which case they'll have an invite code), or whether this person is setting things up first.` }],
          onChunk: t => setStreamingText(t),
        });
        setStreamingText('');
        addMessage('assistant', text);
      } catch (err) {
        setStreamingText('');
        setApiError(err.message);
        addMessage('assistant', `Thank you for sharing all of that. Has your partner already created an account here, or are you setting things up first?`);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleIndividualAnswer = async (answer) => {
    const current = INDIVIDUAL_QUESTIONS[qIndex];
    const updated = { [current.key]: answer };
    addMessage('user', answer);
    const history = [...messages, { role: 'user', content: answer }];

    if (qIndex + 1 < INDIVIDUAL_QUESTIONS.length) {
      setQIndex(qIndex + 1);
      await bridgeToNext(current.q, answer, INDIVIDUAL_QUESTIONS[qIndex + 1].q, history);
    } else {
      await finishOnboarding(answer, history);
    }
  };

  const finishOnboarding = async (lastAnswer, history) => {
    const profile = { onboardingComplete: true, completedAt: Date.now() };
    // Collect all individual answers from message history
    INDIVIDUAL_QUESTIONS.forEach((q, i) => {
      const userMsgs = messages.filter(m => m.role === 'user');
      if (userMsgs[i]) profile[q.key] = userMsgs[i].content;
    });
    store.setUserProfile(user.id, profile);

    // Save shared profile to relationship
    const relId = store.getUserRelationship(user.id);
    let rel = relId ? store.getRelationship(relId) : null;
    if (rel && Object.keys(sharedAnswers).length > 0) {
      rel.sharedProfile = sharedAnswers;
      store.setRelationship(rel);
      rel = store.getRelationship(rel.id);
    }

    setLoading(true);
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [...history, { role: 'user', content: `The user has completed all onboarding questions. Give them a warm, personal closing message (3–4 sentences) that reflects something specific from what they shared. Let them know you'll hold all of it, and that you're ready whenever they need you.` }],
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      addMessage('assistant', text);
    } catch {
      setStreamingText('');
      addMessage('assistant', `I'm glad you took the time to share all of that. I'll hold everything you've told me, and I'll be here whenever you need me.`);
    } finally {
      setLoading(false);
      setTimeout(() => onComplete(profile, rel), 2500);
    }
  };

  const handleCreateRelationship = () => {
    const rel = store.createRelationship(user.id);
    store.linkUserToRelationship(user.id, rel.id);
    setInviteCode(rel.inviteCode);
    setPhase(PHASE_INVITE);
    addMessage('assistant', `I've created your relationship profile. Your invite code is **${rel.inviteCode}** — share that with your partner so they can join.\n\nWhile they get set up, let's continue with you individually. This part is just for you.\n\n${INDIVIDUAL_QUESTIONS[0].q}`);
    onRelUpdate();
    setTimeout(() => setPhase(PHASE_INDIVIDUAL), 50);
  };

  const handleJoinRelationship = () => {
    const validation = validateInviteCode(joinCode);
    if (!validation.valid) { setJoinError(validation.error); return; }
    setJoinError('');
    try {
      const rel = store.joinRelationship(user.id, validation.value);
      store.linkUserToRelationship(user.id, rel.id);
      setPhase(PHASE_INDIVIDUAL);
      addMessage('assistant', `You're in. I've connected you to your partner's relationship profile.\n\nNow let's get to know you individually. This is your private space — none of this will be shared without your knowledge.\n\n${INDIVIDUAL_QUESTIONS[0].q}`);
      onRelUpdate();
    } catch (err) {
      setJoinError(err.message);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw || loading) return;
    const text = sanitizeMessage(raw);
    if (!text) return;
    setInput('');
    if (phase === PHASE_SHARED) handleSharedAnswer(text);
    else if (phase === PHASE_INDIVIDUAL || phase === PHASE_INVITE) handleIndividualAnswer(text);
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {}
  };

  const showInput = phase === PHASE_SHARED || phase === PHASE_INDIVIDUAL || phase === PHASE_INVITE;

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{ padding: '0 16px', borderBottom: '1px solid #EEF6F6', background: '#fff', display: 'flex', alignItems: 'center', gap: 10, height: 56, position: 'sticky', top: 0, zIndex: 100 }}>
        <div role="img" aria-label="Connie logo" style={{ width: 32, height: 32, borderRadius: '50%', background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>🌿</div>
        <span style={{ fontWeight: 600, color: '#1C3A3A', fontSize: 16 }}>Connie</span>
        <span style={{ color: '#5C8080', fontSize: 13 }}>— getting to know you</span>
        {/* AI disclosure */}
        <span style={{ marginLeft: 'auto', fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 20, background: '#EEF6F6', color: '#5C8080', border: '1px solid #A8DEDE' }}>
          AI-powered
        </span>
      </header>

      {/* Messages */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation with Connie"
        style={{ flex: 1, overflowY: 'auto', padding: '20px 16px', maxWidth: 680, width: '100%', margin: '0 auto', boxSizing: 'border-box' }}
      >
        {messages.map((m, i) => (
          <ChatBubble key={i} role={m.role} content={m.content} userName={user.name} />
        ))}
        {streamingText && <ChatBubble role="assistant" content={streamingText} streaming />}
        {loading && !streamingText && <ThinkingDots />}

        {/* API error */}
        {apiError && !loading && (
          <div role="alert" style={{ background: '#FFF4F1', border: '1px solid #E07B54', borderRadius: 8, padding: '10px 14px', color: '#E07B54', fontSize: 13, margin: '8px 0' }}>
            {apiError} — please try again.
          </div>
        )}

        {/* Join/Create UI */}
        {phase === PHASE_JOIN && !loading && (
          <div style={{ background: '#EEF6F6', borderRadius: 16, padding: 20, margin: '16px 0' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button onClick={handleCreateRelationship} style={btnPrimary}>
                I'm setting this up first — create a new relationship profile
              </button>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  value={joinCode}
                  onChange={e => { setJoinCode(e.target.value.toUpperCase()); setJoinError(''); }}
                  placeholder="Enter invite code"
                  maxLength={6}
                  aria-label="Partner's invite code"
                  style={{ ...inputStyle, flex: 1, minWidth: 120, textTransform: 'uppercase', letterSpacing: 3, textAlign: 'center', fontWeight: 600 }}
                />
                <button
                  onClick={handleJoinRelationship}
                  disabled={joinCode.length < 6}
                  style={{ ...btnPrimary, padding: '12px 20px', width: 'auto', opacity: joinCode.length < 6 ? 0.5 : 1 }}
                >
                  Join partner
                </button>
              </div>
              {joinError && <p role="alert" style={{ color: '#E07B54', fontSize: 13, margin: 0 }}>{joinError}</p>}
            </div>
          </div>
        )}

        {/* Invite code display */}
        {inviteCode && (
          <div role="status" style={{ background: '#EEF6F6', borderRadius: 12, padding: '12px 16px', margin: '8px 0', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: '#5C8080' }}>Your invite code:</span>
            <span aria-label={`Invite code: ${inviteCode}`} style={{ fontWeight: 700, fontSize: 20, letterSpacing: 4, color: '#3DBDB8' }}>{inviteCode}</span>
            <button
              onClick={handleCopyInvite}
              aria-label={copySuccess ? 'Invite code copied' : 'Copy invite code'}
              title={copySuccess ? 'Copied!' : 'Copy'}
              style={{ background: 'none', border: '1px solid #A8DEDE', borderRadius: 6, padding: '5px 12px', color: copySuccess ? '#2A9D8F' : '#3DBDB8', fontSize: 12, cursor: 'pointer', minHeight: 36 }}
            >
              {copySuccess ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      {showInput && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid #EEF6F6', background: '#fff' }}>
          <form onSubmit={handleSend} style={{ maxWidth: 680, margin: '0 auto', display: 'flex', gap: 10 }}>
            <label htmlFor="onboarding-input" className="sr-only">Your answer</label>
            <textarea
              id="onboarding-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(e); } }}
              placeholder="Share whatever feels right…"
              rows={2}
              disabled={loading}
              maxLength={4000}
              style={{
                flex: 1, padding: '12px 14px', border: '1.5px solid #EEF6F6',
                borderRadius: 12, fontSize: 14, resize: 'none', color: '#1C3A3A',
                background: '#F7FAFA', fontFamily: 'Inter, sans-serif', minHeight: 48,
              }}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send answer"
              title="Send"
              style={{
                background: '#3DBDB8', border: 'none', borderRadius: 12,
                width: 48, minHeight: 48, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                opacity: !input.trim() || loading ? 0.5 : 1,
              }}
            >
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      <style>{`
        .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}

function ThinkingDots() {
  return (
    <div role="status" aria-label="Connie is thinking" style={{ display: 'flex', gap: 4, padding: '12px 0', alignItems: 'center' }}>
      {[0, 0.2, 0.4].map((delay, i) => (
        <div key={i} aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: '#A8DEDE', animation: `pulse 1.2s ease-in-out ${delay}s infinite` }} />
      ))}
    </div>
  );
}

const btnPrimary = {
  width: '100%', padding: '12px 16px', background: '#3DBDB8',
  color: '#fff', border: 'none', borderRadius: 10, fontSize: 14,
  fontWeight: 500, cursor: 'pointer', textAlign: 'left',
  fontFamily: 'Inter, sans-serif', minHeight: 44,
};

const inputStyle = {
  padding: '11px 14px', minHeight: 44, border: '1.5px solid #EEF6F6',
  borderRadius: 10, fontSize: 14, color: '#1C3A3A', background: '#fff',
  fontFamily: 'Inter, system-ui, sans-serif', boxSizing: 'border-box',
};

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}
