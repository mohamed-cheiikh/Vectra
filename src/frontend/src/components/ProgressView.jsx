import React, { useState, useEffect, useCallback } from 'react';
import { Award, Star, Flame, Headphones, GitMerge, Target, Zap, BookOpen, TrendingUp, RotateCcw, Download, Sparkles } from 'lucide-react';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import { SRS } from '../engine/srs.js';
import { STATIC_ALPHABET, PRACTICE_WORDS, DESCRIPTIONS } from '../data/constants.js';
import { safeGet, safeSet } from '../utils/storage.js';

const ALL_SIGNS = [...STATIC_ALPHABET, ...PRACTICE_WORDS];

const SIGN_ABBREV = {
  THANK_YOU: 'THX', I_LOVE_YOU: 'ILY', PLEASE: 'PLS', SORRY: 'SRY',
  FRIEND: 'FRD', SCHOOL: 'SCH', FAMILY: 'FAM', FINISH: 'FIN',
};
function signLabel(id) {
  return SIGN_ABBREV[id] || (id.length > 5 ? id.slice(0, 5) : id);
}

const ICON_MAP = { Award, Star, Flame, Headphones, GitMerge, Target, Zap, BookOpen };

function scoreColor(score) {
  if (score <= 0) return 'rgba(255,255,255,0.05)';
  if (score < 0.5) return 'rgba(255,77,109,0.25)';
  if (score < 0.8) return 'rgba(255,180,0,0.25)';
  return 'rgba(16,229,153,0.25)';
}

function scoreBorder(score) {
  if (score <= 0) return '1px solid rgba(255,255,255,0.08)';
  if (score < 0.5) return '1px solid rgba(255,77,109,0.4)';
  if (score < 0.8) return '1px solid rgba(255,180,0,0.4)';
  return '1px solid rgba(16,229,153,0.4)';
}

// 5-axis SVG radar chart
function RadarChart({ data }) {
  const labels = ['Forme', 'Position', 'Orientation', 'Mouvement', 'Bi-manuel'];
  const keys = ['handshape', 'location', 'orientation', 'movement', 'two_hands'];
  const cx = 110, cy = 105, r = 64;
  // Angles: top→clockwise, starting at 270°
  const angles = keys.map((_, i) => ((270 + i * 72) * Math.PI) / 180);

  function pt(angle, radius) {
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  }

  const gridLevels = [0.25, 0.5, 0.75, 1.0];
  const dataPoints = keys.map((k, i) => pt(angles[i], (data[k] || 0) * r));
  const dataPath = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ' Z';

  return (
    <svg viewBox="-12 -8 244 220" width="230" height="210" aria-label="Radar phonologique">
      {/* Grid */}
      {gridLevels.map(level => {
        const pts = angles.map(a => pt(a, r * level));
        const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') + ' Z';
        return <path key={level} d={path} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="1" />;
      })}
      {/* Axes */}
      {angles.map((a, i) => {
        const [x, y] = pt(a, r);
        return <line key={i} x1={cx} y1={cy} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="rgba(255,255,255,0.14)" strokeWidth="1" />;
      })}
      {/* Data polygon */}
      <path d={dataPath} fill="rgba(59,130,246,0.22)" stroke="#3b82f6" strokeWidth="2" />
      {/* Data points */}
      {dataPoints.map(([x, y], i) => (
        <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r="3.2" fill={(data[keys[i]] || 0) > 0 ? '#22c55e' : '#3b82f6'} />
      ))}
      {/* Labels + % */}
      {angles.map((a, i) => {
        const [x, y] = pt(a, r + 22);
        const pct = Math.round((data[keys[i]] || 0) * 100);
        return (
          <text key={i} x={x.toFixed(1)} y={y.toFixed(1)} textAnchor="middle" dominantBaseline="middle"
            fontSize="9.5" fill="rgba(241,245,249,0.75)">
            {labels[i]} {pct > 0 ? `${pct}%` : ''}
          </text>
        );
      })}
    </svg>
  );
}

