import { useState, useEffect, useRef } from 'react';
import * as store from '../lib/store.js';
import { callConnieStream, buildRelationshipContext } from '../lib/claude.js';
import ChatBubble from './ChatBubble.jsx';
import EvidenceUpload from './EvidenceUpload.jsx';
import RepairSummary from './RepairSummary.jsx';

export default function ConflictView({ conflictId, user, rel, userProfile, onBack, onRelUpdate }) {
  const [conflict, setConflict] = useState(() => store.getConflict(conflictId));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [uploadedEvidence, setUploadedEvidence] = useState([]);
  const [phase, setPhase] = useState('logging'); // logging | submitted | synthesis | repair | resolved
  const [partnerName, setPartnerName] = useState('your partner');
  const bottomRef = useRef(null);
  const abortRef = useRef(null);

  const myAccount = conflict?.accounts?.[user.id];
  const hasSubmitted = myAccount?.submitted;

  useEffect(() => {
    // Find partner name
    const partnerId = rel?.members?.find(m => m !== user.id);
    if (partnerId) {
      const users = store.getUsers();
      const partner = Object.values(users).find(u => u.id === partnerId);
      if (partner) setPartnerName(partner.name);
    }
  }, [rel, user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  useEffect(() => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    setConflict(c);

    // Restore conversation
    const saved = c.accounts?.[user.id]?.messages || [];
    if (saved.length > 0) {
      setMessages(saved);
      setPhase(c.accounts[user.id]?.submitted ? 'submitted' : 'logging');
      return;
    }

    // Start fresh conversation
    const opened = { ...c };
    if (!opened.accounts) opened.accounts = {};
    if (!opened.accounts[user.id]) {
      opened.accounts[user.id] = { messages: [], evidence: [], summary: null, submitted: false };
    }
    store.setConflict(opened);
    setConflict(opened);

    // Determine synthesis context
    const partnerAccountSubmitted = rel?.members
      ?.filter(m => m !== user.id)
      ?.some(m => c.accounts?.[m]?.submitted);

    if (partnerAccountSubmitted && c.status === 'partner_invited') {
      startSynthesis(c);
    } else {
      openingMessage();
    }
  }, [conflictId]);

  const openingMessage = async () => {
    setLoading(true);
    setStreamingText('');
    try {
      const context = buildRelationshipContext({
        userProfile,
        sharedProfile: rel ? store.getRelationship(rel.id)?.sharedProfile : null,
        conflicts: [],
        patterns: rel?.patterns || [],
      });
      const text = await callConnieStream({
        messages: [
          { role: 'user', content: `A user named ${user.name} is opening a new conflict log. Greet them warmly, acknowledge this takes courage, and invite them to share what's been happening in their own words — let them know they don't need to get it perfect, just start wherever feels right. Keep it to 2-3 sentences.` }
        ],
        context,
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      const msg = { role: 'assistant', content: text };
      setMessages([msg]);
      saveMessages([msg]);
    } catch (err) {
      const msg = { role: 'assistant', content: `Tell me what's been happening in your own words. Don't worry about getting it perfect — just start wherever feels right.` };
      setMessages([msg]);
      saveMessages([msg]);
    } finally {
      setLoading(false);
    }
  };

  const startSynthesis = async (c) => {
    // Both accounts submitted — synthesize
    setPhase('synthesis');
    setLoading(true);
    setStreamingText('');
    try {
      const partnerId = rel?.members?.find(m => m !== user.id);
      const partnerAccount = partnerId ? c.accounts?.[partnerId] : null;
      const myAccountData = c.accounts?.[user.id];

      const context = buildRelationshipContext({
        userProfile,
        sharedProfile: store.getRelationship(rel.id)?.sharedProfile,
        patterns: rel?.patterns || [],
        conflicts: [],
      });

      const synthPrompt = `Both partners have submitted their individual accounts of this conflict.

${user.name}'s account: ${JSON.stringify(myAccountData?.messages?.filter(m=>m.role==='user').map(m=>m.content))}

${partnerName}'s account: ${JSON.stringify(partnerAccount?.messages?.filter(m=>m.role==='user').map(m=>m.content))}

Now synthesize both accounts in a balanced, honest, specific way. Acknowledge what each person experienced. Note where accounts align and where they diverge. Flag any patterns from the relationship context. Be willing to name clearly if one account is better supported than the other — don't both-sides it if the evidence doesn't warrant it. Speak to both partners (they'll both read this). Keep it to 4-6 paragraphs.`;

      const text = await callConnieStream({
        messages: [{ role: 'user', content: synthPrompt }],
        context,
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');

      // Save synthesis
      const updated = store.getConflict(conflictId);
      updated.synthesis = text;
      updated.status = 'repair';
      store.setConflict(updated);
      setConflict(updated);

      const msg = { role: 'assistant', content: text };
      setMessages(prev => [...prev, msg]);
      saveMessages([...messages, msg]);
      setPhase('repair');

      // Move to repair guidance
      await continueRepair([...messages, msg], updated);
    } catch (err) {
      setStreamingText('');
      setLoading(false);
    }
  };

  const continueRepair = async (currentMessages, c) => {
    setLoading(true);
    setStreamingText('');
    try {
      const context = buildRelationshipContext({
        userProfile,
        sharedProfile: store.getRelationship(rel.id)?.sharedProfile,
        patterns: rel?.patterns || [],
      });
      const text = await callConnieStream({
        messages: [...currentMessages, {
          role: 'user',
          content: `Now begin guiding both partners toward genuine repair. Ask one partner (${user.name}) to reflect first — what do they understand about how their actions or words impacted their partner? Be specific. One question only.`,
        }],
        context,
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      const msg = { role: 'assistant', content: text };
      setMessages(prev => [...prev, msg]);
      saveMessages([...currentMessages, msg]);
    } finally {
      setLoading(false);
    }
  };

  const saveMessages = (msgs) => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    if (!c.accounts) c.accounts = {};
    if (!c.accounts[user.id]) c.accounts[user.id] = { messages: [], evidence: [], summary: null, submitted: false };
    c.accounts[user.id].messages = msgs;
    store.setConflict(c);
    setConflict(c);
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;
    const text = input.trim();
    setInput('');

    const userMsg = { role: 'user', content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    saveMessages(newMessages);

    setLoading(true);
    setStreamingText('');

    abortRef.current = new AbortController();

    try {
      const context = buildRelationshipContext({
        userProfile,
        sharedProfile: store.getRelationship(rel.id)?.sharedProfile,
        patterns: rel?.patterns || [],
        conflicts: [],
      });

      // Add clarifying instruction for the current phase
      const phaseInstruction = phase === 'logging'
        ? `You are currently helping ${user.name} log their account of a conflict. Ask clarifying questions one at a time to get the full picture. After they've shared sufficiently, you can ask them to confirm a summary before they submit. Do NOT share their account with their partner yet.`
        : phase === 'repair'
        ? `You are in the repair phase with ${user.name}. Guide them through genuine repair — impact acknowledgment, accountability, and concrete pledges. One step at a time.`
        : '';

      const apiMessages = phaseInstruction
        ? [...newMessages, { role: 'user', content: `[System: ${phaseInstruction}]` }]
        : newMessages;

      const reply = await callConnieStream({
        messages: apiMessages.slice(0, -1).concat({ role: 'user', content: text }),
        context,
        onChunk: t => setStreamingText(t),
        signal: abortRef.current.signal,
      });

      setStreamingText('');
      const assistantMsg = { role: 'assistant', content: reply };
      const finalMessages = [...newMessages, assistantMsg];
      setMessages(finalMessages);
      saveMessages(finalMessages);

      // Pattern check: flag if Connie mentions patterns
      if (reply.toLowerCase().includes('pattern') && rel) {
        const updatedRel = store.getRelationship(rel.id);
        if (updatedRel && !updatedRel.patterns) updatedRel.patterns = [];
        // Simple heuristic — in real app would extract specifically
      }

    } catch (err) {
      if (err.name !== 'AbortError') {
        const errMsg = { role: 'assistant', content: `I'm having trouble connecting right now. Please check your API key and try again.` };
        setMessages(prev => [...prev, errMsg]);
      }
      setStreamingText('');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAccount = async () => {
    // Generate a summary of user's account
    setLoading(true);
    setStreamingText('');
    try {
      const context = buildRelationshipContext({ userProfile });
      const summaryText = await callConnieStream({
        messages: [
          ...messages,
          { role: 'user', content: `Summarize ${user.name}'s account of this conflict in 2-3 clear sentences. Then confirm with them that this summary is accurate before they submit. Ask: "Does this capture what you wanted to share?"` }
        ],
        context,
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');
      const msg = { role: 'assistant', content: summaryText };
      const newMsgs = [...messages, msg];
      setMessages(newMsgs);
      saveMessages(newMsgs);
    } finally {
      setLoading(false);
    }
  };

  const confirmSubmit = () => {
    const c = store.getConflict(conflictId);
    if (!c) return;
    if (!c.accounts) c.accounts = {};
    if (!c.accounts[user.id]) c.accounts[user.id] = { messages, evidence: uploadedEvidence, summary: null, submitted: false };
    c.accounts[user.id].submitted = true;
    c.accounts[user.id].evidence = uploadedEvidence;

    // Check if partner already submitted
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
        : `I have your account. Now I'll reach out to ${partnerName} to share their own perspective. Once they do, I'll bring everything together and we'll work through it together.\n\nYou'll be notified when it's time to return.`,
    };
    const finalMsgs = [...messages, confirmMsg];
    setMessages(finalMsgs);
    saveMessages(finalMsgs);

    if (partnerSubmitted) {
      setTimeout(() => startSynthesis(c), 1500);
    }
  };

  const handleGenerateRepairSummary = async () => {
    setLoading(true);
    setStreamingText('');
    try {
      const c = store.getConflict(conflictId);
      const partnerId = rel?.members?.find(m => m !== user.id);
      const partnerMessages = partnerId ? c.accounts?.[partnerId]?.messages || [] : [];
      const context = buildRelationshipContext({
        userProfile,
        sharedProfile: store.getRelationship(rel.id)?.sharedProfile,
        patterns: rel?.patterns || [],
      });

      const repairPrompt = `Generate a full Repair Summary for this conflict. Include:
1. A clear, specific account of what happened and how it impacted each person
2. What each partner has acknowledged about their own role (based on the conversation)
3. What each partner heard from the other (in their own words format)
4. A mutual pledge section — each partner's specific commitment to do differently
5. A pattern note — whether this connects to a previously identified pattern
6. A follow-up check-in prompt — ask them to return in [X days] to reflect

Base this entirely on what has been shared in the conversation. Be specific, not generic.`;

      const summaryText = await callConnieStream({
        messages: [
          ...messages,
          { role: 'user', content: repairPrompt }
        ],
        context,
        onChunk: t => setStreamingText(t),
      });
      setStreamingText('');

      // Save repair summary
      const updated = store.getConflict(conflictId);
      updated.repairSummary = summaryText;
      updated.status = 'resolved';
      updated.resolvedAt = Date.now();
      store.setConflict(updated);
      setConflict(updated);

      // Award badges
      awardBadges(updated);
      onRelUpdate();
      setPhase('resolved');

      const msg = { role: 'assistant', content: summaryText };
      setMessages(prev => [...prev, msg]);
    } finally {
      setLoading(false);
    }
  };

  const awardBadges = (c) => {
    const updatedRel = store.getRelationship(rel.id);
    if (!updatedRel) return;
    if (!updatedRel.badges) updatedRel.badges = [];
    const earned = new Set(updatedRel.badges);

    // First repair
    if (!earned.has('first_repair') && c.status === 'resolved') earned.add('first_repair');
    // Heard and seen — both submitted full accounts
    const bothSubmitted = rel.members.every(m => c.accounts?.[m]?.submitted);
    if (bothSubmitted && !earned.has('heard_and_seen')) earned.add('heard_and_seen');

    updatedRel.badges = [...earned];
    if (!updatedRel.resolvedConflicts) updatedRel.resolvedConflicts = 0;
    updatedRel.resolvedConflicts++;
    store.setRelationship(updatedRel);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <header style={{
        background: '#fff', borderBottom: '1px solid #EEF6F6',
        padding: '0 16px', display: 'flex', alignItems: 'center',
        height: 56, position: 'sticky', top: 0, zIndex: 100, gap: 12,
      }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#5C8080', padding: 4, display: 'flex', alignItems: 'center' }}>
          <BackIcon />
        </button>
        <div style={{ flex: 1 }}>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#1C3A3A' }}>Conflict log</p>
          <p style={{ margin: 0, fontSize: 11, color: '#5C8080' }}>
            {new Date(conflict?.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
            {phase === 'submitted' && ' · Waiting for partner'}
            {phase === 'synthesis' && ' · Synthesizing'}
            {phase === 'repair' && ' · In repair'}
            {phase === 'resolved' && ' · Resolved'}
          </p>
        </div>
        {phase === 'logging' && (
          <button onClick={() => setShowUpload(true)} style={{ background: 'none', border: '1px solid #EEF6F6', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: '#5C8080', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
            <AttachIcon /> Evidence
          </button>
        )}
      </header>

      {/* Evidence badges */}
      {uploadedEvidence.length > 0 && (
        <div style={{ padding: '8px 16px', background: '#EEF6F6', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {uploadedEvidence.map((e, i) => (
            <span key={i} style={{ fontSize: 11, background: '#A8DEDE30', border: '1px solid #A8DEDE', borderRadius: 6, padding: '2px 8px', color: '#2A9D8F' }}>
              📎 {e.name}
            </span>
          ))}
        </div>
      )}

      {/* Messages */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 16px', maxWidth: 680, width: '100%', margin: '0 auto' }}>
        {messages.map((m, i) => (
          <ChatBubble key={i} role={m.role} content={m.content} userName={user.name} />
        ))}
        {streamingText && <ChatBubble role="assistant" content={streamingText} streaming />}
        {loading && !streamingText && <ThinkingDots />}

        {/* Phase-specific action buttons */}
        {!loading && phase === 'logging' && messages.length >= 4 && !hasSubmitted && (
          <div style={{ margin: '16px 0', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button onClick={handleSubmitAccount} style={btnSecondary}>
              I'm ready to summarize my account
            </button>
          </div>
        )}

        {!loading && phase === 'logging' && messages.length >= 6 && (
          <div style={{ margin: '8px 0' }}>
            <button onClick={confirmSubmit} style={btnPrimary}>
              Submit my account →
            </button>
          </div>
        )}

        {!loading && phase === 'submitted' && (
          <div style={{ background: '#EEF6F6', borderRadius: 14, padding: '20px', margin: '16px 0', textAlign: 'center' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
            <p style={{ margin: 0, fontWeight: 600, color: '#1C3A3A', fontSize: 14 }}>Your account is in.</p>
            <p style={{ margin: '6px 0 0', color: '#5C8080', fontSize: 13 }}>Waiting for {partnerName} to share their perspective.</p>
          </div>
        )}

        {!loading && phase === 'repair' && messages.length >= 8 && (
          <button onClick={handleGenerateRepairSummary} style={{ ...btnPrimary, background: '#2A9D8F', margin: '16px 0' }}>
            Generate Repair Summary
          </button>
        )}

        {!loading && phase === 'resolved' && conflict?.repairSummary && (
          <div style={{ margin: '16px 0' }}>
            <RepairSummary summary={conflict.repairSummary} />
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input — disabled when submitted or resolved */}
      {phase !== 'submitted' && phase !== 'resolved' && (
        <div style={{ padding: '12px 16px', borderTop: '1px solid #EEF6F6', background: '#fff' }}>
          <form onSubmit={sendMessage} style={{ maxWidth: 680, margin: '0 auto', display: 'flex', gap: 10 }}>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(e); } }}
              placeholder={loading ? 'Connie is thinking...' : 'Share with Connie...'}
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
    <div style={{ display: 'flex', gap: 4, padding: '12px 0', alignItems: 'center' }}>
      {[0, 0.2, 0.4].map((delay, i) => (
        <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: '#A8DEDE', animation: `pulse 1.2s ease-in-out ${delay}s infinite` }} />
      ))}
    </div>
  );
}

const btnPrimary = {
  padding: '12px 20px', background: '#3DBDB8', color: '#fff',
  border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'Inter, sans-serif',
};

const btnSecondary = {
  padding: '10px 18px', background: 'transparent', color: '#3DBDB8',
  border: '1.5px solid #3DBDB8', borderRadius: 10, fontSize: 14, fontWeight: 500,
  cursor: 'pointer', fontFamily: 'Inter, sans-serif',
};

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  );
}

function AttachIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}
