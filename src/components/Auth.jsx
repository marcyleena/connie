import { useState } from 'react';
import * as store from '../lib/store.js';
import { validateEmail, validateName, validatePassword } from '../lib/sanitize.js';
import PrivacyModal from './PrivacyModal.jsx';

/** @param {{ onAuth: (user: object) => void }} props */
export default function Auth({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);

  const switchMode = (m) => {
    setMode(m);
    setErrors({});
    setSubmitError('');
  };

  /** Validate all fields; return true if clean. */
  const validate = () => {
    const next = {};
    if (mode === 'signup') {
      const n = validateName(name);
      if (!n.valid) next.name = n.error;
    }
    const e = validateEmail(email);
    if (!e.valid) next.email = e.error;
    const p = validatePassword(password);
    if (!p.valid) next.password = p.error;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setLoading(true);
    try {
      let user;
      if (mode === 'signup') {
        const cleanName = validateName(name).value;
        const cleanEmail = validateEmail(email).value;
        user = store.createUser({ name: cleanName, email: cleanEmail, password });
      } else {
        const cleanEmail = validateEmail(email).value;
        user = store.loginUser({ email: cleanEmail, password });
      }
      onAuth(user);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F7FAFA', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px 16px' }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div role="img" aria-label="Connie logo" style={{
            width: 64, height: 64, borderRadius: '50%',
            background: 'linear-gradient(135deg, #3DBDB8, #2A9D8F)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 16px', fontSize: 28,
          }}>
            🌿
          </div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: '#1C3A3A', margin: 0 }}>Connie</h1>
          <p style={{ color: '#5C8080', marginTop: 6, fontSize: 15 }}>A relationship conflict guide</p>
        </div>

        <div style={{
          background: '#fff', borderRadius: 16, padding: '28px 24px',
          boxShadow: '0 2px 20px rgba(61,189,184,0.1)', border: '1px solid #EEF6F6',
        }}>
          {/* Tab switcher */}
          <div role="tablist" style={{ display: 'flex', marginBottom: 24, borderRadius: 10, overflow: 'hidden', border: '1px solid #EEF6F6' }}>
            {[['login', 'Sign in'], ['signup', 'Create account']].map(([m, label]) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                style={{
                  flex: 1, padding: '11px 0', border: 'none', cursor: 'pointer',
                  background: mode === m ? '#3DBDB8' : 'transparent',
                  color: mode === m ? '#fff' : '#5C8080',
                  fontWeight: mode === m ? 600 : 400,
                  fontSize: 14, transition: 'all 0.2s',
                  minHeight: 44, fontFamily: 'Inter, sans-serif',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} noValidate>
            {mode === 'signup' && (
              <Field label="Your name" error={errors.name}>
                <input
                  id="field-name"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  onBlur={() => {
                    const r = validateName(name);
                    if (!r.valid) setErrors(prev => ({ ...prev, name: r.error }));
                    else setErrors(prev => { const n = { ...prev }; delete n.name; return n; });
                  }}
                  placeholder="First name is fine"
                  autoComplete="given-name"
                  maxLength={60}
                  style={{ ...inputStyle, borderColor: errors.name ? '#E07B54' : '#EEF6F6' }}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'err-name' : undefined}
                />
              </Field>
            )}

            <Field label="Email" error={errors.email}>
              <input
                id="field-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                onBlur={() => {
                  const r = validateEmail(email);
                  if (!r.valid) setErrors(prev => ({ ...prev, email: r.error }));
                  else setErrors(prev => { const n = { ...prev }; delete n.email; return n; });
                }}
                placeholder="you@example.com"
                autoComplete={mode === 'login' ? 'username' : 'email'}
                maxLength={254}
                style={{ ...inputStyle, borderColor: errors.email ? '#E07B54' : '#EEF6F6' }}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'err-email' : undefined}
              />
            </Field>

            <Field label="Password" error={errors.password} style={{ marginBottom: 20 }}>
              <input
                id="field-password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                onBlur={() => {
                  const r = validatePassword(password);
                  if (!r.valid) setErrors(prev => ({ ...prev, password: r.error }));
                  else setErrors(prev => { const n = { ...prev }; delete n.password; return n; });
                }}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={8}
                maxLength={128}
                style={{ ...inputStyle, borderColor: errors.password ? '#E07B54' : '#EEF6F6' }}
                aria-invalid={!!errors.password}
                aria-describedby={errors.password ? 'err-password' : undefined}
              />
              {mode === 'signup' && (
                <p style={{ margin: '4px 0 0', fontSize: 11, color: '#5C8080' }}>Minimum 8 characters</p>
              )}
            </Field>

            {submitError && (
              <div role="alert" style={{ background: '#FFF4F1', border: '1px solid #E07B54', borderRadius: 8, padding: '10px 14px', color: '#E07B54', fontSize: 13, marginBottom: 16 }}>
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              style={{
                width: '100%', padding: '13px 0', minHeight: 44,
                background: loading ? '#A8DEDE' : '#3DBDB8',
                color: '#fff', border: 'none', borderRadius: 10,
                fontSize: 15, fontWeight: 600,
                cursor: loading ? 'default' : 'pointer',
                transition: 'background 0.2s', fontFamily: 'Inter, sans-serif',
              }}
            >
              {loading ? 'Just a moment…' : mode === 'login' ? 'Sign in' : 'Create my account'}
            </button>
          </form>
        </div>

        {/* Footer */}
        <div style={{ textAlign: 'center', marginTop: 20, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
          <p style={{ color: '#5C8080', fontSize: 12, margin: 0 }}>
            Your conversations with Connie are private and stored only on your device.
          </p>
          <button
            onClick={() => setShowPrivacy(true)}
            style={{ background: 'none', border: 'none', color: '#3DBDB8', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', padding: '4px 8px', minHeight: 44, fontFamily: 'Inter, sans-serif' }}
          >
            Privacy Policy
          </button>
        </div>
      </div>

      {showPrivacy && <PrivacyModal onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}

/**
 * Labelled form field with inline error.
 * @param {{ label: string, error?: string, style?: object, children: React.ReactNode }} props
 */
function Field({ label, error, style: extraStyle, children }) {
  return (
    <div style={{ marginBottom: 16, ...extraStyle }}>
      <label style={{ display: 'block', fontSize: 13, color: '#5C8080', marginBottom: 6, fontWeight: 500 }}>
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" style={{ margin: '4px 0 0', fontSize: 12, color: '#E07B54' }}>
          {error}
        </p>
      )}
    </div>
  );
}

const inputStyle = {
  width: '100%', padding: '11px 14px', minHeight: 44,
  border: '1.5px solid #EEF6F6', borderRadius: 10,
  fontSize: 14, color: '#1C3A3A', background: '#F7FAFA',
  transition: 'border-color 0.2s', boxSizing: 'border-box',
  fontFamily: 'Inter, system-ui, sans-serif',
};