export default function ProgressView({ onSelectPracticeSign, setActiveView }) {
  const [gameState, setGameState] = useState({ xp: 0, level: 1, streak: 0, badges: [] });
  const [dueList, setDueList] = useState([]);
  const [allStats, setAllStats] = useState({});
  const [badgeDefs, setBadgeDefs] = useState([]);
  const [badgeProgress, setBadgeProgress] = useState([]);
  const [radarData, setRadarData] = useState({});
  const [isLeftHanded, setIsLeftHanded] = useState(() => safeGet('signcoach_lefty') === 'true');

  const toggleLefty = () => {
    const next = !isLeftHanded;
    setIsLeftHanded(next);
    safeSet('signcoach_lefty', next ? 'true' : 'false'); window.dispatchEvent(new Event('signcoach-lefty'));
    window.dispatchEvent(new CustomEvent('signcoach-lefty-change', { detail: { isLefty: next } }));
  };

  useEffect(() => {
    const onSync = (e) => setIsLeftHanded(e.detail.isLefty);
    window.addEventListener('signcoach-lefty-change', onSync);
    return () => window.removeEventListener('signcoach-lefty-change', onSync);
  }, []);

  const refresh = useCallback(() => {
    setGameState(Gamification.getState());
    setDueList(SRS.getToReview());
    const stats = Progress.getAll();
    setAllStats(stats);
    setBadgeDefs(Gamification.getBadgeDefs());
    setBadgeProgress(Gamification.getBadgeProgress(stats));

    // Compute average radar per parameter across signs that actually evaluated that parameter
    const params = ['handshape', 'location', 'orientation', 'movement', 'two_hands'];
    const totals = Object.fromEntries(params.map(p => [p, 0]));
    const counts = Object.fromEntries(params.map(p => [p, 0]));

    for (const [signId, s] of Object.entries(stats)) {
      if (s.successes > 0) {
        const ps = s.paramScores || {};
        const hasAnyParam = params.some(p => (ps[p] || 0) > 0);
        if (hasAnyParam) {
          for (const p of params) {
            if ((ps[p] || 0) > 0) {
              totals[p] += ps[p];
              counts[p]++;
            }
          }
        } else if (s.avgScore > 0) {
          // Rétrocompatibilité pour les signes enregistrés avant le fix de paramScores
          totals.handshape += s.avgScore;
          counts.handshape++;
          if (PRACTICE_WORDS.includes(signId)) {
            totals.location += s.avgScore;
            counts.location++;
            totals.orientation += s.avgScore;
            counts.orientation++;
            totals.movement += s.avgScore;
            counts.movement++;
          }
        }
      }
    }

    setRadarData(Object.fromEntries(params.map(p => [p, counts[p] > 0 ? totals[p] / counts[p] : 0])));
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Re-read store when window regains focus so XP reflects activity in other tabs/sessions
  useEffect(() => {
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);

  const xpInLevel = gameState.xp % 100;
  const earnedBadges = new Set(gameState.badges);
  const dueCount = dueList.length;
  const todayDay = Math.floor(Date.now() / 86400000);
  // Global accuracy stats
  const totalAttempts = Object.values(allStats).reduce((s, v) => s + (v.attempts || 0), 0);
  const totalSuccesses = Object.values(allStats).reduce((s, v) => s + (v.successes || 0), 0);
  const globalAccuracy = totalAttempts > 0 ? Math.round(totalSuccesses / totalAttempts * 100) : null;
  const masteredCount = Object.values(allStats).filter(s => (s.avgScore || 0) >= 0.8).length;

  // Weekly activity: set of day numbers that had at least one validation in the past 7 days
  const activeDays = (() => {
    const store = SRS.getStore();
    const times = store.recentValidationTimes || [];
    const days = new Set();
    for (const t of times) {
      const d = Math.floor(t / 86400000);
      if (todayDay - d < 7) days.add(d);
    }
    // Also include today if dailyValidations > 0
    if ((store.dailyCountDay === todayDay) && (store.dailyValidations || 0) > 0) days.add(todayDay);
    return days;
  })();
  const lastDay = Math.floor((gameState.lastActivity || 0) / 86400000);
  const streakAtRisk = gameState.streak > 0 && lastDay < todayDay;
  // Prioritise unpracticed signs, then lowest-scoring — deterministic per day via seed
  const signOfDay = (() => {
    const unpracticed = ALL_SIGNS.filter(id => !allStats[id] || allStats[id].successes === 0);
    const pool = unpracticed.length > 0 ? unpracticed : ALL_SIGNS;
    return pool[todayDay % pool.length];
  })();

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '0 16px 60px' }}>

      {/* ── Streak At Risk Banner ── */}
      {streakAtRisk && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,120,73,0.08)', border: '1px solid rgba(255,120,73,0.35)', borderRadius: '14px', padding: '14px 20px', marginBottom: '16px', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#ff7849' }}>
              🔥 Série en danger !
            </span>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)', marginLeft: '8px' }}>
              Pratiquez aujourd'hui pour maintenir votre série de {gameState.streak} jour{gameState.streak > 1 ? 's' : ''}
            </span>
          </div>
          <button onClick={() => setActiveView ? setActiveView('practice') : onSelectPracticeSign?.(null)}
            style={{ padding: '8px 18px', borderRadius: '20px', border: 'none', background: '#ff7849', color: '#000', cursor: 'pointer', fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap' }}>
            Pratiquer maintenant →
          </button>
        </div>
      )}

      {/* ── SRS Auto-Session Banner ── */}
      {dueCount > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(0,240,255,0.07)', border: '1px solid rgba(0,240,255,0.25)', borderRadius: '14px', padding: '14px 20px', marginBottom: '24px', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--accent,#00f0ff)' }}>
              Révision disponible
            </span>
            <span style={{ fontSize: '13px', color: 'var(--text-muted)', marginLeft: '8px' }}>
              {dueCount} signe{dueCount > 1 ? 's' : ''} à revoir maintenant
            </span>
          </div>
          <button onClick={() => { onSelectPracticeSign?.(dueList[0]); setActiveView?.('listen'); }}
            style={{ padding: '8px 18px', borderRadius: '20px', border: 'none', background: 'var(--accent,#00f0ff)', color: '#000', cursor: 'pointer', fontSize: '13px', fontWeight: 700, whiteSpace: 'nowrap' }}>
            Réviser →
          </button>
        </div>
      )}

      {/* ── Sign of the Day ── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(167,139,250,0.07)', border: '1px solid rgba(167,139,250,0.25)', borderRadius: '14px', padding: '14px 20px', marginBottom: '24px', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#a78bfa' }}>Signe du jour</span>
            <span style={{ fontSize: '20px', fontWeight: 900, color: '#fff' }}>{signOfDay.replace(/_/g, ' ')}</span>
          </div>
          {DESCRIPTIONS[signOfDay] && (
            <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.6)', lineHeight: 1.5, maxWidth: '340px' }}>
              {DESCRIPTIONS[signOfDay]}
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button onClick={() => { onSelectPracticeSign?.(signOfDay); setActiveView?.('study'); }}
            style={{ padding: '7px 16px', borderRadius: '20px', border: '1px solid rgba(167,139,250,0.4)', background: 'transparent', color: '#a78bfa', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
            Voir (3D)
          </button>
          <button onClick={() => { onSelectPracticeSign?.(signOfDay); setActiveView?.('practice'); }}
            style={{ padding: '7px 16px', borderRadius: '20px', border: 'none', background: 'rgba(167,139,250,0.2)', color: '#a78bfa', cursor: 'pointer', fontSize: '12px', fontWeight: 700 }}>
            Pratiquer →
          </button>
        </div>
      </div>

      {/* ── Header Stats ── */}
      <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '32px' }}>
        {/* XP & Level */}
        <div className="glass-card" style={{ flex: '1 1 220px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <TrendingUp size={18} color="var(--accent, #00f0ff)" />
            <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Niveau {gameState.level}</span>
          </div>
          <div style={{ fontSize: '28px', fontWeight: 700, color: 'var(--accent, #00f0ff)' }}>{gameState.xp} XP</div>
          <div style={{ marginTop: '8px', height: '6px', borderRadius: '3px', background: 'rgba(255,255,255,0.08)' }}>
            <div style={{ height: '100%', borderRadius: '3px', background: 'var(--accent, #00f0ff)', width: `${xpInLevel}%`, transition: 'width 0.5s ease' }} />
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{xpInLevel}/100 XP pour niveau {gameState.level + 1}</div>
          <div style={{ marginTop: '10px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {[['Pratique', gameState.xpSources?.practice || 0, '#00f0ff'], ['Écoute', gameState.xpSources?.receptive || 0, '#10e599'], ['Paires', gameState.xpSources?.minimalPairs || 0, '#fbbf24']].map(([label, val, color]) => (
              <span key={label} style={{ fontSize: '10px', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.05)', padding: '2px 6px', borderRadius: '4px' }}>
                <span style={{ color }}>{val}</span> {label}
              </span>
            ))}
          </div>
        </div>

        {/* Streak */}
        <div className="glass-card" style={{ flex: '1 1 140px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', textAlign: 'center' }}>
          <Flame size={28} color={gameState.streak > 0 ? '#ff7849' : 'rgba(255,255,255,0.2)'} />
          <div style={{ fontSize: '32px', fontWeight: 700, color: gameState.streak > 0 ? '#ff7849' : 'var(--text-muted)' }}>{gameState.streak}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>jour{gameState.streak !== 1 ? 's' : ''} consécutif{gameState.streak !== 1 ? 's' : ''}</div>
        </div>

        {/* Badges count */}
        <div className="glass-card" style={{ flex: '1 1 140px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', textAlign: 'center' }}>
          <Award size={28} color="#fbbf24" />
          <div style={{ fontSize: '32px', fontWeight: 700, color: '#fbbf24' }}>{earnedBadges.size}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>badge{earnedBadges.size !== 1 ? 's' : ''} débloqué{earnedBadges.size !== 1 ? 's' : ''}</div>
        </div>

        {/* Today's practice count */}
        <div className="glass-card" style={{ flex: '1 1 140px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', textAlign: 'center' }}>
          <Target size={28} color="#10e599" />
          <div style={{ fontSize: '32px', fontWeight: 700, color: '#10e599' }}>{gameState.dailyValidations || 0}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>signe{(gameState.dailyValidations || 0) !== 1 ? 's' : ''} validé{(gameState.dailyValidations || 0) !== 1 ? 's' : ''} aujourd'hui</div>
        </div>

        {/* Global accuracy */}
        {globalAccuracy !== null && (
          <div className="glass-card" style={{ flex: '1 1 140px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', textAlign: 'center' }}>
            <Sparkles size={28} color="#a78bfa" />
            <div style={{ fontSize: '32px', fontWeight: 700, color: '#a78bfa' }}>{masteredCount}</div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>signe{masteredCount !== 1 ? 's' : ''} maîtrisé{masteredCount !== 1 ? 's' : ''} (≥ 80%)</div>
            {totalAttempts > 0 && <div style={{ fontSize: '10px', color: 'var(--text-ghost)', marginTop: '2px' }}>{globalAccuracy}% précision globale</div>}
          </div>
        )}

        {/* Left-handed toggle */}
        <div className="glass-card" style={{ flex: '1 1 140px', padding: '20px', borderRadius: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)', textAlign: 'center' }}>
          <div style={{ fontSize: '24px', marginBottom: '4px' }}>✋</div>
          <button onClick={toggleLefty} style={{ padding: '6px 14px', borderRadius: '20px', border: isLeftHanded ? '1px solid rgba(0,240,255,0.5)' : '1px solid rgba(255,255,255,0.15)', background: isLeftHanded ? 'rgba(0,240,255,0.12)' : 'transparent', color: isLeftHanded ? 'var(--accent,#00f0ff)' : 'var(--text-muted)', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
            {isLeftHanded ? 'Gaucher ✓' : 'Droitier'}
          </button>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>Mode main</div>
        </div>
      </div>

      {/* ── Weekly Activity Heatmap ── */}
      <section style={{ marginBottom: '24px' }}>
        <h2 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '10px', color: 'var(--text-muted)' }}>
          Activité cette semaine
        </h2>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = todayDay - 6 + i;
            const active = activeDays.has(d);
            const isToday = d === todayDay;
            const dayName = new Date(d * 86400000).toLocaleDateString('fr-FR', { weekday: 'short' });
            return (
              <div key={d} style={{ flex: 1, textAlign: 'center' }}>
                <div style={{ height: '32px', borderRadius: '8px', background: active ? 'rgba(16,229,153,0.4)' : 'rgba(255,255,255,0.05)', border: isToday ? '1.5px solid rgba(0,240,255,0.5)' : '1px solid rgba(255,255,255,0.08)', transition: 'background 0.3s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {active && <span style={{ fontSize: '14px' }}>✓</span>}
                </div>
                <div style={{ fontSize: '10px', color: isToday ? 'var(--accent,#00f0ff)' : 'var(--text-muted)', marginTop: '4px', fontWeight: isToday ? 700 : 400, textTransform: 'capitalize' }}>{dayName}</div>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-ghost)', marginTop: '6px' }}>
          {activeDays.size}/7 jours actifs cette semaine
        </div>
      </section>

      {/* ── SRS Queue ── */}
      <section style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', color: 'var(--text)' }}>
          À réviser aujourd'hui
          {dueList.length > 0 && <span style={{ marginLeft: '8px', padding: '2px 8px', borderRadius: '20px', background: 'rgba(0,240,255,0.15)', color: 'var(--accent)', fontSize: '12px' }}>{dueList.length}</span>}
        </h2>
        {dueList.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>Aucune révision pour aujourd'hui — revenez demain ! 🎉</p>
        ) : (
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {dueList.map(id => (
              <button key={id} onClick={() => onSelectPracticeSign?.(id)}
                style={{ padding: '6px 14px', borderRadius: '20px', border: '1px solid rgba(0,240,255,0.4)', background: 'rgba(0,240,255,0.08)', color: 'var(--accent)', cursor: 'pointer', fontSize: '14px', fontWeight: 600, transition: 'background 0.2s' }}
                onMouseEnter={e => e.target.style.background = 'rgba(0,240,255,0.18)'}
                onMouseLeave={e => e.target.style.background = 'rgba(0,240,255,0.08)'}
              >
                {id.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ── Mastery Grid + Radar ── */}
      <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', marginBottom: '32px', alignItems: 'flex-start' }}>

        {/* Mastery grid */}
        <section style={{ flex: '1 1 480px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', color: 'var(--text)' }}>Maîtrise des signes</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))', gap: '6px' }}>
            {ALL_SIGNS.map(id => {
              const s = allStats[id];
              const avg = s?.avgScore || 0;
              return (
                <button key={id} title={`${id.replace(/_/g,' ')} — ${avg > 0 ? Math.round(avg*100)+'%' : 'Non pratiqué'}`}
                  onClick={() => onSelectPracticeSign?.(id)}
                  style={{ padding: '6px 4px', borderRadius: '8px', border: scoreBorder(avg), background: scoreColor(avg), color: 'var(--text)', cursor: 'pointer', fontSize: '11px', fontWeight: 600, textAlign: 'center', transition: 'transform 0.15s', lineHeight: 1.3 }}
                  onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.08)'}
                  onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
                >
                  {signLabel(id)}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: '12px', marginTop: '10px', fontSize: '11px', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', display: 'inline-block' }} /> Non pratiqué</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(255,77,109,0.25)', border: '1px solid rgba(255,77,109,0.4)', display: 'inline-block' }} /> &lt; 50%</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(255,180,0,0.25)', border: '1px solid rgba(255,180,0,0.4)', display: 'inline-block' }} /> 50–80%</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><span style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(16,229,153,0.25)', border: '1px solid rgba(16,229,153,0.4)', display: 'inline-block' }} /> ≥ 80%</span>
          </div>
        </section>

        {/* Phonological Radar */}
        <section style={{ flex: '0 0 220px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', color: 'var(--text)' }}>Phonologie</h2>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <RadarChart data={radarData} />
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '4px' }}>
            Paramètres moyens sur {Object.values(allStats).filter(s => s.successes > 0).length} signe(s) pratiqué(s)
          </p>
        </section>
      </div>

      {/* ── Badges ── */}
      <section style={{ marginBottom: '32px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', color: 'var(--text)' }}>Badges</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
          {badgeDefs.map((def, defIdx) => {
            const Icon = ICON_MAP[def.icon] || Award;
            const tiers = def.tiers || [{ level: 1, label: '' }];
            const unlockedTiers = tiers.filter(t => earnedBadges.has(`${def.id}_${t.level}`));
            const highestTier = unlockedTiers.length > 0 ? unlockedTiers[unlockedTiers.length - 1] : null;
            const nextTier = tiers.find(t => !earnedBadges.has(`${def.id}_${t.level}`));
            const allUnlocked = unlockedTiers.length === tiers.length;
            const tierColors = { 1: '#cd7f32', 2: '#c0c0c0', 3: '#fbbf24' };
            const activeColor = highestTier ? tierColors[highestTier.level] : 'rgba(255,255,255,0.3)';
            const prog = badgeProgress[defIdx];
            const progressPct = (prog && nextTier && prog.current !== null && !allUnlocked)
              ? Math.min(100, Math.round((prog.current / nextTier.threshold) * 100))
              : null;
            return (
              <div key={def.id} style={{
                padding: '14px 12px', borderRadius: '12px', textAlign: 'center',
                background: highestTier ? `rgba(251,191,36,0.07)` : 'rgba(255,255,255,0.03)',
                border: highestTier ? `1px solid ${activeColor}44` : '1px solid rgba(255,255,255,0.07)',
                opacity: highestTier ? 1 : 0.5,
                transition: 'all 0.2s',
              }}>
                <Icon size={22} color={activeColor} style={{ marginBottom: '6px' }} />
                <div style={{ fontSize: '11px', fontWeight: 700, color: highestTier ? activeColor : 'var(--text-muted)', lineHeight: 1.3, marginBottom: '6px' }}>{def.label}</div>
                {/* Tier dots */}
                <div style={{ display: 'flex', justifyContent: 'center', gap: '4px', marginBottom: '5px' }}>
                  {tiers.map(t => (
                    <div key={t.level} title={t.label} style={{ width: '10px', height: '10px', borderRadius: '50%', background: earnedBadges.has(`${def.id}_${t.level}`) ? tierColors[t.level] : 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.1)' }} />
                  ))}
                </div>
                {/* Progress bar toward next tier */}
                {progressPct !== null && (
                  <div style={{ margin: '5px 0 3px', height: '3px', borderRadius: '2px', background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${progressPct}%`, background: nextTier ? (tierColors[nextTier.level] || activeColor) : activeColor, transition: 'width 0.5s ease' }} />
                  </div>
                )}
                {allUnlocked
                  ? <div style={{ fontSize: '9px', color: '#fbbf24' }}>Maîtrisé ✓</div>
                  : highestTier
                    ? <div style={{ fontSize: '9px', color: 'var(--text-muted)' }}>{highestTier.label} · niveau {highestTier.level}/{tiers.length}</div>
                    : nextTier
                      ? <div style={{ fontSize: '9px', color: 'var(--text-ghost, rgba(255,255,255,0.3))' }}>Prochain : {nextTier.label}</div>
                      : null
                }
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Top Weak Signs ── */}
      {(() => {
        const practiced = Object.entries(allStats)
          .filter(([, s]) => s.successes > 0)
          .sort(([, a], [, b]) => (a.avgScore || 0) - (b.avgScore || 0))
          .slice(0, 5);
        if (practiced.length === 0) return null;
        return (
          <section style={{ marginBottom: '32px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px', color: 'var(--text)' }}>
              Signes à renforcer
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {practiced.map(([id, s]) => {
                const pct = Math.round((s.avgScore || 0) * 100);
                const weakParam = Object.entries(s.paramScores || {}).sort(([, a], [, b]) => a - b)[0];
                const paramLabel = weakParam ? { handshape: 'Forme', location: 'Position', orientation: 'Orientation', movement: 'Mouvement', two_hands: 'Bi-manuel' }[weakParam[0]] : null;
                return (
                  <div key={id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', borderRadius: '10px', background: 'rgba(255,77,109,0.06)', border: '1px solid rgba(255,77,109,0.2)' }}>
                    <button onClick={() => onSelectPracticeSign?.(id)}
                      style={{ padding: '4px 10px', borderRadius: '6px', border: '1px solid rgba(255,77,109,0.4)', background: 'rgba(255,77,109,0.1)', color: '#ff4d6d', cursor: 'pointer', fontSize: '13px', fontWeight: 700, flexShrink: 0 }}>
                      {id.replace(/_/g, ' ')}
                    </button>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '3px' }}>
                        <span>{paramLabel ? `↓ ${paramLabel}` : '↓ Score'}</span>
                        <span style={{ color: '#ff4d6d', fontWeight: 600 }}>{pct}%</span>
                      </div>
                      <div style={{ height: '4px', borderRadius: '2px', background: 'rgba(255,255,255,0.08)' }}>
                        <div style={{ height: '100%', borderRadius: '2px', width: `${pct}%`, background: '#ff4d6d' }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* Reset / Export buttons */}
      <div style={{ textAlign: 'center', display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          onClick={() => {
            const store = SRS.getStore();
            const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'signcoach_progress.json'; a.click();
            URL.revokeObjectURL(url);
          }}
          style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid rgba(0,240,255,0.25)', background: 'transparent', color: 'rgba(0,240,255,0.7)', cursor: 'pointer', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <Download size={12} /> Télécharger mes données
        </button>
        <button
          onClick={() => { if (window.confirm('Réinitialiser toute la progression ? (irréversible)')) { Progress.reset(); refresh(); } }}
          style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid rgba(255,77,109,0.3)', background: 'transparent', color: 'rgba(255,77,109,0.7)', cursor: 'pointer', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <RotateCcw size={12} /> Réinitialiser la progression
        </button>
      </div>
    </div>
  );
}
