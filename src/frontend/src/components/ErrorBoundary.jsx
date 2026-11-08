import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Erreur interceptée :', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          maxWidth: '480px', margin: '60px auto', padding: '32px 24px',
          background: 'rgba(255,77,109,0.08)', border: '1px solid rgba(255,77,109,0.3)',
          borderRadius: '20px', textAlign: 'center'
        }}>
          <div style={{ fontSize: '36px', marginBottom: '16px' }}>⚠️</div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 8px', color: '#ff4d6d' }}>
            Quelque chose s'est mal passé.
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '0 0 20px' }}>
            {this.state.error?.message || 'Une erreur inattendue s\'est produite dans ce module.'}
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              style={{
                padding: '10px 24px', borderRadius: '20px', border: '1px solid rgba(255,77,109,0.4)',
                background: 'transparent', color: '#ff4d6d',
                cursor: 'pointer', fontSize: '14px', fontWeight: 600
              }}
            >
              Réessayer
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: '10px 24px', borderRadius: '20px', border: 'none',
                background: 'rgba(255,77,109,0.2)', color: '#ff4d6d',
                cursor: 'pointer', fontSize: '14px', fontWeight: 600
              }}
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
