import { useState, useEffect, useRef } from 'react';
import * as store from '../lib/store.js';
import { callConnieStream, buildRelationshipContext } from '../lib/claude.js';
import { sanitizeMessage } from '../lib/sanitize.js';
import ChatBubble from './ChatBubble.jsx';
import EvidenceUpload from './EvidenceUpload.jsx';
import ConflictHeader from './ConflictHeader.jsx';
import ConflictActions from './ConflictActions.jsx';

/**
 * Full conflict log view — orchestrates the Connie chat for a single conflict.
 * @param {{ conflictId: string, user: object, rel: object, userProfile: object, onBack: () => void, onRelUpdate: () => void }} props
 */
export default function ConflictView({ conflictId, user, rel, userProfile, onBack, onRelUpdate }) {
  const [conflict, setConflict] = useState(() => store.getConflict(conflictId));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [uploadedEvidence, setUploadedEvidence] = useState([]);
  const [phase, setPhase] = useState('logging');
  const [partnerName, setPartnerName] = useState('your partner');
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  const myAccount = conflict?.accounts?.[user.id];
  const hasSubmitted = !!myAccount?.submitted;

  // Resolve partner name in parallel with other init
  useEffect(() => {
    const partnerId = rel?.members?.find(m => m !== user.id);
    if (!partnerId) return;
    const users = store.getUsers();
    const partner = Object.values(users).find(u => u.id === partnerId);
    if (partner) setPartnerName(partner.name);
  }, [rel, user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  // Initialise conflict conversation
  useEffect(() => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    setConflict(c);

    const saved = c.accounts?.[user.id]?.messages || [];
    if (saved.length > 0) {
      setMessages(saved);
      // Restore phase
      if (c.status === 'resolved') setPhase('resolved');
      else if (c.status === 'repair') setPhase('repair');
      else if (c.accounts[user.id]?.submitted) setPhase('submitted');
      else setPhase('logging');
      return;
    }

    // Fresh conflict — init account slot
    const opened = { ...c, accounts: { ...(c.accounts || {}) } };
    if (!opened.accounts[user.id]) {
      opened.accounts[user.id] = { messages: [], evidence: [], summary: null, submitted: false };
    }
    store.setConflict(opened);
    setConflict(opened);

    const partnerSubmitted = rel?.members
      ?.filter(m => m !== user.id)
      ?.some(m => c.accounts?.[m]?.submitted);

    if (partnerSubmitted && c.status === 'partner_invited') {
      startSynthesis(opened);
    } else {
      openingMessage();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflictId]);

  /** Build relationship context once and reuse across calls. */
  const getContext = () => buildRelationshipContext({
    userProfile,
    sharedProfile: rel ? store.getRelationship(rel.id)?.sharedProfile : null,
    patterns: rel?.patterns || [],
    conflicts: [],
  });

  /** Persist messages to localStorage and local state together. */
  const persistMessages = (msgs) => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    if (!c.accounts) c.accounts = {};
    if (!c.accounts[user.id]) {
      c.accounts[user.id] = { messages: [], evidence: [], summary: null, submitted: false };
    }
    c.accounts[user.id].messages = msgs;
    store.setConflict(c);
    setConflict(c);
    setMessages(msgs);
  };

  const openingMessage = async () => {
    setLoading(true);
    setApiError('');
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [{ role: 'user', content: `A user named ${user.name} is opening a new conflict log. Greet them warmly, acknowledge this takes courage, and invite them to share what's been happening in their own words — they don't need to get it perfect, just start wherever feels right. Keep it to 2–3 sentences.` }],
        context: getContext(),
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      persistMessages([{ role: 'assistant', content: text }]);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
      persistMessages([{ role: 'assistant', content: `Tell me what's been happening in your own words. Don't worry about getting it perfect — just start wherever feels right.` }]);
    } finally {
      setLoading(false);
    }
  };

  const startSynthesis = async (c) => {
    setPhase('synthesis');
    setLoading(true);
    setApiError('');
    setStreamingText('');
    try {
      const partnerId = rel?.members?.find(m => m !== user.id);
      const partnerAccount = partnerId ? c.accounts?.[partnerId] : null;
      const myAccountData = c.accounts?.[user.id];

      const synthPrompt = `Both partners have submitted their individual accounts of this conflict.

${user.name}'s account: ${JSON.stringify(myAccountData?.messages?.filter(m => m.role === 'user').map(m => m.content))}

${partnerName}'s account: ${JSON.stringify(partnerAccount?.messages?.filter(m => m.role === 'user').map(m => m.content))}

Synthesise both accounts in a balanced, honest, specific way. Acknowledge what each person experienced. Note where accounts align and where they diverge. Flag any patterns from the relationship context. Be willing to name clearly if one account is better supported — don't both-sides it if the evidence doesn't warrant it. Speak to both partners. Keep it to 4–6 paragraphs.`;

      const text = await callConnieStream({
        messages: [{ role: 'user', content: synthPrompt }],
        context: getContext(),
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');

      const updated = store.getConflict(conflictId);
      updated.synthesis = text;
      updated.status = 'repair';
      store.setConflict(updated);
      setConflict(updated);

      const synthMsg = { role: 'assistant', content: text };
      const afterSynth = [...messages, synthMsg];
      persistMessages(afterSynth);
      setPhase('repair');

      // Continue to repair in same call chain
      await continueRepair(afterSynth);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const continueRepair = async (currentMessages) => {
    setLoading(true);
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [...currentMessages, {
          role: 'user',
          content: `Begin guiding both partners toward genuine repair. Ask ${user.name} to reflect first — what do they understand about how their actions or words impacted their partner? Be specific. One question only.`,
        }],
        context: getContext(),
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      const repairMsg = { role: 'assistant', content: text };
      persistMessages([...currentMessages, repairMsg]);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw || loading) return;
    const text = sanitizeMessage(raw);
    if (!text) return;
    setInput('');
    setApiError('');

    const userMsg = { role: 'user', content: text };
    const newMessages = [...messages, userMsg];
    // Optimistic update — show user message immediately
    setMessages(newMessages);

    setLoading(true);
    setStreamingText('');
    abortRef.current = new AbortController();

    try {
      const phaseInstruction = phase === 'logging'
        ? `You are helping ${user.name} log their account of a conflict. Ask clarifying questions one at a time. After they've shared sufficiently, you may ask them to confirm a summary. Do NOT share their account with their partner.`
        : phase === 'repair'
        ? `You are in the repair phase with ${user.name}. Guide them through genuine repair — impact acknowledgment, accountability, and concrete pledges. One step at a time.`
        : '';

      const apiMessages = phaseInstruction
        ? [...newMessages.slice(0, -1), { role: 'user', content: `${text}\n\n[${phaseInstruction}]` }]
        : newMessages;

      const reply = await callConnieStream({
        messages: apiMessages,
        context: getContext(),
        onChunk: t => setStreamingText(t),
        signal: abortRef.current.signal,
      });

      setStreamingText('');
      const final = [...newMessages, { role: 'assistant', content: reply }];
      persistMessages(final);
    } catch (err) {
      setStreamingText('');
      if (err.name !== 'AbortError') {
        setApiError(err.message);
        // Revert optimistic message on hard failure so user can resend
        setMessages(messages);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSummarize = async () => {
    setLoading(true);
    setApiError('');
    setStreamingText('');
    try {
      const text = await callConnieStream({
        messages: [...messages, { role: 'user', content: `Summarise ${user.name}'s account in 2–3 sentences, then ask: "Does this capture what you wanted to share?"` }],
        context: getContext(),
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      persistMessages([...messages, { role: 'assistant', content: text }]);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSubmit = () => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    if (!c.accounts) c.accounts = {};
    if (!c.accounts[user.id]) {
      c.accounts[user.id] = { messages, evidence: uploadedEvidence, summary: null, submitted: false };
    }
    c.accounts[user.id].submitted = true;
    c.accounts[user.id].evidence = uploadedEvidence;

    const partnerId = rel?.members?.find(m => m !== user.id);
    const partnerSubmitted = partnerId && c.accounts?.[partnerId]?.submitted;
    c.status = partnerSubmitted ? 'synthesizing' : 'partner_invited';
    store.setConflict(c);
    setConflict(c);
    setPhase('submitted');

    const confirmMsg = {
      role: 'assistant',
      content: partnerSubmitted
        ? `Thank you. Both accounts are now in — I'm going to bring them together now.`
        : `I have your account. Now I'll invite ${partnerName} to share their perspective. Once they do, I'll bring everything together.\n\nYou'll be notified when it's time to return.`,
    };
    const final = [...messages, confirmMsg];
    persistMessages(final);

    if (partnerSubmitted) {
      setTimeout(() => startSynthesis(c), 1500);
    }
  };

  const handleRepairSummary = async () => {
    setLoading(true);
    setApiError('');
    setStreamingText('');
    try {
      const repairPrompt = `Generate a full Repair Summary for this conflict. Include:
1. A clear, specific account of what happened and how it impacted each person
2. What each partner has acknowledged about their own role
3. What each partner heard from the other (in their own words: "What I heard you say is...")
4. A mutual pledge — each partner's specific commitment to do differently
5. A pattern note — whether this connects to a previously identified pattern
6. A follow-up check-in prompt — ask them to return in [X days] to reflect

Be specific, not generic. Base this entirely on what has been shared.`;

      const summaryText = await callConnieStream({
        messages: [...messages, { role: 'user', content: repairPrompt }],
        context: getContext(),
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');

      const updated = store.getConflict(conflictId);
      updated.repairSummary = summaryText;
      updated.status = 'resolved';
      updated.resolvedAt = Date.now();
      store.setConflict(updated);
      setConflict(updated);

      awardBadges(updated);
      onRelUpdate();
      setPhase('resolved');
      persistMessages([...messages, { role: 'assistant', content: summaryText }]);
    } catch (err) {
      setStreamingText('');
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const awardBadges = (c) => {
    const updatedRel = store.getRelationship(rel.id);
    if (!updatedRel) return;
    const earned = new Set(updatedRel.badges || []);
    if (c.status === 'resolved') earned.add('first_repair');
    if (rel.members.every(m => c.accounts?.[m]?.submitted)) earned.add('heard_and_seen');
    updatedRel.badges = [...earned];
    updatedRel.resolvedConflicts = (updatedRel.resolvedConflicts || 0) + 1;
    store.setRelationship(updatedRel);
  };

  const inputDisabled = phase === 'submitted' || phase === 'resolved';

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column' }}>
      <ConflictHeader
        onBack={onBack}
        conflict={conflict}
        phase={phase}
        onShowUpload={() => setShowUpload(true)}
      />

      {/* Uploaded evidence chips */}
      {uploadedEvidence.length > 0 && (
        <div role="list" aria-label="Uploaded evidence" style={{ padding: '8px 16px', background: '#EEF6F6', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {uploadedEvidence.map((ev, i) => (
            <span key={i} role="listitem" style={{ fontSize: 11, background: '#A8DEDE30', border: '1px solid #A8DEDE', borderRadius: 6, padding: '2px 8px', color: '#2A9D8F' }}>
              📎 {ev.name}
            </span>
          ))}
        </div>
      )}

      {/* Chat area */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation with Connie"
        style={{ flex: 1, overflowY: 'auto', padding: '20px 16px', maxWidth: 680, width: '100%', margin: '0 auto' }}
      >
        {messages.map((m, i) => (
          <ChatBubble key={i} role={m.role} content={m.content} userName={user.name} />
        ))}
        {streamingText && <ChatBubble role="assistant" content={streamingText} streaming />}
        {loading && !streamingText && <ThinkingDots />}

        {/* API error with retry */}
        {apiError && !loading && (
          <div role="alert" style={{ background: '#FFF4F1', border: '1px solid #E07B54', borderRadius: 10, padding: '12px 16px', margin: '12px 0', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <p style={{ margin: 0, fontSize: 13, color: '#E07B54', flex: 1 }}>{apiError}</p>
            <button onClick={() => setApiError('')} style={{ background: 'none', border: '1px solid #E07B54', borderRadius: 8, padding: '5px 12px', fontSize: 12, color: '#E07B54', cursor: 'pointer', minHeight: 36 }}>
              Dismiss
            </button>
          </div>
        )}

        <ConflictActions
          phase={phase}
          messages={messages}
          loading={loading}
          hasSubmitted={hasSubmitted}
          partnerName={partnerName}
          conflict={conflict}
          onSummarize={handleSummarize}
          onSubmit={handleConfirmSubmit}
          onRepairSummary={handleRepairSummary}
        />

        <div ref={bottomRef} />
      </div>

      {/* Message input */}
      {!inputDisabled && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid #EEF6F6', background: '#fff' }}>
          <form onSubmit={sendMessage} style={{ maxWidth: 680, margin: '0 auto', display: 'flex', gap: 10 }}>
            <label htmlFor="conflict-input" className="sr-only">Message Connie</label>
            <textarea
              id="conflict-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e); } }}
              placeholder={loading ? 'Connie is thinking…' : 'Share with Connie…'}
              rows={2}
              disabled={loading}
              maxLength={4000}
              style={{
                flex: 1, padding: '12px 14px', border: '1.5px solid #EEF6F6',
                borderRadius: 12, fontSize: 14, resize: 'none', color: '#1C3A3A',
                background: '#F7FAFA', fontFamily: 'Inter, sans-serif',
                minHeight: 44,
              }}
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
              title="Send message"
              style={{
                background: '#3DBDB8', border: 'none', borderRadius: 12,
                width: 48, minHeight: 44, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                opacity: !input.trim() || loading ? 0.5 : 1,
              }}
            >
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      {showUpload && (
        <EvidenceUpload
          onClose={() => setShowUpload(false)}
          onUpload={(files) => {
            setUploadedEvidence(prev => [...prev, ...files]);
            setShowUpload(false);
          }}
        />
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

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}
