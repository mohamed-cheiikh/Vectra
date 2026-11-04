import React, { useState, useEffect } from 'react';
import { Zap } from 'lucide-react';

export default function XPToast({ xpEvent }) {
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState(null);

  useEffect(() => {
    if (!xpEvent) return;
    setCurrent(xpEvent);
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2000);
    return () => clearTimeout(t);
  }, [xpEvent]);

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9999,
        pointerEvents: 'none',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(16px)',
      }}
    >
      {current && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          background: 'rgba(10,10,16,0.92)',
          border: '1px solid rgba(0,240,255,0.3)',
          backdropFilter: 'blur(12px)',
          borderRadius: '12px',
          padding: '10px 16px',
          boxShadow: '0 4px 24px rgba(0,240,255,0.15)',
          minWidth: '130px',
        }}>
          <Zap size={16} color="var(--accent, #00f0ff)" />
          <div>
            <div style={{ color: 'var(--accent, #00f0ff)', fontWeight: 700, fontSize: '15px', lineHeight: 1.2 }}>
              +{current.amount} XP
            </div>
            <div style={{ color: 'var(--text-muted, #94a3b8)', fontSize: '11px' }}>
              {current.source}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
