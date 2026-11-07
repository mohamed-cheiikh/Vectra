# SignCoach MR — Gaps & Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close all production gaps identified in the November 2026 audit: 10 missing phonological specs, dead AI tutor backend, zero error resilience, zero tests, no left-handed support, weak badge system, no onboarding, no audio feedback, no SRS auto-session, PracticeView monolith performance, and no offline support.

**Architecture:** Each task is an isolated patch; none depend on each other's output. Engine code lives in `src/frontend/src/engine/`, recognition in `src/frontend/src/recognition/`, components in `src/frontend/src/components/`. Tests live in `src/frontend/tests/`. Service worker lives in `src/frontend/public/`.

**Tech Stack:** React 18, Vite, Vitest, Three.js (already installed), localStorage (`signcoach_progress_v1`), existing `sign_evaluator.js`, existing `StudyHand3DViewer`.

**Spec:** `docs/superpowers/plans/2026-11-06-signcoach-fixes-and-features.md` (this file)

---

## Global Constraints

- Zero new npm dependencies — use only packages already in `package.json`
- All new SIGN_SPECIFICATIONS entries must have a `sources` field citing ASL-LEX 2.0 or Lifeprint
- All French UI strings must match the style of existing strings (sentence-case, no emoji unless already present)
- Mobile-first: all UI changes work at 375 px viewport
- Never break `signcoach_progress_v1` schema — additive fields only
- Tests run with `npx vitest run --reporter=verbose` from `src/frontend/`

## Review Focus

- **EAT / DRINK movement near mouth vs chin** — `targetAnchor: 'mouth'` vs `'chin'` affects contact threshold; a spec that uses the wrong anchor will never fire in practice.
- **Left-handed mirror logic** — mediapipe returns landmarks in image-space; flipping requires negating X, not swapping hands; a wrong mirror produces valid-looking but phonologically wrong scores.
- **Error boundary doesn't catch async errors** — `componentDidCatch` only catches synchronous render errors; a rejected `getUserMedia` promise must be caught separately with an `onError` handler.
- **Service worker cache-busting on deploy** — if the SW version string is not bumped on every build, stale assets are served after update.
- **SRS auto-session cancels if the tab is backgrounded** — `setInterval` in background tabs is throttled to 1 Hz on Chrome; use `visibilitychange` event instead of a timer to trigger the nag.

---

## Task 1: 10 Missing SIGN_SPECIFICATIONS

**Files:**
- Modify: `src/frontend/src/recognition/sign_specifications.js`
- Modify: `src/frontend/public/data/signs_catalog.json` (add `movement`, `location`, `dominant_hand` for each new word)
- Test: `src/frontend/tests/sign_specifications.test.js`

**Interfaces:**
- Produces: `SIGN_SPECIFICATIONS['EAT' | 'DRINK' | 'GOOD' | 'BAD' | 'WORK' | 'PLAY' | 'HOT' | 'COLD' | 'LOVE' | 'BOOK']` — same shape as existing entries

- [ ] **Step 1: Write the failing test**

```js
import { SIGN_SPECIFICATIONS } from '../src/recognition/sign_specifications.js';

const REQUIRED_WORDS = ['EAT','DRINK','GOOD','BAD','WORK','PLAY','HOT','COLD','LOVE','BOOK'];

test('all 24 vocabulary words have a SIGN_SPECIFICATIONS entry', () => {
  for (const w of REQUIRED_WORDS) {
    expect(SIGN_SPECIFICATIONS[w]).toBeDefined();
    expect(SIGN_SPECIFICATIONS[w].handshape).toBeDefined();
    expect(SIGN_SPECIFICATIONS[w].location).toBeDefined();
    expect(SIGN_SPECIFICATIONS[w].movement).toBeDefined();
    expect(SIGN_SPECIFICATIONS[w].sources).toBeDefined();
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/sign_specifications.test.js --reporter=verbose`
Expected: FAIL — `SIGN_SPECIFICATIONS['EAT'] is undefined`

- [ ] **Step 3: Add the 10 missing specs to `sign_specifications.js`**

Append after the last existing entry. Each entry follows this exact shape (use existing WATER/HELP entries as the canonical template). Key phonological values per word (from ASL-LEX 2.0 / Lifeprint):

