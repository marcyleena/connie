import RepairSummary from './RepairSummary.jsx';

/**
 * Phase-specific action buttons and status blocks rendered inside the chat scroll area.
 * @param {{ phase: string, messages: object[], loading: boolean, hasSubmitted: boolean, partnerName: string, conflict: object, onSummarize: () => void, onSubmit: () => void, onRepairSummary: () => void }} props
 */
export default function ConflictActions({
  phase,
  messages,
  loading,
  hasSubmitted,
  partnerName,
  conflict,
  onSummarize,
  onSubmit,
  onRepairSummary,
}) {
  if (loading) return null;

  return (
    <>
      {/* Summarise before submitting */}
      {phase === 'logging' && messages.length >= 4 && !hasSubmitted && (
        <div style={{ margin: '16px 0', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button onClick={onSummarize} style={btnSecondary}>
            I'm ready to summarise my account
          </button>
        </div>
      )}

      {/* Confirm submit */}
      {phase === 'logging' && messages.length >= 6 && (
        <div style={{ margin: '8px 0' }}>
          <button onClick={onSubmit} style={btnPrimary}>
            Submit my account →
          </button>
        </div>
      )}

      {/* Waiting for partner */}
      {phase === 'submitted' && (
        <div style={{ background: '#EEF6F6', borderRadius: 14, padding: '20px', margin: '16px 0', textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }} aria-hidden="true">⏳</div>
          <p style={{ margin: 0, fontWeight: 600, color: '#1C3A3A', fontSize: 14 }}>Your account is in.</p>
          <p style={{ margin: '6px 0 0', color: '#5C8080', fontSize: 13 }}>
            Waiting for {partnerName} to share their perspective.
          </p>
        </div>
      )}

      {/* Generate repair summary */}
      {phase === 'repair' && messages.length >= 8 && (
        <button
          onClick={onRepairSummary}
          style={{ ...btnPrimary, background: '#2A9D8F', margin: '16px 0' }}
        >
          Generate Repair Summary
        </button>
      )}

      {/* Show resolved repair summary */}
      {phase === 'resolved' && conflict?.repairSummary && (
        <div style={{ margin: '16px 0' }}>
          <RepairSummary summary={conflict.repairSummary} />
        </div>
      )}
    </>
  );
}

const btnPrimary = {
  padding: '12px 20px', background: '#3DBDB8', color: '#fff',
  border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'Inter, sans-serif', minHeight: 44,
};

const btnSecondary = {
  padding: '10px 18px', background: 'transparent', color: '#3DBDB8',
  border: '1.5px solid #3DBDB8', borderRadius: 10, fontSize: 14, fontWeight: 500,
  cursor: 'pointer', fontFamily: 'Inter, sans-serif', minHeight: 44,
};
