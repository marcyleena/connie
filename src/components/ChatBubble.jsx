import ReactMarkdown from 'react-markdown';

export default function ChatBubble({ role, content, userName, streaming }) {
  const isConnie = role === 'assistant';

  return (
    <div style={{
      display: 'flex',
      flexDirection: isConnie ? 'row' : 'row-reverse',
      gap: 10,
      marginBottom: 20,
      alignItems: 'flex-start',
    }}>
      {/* Avatar */}
      <div style={{
        width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
        background: isConnie ? 'linear-gradient(135deg, #3DBDB8, #2A9D8F)' : '#EEF6F6',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: isConnie ? 14 : 13, fontWeight: isConnie ? 400 : 600,
        color: isConnie ? '#fff' : '#3DBDB8',
        marginTop: 2,
      }}>
        {isConnie ? '🌿' : (userName || 'Y')[0].toUpperCase()}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: '80%',
        background: isConnie ? '#fff' : '#3DBDB8',
        color: isConnie ? '#1C3A3A' : '#fff',
        borderRadius: isConnie ? '4px 16px 16px 16px' : '16px 4px 16px 16px',
        padding: '12px 16px',
        boxShadow: isConnie ? '0 1px 8px rgba(0,0,0,0.06)' : 'none',
        border: isConnie ? '1px solid #EEF6F6' : 'none',
        fontSize: 14.5,
        lineHeight: 1.6,
        opacity: streaming ? 0.85 : 1,
      }}>
        <div className="chat-bubble">
          <ReactMarkdown>{content}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