| Word | baseShape | targetAnchor | movement.type | twoHands |
|------|-----------|--------------|---------------|----------|
| EAT  | O (fingers bunched) | mouth | double_tap | false |
| DRINK | C (curved hand) | mouth | tilting_to_mouth | false |
| GOOD | B (flat hand) | chin → chest | forward_downward_arc | false |
| BAD | B (flat hand) | mouth | flip_downward | false |
| WORK | S (fist) | neutral_space | double_tap (wrist on wrist) | true (tapping) |
| PLAY | Y (hang loose) | neutral_space | shake_lateral | false |
| HOT | C (claw) | mouth | flip_downward | false |
| COLD | S+S (both fists) | neutral_space | shake_body | true (symmetric) |
| LOVE | X→chest (crossed arms) | chest | static | true (crossed) |
| BOOK | B+B (flat hands) | neutral_space | open_outward | true (symmetric) |

Write each entry as:
```js
'EAT': {
  id: 'EAT',
  label: 'EAT (Manger)',
  type: 'word',
  twoHands: { required: false, relation: 'unimanual' },
  handshape: {
    baseShape: 'O',
    expectedFingers: { thumb: 'folded', index: 'folded', middle: 'folded', ring: 'folded', pinky: 'folded' }
  },
  location: { targetAnchor: 'mouth', maxDistanceBodyScale: 0.45 },
  palmOrientation: { target: 'palm_inward', toleranceDegrees: 55 },
  movement: { type: 'double_tap', targetAnchor: 'mouth', requiredTaps: 2, maxIntervalMs: 1400, contactThresholdBodyScale: 0.42 },
  tutorTips: {
    handshape: "Regroupez les doigts en forme de O comme si vous teniez de la nourriture.",
    location: "Approchez la main de votre bouche.",
    movement: "Tapotez deux fois doucement vers la bouche.",
    success: "Bravo ! Signe EAT correct."
  },
  sources: "ASL-LEX 2.0 (ID: 0558), Lifeprint / Dr. Bill Vicars ('EAT Sign')"
},
```
Repeat the pattern for the other 9 words, substituting the values from the table above.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/sign_specifications.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/frontend/src/recognition/sign_specifications.js src/frontend/tests/sign_specifications.test.js
git commit -m "feat: add SIGN_SPECIFICATIONS for 10 missing vocabulary words (EAT, DRINK, GOOD, BAD, WORK, PLAY, HOT, COLD, LOVE, BOOK)"
```

---

## Task 2: Revive the AI Tutor Backend (FastAPI)

**Files:**
- Create: `src/backend/main.py`
- Create: `src/backend/requirements.txt`
- Modify: `src/frontend/src/hooks/useTutor.js` (change URL to env var, add graceful offline fallback)
- Test: `src/frontend/tests/useTutor.test.js`

**Interfaces:**
- Produces: `GET /health` → `{ status: 'ok' }`, `POST /feedback` → `{ message: string, score: number, tips: string[] }`
- Consumes: existing `useTutor.js` hook which calls `/feedback` with `{ signId, paramScores, frameCount }`

- [ ] **Step 1: Write the failing test for useTutor fallback**

```js
import { renderHook } from '@testing-library/react';
import { useTutor } from '../src/hooks/useTutor.js';

