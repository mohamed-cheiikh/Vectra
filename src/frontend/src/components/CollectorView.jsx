import React, { useState, useEffect, useRef } from 'react';
import { STATIC_ALPHABET, PRACTICE_WORDS } from '../data/constants.js';
import { normalizeLandmarks } from '../utils/normalize.js';
import { 
  Database, 
  Camera, 
  Download, 
  CircleDot, 
  CheckCircle, 
  Sparkles, 
  Layers, 
  SunMedium, 
  User, 
  Play, 
  AlertCircle,
  Clock,
  CheckCircle2,
  XCircle,
  Video,
  RefreshCw,
  Sliders,
  Move
} from 'lucide-react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export const VOCAB_9_CLASSES = [
  ...PRACTICE_WORDS,
  'OTHER'
];

export default function CollectorView() {
  const [activeTab, setActiveTab] = useState('vocabulary'); // 'vocabulary' | 'alphabet'
  const [signerId, setSignerId] = useState('signer_01');
  const [dominance, setDominance] = useState('Right');
  const [lighting, setLighting] = useState('Bonne');
  const [distance, setDistance] = useState('Standard (~1m)');
  const [selectedClass, setSelectedClass] = useState('HELLO');
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [countdown, setCountdown] = useState(null); // null | 3 | 2 | 1 | 'REC'
  
  // Alphabet Dataset (statique)
  const [dataset, setDataset] = useState([]);
  const [classCounts, setClassCounts] = useState(() => {
    const counts = {};
    STATIC_ALPHABET.forEach(l => { counts[l] = 0; });
    return counts;
  });

  // Vocabulaire Dataset (séquences temporelles dynamiques)
  const [sequenceDataset, setSequenceDataset] = useState([]);
  const [sequenceCounts, setSequenceCounts] = useState(() => {
    const counts = {};
    VOCAB_9_CLASSES.forEach(w => { counts[w] = 0; });
    return counts;
  });

  // Prise en attente de validation
  const [pendingTake, setPendingTake] = useState(null);

  const [logs, setLogs] = useState([
    `[${new Date().toLocaleTimeString()}] Collecteur prêt. Mode Vocabulaire Dynamique actif.`
  ]);
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState('user');
  const [latestHands, setLatestHands] = useState(null);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const animFrameRef = useRef(null);
  const latestHandsRef = useRef(null);

  const addLog = (msg) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 40)]);
  };

  // Énumération des caméras
  useEffect(() => {
    if (navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then(devs => {
        const videoDevs = devs.filter(d => d.kind === 'videoinput');
        setDevices(videoDevs);
      }).catch(err => addLog(`Erreur caméras: ${err.message}`));
    }
  }, []);

  // Initialisation MediaPipe avec numHands: 2 pour le vocabulaire (HELP, NAME, etc.)
  const initMediaPipe = async () => {
    addLog('Chargement MediaPipe HandLandmarker (Dual-Hand)...');
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.35,
        minHandPresenceConfidence: 0.35,
        minTrackingConfidence: 0.35
      });
      landmarkerRef.current = landmarker;
      addLog('MediaPipe Dual-Hand prêt.');
      return landmarker;
    } catch (err) {
      addLog(`Échec MediaPipe: ${err.message}`);
      throw err;
    }
  };

  // Démarrer la webcam
  const startCamera = async () => {
    try {
      if (!landmarkerRef.current) {
        await initMediaPipe();
      }

      let constraints = {
        video: {
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 60, min: 30 }
        },
        audio: false
      };
      if (selectedDevice === 'user' || selectedDevice === 'environment') {
        constraints.video.facingMode = selectedDevice;
      } else {
        constraints.video.deviceId = { exact: selectedDevice };
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await new Promise(r => { videoRef.current.onloadedmetadata = () => { videoRef.current.play(); r(); }; });
      }

      setIsCameraActive(true);
      addLog(`Caméra connectée [${selectedDevice}].`);

      // Boucle de détection vidéo
      let lastTime = -1;
      const render = () => {
        if (videoRef.current && videoRef.current.readyState >= 2 && landmarkerRef.current) {
          if (videoRef.current.currentTime !== lastTime) {
            lastTime = videoRef.current.currentTime;
            const results = landmarkerRef.current.detectForVideo(videoRef.current, performance.now());
            
            const canvas = canvasRef.current;
            if (canvas) {
              const ctx = canvas.getContext('2d');
              canvas.width = videoRef.current.videoWidth || 640;
              canvas.height = videoRef.current.videoHeight || 480;
              ctx.clearRect(0, 0, canvas.width, canvas.height);

              if (results.landmarks && results.landmarks.length > 0) {
                latestHandsRef.current = results.landmarks;
                setLatestHands(results.landmarks);

                // Dessin des mains détectées
                results.landmarks.forEach((lms, handIdx) => {
                  const handColor = handIdx === 0 ? '#38bdf8' : '#f59e0b';
                  for (const pt of lms) {
                    ctx.beginPath();
                    ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 4, 0, 2 * Math.PI);
                    ctx.fillStyle = handColor;
                    ctx.fill();
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                  }
                });
              } else {
                latestHandsRef.current = null;
                setLatestHands(null);
              }
            }
          }
        }
        animFrameRef.current = requestAnimationFrame(render);
      };
      animFrameRef.current = requestAnimationFrame(render);

    } catch (err) {
      addLog(`Erreur démarrage caméra: ${err.message}`);
      alert(`Caméra inaccessible: ${err.message}`);
    }
  };

  // Arrêt au démontage
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  // 1. Capture Alphabet Statique (Rafale 30 frames)
  const handleAlphabetBurst = async () => {
    if (isRecording || !isCameraActive) return;
    setIsRecording(true);
    addLog(`Début capture 30 frames pour '${selectedClass}'...`);

    let captured = 0;
    const targetCount = 30;
    const newSamples = [];

    while (captured < targetCount) {
      await new Promise(r => setTimeout(r, 60));

      const currentHands = latestHandsRef.current;
      if (currentHands && currentHands[0]) {
        const normalized = normalizeLandmarks(currentHands[0]);
        if (normalized) {
          newSamples.push({
            signer_id: signerId.trim() || 'anonymous',
            dominance,
            lighting,
            label: selectedClass,
            coords: normalized
          });
          captured++;
        }
      }
    }

    setDataset(prev => [...prev, ...newSamples]);
    setClassCounts(prev => ({
      ...prev,
      [selectedClass]: (prev[selectedClass] || 0) + captured
    }));

    setIsRecording(false);
    addLog(`Fin de capture : ${captured} frames enregistrées pour '${selectedClass}'.`);
  };

  // 2. Capture Séquence Dynamique Vocabulaire (Compte à rebours 3-2-1 + Validation)
  const handleRecordSequence = async () => {
    if (isRecording || !isCameraActive || countdown !== null) return;

    // Compte à rebours 3... 2... 1...
    setCountdown(3);
    addLog(`Compte à rebours : 3 pour '${selectedClass}'...`);
    await new Promise(r => setTimeout(r, 1000));
    setCountdown(2);
    addLog(`Compte à rebours : 2...`);
    await new Promise(r => setTimeout(r, 1000));
    setCountdown(1);
    addLog(`Compte à rebours : 1...`);
    await new Promise(r => setTimeout(r, 1000));
    setCountdown('REC');

    setIsRecording(true);
    addLog(`ENREGISTREMENT EN COURS : Signez '${selectedClass}' maintenant !`);

    // Capture de la séquence temporelle (~48 frames, env. 1.6 - 1.8s)
    const recordedFrames = [];
    const startTime = performance.now();
    const durationTargetMs = 1750;

    while ((performance.now() - startTime) < durationTargetMs) {
      const now = performance.now();
      const hands = latestHandsRef.current || [];
      
      // Stocker les landmarks bruts horodatés (pas de vidéo)
      recordedFrames.push({
        timestamp: Number((now - startTime).toFixed(1)),
        hands: hands.map(h => h.map(pt => ({
          x: Number(pt.x.toFixed(4)),
          y: Number(pt.y.toFixed(4)),
          z: Number((pt.z || 0).toFixed(4))
        })))
      });

      await new Promise(r => setTimeout(r, 33)); // ~30 fps
    }

    setIsRecording(false);
    setCountdown(null);

    const takeData = {
      id: `take_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      signer_id: signerId.trim() || 'signer_01',
      dominance,
      lighting,
      distance,
      label: selectedClass,
      frameCount: recordedFrames.length,
      durationMs: Math.round(performance.now() - startTime),
      frames: recordedFrames
    };

    setPendingTake(takeData);
    addLog(`Prise terminée : ${takeData.frameCount} frames (${takeData.durationMs}ms). En attente de votre validation.`);
  };

  // Validation d'une prise
  const handleConfirmTake = () => {
    if (!pendingTake) return;
    setSequenceDataset(prev => [...prev, pendingTake]);
    setSequenceCounts(prev => ({
      ...prev,
      [pendingTake.label]: (prev[pendingTake.label] || 0) + 1
    }));
    addLog(`Prise validée pour '${pendingTake.label}'. Total prises : ${sequenceDataset.length + 1}.`);
    setPendingTake(null);
  };

  // Rejet d'une prise
  const handleDiscardTake = () => {
    if (!pendingTake) return;
    addLog(`Prise rejetée pour '${pendingTake.label}'.`);
    setPendingTake(null);
  };

  // Export JSON Séquences
  const handleExportJSON = () => {
    if (sequenceDataset.length === 0) return;

    const dataObj = {
      dataset_name: "SignCoach_MR_ASL_Vocabulary_Sequences",
      exported_at: new Date().toISOString(),
      classes: VOCAB_9_CLASSES,
      total_sequences: sequenceDataset.length,
      signers_count: new Set(sequenceDataset.map(s => s.signer_id)).size,
      lightings_count: new Set(sequenceDataset.map(s => s.lighting)).size,
      sequences: sequenceDataset
    };

    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asl_sequences_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addLog(`Export JSON terminé (${sequenceDataset.length} séquences).`);
  };

  // Export CSV Alphabet
  const handleExportCSV = () => {
    if (dataset.length === 0) return;

    let csv = 'signer_id,dominance,lighting,label';
    for (let i = 0; i < 21; i++) csv += `,x${i},y${i}`;
    csv += '\n';

    for (const row of dataset) {
      csv += `${row.signer_id},${row.dominance},${row.lighting},${row.label},${row.coords.join(',')}\n`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asl_alphabet_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addLog(`Export CSV terminé (${dataset.length} frames).`);
  };

  const completedAlphabetCount = Object.values(classCounts).filter(c => c >= 30).length;
  const completedVocabCount = Object.values(sequenceCounts).filter(c => c >= 40).length;
  const currentClassList = activeTab === 'vocabulary' ? VOCAB_9_CLASSES : STATIC_ALPHABET;
  const currentCounts = activeTab === 'vocabulary' ? sequenceCounts : classCounts;
  const targetPerClass = activeTab === 'vocabulary' ? 40 : 30;

  return (
    <div className="collector-container" style={{ width: '100%', maxWidth: '1440px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px', padding: '0 16px' }}>
      
      {/* Barre supérieure : Onglets & Statut */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '4px 12px', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '9999px', fontSize: '12px', color: '#34d399', fontWeight: 600, marginBottom: '6px' }}>
            <Database size={14} />
            <span>Multi-Signer Dataset Collector • Phase 3 Hybride</span>
          </div>
          <h2 style={{ fontSize: 'clamp(1.5rem, 3vw, 2.2rem)', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>
            Collecteur de Séquences & Variabilité Signeurs
          </h2>
        </div>

        {/* Sélecteur de Mode */}
        <div style={{ display: 'flex', gap: '8px', background: 'rgba(255, 255, 255, 0.05)', padding: '4px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
          <button
            onClick={() => { setActiveTab('vocabulary'); setSelectedClass('HELLO'); }}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'vocabulary' ? 'var(--color-primary)' : 'transparent',
              color: '#fff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Vocabulaire Dynamique (9 Classes)
          </button>
          <button
            onClick={() => { setActiveTab('alphabet'); setSelectedClass('A'); }}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'alphabet' ? 'var(--color-primary)' : 'transparent',
              color: '#fff',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Alphabet Statique (26 Lettres)
          </button>
        </div>

        {/* Bouton d'export contextuel */}
        <div>
          {activeTab === 'vocabulary' ? (
            <button
              onClick={handleExportJSON}
              disabled={sequenceDataset.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '12px',
                background: sequenceDataset.length > 0 ? 'linear-gradient(135deg, #10b981, #059669)' : 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: sequenceDataset.length > 0 ? 'pointer' : 'not-allowed',
                opacity: sequenceDataset.length > 0 ? 1 : 0.5,
                boxShadow: sequenceDataset.length > 0 ? '0 4px 16px rgba(16, 185, 129, 0.3)' : 'none'
              }}
            >
              <Download size={16} />
              Exporter Séquences JSON ({sequenceDataset.length})
            </button>
          ) : (
            <button
              onClick={handleExportCSV}
              disabled={dataset.length === 0}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '12px',
                background: dataset.length > 0 ? 'linear-gradient(135deg, #10b981, #059669)' : 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '14px',
                cursor: dataset.length > 0 ? 'pointer' : 'not-allowed',
                opacity: dataset.length > 0 ? 1 : 0.5
              }}
            >
              <Download size={16} />
              Exporter CSV ({dataset.length})
            </button>
          )}
        </div>
      </div>

      {/* Grille Principale */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
        
        {/* Colonne Gauche : Caméra & Contrôles de Prise */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xl)', padding: '24px', backdropFilter: 'blur(20px)' }}>
          
          {/* Métadonnées de capture */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px' }}>
            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                <User size={12} /> Signeur ID
              </label>
              <input
                type="text"
                value={signerId}
                onChange={e => setSignerId(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: 'rgba(255, 255, 255, 0.04)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                <Layers size={12} /> Dominance
              </label>
              <select
                value={dominance}
                onChange={e => setDominance(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: 'rgba(6, 8, 15, 0.9)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
              >
                <option value="Right">Droite</option>
                <option value="Left">Gauche</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                <SunMedium size={12} /> Éclairage
              </label>
              <select
                value={lighting}
                onChange={e => setLighting(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: 'rgba(6, 8, 15, 0.9)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
              >
                <option value="Bonne">Bonne (Studio)</option>
                <option value="Moyenne">Moyenne (Bureau)</option>
                <option value="Faible">Faible (Tamisée)</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                <Move size={12} /> Distance
              </label>
              <select
                value={distance}
                onChange={e => setDistance(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', background: 'rgba(6, 8, 15, 0.9)', border: '1px solid rgba(255, 255, 255, 0.1)', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
              >
                <option value="Standard (~1m)">Standard (~1m)</option>
                <option value="Proche (~50cm)">Proche (~50cm)</option>
                <option value="Éloigné (~1.5m)">Éloigné (~1.5m)</option>
              </select>
            </div>
          </div>

          {/* Viewport Caméra */}
          <div style={{ position: 'relative', width: '100%', minHeight: '360px', borderRadius: '16px', overflow: 'hidden', background: '#030509', border: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover', transform: selectedDevice === 'user' ? 'scaleX(-1)' : 'none' }}
            />
            <canvas
              ref={canvasRef}
              style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', transform: selectedDevice === 'user' ? 'scaleX(-1)' : 'none' }}
            />

            {/* Overlay initial */}
            {!isCameraActive && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px', background: 'rgba(6, 8, 15, 0.85)', backdropFilter: 'blur(8px)' }}>
                <Camera size={48} color="var(--color-primary-light)" />
                <div style={{ textAlign: 'center' }}>
                  <h4 style={{ margin: '0 0 6px', color: '#fff', fontSize: '1.1rem' }}>Caméra Inactive</h4>
                  <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '13px' }}>Activez pour calibrer vos prises avec MediaPipe Dual-Hand</p>
                </div>
                <button
                  onClick={startCamera}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px', background: 'var(--color-primary)', border: 'none', borderRadius: '12px', color: '#fff', fontWeight: 700, fontSize: '14px', cursor: 'pointer' }}
                >
                  <Play size={16} /> Activer la Caméra
                </button>
              </div>
            )}

            {/* Compte à rebours animé interactif */}
            {countdown !== null && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', zIndex: 20 }}>
                {countdown === 'REC' ? (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#ef4444', margin: '0 auto 12px', animation: 'pulse 0.8s infinite' }} />
                    <h3 style={{ fontSize: '32px', fontWeight: 900, color: '#ef4444', margin: 0 }}>ENREGISTREMENT...</h3>
                    <p style={{ color: '#fff', fontSize: '18px', fontWeight: 700, margin: '8px 0 0' }}>Exécutez : '{selectedClass}'</p>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '84px', fontWeight: 900, color: '#38bdf8', lineHeight: 1 }}>{countdown}</div>
                    <p style={{ color: '#fff', fontSize: '16px', fontWeight: 600, marginTop: '8px' }}>Préparez votre posture...</p>
                  </div>
                )}
              </div>
            )}

            {/* HUD de détection */}
            {isCameraActive && (
              <div style={{ position: 'absolute', bottom: '16px', left: '16px', right: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(6, 8, 15, 0.8)', backdropFilter: 'blur(10px)', padding: '8px 16px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Cible : <strong style={{ color: '#38bdf8', fontSize: '14px' }}>{selectedClass}</strong>
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Prises validées : <strong style={{ color: '#fff' }}>{currentCounts[selectedClass] || 0}</strong> / {targetPerClass}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: latestHands ? '#10b981' : '#ef4444' }} />
                  <span style={{ fontSize: '12px', color: latestHands ? '#34d399' : '#f87171', fontWeight: 600 }}>
                    {latestHands ? `${latestHands.length} main(s) détectée(s)` : 'Aucune main'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bouton de déclenchement d'enregistrement */}
          {activeTab === 'vocabulary' ? (
            <button
              onClick={handleRecordSequence}
              disabled={!isCameraActive || isRecording || countdown !== null}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                padding: '16px 24px',
                borderRadius: '14px',
                background: isCameraActive ? 'linear-gradient(135deg, #0ea5e9, #2563eb)' : 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '16px',
                cursor: isCameraActive ? 'pointer' : 'not-allowed',
                opacity: isCameraActive ? 1 : 0.4,
                boxShadow: isCameraActive ? '0 4px 20px rgba(14, 165, 233, 0.4)' : 'none'
              }}
            >
              <Clock size={20} />
              Lancer Prise Guidée (3-2-1) pour '{selectedClass}'
            </button>
          ) : (
            <button
              onClick={handleAlphabetBurst}
              disabled={!isCameraActive || isRecording || !latestHands}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                padding: '16px 24px',
                borderRadius: '14px',
                background: isCameraActive && latestHands ? 'linear-gradient(135deg, #0ea5e9, #2563eb)' : 'rgba(255, 255, 255, 0.05)',
                border: 'none',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '16px',
                cursor: isCameraActive && latestHands ? 'pointer' : 'not-allowed',
                opacity: isCameraActive && latestHands ? 1 : 0.4
              }}
            >
              <CircleDot size={20} />
              Capturer 30 Frames pour '{selectedClass}'
            </button>
          )}

          {/* Modal / Bandeau de validation de prise (Compte-rendu après enregistrement) */}
          {pendingTake && (
            <div style={{
              background: 'rgba(15, 23, 42, 0.95)',
              border: '1px solid #38bdf8',
              borderRadius: '14px',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.5)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 800, color: '#38bdf8', fontSize: '14px' }}>
                  Validation de la prise : '{pendingTake.label}'
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {pendingTake.frameCount} frames • {pendingTake.durationMs} ms
                </span>
              </div>
              <p style={{ margin: 0, fontSize: '12px', color: '#e2e8f0' }}>
                Vérifiez que le geste a été exécuté de façon fluide et naturelle sans sortir du cadre.
              </p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  onClick={handleConfirmTake}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: '#10b981',
                    border: 'none',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  <CheckCircle2 size={16} /> Valider la prise
                </button>
                <button
                  onClick={handleDiscardTake}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.2)',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    color: '#f87171',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer'
                  }}
                >
                  <XCircle size={16} /> Rejeter / Reprendre
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Colonne Droite : Grille des classes & Console de logs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', background: 'var(--surface-card)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xl)', padding: '24px', backdropFilter: 'blur(20px)' }}>
          
          <div>
            <h4 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 700, color: '#fff' }}>
              {activeTab === 'vocabulary' ? 'Sélection du Signe Vocabulaire (8 Mots + Autre)' : 'Sélection de la Lettre (Alphabet)'}
            </h4>
            <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-muted)' }}>
              {activeTab === 'vocabulary'
                ? `Cible minimale : 40 répétitions par mot, ≥ 3 personnes, 2 éclairages. Progrès : ${completedVocabCount}/${VOCAB_9_CLASSES.length} complétés.`
                : `Visez ≥ 30 échantillons par lettre. Progrès : ${completedAlphabetCount}/${STATIC_ALPHABET.length} complétés.`}
            </p>
          </div>

          {/* Grille des boutons de sélection */}
          <div style={{ display: 'grid', gridTemplateColumns: activeTab === 'vocabulary' ? 'repeat(3, 1fr)' : 'repeat(6, 1fr)', gap: '8px' }}>
            {currentClassList.map(item => {
              const count = currentCounts[item] || 0;
              const isSelected = item === selectedClass;
              const isDone = count >= targetPerClass;

              return (
                <button
                  key={item}
                  onClick={() => setSelectedClass(item)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: activeTab === 'vocabulary' ? '14px 8px' : '10px 4px',
                    borderRadius: '10px',
                    border: isSelected ? '2px solid var(--color-primary)' : '1px solid rgba(255, 255, 255, 0.08)',
                    background: isSelected ? 'rgba(14, 165, 233, 0.25)' : isDone ? 'rgba(16, 185, 129, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                    color: isSelected ? '#ffffff' : isDone ? '#34d399' : 'var(--text-muted)',
                    fontWeight: 800,
                    fontSize: activeTab === 'vocabulary' ? '13px' : '16px',
                    cursor: 'pointer',
                    position: 'relative'
                  }}
                >
                  <span>{item}</span>
                  <span style={{ fontSize: '10px', fontWeight: 600, color: isDone ? '#10b981' : 'var(--text-muted)', marginTop: '4px' }}>
                    {count} / {targetPerClass}
                  </span>
                  {isDone && (
                    <span style={{ position: 'absolute', top: '2px', right: '4px', fontSize: '10px', color: '#10b981' }}>✓</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Console d'Activité en Direct */}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              Journal de Collecte en Temps Réel
            </span>
            <div style={{ 
              height: '180px', 
              overflowY: 'auto', 
              background: '#020408', 
              borderRadius: '10px', 
              padding: '12px', 
              border: '1px solid rgba(255, 255, 255, 0.06)',
              fontFamily: 'monospace',
              fontSize: '11px',
              color: '#94a3b8',
              lineHeight: 1.6
            }}>
              {logs.map((log, idx) => (
                <div key={idx} style={{ whiteSpace: 'pre-wrap' }}>{log}</div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
