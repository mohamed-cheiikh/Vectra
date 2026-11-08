import React from 'react';
import { Camera } from 'lucide-react';

/**
 * measureLuminance
 * Pure function: samples a center crop from the canvas and returns average
 * luminance [0–255]. Drawn from a 16×16 crop to minimise getImageData cost.
 * Separated from the hook so it can be unit-tested in isolation.
 *
 * @param {HTMLCanvasElement} canvas
 * @returns {number} integer 0–255
 */
export function measureLuminance(canvas) {
  const SIZE = 16;
  const off = document.createElement('canvas');
  off.width = SIZE;
  off.height = SIZE;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  const sx = Math.max(0, (canvas.width - canvas.height) / 2);
  ctx.drawImage(canvas, sx, 0, canvas.height, canvas.height, 0, 0, SIZE, SIZE);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  let total = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return Math.round(total / n);
}

/**
 * EvaluatorPanel
 * Thin wrapper that shows the camera feed canvas and an optional luminance
 * warning. PracticeView owns the actual camera lifecycle via useCamera and
 * useRecognition; this component just renders the visual layer.
 */
export default function EvaluatorPanel({ videoRef, canvasRef, isCameraActive, luminance, onStartCamera, isStartingCamera, cameraError }) {
  const luminanceWarning = luminance !== null && luminance < 40;

  return (
    <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', background: 'rgba(0,0,0,0.5)', minHeight: '240px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {!isCameraActive ? (
        <div style={{ textAlign: 'center', padding: '32px' }}>
          {cameraError
            ? <p style={{ color: '#ff4d6d', fontSize: '14px', marginBottom: '12px' }}>{cameraError}</p>
            : <Camera size={32} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
          }
          <button
            onClick={onStartCamera}
            disabled={isStartingCamera}
            style={{ padding: '10px 24px', borderRadius: '12px', background: 'var(--accent,#00f0ff)', color: '#0a0a10', fontWeight: 700, border: 'none', cursor: isStartingCamera ? 'wait' : 'pointer', fontSize: '14px' }}>
            {isStartingCamera ? 'Chargement...' : 'Activer Caméra'}
          </button>
        </div>
      ) : (
        <>
          <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', display: 'block', transform: 'scaleX(-1)' }} />
          <canvas ref={canvasRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', transform: 'scaleX(-1)' }} />
          {luminanceWarning && (
            <div style={{ position: 'absolute', bottom: '12px', left: '50%', transform: 'translateX(-50%)', padding: '5px 12px', borderRadius: '20px', background: 'rgba(10,10,16,0.85)', border: '1px solid rgba(251,191,36,0.5)', color: '#fbbf24', fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap' }}>
              Éclairage insuffisant — améliorez la luminosité
            </div>
          )}
        </>
      )}
    </div>
  );
}
