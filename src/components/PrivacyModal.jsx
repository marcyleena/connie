/**
 * Privacy policy modal — shown on demand from the auth/footer link.
 * Documents data collection practices for GDPR/CCPA compliance.
 */
export default function PrivacyModal({ onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(28,58,58,0.45)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        zIndex: 500, padding: '0 0 0 0',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        background: '#fff', borderRadius: '20px 20px 0 0',
        padding: '24px 24px 40px',
        maxWidth: 600, width: '100%', maxHeight: '80vh',
        overflowY: 'auto',
        boxShadow: '0 -4px 40px rgba(0,0,0,0.12)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#1C3A3A' }}>Privacy Policy</h2>
          <button
            onClick={onClose}
            aria-label="Close privacy policy"
            title="Close"
            style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#5C8080', minWidth: 44, minHeight: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            ×
          </button>
        </div>

        <p style={para}>Last updated: July 2026</p>

        <Section title="What we collect">
          <p style={para}>
            Connie collects the following personal information when you create an account: your <strong>first name</strong> and <strong>email address</strong>. We also store the content you choose to share — your relationship profile answers, conflict logs, and any files you upload as evidence.
          </p>
          <p style={para}>
            All data is stored locally in your browser using <code>localStorage</code>. Nothing is transmitted to our servers except the messages you send to the AI, which are processed by Anthropic's Claude API.
          </p>
        </Section>

        <Section title="How we use your data">
          <p style={para}>
            Your data is used solely to provide the Connie experience — to help you and your partner navigate conflict. We do not analyse, profile, or monetise your relationship data.
          </p>
        </Section>

        <Section title="AI processing">
          <p style={para}>
            Connie is powered by Claude, an AI model made by Anthropic. Messages you send to Connie are transmitted to Anthropic's API for processing. Please review <a href="https://www.anthropic.com/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#3DBDB8' }}>Anthropic's Privacy Policy</a> for details on how they handle your data.
          </p>
        </Section>

        <Section title="Data sharing">
          <p style={para}>
            <strong>We do not sell, rent, or share your personal data with any third party</strong> for marketing or commercial purposes. Your information is never sold.
          </p>
          <p style={para}>
            Your conflict account is only shared with your linked partner after you explicitly submit it. Nothing is shared automatically or without your action.
          </p>
        </Section>

        <Section title="Data retention and deletion">
          <p style={para}>
            Because data is stored in your browser's <code>localStorage</code>, you can delete it at any time by clearing your browser's site data for this domain. We do not retain copies on external servers.
          </p>
        </Section>

        <Section title="Your rights">
          <p style={para}>
            You have the right to access, correct, or delete your personal data at any time. EU/UK residents have additional rights under GDPR, including the right to data portability and the right to object to processing.
          </p>
        </Section>

        <Section title="Contact">
          <p style={para}>
            Questions or requests about your data? Email us at{' '}
            <a href="mailto:privacy@connie.app" style={{ color: '#3DBDB8' }}>privacy@connie.app</a>.
          </p>
        </Section>

        <button
          onClick={onClose}
          style={{
            marginTop: 8, width: '100%', padding: '13px 0',
            background: '#3DBDB8', color: '#fff', border: 'none',
            borderRadius: 12, fontSize: 15, fontWeight: 600,
            cursor: 'pointer', minHeight: 44, fontFamily: 'Inter, sans-serif',
          }}
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700, color: '#1C3A3A' }}>{title}</h3>
      {children}
    </div>
  );
}

const para = { margin: '0 0 10px', fontSize: 13, color: '#5C8080', lineHeight: 1.65 };
