import { useState } from 'react';
import * as store from '../lib/store.js';

export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login'); // login | signup
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let user;
      if (mode === 'signup') {
        if (!name.trim()) throw new Error('Please enter your name.');
        user = store.createUser({ name: name.trim(), email: email.trim().toLowerCase(), password });
      } else {
        user = store.loginUser({ email: email.trim().toLowerCase(), password });
      }
      onAuth(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px', fontSize: 28,
          }}>
            🌿
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#1C3A3A', margin: 0 }}>Connie</h1>
          <p style={{ color: '#5C8080', marginTop: 6, fontSize: 15 }}>
            A relationship conflict guide
          </p>
        </div>

        <div style={{
          background: '#fff',
          borderRadius: 16,
          padding: 32,
          boxShadow: '0 2px 20px rgba(61,189,184,0.1)',
          border: '1px solid #EEF6F6',
        }}>
          <div style={{ display: 'flex', gap: 0, marginBottom: 24, borderRadius: 10, overflow: 'hidden', border: '1px solid #EEF6F6' }}>
            {['login', 'signup'].map(m => (
              <button key={m} onClick={() => { setMode(m); setError(''); }} style={{
                flex: 1, padding: '10px 0', border: 'none', cursor: 'pointer',
                background: mode === m ? '#3DBDB8' : 'transparent',
                color: mode === m ? '#fff' : '#5C8080',
                fontWeight: mode === m ? 600 : 400,
                fontSize: 14, transition: 'all 0.2s',
              }}>
                {m === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={submit}>
            {mode === 'signup' && (
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontSize: 13, color: '#5C8080', marginBottom: 6, fontWeight: 500 }}>Your name</label>
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="First name is fine"
                  required
                  style={inputStyle}
                />
              </div>
            )}

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, color: '#5C8080', marginBottom: 6, fontWeight: 500 }}>Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                style={inputStyle}
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: 13, color: '#5C8080', marginBottom: 6, fontWeight: 500 }}>Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                minLength={6}
                style={inputStyle}
              />
            </div>

            {error && (
              <div style={{ background: '#FFF4F1', border: '1px solid #E07B54', borderRadius: 8, padding: '10px 14px', color: '#E07B54', fontSize: 13, marginBottom: 16 }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%', padding: '12px 0',
                background: loading ? '#A8DEDE' : '#3DBDB8',
                color: '#fff', border: 'none', borderRadius: 10,
                fontSize: 15, fontWeight: 600, cursor: loading ? 'default' : 'pointer',
                transition: 'background 0.2s',
              }}
            >
              {loading ? 'Just a moment...' : mode === 'login' ? 'Sign in' : 'Create my account'}
            </button>
          </form>
        </div>

        <p style={{ textAlign: 'center', color: '#5C8080', fontSize: 12, marginTop: 20 }}>
          Your conversations with Connie are private and encrypted.
        </p>
      </div>
    </div>
  );
}

const inputStyle = {
  width: '100%', padding: '11px 14px',
  border: '1.5px solid #EEF6F6', borderRadius: 10,
  fontSize: 14, color: '#1C3A3A', background: '#F7FAFA',
  transition: 'border-color 0.2s',
  fontFamily: 'Inter, system-ui, sans-serif',
};