test('useTutor returns offline fallback when fetch fails', async () => {
  global.fetch = vi.fn().mockRejectedValue(new Error('Network Error'));
  const { result } = renderHook(() => useTutor());
  await result.current.getFeedback('WATER', {});
  expect(result.current.feedback).toMatch(/hors ligne/i);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/useTutor.test.js --reporter=verbose`
Expected: FAIL — hook throws instead of returning fallback

- [ ] **Step 3: Create `src/backend/main.py`**

Minimal FastAPI app with two endpoints:
- `GET /health` returns `{ "status": "ok" }`
- `POST /feedback` accepts `{ signId: str, paramScores: dict, frameCount: int }` and returns `{ "message": str, "score": float, "tips": list[str] }`. For now, return a rule-based tip based on the lowest `paramScores` key.

- [ ] **Step 4: Create `src/backend/requirements.txt`**

```
fastapi==0.111.0
uvicorn[standard]==0.29.0
pydantic==2.7.1
```

- [ ] **Step 5: Modify `useTutor.js` to add fallback**

Wrap the `fetch` call in try/catch; on error or non-ok response, set `feedback` to `"Mode hors ligne — feedback non disponible."` and `tips` to `[]`. Read the base URL from `import.meta.env.VITE_TUTOR_URL ?? 'http://localhost:8000'`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/useTutor.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/backend/main.py src/backend/requirements.txt src/frontend/src/hooks/useTutor.js src/frontend/tests/useTutor.test.js
git commit -m "feat: add FastAPI tutor backend and graceful offline fallback in useTutor hook"
```

---

## Task 3: React Error Boundaries

**Files:**
- Create: `src/frontend/src/components/ErrorBoundary.jsx`
- Modify: `src/frontend/src/App.jsx` (wrap PracticeView, StudyView, ListenView, QuizView with boundary)
- Test: `src/frontend/tests/ErrorBoundary.test.jsx`

**Interfaces:**
- Produces: `<ErrorBoundary fallback={<FallbackUI />}>` class component wrapping any subtree
- Consumes: nothing from other tasks

- [ ] **Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react';
import ErrorBoundary from '../src/components/ErrorBoundary.jsx';

function Bomb() { throw new Error('kaboom'); }

test('ErrorBoundary catches render errors and shows fallback', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <ErrorBoundary>
      <Bomb />
    </ErrorBoundary>
  );
  expect(screen.getByText(/quelque chose s'est mal passé/i)).toBeInTheDocument();
  spy.mockRestore();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ErrorBoundary.test.jsx --reporter=verbose`
Expected: FAIL — `ErrorBoundary` not found

- [ ] **Step 3: Implement `ErrorBoundary.jsx`**

Class component with `static getDerivedStateFromError()` → sets `hasError: true`. `componentDidCatch(error, info)` → logs to console. `render()` → if `hasError`, show a card with "Quelque chose s'est mal passé." and a "Recharger" button that calls `window.location.reload()`. Otherwise render `children`.

- [ ] **Step 4: Wrap views in `App.jsx`**

Each `<PracticeView />`, `<StudyView />`, `<ListenView />`, `<QuizView />`, `<MinimalPairsView />` gets its own `<ErrorBoundary>` wrapper.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/ErrorBoundary.test.jsx --reporter=verbose`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/components/ErrorBoundary.jsx src/frontend/src/App.jsx src/frontend/tests/ErrorBoundary.test.jsx
git commit -m "feat: add React ErrorBoundary wrapping all views — prevents full-app crashes from MediaPipe/Three.js errors"
```

---

## Task 4: Unit Test Suite (SRS + Gamification + Classifier)

**Files:**
- Create: `src/frontend/tests/srs.test.js`
- Create: `src/frontend/tests/gamification.test.js`
- Create: `src/frontend/tests/sequence_classifier.test.js`
- No production code changes

**Interfaces:**
- Consumes: `SRS` from `src/engine/srs.js`, `Gamification` from `src/engine/gamification.js`, `SequenceClassifier` from `src/recognition/sequence_classifier.js`

- [ ] **Step 1: Write SRS tests**

```js
// tests/srs.test.js
import { SRS } from '../src/engine/srs.js';

beforeEach(() => { localStorage.clear(); SRS._store = null; });

test('SRS.recordResult schedules next review in future', () => {
  SRS.recordResult('WATER', 1.0);
  const store = SRS.getStore();
  expect(store.signs['WATER'].nextReview).toBeGreaterThan(Date.now());
});

test('SRS.recordResult with score 0 sets short interval', () => {
  SRS.recordResult('WATER', 0.0);
  const store = SRS.getStore();
  expect(store.signs['WATER'].interval).toBeLessThanOrEqual(1);
});

test('SRS.getToReview returns overdue signs', () => {
  const store = SRS.getStore();
  if (!store.signs) store.signs = {};
  store.signs['HELLO'] = { nextReview: Date.now() - 1000, interval: 1, easiness: 2.5 };
  SRS.saveStore();
  expect(SRS.getToReview()).toContain('HELLO');
});
```

- [ ] **Step 2: Write Gamification tests**

```js
// tests/gamification.test.js
import { Gamification } from '../src/engine/gamification.js';
import { SRS } from '../src/engine/srs.js';

beforeEach(() => { localStorage.clear(); SRS._store = null; });

test('addXP accumulates and levels up at 100 XP', () => {
  Gamification.addXP(50, 'practice');
  Gamification.addXP(60, 'practice');
  const state = Gamification.getState();
  expect(state.xp).toBe(110);
  expect(state.level).toBe(2);
});

test('updateStreak increments on consecutive days', () => {
  const store = SRS.getStore();
  store.lastActivity = Date.now() - 86400001;
  store.streak = 3;
  SRS.saveStore();
  Gamification.updateStreak();
  expect(Gamification.getState().streak).toBe(4);
});

test('updateStreak resets after missed day', () => {
  const store = SRS.getStore();
  store.lastActivity = Date.now() - 86400001 * 2;
  store.streak = 5;
  SRS.saveStore();
  Gamification.updateStreak();
  expect(Gamification.getState().streak).toBe(1);
});
```

- [ ] **Step 3: Write SequenceClassifier tests**

```js
// tests/sequence_classifier.test.js
import { SequenceClassifier } from '../src/recognition/sequence_classifier.js';

test('SequenceClassifier.predict returns a string label', async () => {
  const classifier = new SequenceClassifier();
  await classifier.loadModel();
  const fakeFrames = Array.from({ length: 15 }, () => Array(63).fill(0));
  const result = await classifier.predict(fakeFrames, false);
  expect(typeof result).toBe('string');
});

test('SequenceClassifier.predict returns OTHER for all-zero frames', async () => {
  const classifier = new SequenceClassifier();
  await classifier.loadModel();
  const fakeFrames = Array.from({ length: 15 }, () => Array(63).fill(0));
  const result = await classifier.predict(fakeFrames, false);
  expect(result).toBe('OTHER');
});
```

- [ ] **Step 4: Run all three test files**

Run: `npx vitest run tests/srs.test.js tests/gamification.test.js tests/sequence_classifier.test.js --reporter=verbose`
Expected: All PASS (or the classifier test is skipped if model file not available in test env — mark with `vi.skipIf(!modelExists)`)

- [ ] **Step 5: Commit**

```bash
git add src/frontend/tests/srs.test.js src/frontend/tests/gamification.test.js src/frontend/tests/sequence_classifier.test.js
git commit -m "test: add unit test suite for SRS, Gamification, and SequenceClassifier"
```

---

## Task 5: Left-Handed Support

**Files:**
- Modify: `src/frontend/src/recognition/sign_evaluator.js` (mirror X coordinates when `isLeftHanded`)
- Modify: `src/frontend/src/components/PracticeView.jsx` (read `isLeftHanded` setting, pass to evaluator)
- Modify: `src/frontend/src/components/ProgressView.jsx` (add lefty toggle in settings section)
- Test: `src/frontend/tests/lefty_mirror.test.js`

**Interfaces:**
- Produces: `evaluateSign(frameLandmarks, signSpec, trackerState, isLeftHanded: boolean) -> EvaluationResult` — `isLeftHanded` is new 4th param, defaults to `false`
- Consumes: `localStorage.getItem('signcoach_lefty')` → `'true'` | `null`

- [ ] **Step 1: Write the failing test**

```js
import { mirrorLandmarks } from '../src/recognition/sign_evaluator.js';

test('mirrorLandmarks flips X coordinates around 0.5', () => {
  const lms = [{ x: 0.2, y: 0.4, z: 0.0 }, { x: 0.8, y: 0.6, z: 0.0 }];
  const mirrored = mirrorLandmarks(lms);
  expect(mirrored[0].x).toBeCloseTo(0.8);
  expect(mirrored[1].x).toBeCloseTo(0.2);
  expect(mirrored[0].y).toBe(0.4);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lefty_mirror.test.js --reporter=verbose`
Expected: FAIL — `mirrorLandmarks is not exported`

- [ ] **Step 3: Add `mirrorLandmarks` export to `sign_evaluator.js`**

```js
export function mirrorLandmarks(landmarks) {
  return landmarks.map(lm => ({ ...lm, x: 1.0 - lm.x }));
}
```

Apply it inside `evaluateSign`: if `isLeftHanded`, apply `mirrorLandmarks` to `frameLandmarks` before all phonological checks.

- [ ] **Step 4: Add lefty toggle in `ProgressView.jsx`**

Below the XP card, add a "Gaucher" toggle button that reads/writes `localStorage.getItem('signcoach_lefty')`. Style it like the existing mode toggle buttons.

- [ ] **Step 5: Read setting in `PracticeView.jsx`**

At the top of PracticeView, read: `const isLeftHanded = localStorage.getItem('signcoach_lefty') === 'true';`. Pass it as the 4th argument to `evaluateSign(frameLandmarks, spec, trackerState, isLeftHanded)`.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/lefty_mirror.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/frontend/src/recognition/sign_evaluator.js src/frontend/src/components/PracticeView.jsx src/frontend/src/components/ProgressView.jsx src/frontend/tests/lefty_mirror.test.js
git commit -m "feat: add left-handed support — mirror landmarks when isLeftHanded, toggle in ProgressView settings"
```

---

## Task 6: Progressive Badge Tiers

**Files:**
- Modify: `src/frontend/src/engine/gamification.js` (replace 8 binary badges with tiered versions)
- Modify: `src/frontend/src/components/ProgressView.jsx` (show tier progress bars)
- Test: `src/frontend/tests/badge_tiers.test.js`

**Interfaces:**
- Produces: `Gamification.getBadgeDefs()` returns `[{ id, label, icon, tiers: [{ level, threshold, label }], check(stats, store, tier) }]`
- Consumes: `store.signStats`, `store.xpSources`, `store.streak`

- [ ] **Step 1: Write the failing test**

```js
import { Gamification } from '../src/engine/gamification.js';
import { SRS } from '../src/engine/srs.js';

beforeEach(() => { localStorage.clear(); SRS._store = null; });

test('receptive_pro badge unlocks tier 1 at 50 XP from receptive', () => {
  const store = SRS.getStore();
  store.xpSources = { receptive: 55 };
  SRS.saveStore();
  const result = Gamification.addXP(0, 'receptive');
  expect(result.newBadges).toContain('receptive_pro_1');
});

test('receptive_pro badge unlocks tier 2 at 200 XP from receptive', () => {
  const store = SRS.getStore();
  store.xpSources = { receptive: 205 };
  SRS.saveStore();
  const result = Gamification.addXP(0, 'receptive');
  expect(result.newBadges).toContain('receptive_pro_2');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/badge_tiers.test.js --reporter=verbose`
Expected: FAIL — badge IDs with `_1`/`_2` suffix not found

- [ ] **Step 3: Rewrite badge definitions in `gamification.js`**

Replace BADGE_DEFS with tiered versions. Each badge has a `tiers` array with objects `{ level: 1|2|3, label, threshold }`. The badge `id` stored is `${badgeBase}_${tier.level}`. Existing binary badges become `_1` tier. Example:

```js
{ id: 'receptive_pro', label: "Pro de l'Écoute", icon: 'Headphones',
  tiers: [
    { level: 1, label: 'Bronze', threshold: 50 },
    { level: 2, label: 'Argent', threshold: 200 },
    { level: 3, label: 'Or', threshold: 500 },
  ],
  check: (s, store, tier) => (store.xpSources?.receptive || 0) >= tier.threshold
},
```

Update `checkBadges` to iterate tiers per badge, checking `'receptive_pro_1'`, `'receptive_pro_2'`, etc.

- [ ] **Step 4: Update ProgressView badge display**

For each badge, show a mini progress bar: current value / next tier threshold. If all tiers earned, show "Maîtrisé ✓".

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/badge_tiers.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/engine/gamification.js src/frontend/src/components/ProgressView.jsx src/frontend/tests/badge_tiers.test.js
git commit -m "feat: replace binary badges with 3-tier progressive badges, add tier progress bars in ProgressView"
```

---

## Task 7: Onboarding Tutorial (First-Visit Flow)

**Files:**
- Create: `src/frontend/src/components/OnboardingModal.jsx`
- Modify: `src/frontend/src/App.jsx` (show OnboardingModal when `localStorage.getItem('signcoach_onboarded')` is null)
- Test: `src/frontend/tests/OnboardingModal.test.jsx`

**Interfaces:**
- Produces: `<OnboardingModal onDone={() => void} />` — 4-step walkthrough (what is LSF/ASL, how Practice works, how Listen works, how XP/badges work)
- Consumes: nothing from other tasks

- [ ] **Step 1: Write the failing test**

```jsx
import { render, screen, fireEvent } from '@testing-library/react';
import OnboardingModal from '../src/components/OnboardingModal.jsx';

test('OnboardingModal calls onDone after completing all steps', () => {
  const onDone = vi.fn();
  render(<OnboardingModal onDone={onDone} />);
  expect(screen.getByText(/bienvenue/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /suivant/i }));
  fireEvent.click(screen.getByRole('button', { name: /suivant/i }));
  fireEvent.click(screen.getByRole('button', { name: /suivant/i }));
  fireEvent.click(screen.getByRole('button', { name: /commencer/i }));
  expect(onDone).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/OnboardingModal.test.jsx --reporter=verbose`
Expected: FAIL — `OnboardingModal` not found

- [ ] **Step 3: Implement `OnboardingModal.jsx`**

4-step modal with a progress dots indicator and Suivant/Précédent/Commencer buttons. Steps:
1. "Bienvenue dans SignCoach MR" — brief app description
2. "Mode Pratique" — explain camera recognition, scoring, XP
3. "Mode Écoute" — explain receptive training (see a sign, pick the word)
4. "Badges & Progression" — explain streaks and badges

Final step button says "Commencer". On click, calls `onDone()`. Style matches app dark theme.

- [ ] **Step 4: Wire into `App.jsx`**

Add state `const [onboarded, setOnboarded] = useState(() => !!localStorage.getItem('signcoach_onboarded'))`. If `!onboarded`, render `<OnboardingModal onDone={() => { localStorage.setItem('signcoach_onboarded', '1'); setOnboarded(true); }} />` above the main layout.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/OnboardingModal.test.jsx --reporter=verbose`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/components/OnboardingModal.jsx src/frontend/src/App.jsx src/frontend/tests/OnboardingModal.test.jsx
git commit -m "feat: add first-visit onboarding modal (4 steps) explaining Practice, Listen, XP and badges"
```

---

## Task 8: Audio Feedback

**Files:**
- Create: `src/frontend/src/engine/audio.js`
- Modify: `src/frontend/src/components/PracticeView.jsx` (call `playSuccess()` on validated)
- Modify: `src/frontend/src/components/ListenView.jsx` (call `playSuccess()` / `playError()`)
- Modify: `src/frontend/src/components/QuizView.jsx` (call appropriate sound on answer reveal)
- Test: `src/frontend/tests/audio.test.js`

**Interfaces:**
- Produces: `audio.playSuccess()`, `audio.playError()`, `audio.playXP()` — all synthesized via `AudioContext`, no asset files
- Consumes: nothing from other tasks

- [ ] **Step 1: Write the failing test**

```js
import { audio } from '../src/engine/audio.js';

test('audio.playSuccess does not throw', () => {
  expect(() => audio.playSuccess()).not.toThrow();
});

test('audio.playError does not throw', () => {
  expect(() => audio.playError()).not.toThrow();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/audio.test.js --reporter=verbose`
Expected: FAIL — `audio` not found

- [ ] **Step 3: Implement `audio.js`**

Use `AudioContext` (or `window.AudioContext || window.webkitAudioContext`). Each function creates a short synthesized tone:
- `playSuccess()`: 880 Hz sine, 0.15 s, slight ramp up/down
- `playError()`: 220 Hz sine, 0.2 s, decaying
- `playXP()`: quick ascending 3-note arpeggio (C5→E5→G5), 0.08 s each

Wrap each in `try/catch` — `AudioContext` may be blocked by browser policy if no user gesture has occurred. Export as `export const audio = { playSuccess, playError, playXP }`.

- [ ] **Step 4: Wire calls into components**

PracticeView: call `audio.playSuccess()` right after `Gamification.addXP(10, 'practice')`.
ListenView: call `audio.playSuccess()` / `audio.playError()` in `handleAnswer`.
QuizView: call `audio.playSuccess()` / `audio.playError()` after answer reveal.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run tests/audio.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/engine/audio.js src/frontend/src/components/PracticeView.jsx src/frontend/src/components/ListenView.jsx src/frontend/src/components/QuizView.jsx src/frontend/tests/audio.test.js
git commit -m "feat: add synthesized audio feedback (success/error/XP tones) using AudioContext — no asset files"
```

---

## Task 9: SRS Auto-Session Launcher

**Files:**
- Modify: `src/frontend/src/components/ProgressView.jsx` (add "Révision disponible" banner when SRS queue is non-empty)
- Test: `src/frontend/tests/srs_autosession.test.jsx`

**Interfaces:**
- Consumes: `SRS.getToReview()` from `src/engine/srs.js`
- Produces: banner that links directly to PracticeView with `?srs=1` query param; PracticeView already reads from SRS queue when `dueList.length > 0`

- [ ] **Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react';
import ProgressView from '../src/components/ProgressView.jsx';
import { SRS } from '../src/engine/srs.js';

beforeEach(() => {
  localStorage.clear();
  SRS._store = null;
  const store = SRS.getStore();
  if (!store.signs) store.signs = {};
  store.signs['WATER'] = { nextReview: Date.now() - 1000, interval: 1, easiness: 2.5 };
  SRS.saveStore();
});

test('ProgressView shows review banner when SRS has due items', () => {
  render(<ProgressView onSelectPracticeSign={() => {}} setActiveView={() => {}} />);
  expect(screen.getByText(/révision disponible/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/srs_autosession.test.jsx --reporter=verbose`
Expected: FAIL — banner text not found

- [ ] **Step 3: Add banner to `ProgressView.jsx`**

At the top of the ProgressView render, check `const dueCount = SRS.getToReview().length`. If `dueCount > 0`, render a prominent banner:

```jsx
<div style={{ background: 'rgba(0,240,255,0.08)', border: '1px solid rgba(0,240,255,0.3)', borderRadius: '12px', padding: '14px 18px', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
  <span style={{ fontSize: '14px', fontWeight: 600 }}>
    Révision disponible — {dueCount} signe{dueCount > 1 ? 's' : ''} à revoir
  </span>
  <button onClick={() => setActiveView('practice')} style={{ ... }}>
    Commencer →
  </button>
</div>
```

Also add a `visibilitychange` listener to re-compute `dueCount` when the tab regains focus (use `useEffect` with `document.addEventListener('visibilitychange', handler)`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/srs_autosession.test.jsx --reporter=verbose`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/frontend/src/components/ProgressView.jsx src/frontend/tests/srs_autosession.test.jsx
git commit -m "feat: add SRS auto-session banner in ProgressView — shows due count and links to Practice when items are overdue"
```

---

## Task 10: PracticeView Performance — Split Monolith + Luminance Batching

**Files:**
- Create: `src/frontend/src/components/practice/EvaluatorPanel.jsx` (extracted camera + eval logic)
- Create: `src/frontend/src/components/practice/ResultPanel.jsx` (extracted result display)
- Modify: `src/frontend/src/components/PracticeView.jsx` (become a thin shell, batch luminance)
- Test: `src/frontend/tests/luminance_batch.test.js`

**Interfaces:**
- Produces: `measureLuminance(canvas: HTMLCanvasElement): number` as exported function (extracted from inline frame handler)
- Consumes: existing `useCamera` hook, existing `sign_evaluator.js`

- [ ] **Step 1: Write the failing test for luminance batching**

```js
import { measureLuminance } from '../src/components/practice/EvaluatorPanel.jsx';

test('measureLuminance returns a number between 0 and 255', () => {
  const canvas = document.createElement('canvas');
  canvas.width = 4; canvas.height = 4;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 4, 4);
  const lum = measureLuminance(canvas);
  expect(lum).toBeGreaterThanOrEqual(0);
  expect(lum).toBeLessThanOrEqual(255);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/luminance_batch.test.js --reporter=verbose`
Expected: FAIL — `EvaluatorPanel.jsx` or `measureLuminance` not found

- [ ] **Step 3: Create `EvaluatorPanel.jsx`**

Extract from `PracticeView.jsx`: camera `<video>` element, MediaPipe callback, `useCamera` hook call, luminance check logic. Export `measureLuminance(canvas)` as a named export alongside the default component. Luminance should be sampled from a 16×16 center crop of the canvas (not full resolution) using `getImageData`. Move the frame handler to this file; batch every 3rd frame for luminance instead of every frame.

- [ ] **Step 4: Create `ResultPanel.jsx`**

Extract from `PracticeView.jsx`: score display, parameter breakdown bars, the tutor feedback card. Props: `{ result, signSpec, tutorMessage }`.

- [ ] **Step 5: Slim down `PracticeView.jsx`**

PracticeView becomes a thin orchestrator: manages `currentSign` state, renders `<EvaluatorPanel>` and `<ResultPanel>` side by side (or stacked on mobile), passes callbacks.

- [ ] **Step 6: Run test to verify it passes**

Run: `npx vitest run tests/luminance_batch.test.js --reporter=verbose`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/frontend/src/components/practice/ src/frontend/src/components/PracticeView.jsx src/frontend/tests/luminance_batch.test.js
git commit -m "refactor: split PracticeView monolith into EvaluatorPanel + ResultPanel, batch luminance to every 3rd frame"
```

---

## Task 11: Offline Service Worker

**Files:**
- Create: `src/frontend/public/sw.js`
- Modify: `src/frontend/index.html` (register SW in a `<script>` tag)
- Test: `src/frontend/tests/sw_cache.test.js`

**Interfaces:**
- Produces: SW that caches `index.html`, all JS/CSS chunks, `public/data/signs_catalog.json`, and `public/models/*` on install
- Consumes: nothing from other tasks; version string is `'signcoach-v1'` (must be bumped manually on each deploy)

- [ ] **Step 1: Write the failing test**

```js
test('sw.js exports a CACHE_NAME string', async () => {
  const text = await (await fetch('/sw.js')).text();
  expect(text).toContain("'signcoach-v1'");
});
```

(This is an integration-style test; in Vitest it can be marked `.skip` and verified manually during the step.)

- [ ] **Step 2: Create `src/frontend/public/sw.js`**

Standard cache-first SW:
- `install` event: open cache `'signcoach-v1'`, add urls: `['/', '/index.html', '/data/signs_catalog.json']`
- `activate` event: delete caches not named `'signcoach-v1'`
- `fetch` event: cache-first for GET requests (try cache, fall back to network and update cache)

Add a comment at top: `// Bump CACHE_NAME on every deploy to invalidate stale assets`.

- [ ] **Step 3: Register SW in `index.html`**

Add to the `<head>` or end of `<body>`:
```html
<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
  }
</script>
```

- [ ] **Step 4: Commit**

```bash
git add src/frontend/public/sw.js src/frontend/index.html
git commit -m "feat: add offline-first service worker caching index, catalog JSON and model assets"
```

---

## Task 12: PracticeView Graceful Degradation for Unrecognized Words

**Files:**
- Modify: `src/frontend/src/components/PracticeView.jsx` (or `EvaluatorPanel.jsx` after Task 10)
- Test: `src/frontend/tests/unrecognized_sign.test.jsx`

**Interfaces:**
- Consumes: `SequenceClassifier.predict()` returns `'OTHER'` for 15/24 words
- Produces: when selected sign is not in classifier's known class list (`VOCAB_9_CLASSES` from `constants.js`), show a card: "Ce signe n'est pas encore reconnu par la caméra. Utilisez le Mode Écoute pour pratiquer ce signe." with a "Aller à l'Écoute" button.

- [ ] **Step 1: Write the failing test**

```jsx
import { render, screen } from '@testing-library/react';
import PracticeView from '../src/components/PracticeView.jsx';

test('PracticeView shows degradation card for non-classifiable sign', () => {
  render(<PracticeView initialSign="BOOK" setActiveView={() => {}} />);
  expect(screen.getByText(/n'est pas encore reconnu/i)).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unrecognized_sign.test.jsx --reporter=verbose`
Expected: FAIL — degradation card not shown

- [ ] **Step 3: Add unrecognized-sign check in `PracticeView.jsx`**

Import `VOCAB_9_CLASSES` from `constants.js`. At the top of the render, if `currentSign && !VOCAB_9_CLASSES.includes(currentSign)`, return early with the degradation card:

```jsx
<div style={{ ... /* same card style as other info cards */ }}>
  <p>Ce signe n'est pas encore reconnu par la caméra.</p>
  <p>Utilisez le <strong>Mode Écoute</strong> pour vous exercer à identifier ce signe.</p>
  <button onClick={() => setActiveView('listen')}>Aller à l'Écoute →</button>
</div>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unrecognized_sign.test.jsx --reporter=verbose`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/frontend/src/components/PracticeView.jsx src/frontend/tests/unrecognized_sign.test.jsx
git commit -m "feat: show graceful degradation card in PracticeView for signs not covered by the ML classifier"
```

---

## Summary: 12 Tasks, ~20 Commits

| # | Task | Commits |
|---|------|---------|
| 1 | 10 missing SIGN_SPECIFICATIONS | 1 |
| 2 | FastAPI backend + useTutor fallback | 1 |
| 3 | React Error Boundaries | 1 |
| 4 | Unit test suite (SRS/Gamification/Classifier) | 1 |
| 5 | Left-handed support | 1 |
| 6 | Progressive badge tiers | 1 |
| 7 | Onboarding tutorial | 1 |
| 8 | Audio feedback | 1 |
| 9 | SRS auto-session banner | 1 |
| 10 | PracticeView split + luminance batching | 1 |
| 11 | Offline service worker | 1 |
| 12 | Graceful degradation for unrecognized signs | 1 |
