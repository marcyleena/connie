import { useState, useRef } from 'react';

export default function EvidenceUpload({ onClose, onUpload }) {
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState([]);
  const inputRef = useRef(null);

  const handleFiles = (incoming) => {
    const valid = Array.from(incoming).filter(f =>
      f.type.startsWith('image/') || f.type === 'application/pdf' || f.type.startsWith('text/')
    );
    const enriched = valid.map(f => ({
      name: f.name,
      type: f.type,
      size: f.size,
      url: URL.createObjectURL(f),
      file: f,
    }));
    setFiles(prev => [...prev, ...enriched]);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const confirm = () => {
    onUpload(files);
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(28,58,58,0.4)',
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
      zIndex: 200, padding: 16,
    }}>
      <div style={{
        background: '#fff', borderRadius: '20px 20px 16px 16px',
        padding: 24, width: '100%', maxWidth: 540,
        maxHeight: '80vh', overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#1C3A3A' }}>Upload evidence</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#5C8080', fontSize: 20 }}>×</button>
        </div>
        <p style={{ margin: '0 0 16px', fontSize: 13, color: '#5C8080', lineHeight: 1.5 }}>
          Screenshots, message threads, photos — anything relevant to this conflict. This is visible only to Connie and, once you submit your account, to both partners together.
        </p>

        {/* Drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          style={{
            border: `2px dashed ${dragging ? '#3DBDB8' : '#A8DEDE'}`,
            borderRadius: 12, padding: 32, textAlign: 'center',
            cursor: 'pointer', background: dragging ? '#EEF6F6' : '#F7FAFA',
            transition: 'all 0.2s', marginBottom: 16,
          }}
        >
          <div style={{ fontSize: 28, marginBottom: 8 }}>📎</div>
          <p style={{ margin: 0, fontSize: 14, color: '#5C8080' }}>
            Drop files here, or <span style={{ color: '#3DBDB8', fontWeight: 500 }}>browse</span>
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: '#A8DEDE' }}>Images, PDFs, text files</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*,.pdf,.txt"
            style={{ display: 'none' }}
            onChange={e => handleFiles(e.target.files)}
          />
        </div>

        {/* File list */}
        {files.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            {files.map((f, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#EEF6F6', borderRadius: 8, padding: '8px 12px' }}>
                <span style={{ fontSize: 16 }}>{f.type.startsWith('image/') ? '🖼️' : '📄'}</span>
                <span style={{ flex: 1, fontSize: 13, color: '#1C3A3A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                <button onClick={() => setFiles(prev => prev.filter((_, j) => j !== i))} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#E07B54', fontSize: 14 }}>×</button>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, padding: '11px 0', background: 'transparent', border: '1px solid #EEF6F6', borderRadius: 10, fontSize: 14, color: '#5C8080', cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
            Cancel
          </button>
          <button onClick={confirm} disabled={files.length === 0} style={{
            flex: 2, padding: '11px 0', background: files.length > 0 ? '#3DBDB8' : '#A8DEDE',
            border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
            color: '#fff', cursor: files.length > 0 ? 'pointer' : 'default',
            fontFamily: 'Inter, sans-serif',
          }}>
            Attach {files.length > 0 ? `${files.length} file${files.length > 1 ? 's' : ''}` : 'files'}
          </button>
        </div>
      </div>
    </div>
  );
}
