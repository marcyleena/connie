import { Component } from 'react';

/**
 * React error boundary — catches render-time errors in the subtree
 * and shows a friendly recovery UI instead of a blank screen.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Safe structured log — no user data, no API keys
    const meta = {
      message: error?.message ?? 'unknown',
      componentStack: info?.componentStack?.split('\n').slice(0, 5).join('\n'),
    };
    // In production you'd send `meta` to an error-tracking service here
    if (import.meta.env.DEV) {
      // eslint-disable-next-line no-console
      console.error('[Connie error boundary]', meta);
    }
  }

  reset = () => this.setState({ hasError: false, error: null });

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div style={{
        minHeight: this.props.fullPage ? '100vh' : 'auto',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 32, background: '#F7FAFA',
      }}>
        <div style={{
          maxWidth: 420, width: '100%', textAlign: 'center',
          background: '#fff', borderRadius: 16, padding: 32,
          border: '1px solid #EEF6F6',
          boxShadow: '0 2px 20px rgba(61,189,184,0.08)',
        }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>🌿</div>
          <h2 style={{ margin: '0 0 10px', fontSize: 18, fontWeight: 700, color: '#1C3A3A' }}>
            Something went wrong
          </h2>
          <p style={{ margin: '0 0 24px', fontSize: 14, color: '#5C8080', lineHeight: 1.6 }}>
            {this.props.message ||
              "Connie ran into an unexpected issue. Your data is safe — nothing was lost. Try refreshing to continue."}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={this.reset}
              style={{
                padding: '11px 24px', background: '#3DBDB8', color: '#fff',
                border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600,
                cursor: 'pointer', minHeight: 44, fontFamily: 'Inter, sans-serif',
              }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '11px 24px', background: 'transparent', color: '#5C8080',
                border: '1px solid #EEF6F6', borderRadius: 10, fontSize: 14,
                cursor: 'pointer', minHeight: 44, fontFamily: 'Inter, sans-serif',
              }}
            >
              Refresh page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
