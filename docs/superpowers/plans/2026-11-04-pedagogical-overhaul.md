# Pedagogical Overhaul Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform SignCoach MR into a research-backed ASL learning tool by adding spaced repetition, receptive training, minimal pairs, gamification, a progress dashboard, and 6 new vocabulary words.

**Architecture:** Three pure-JS engines (SRS/gamification/progress) write to `localStorage` key `signcoach_progress_v1`; React views read from them. New views (ListenView, MinimalPairsView, ProgressView) are added as siblings under App.jsx. PracticeView and QuizView call `Progress.update()` after each evaluation result.

**Tech Stack:** React 18, Vite, localStorage, existing `sign_evaluator.js` / `evaluateAlphabetSign`, existing `useCamera` hook, existing `temporal_tracker.js` (extended).

**Spec:** `docs/superpowers/specs/2026-11-04-pedagogical-overhaul-design.md`

---

## Global Constraints

- Zero new npm dependencies — use only what is already in `package.json`
- All state persists in `localStorage` key `signcoach_progress_v1`; schema version field `v: 1`
- Mobile-first: all new components work at 375px viewport width
- No sign descriptions may be invented — use only validated YAML sources (ASL-LEX 2.0 / Lifeprint)
- Existing tests in `src/frontend/tests/` must still pass after every task
- New word IDs in constants.js must exactly match keys in sign_specifications.js and signs_catalog.json

## Review Focus

- **SRS nextReview calculation crosses midnight UTC vs local time** — `SRS.getToReview()` must compare against `Date.now()` in local time; test with a frozen `Date.now` mock.
- **ListenView for new words without videos** — `WORD_VIDEOS` lookup may return `undefined`; `ListenView` must fall back to canvas-pose rendering for any word without a video entry.
- **Progress.update called on every frame** — `useRecognition` fires 30×/s; `Progress.update` must debounce on `status === 'validated'` only (not every frame), to avoid flooding localStorage.
- **MinimalPairsView mounts camera while PracticeView may still hold the stream** — component must call `handleStopCamera()` on unmount; test that stream is stopped on nav away.
- **signs_catalog.json out of sync with sign_specifications.js** — the catalog JSON is served statically and loaded by `catalog.py` backend; any new word added to `sign_specifications.js` must also be added to `public/data/signs_catalog.json` with matching `gloss` key.

---

## File Map

**Create:**
- `src/frontend/src/engine/srs.js`
- `src/frontend/src/engine/gamification.js`
- `src/frontend/src/engine/progress.js`
- `src/frontend/src/components/XPToast.jsx`
- `src/frontend/src/components/ProgressView.jsx`
- `src/frontend/src/components/ListenView.jsx`
- `src/frontend/src/components/MinimalPairsView.jsx`
- `data/signs_catalog/words/MORE.yaml`
- `data/signs_catalog/words/I_LOVE_YOU.yaml`
- `data/signs_catalog/words/HOME.yaml`
- `data/signs_catalog/words/FAMILY.yaml`
- `data/signs_catalog/words/SCHOOL.yaml`
- `data/signs_catalog/words/FRIEND.yaml`

**Modify:**
- `src/frontend/src/data/constants.js`
- `src/frontend/src/recognition/sign_specifications.js`
- `src/frontend/src/recognition/temporal_tracker.js`
- `src/frontend/public/data/signs_catalog.json`
- `src/frontend/src/components/PracticeView.jsx`
- `src/frontend/src/components/QuizView.jsx`
- `src/frontend/src/components/Navbar.jsx`
- `src/frontend/src/App.jsx`

---

## Task 1: Vocabulary Expansion — 6 New Words

**Files:**
- Create: `data/signs_catalog/words/MORE.yaml`, `I_LOVE_YOU.yaml`, `HOME.yaml`, `FAMILY.yaml`, `SCHOOL.yaml`, `FRIEND.yaml`
- Modify: `src/frontend/src/data/constants.js`
- Modify: `src/frontend/src/recognition/sign_specifications.js`
- Modify: `src/frontend/src/recognition/temporal_tracker.js`
- Modify: `src/frontend/public/data/signs_catalog.json`

**Interfaces:**
- Produces: `SIGN_SPECIFICATIONS['MORE' | 'I_LOVE_YOU' | 'HOME' | 'FAMILY' | 'SCHOOL' | 'FRIEND']` — same shape as existing entries
- Produces: `PRACTICE_WORDS` array includes all 14 words; `WORD_HANDSHAPES` maps each new word to its dominant handshape letter

- [ ] **Step 1: Create MORE.yaml**

```yaml
gloss: MORE
type: word_dynamic
theme: basic
dominant_hand: two_hands_symmetric
handshape:
  description: "Les deux mains forment un O plat (flat-O) — tous les bouts des doigts touchent le pouce."
  fingers_state: { thumb: extended, index: folded, middle: folded, ring: folded, pinky: folded }
location: neutral_space
movement: touch_together_twice
orientation: palms_facing
non_manual_reminder: "Expression neutre ou légère insistance selon le contexte."
common_mistakes:
  - "Ouvrir les doigts au lieu de les regrouper en flat-O."
  - "Ne pas faire toucher les deux mains ensemble."
tutor_tips:
  - "Pincez les bouts de tous vos doigts sur votre pouce pour chaque main."
  - "Faites se rejoindre le bout des doigts des deux mains deux fois."
validation:
  source: "ASL-LEX 2.0 / Lifeprint (Dr. Bill Vicars)"
  verified_by: "Relecteur Linguistique ASL"
  date: "2026-11-04"
```

- [ ] **Step 2: Create I_LOVE_YOU.yaml**

```yaml
gloss: I_LOVE_YOU
type: word_static
theme: emotions
dominant_hand: one_hand
handshape:
  description: "Pouce + Index + Auriculaire tendus (signe ILY classique)."
  fingers_state: { thumb: extended, index: extended, middle: folded, ring: folded, pinky: extended }
location: neutral_space
movement: none
orientation: palm_forward
non_manual_reminder: "Sourire naturel. Maintenir la pose quelques secondes."
common_mistakes:
  - "Replier l'index (ressemble alors au signe Y / 'téléphone')."
  - "Replier l'auriculaire (ressemble alors au signe L)."
tutor_tips:
  - "Levez le pouce, l'index et l'auriculaire en même temps."
  - "Repliez bien le majeur et l'annulaire contre la paume."
validation:
  source: "ASL-LEX 2.0 / Lifeprint (Dr. Bill Vicars)"
  verified_by: "Relecteur Linguistique ASL"
  date: "2026-11-04"
```

- [ ] **Step 3: Create HOME.yaml, FAMILY.yaml, SCHOOL.yaml, FRIEND.yaml** following the same schema pattern:
  - HOME: flat-O (fingers pinched) touches cheek twice, one hand, location: cheek, movement: double_tap at cheek
  - FAMILY: both F-hands (index+thumb circle, 3 fingers out) rotate outward in circle, location: neutral_space, two_hands: symmetric, movement: circular_outward
  - SCHOOL: dominant B-flat claps on non-dominant B-palm-up twice, two_hands: asymmetric, movement: double_clap
  - FRIEND: both X-hands (hook index) cross and uncross at neutral space, two_hands: symmetric, movement: hook_cross

- [ ] **Step 4: Add `touch_together` movement detection to `TemporalTracker`**

In `temporal_tracker.js`, add method `detectTouchTogether(spec, now)`:
- Signature: `detectTouchTogether(spec: { requiredTaps: number, maxIntervalMs: number }, now: number): { detected: boolean, tapCount: number }`
- Logic: for each frame pair in `this.history`, compute inter-hand distance = `Math.hypot(h1.wrist.x - h2.wrist.x, h1.wrist.y - h2.wrist.y) / (body.scale || 0.15)`. A "tap" fires when distance drops below `0.3` then rises above `0.4`. Count taps within `spec.maxIntervalMs`. Return `detected: tapCount >= spec.requiredTaps`.

- [ ] **Step 5: Run existing tests to confirm no regression**

```bash
cd src/frontend && node tests/test_evaluate_sign.js && node tests/test_alphabet_evaluator.js
```
Expected: all pass (47 + 19 = 66 assertions).

- [ ] **Step 6: Add specs for all 6 words to `sign_specifications.js`**

Add after the last existing entry (`'FINISH'`). Each entry follows the pattern of existing entries. Key values:

| Word | id | twoHands.required | handshape.baseShape | location.targetAnchor | movement.type |
|---|---|---|---|---|---|
| MORE | MORE | true | O (flat) | neutral_space | touch_together |
| I_LOVE_YOU | I_LOVE_YOU | false | ILY | neutral_space | none |
| HOME | HOME | false | O | chin | double_tap |
| FAMILY | FAMILY | true | F | neutral_space | circular_motion |
| SCHOOL | SCHOOL | true | B | neutral_space | double_tap |
| FRIEND | FRIEND | true | X | neutral_space | double_tap_cross |

For MORE `handshape.expectedFingers`: `{ thumb:'extended', index:'folded', middle:'folded', ring:'folded', pinky:'folded' }` on both dominant and nonDominant.

For I_LOVE_YOU `handshape.expectedFingers`: `{ thumb:'extended', index:'extended', middle:'folded', ring:'folded', pinky:'extended' }`.

- [ ] **Step 7: Update `constants.js`**

```js
// WORD_HANDSHAPES — add:
'MORE': 'O', 'I_LOVE_YOU': 'Y', 'HOME': 'O', 'FAMILY': 'F', 'SCHOOL': 'B', 'FRIEND': 'X'

// PHONOLOGY_TRANSLATIONS — add:
'touch_together': 'Deux mains se rejoignent (plus)',
'circular_outward': 'Rotation circulaire vers l\'extérieur (famille)',
'double_clap': 'Double frappe mains (école)',
'hook_cross': 'Croisement des index en crochet (ami)',
'cheek': 'Joue / Côté du visage',

// DESCRIPTIONS — add entries for new words (for StudyView display)
'MORE': "Les deux mains forment un O plat et se rejoignent deux fois.",
'I_LOVE_YOU': "Pouce, index et auriculaire tendus simultanément (signe ILY).",
'HOME': "Main en O plat tapote la joue deux fois.",
'FAMILY': "Deux mains en F décrivent un cercle vers l'extérieur.",
'SCHOOL': "La main dominante plate frappe deux fois la paume de l'autre main.",
'FRIEND': "Les deux index en crochet se rejoignent et échangent leur position."
```

- [ ] **Step 8: Add 6 entries to `public/data/signs_catalog.json`**

Each entry mirrors the YAML structure. Keys: `MORE`, `I_LOVE_YOU`, `HOME`, `FAMILY`, `SCHOOL`, `FRIEND`. Use same field names as existing entries (`gloss`, `type`, `theme`, `handshape`, `location`, `movement`, `non_manual_reminder`, `common_mistakes`, `tutor_tips`, `validation`).

- [ ] **Step 9: Verify build still passes**

```bash
cd src/frontend && npm run build
```
Expected: `✓ built in <10s`, zero errors.

- [ ] **Step 10: Commit**

```bash
git add data/signs_catalog/words/ src/frontend/src/data/constants.js src/frontend/src/recognition/sign_specifications.js src/frontend/src/recognition/temporal_tracker.js src/frontend/public/data/signs_catalog.json
git commit -m "feat: expand vocabulary to 14 words (MORE, ILY, HOME, FAMILY, SCHOOL, FRIEND)"
```

---

## Task 2: Progress Engines (SRS + Gamification + Progress Store)

**Files:**
- Create: `src/frontend/src/engine/srs.js`
- Create: `src/frontend/src/engine/gamification.js`
- Create: `src/frontend/src/engine/progress.js`
- Test: `src/frontend/tests/test_engines.js`

**Interfaces:**
- Produces: `SRS.getToReview(): string[]` — sign IDs due today
- Produces: `SRS.recordResult(signId: string, score: number): void` — score in [0,1]
- Produces: `Gamification.addXP(amount: number): { total: number, level: number, newBadges: string[] }`
- Produces: `Gamification.getState(): { xp, level, streak, badges: string[] }`
- Produces: `Progress.update(signId: string, evalResult: { score: number, status: string, checks: array }): void`
- Produces: `Progress.getAll(): { [signId]: { attempts, successes, avgScore, paramScores } }`
- Produces: `Progress.getSignStats(signId: string): { attempts, successes, avgScore, paramScores }`

- [ ] **Step 1: Write failing test for SRS**

Create `src/frontend/tests/test_engines.js`:
```js
import { SRS } from '../src/engine/srs.js';

// Test SM-2 intervals
const srs = new SRS();
srs.recordResult('A', 0.9); // quality=4 → interval=1→6
srs.recordResult('A', 0.9); // quality=4 → interval=6→6*2.5=15
console.assert(srs.getStats('A').interval >= 6, 'interval should grow after good result');

// Test reset on bad result
srs.recordResult('B', 0.3); // quality=1 → reset interval=1
console.assert(srs.getStats('B').interval === 1, 'interval resets after bad result');

// Test getToReview includes overdue signs
srs.recordResult('C', 0.9);
// Force nextReview to past
srs._store.signs['C'].nextReview = Date.now() - 1000;
const due = srs.getToReview();
console.assert(due.includes('C'), 'overdue sign should be in review queue');
console.log('[SRS] All tests passed');
```

- [ ] **Step 2: Run test — expect failure (module not found)**

```bash
cd src/frontend && node --experimental-vm-modules tests/test_engines.js 2>&1 | head -5
```

- [ ] **Step 3: Implement `srs.js`**

`SRS` class with private `_store` (localStorage key `signcoach_progress_v1`), methods:
- `_load() / _save()` — read/write JSON from localStorage
- `recordResult(signId, score)` — SM-2: `quality = Math.floor(score * 5)` clamped 0–5
  - If `quality >= 3`: `repetitions++`; if `repetitions === 1` → `interval = 6`; else `interval = Math.round(interval * easiness)`; `easiness = Math.max(1.3, easiness + 0.1*(quality-3)*(quality-2) - 0.08*(quality-3)-0.02)`
  - If `quality < 3`: `repetitions = 0; interval = 1`
  - `nextReview = Date.now() + interval * 86400000`
- `getToReview()` — returns `signId[]` where `nextReview <= Date.now()`, sorted by most overdue first
- `getStats(signId)` — returns `{ interval, easiness, repetitions, nextReview, lastScore }`
- `initSign(signId)` — creates default entry `{ easiness:2.5, interval:1, repetitions:0, nextReview:Date.now(), lastScore:0 }` if not exists

Default schema under key `signcoach_progress_v1`:
```json
{ "v": 1, "signs": {}, "xp": 0, "level": 1, "streak": 0, "lastActivity": 0, "badges": [] }
```

- [ ] **Step 4: Implement `gamification.js`**

`Gamification` class, same `_store` reference:
- `addXP(amount)` — adds to `xp`, recalculates `level = 1 + Math.floor(xp / 100)`, checks badge conditions, returns `{ total, level, newBadges }`
- `updateStreak()` — if last activity was yesterday (by calendar day), `streak++`; if today already, no change; if gap > 1 day, `streak = 1`. Updates `lastActivity`.
- `checkBadges(allStats)` — checks all 8 badge conditions against current stats; adds newly earned badges to `badges[]`; returns `newBadges[]`
- `getState()` — `{ xp, level, streak, badges }`

Badge conditions (badge id → condition):
```
first_sign    → any sign successes >= 1
alphabet_master → all 26 letters avgScore >= 0.8
week_streak   → streak >= 7
receptive_pro → xp from receptive mode >= 100 (track via xpSources.receptive)
minimal_pair  → xpSources.minimalPairs >= 200
phonology_ace → any sign: all 5 paramScores >= 0.9
speed_signer  → 3 successive validations in < 3s (track via recentValidationTimes[])
full_vocab    → all 14 words successes >= 1
```

- [ ] **Step 5: Implement `progress.js`**

`Progress` class, same `_store`, debounce field `_lastUpdateTime`:
- `update(signId, evalResult)`:
  - Guard: only process if `evalResult.status === 'validated'` AND `Date.now() - _lastUpdateTime > 500` (debounce 500ms)
  - Extract `paramScores` from `evalResult.checks`: `{ handshape, location, orientation, movement, two_hands }` — each check has `{ param, value, passed }`
  - Update `store.signs[signId]`: increment `attempts`, `successes`; rolling average `avgScore`; rolling average per `paramScores`
  - Call `SRS.recordResult(signId, evalResult.score)` and `Gamification.addXP(10)` + `updateStreak()`
  - Call `Gamification.checkBadges(this.getAll())`
  - Save
- `getAll()` — returns entire `store.signs` object
- `getSignStats(signId)` — returns `store.signs[signId]` or default zeros
- `reset()` — clears `signcoach_progress_v1` from localStorage

- [ ] **Step 6: Run tests**

```bash
cd src/frontend && node --input-type=module < tests/test_engines.js
```
Expected: `[SRS] All tests passed`

- [ ] **Step 7: Commit**

```bash
git add src/frontend/src/engine/ src/frontend/tests/test_engines.js
git commit -m "feat: add SRS, gamification and progress engines (localStorage)"
```

---

## Task 3: XPToast Component

**Files:**
- Create: `src/frontend/src/components/XPToast.jsx`

**Interfaces:**
- Consumes: `xpEvent: { amount: number, source: string } | null`
- Produces: floating toast UI, auto-dismisses after 2000ms

- [ ] **Step 1: Create `XPToast.jsx`**

Props: `{ xpEvent }` where `xpEvent = { amount: number, source: string } | null`.

Behavior:
- Uses `useEffect` on `xpEvent`: when non-null, sets `visible=true`, starts 2s timer to set `visible=false`
- Renders a fixed-position div (bottom: 24px, right: 24px, z-index: 9999) with glassmorphism style (matches existing `--glass-bg`, `--accent` CSS vars)
- Content: `+{amount} XP` in accent color, source label below in muted color
- CSS transition: `opacity + translateY`, entering from `opacity:0, translateY:20px` to visible

- [ ] **Step 2: Verify visually by importing in App.jsx temporarily**

Pass a static `xpEvent={{ amount: 10, source: 'Practice' }}` and confirm it renders and auto-hides.

- [ ] **Step 3: Commit**

```bash
git add src/frontend/src/components/XPToast.jsx
git commit -m "feat: add XPToast floating notification component"
```

---

## Task 4: ProgressView (Dashboard)

**Files:**
- Create: `src/frontend/src/components/ProgressView.jsx`

**Interfaces:**
- Consumes: `Progress.getAll()`, `Gamification.getState()`, `SRS.getToReview()`
- Produces: full-page dashboard JSX

- [ ] **Step 1: Create `ProgressView.jsx` with 4 sections**

**Section A — Header Stats:**
Display: XP total, Level `Math.floor(xp/100)`, progress bar `(xp % 100)/100 * 100%`, current streak (days), badges count.

**Section B — SRS Queue:**
Call `SRS.getToReview()`. If empty: "Aucune révision pour aujourd'hui — revenez demain!" else list each sign ID as a pill button. On click: call `onSelectPracticeSign(signId)` prop to navigate to PracticeView.

**Section C — Mastery Grid:**
Render all 14 words + 26 letters (40 total) in a CSS grid (8 cols on desktop, 5 on mobile). Each cell: sign label + colored background based on `avgScore` from `Progress.getSignStats(id)`:
- No data: `var(--glass-bg)` (gray)
- avgScore < 0.5: `rgba(255, 77, 109, 0.3)` (red)
- avgScore < 0.8: `rgba(255, 180, 0, 0.3)` (yellow)
- avgScore >= 0.8: `rgba(16, 229, 153, 0.3)` (green)

On click: navigate to PracticeView for that sign.

**Section D — Phonological Radar:**
5-axis SVG radar (pentagon shape). Axes: handshape, location, orientation, movement, two_hands. Compute average score for each axis across all signs that have been practiced (from `paramScores` in progress store). 

Radar SVG implementation:
- Canvas: 200×200 viewBox, center (100,100), radius 80
- 5 axes at angles: `[270, 342, 54, 126, 198]` degrees (top → clockwise)
- For each axis: draw line from center to max point; draw filled polygon for user data; label at tip
- Colors: grid lines `rgba(255,255,255,0.1)`, data polygon `rgba(0,240,255,0.3)` fill + `#00f0ff` stroke

**Section E — Badges Grid:**
Display 8 badge cards (3×3 grid). Each shows icon (use Lucide icons: `Award`, `Star`, `Flame`, `Headphones`, `GitMerge`, `Target`, `Zap`, `BookOpen`), badge name, locked/unlocked state.

- [ ] **Step 2: Verify renders at 375px with mock data**

Add `ProgressView` to `App.jsx` temporarily with `currentMode === 'progress'` and confirm no layout overflow on mobile viewport (Chrome DevTools).

- [ ] **Step 3: Commit**

```bash
git add src/frontend/src/components/ProgressView.jsx
git commit -m "feat: add ProgressView dashboard (SRS queue, mastery grid, phonological radar, badges)"
```

---

## Task 5: Wire PracticeView → Progress Engine

**Files:**
- Modify: `src/frontend/src/components/PracticeView.jsx`

**Interfaces:**
- Consumes: `Progress.update(signId, evalResult)`, `Gamification.addXP()`
- Consumes: `XPToast` component
- Produces: `xpEvent` state passed to `<XPToast>`

- [ ] **Step 1: Import engines and XPToast in PracticeView**

```js
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
import XPToast from './XPToast.jsx';
```

- [ ] **Step 2: Add `xpEvent` state**

```js
const [xpEvent, setXPEvent] = useState(null);
```

- [ ] **Step 3: Find where `evalStatus === 'validated'` triggers in PracticeView**

In the RAF loop result handling (via `useRecognition`), there is a `evalStatus` state. Add a `useEffect` on `evalStatus`:

```js
useEffect(() => {
  if (evalStatus === 'validated') {
    // Build evalResult object for Progress
    const evalResult = {
      status: 'validated',
      score: matchPercent / 100,
      checks: evaluationChecks,
    };
    Progress.update(targetSign, evalResult);
    const { newBadges } = Gamification.addXP(10);
    setXPEvent({ amount: 10, source: targetSign });
    setTimeout(() => setXPEvent(null), 2200);
  }
}, [evalStatus]);
```

Note: `Progress.update` has internal 500ms debounce — no extra guard needed here.

- [ ] **Step 4: Render `<XPToast xpEvent={xpEvent} />` inside PracticeView return**

Place just before the closing `</div>` of the main container.

- [ ] **Step 5: Verify no regression in existing behavior**

```bash
cd src/frontend && npm run dev
```
Open localhost:5173 → Practice → sign 'A' → confirm XP toast appears on validation and doesn't fire on every frame.

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/components/PracticeView.jsx
git commit -m "feat: plug PracticeView into Progress engine and XP toast"
```

---

## Task 6: Update QuizView with SRS

**Files:**
- Modify: `src/frontend/src/components/QuizView.jsx`

**Interfaces:**
- Consumes: `SRS.getToReview()`, `Progress.update()`, `Gamification.addXP()`

- [ ] **Step 1: Import engines in QuizView**

```js
import { SRS } from '../engine/srs.js';
import { Progress } from '../engine/progress.js';
import { Gamification } from '../engine/gamification.js';
```

- [ ] **Step 2: Replace random sign selection with SRS-driven selection**

Existing behavior: random from `STATIC_ALPHABET`. New behavior:
1. Call `dueList = SRS.getToReview()`. If `dueList.length === 0`, fall back to full alphabet + word list (random pick).
2. Pop first element from `dueList` as current question sign.
3. After correct answer: `SRS.recordResult(signId, 1.0)`, `Gamification.addXP(5)`.
4. After wrong answer: `SRS.recordResult(signId, 0.2)`.
5. After each result: call `Progress.update(signId, { status: correct ? 'validated' : 'searching', score: correct ? 1.0 : 0.2, checks: [] })`.

- [ ] **Step 3: Add a "SRS Due" badge to the quiz header**

Show `{dueList.length} à réviser` in a badge next to the quiz title when `dueList.length > 0`.

- [ ] **Step 4: Verify quiz still functions**

```bash
cd src/frontend && npm run dev
```
Navigate to Quiz → confirm questions appear, answers register, XP accumulates.

- [ ] **Step 5: Commit**

```bash
git add src/frontend/src/components/QuizView.jsx
git commit -m "feat: update QuizView to use SRS-driven question selection"
```

---

## Task 7: ListenView — Receptive Training

**Files:**
- Create: `src/frontend/src/components/ListenView.jsx`

**Interfaces:**
- Consumes: `WORD_VIDEOS`, `STATIC_ALPHABET`, `PRACTICE_WORDS`, canonical poses from `fetch('./models/canonical_hands.json')`
- Consumes: `SRS.getToReview()`, `Progress.update()`, `Gamification.addXP()`
- Produces: receptive training UI (no camera required)

- [ ] **Step 1: Create `ListenView.jsx` skeleton**

State: `{ currentSign, choices: string[4], revealed: boolean, isCorrect: boolean|null, canonicalPoses: {}, mode: 'words'|'alphabet' }`

On mount: load `canonical_hands.json` → `setCanonicalPoses`. Pick first question via `pickQuestion()`.

- [ ] **Step 2: `pickQuestion()` logic**

1. `dueList = SRS.getToReview()`
2. If `dueList.length > 0`: `currentSign = dueList[0]`; else random from `PRACTICE_WORDS` or `STATIC_ALPHABET` depending on `mode`
3. Generate 3 distractors: random picks from same pool, ensuring no duplicate with `currentSign`
4. Shuffle `[currentSign, ...distractors]` → `choices`

- [ ] **Step 3: Display panel**

**For words with video** (lookup `WORD_VIDEOS[currentSign]`):
```jsx
<video src={WORD_VIDEOS[currentSign]} autoPlay loop muted playsInline
  style={{ maxHeight: 300, borderRadius: 12 }} />
```
If `WORD_VIDEOS[currentSign]` is undefined: render canvas-pose fallback (Step 4).

**For alphabet / fallback**: render `<canvas ref={poseCanvasRef} width={200} height={200} />` and call `drawHandPose(canvas, canonicalPoses[currentSign])` via `useEffect` — reuse the `drawHandPose` function already defined in `QuizView.jsx` (copy the function locally).

- [ ] **Step 4: Answer buttons**

Render 4 buttons in a 2×2 grid. Each: sign label text. On click:
- Set `revealed = true`
- `isCorrect = clicked === currentSign`
- If correct: green border + "✓ Correct !" — `SRS.recordResult(currentSign, 1.0)`, `Gamification.addXP(5)`, `Progress.update(currentSign, { status:'validated', score:1.0, checks:[] })`
- If wrong: red border on clicked, green on correct — `SRS.recordResult(currentSign, 0.2)`
- After 1500ms: auto-advance to `pickQuestion()`

- [ ] **Step 5: Add mode toggle (Alphabet / Mots)**

Two tab buttons at top. Switch `mode`, call `pickQuestion()` immediately.

- [ ] **Step 6: Verify renders without camera**

```bash
cd src/frontend && npm run dev
```
Open ListenView → verify video plays for HELLO, canvas renders for letter A, 4 choices appear, correct answer highlighted green.

- [ ] **Step 7: Commit**

```bash
git add src/frontend/src/components/ListenView.jsx
git commit -m "feat: add ListenView receptive training mode (video + canvas fallback)"
```

---

## Task 8: MinimalPairsView

**Files:**
- Create: `src/frontend/src/components/MinimalPairsView.jsx`

**Interfaces:**
- Consumes: `useCamera` hook, `evaluateAlphabetSign`, `evaluateSign`, `SIGN_SPECIFICATIONS`
- Consumes: `Gamification.addXP()`
- Produces: minimal pairs training UI with live camera

**Minimal pairs table (13 pairs):**
```js
export const MINIMAL_PAIRS = [
  { pair: ['A','S'],           param: 'handshape',    hint: 'Position du pouce' },
  { pair: ['B','4'],           param: 'handshape',    hint: 'Pouce replié vs tendu' },
  { pair: ['C','O'],           param: 'handshape',    hint: 'Degré de courbure' },
  { pair: ['M','N'],           param: 'handshape',    hint: '3 vs 2 doigts sur le pouce' },
  { pair: ['U','V'],           param: 'handshape',    hint: 'Doigts serrés vs écartés' },
  { pair: ['R','U'],           param: 'handshape',    hint: 'Croisement de l\'index' },
  { pair: ['K','P'],           param: 'orientation',  hint: 'Main vers le haut vs vers le bas' },
  { pair: ['G','H'],           param: 'handshape',    hint: 'Index seul vs index+majeur' },
  { pair: ['HELLO','THANK_YOU'], param: 'location',   hint: 'Tempe vs menton/lèvres' },
  { pair: ['WATER','PLEASE'],  param: 'location',     hint: 'Menton vs sternum' },
  { pair: ['SORRY','PLEASE'],  param: 'movement',     hint: 'Cercle vs frottement' },
  { pair: ['MORE','SCHOOL'],   param: 'two_hands',    hint: 'Mains jointes vs frappe' },
  { pair: ['HELP','YES'],      param: 'handshape',    hint: 'Poing A avec soutien vs poing seul' },
];
```

- [ ] **Step 1: Create component with pair selection**

State: `{ pairIndex: 0, activeSide: 0|1, cameraActive: boolean, score: { correct: 0, total: 0 }, lastResult: null }`

Render a card showing both signs side by side:
- Left: sign name + parameter badge (e.g. "LOCATION diffère" in accent color)
- Right: sign name
- Below: camera feed area + "Pratiquer [sign]" button

- [ ] **Step 2: Integrate camera via useCamera hook**

Use `useCamera` hook (same params as PracticeView but no ghostHand, no Three.js):
```js
const { isCameraActive, handleStartCamera, handleStopCamera } = useCamera({
  videoRef, canvasRef: { current: null }, stateRef,
  targetSignRef, onCameraReady: startEval,
  setEngineStatus: () => {}, setSystemFeedback: () => {}
});
```
On unmount: call `handleStopCamera()`.

- [ ] **Step 3: Evaluation loop**

Simple RAF loop (not via useRecognition — inline in component):
- Call `handLandmarker.detectForVideo(video, now)`
- If `activeSide` is alphabet: call `evaluateAlphabetSign({ landmarks, targetLetter: pair[activeSide] })`
- Else: call `evaluateSign({ hands, body }, pair[activeSide], motionSummary)`
- If `result.status === 'validated'`: update score, show success feedback, switch to other sign (`activeSide ^= 1`), after 2s advance to next pair
- Display live `matchPercent` as a progress bar under the camera feed

- [ ] **Step 4: Score tracking**

After completing both signs in a pair: `Gamification.addXP(20)`. After 5 pairs: show summary modal with score + "Continuer".

- [ ] **Step 5: Verify on a simple pair (A/S)**

```bash
cd src/frontend && npm run dev
```
Navigate to Paires → select A/S pair → sign A with camera → confirm validation → switch to S → confirm both pass → XP toast appears.

- [ ] **Step 6: Commit**

```bash
git add src/frontend/src/components/MinimalPairsView.jsx
git commit -m "feat: add MinimalPairsView with 13 pairs and live camera evaluation"
```

---

## Task 9: Navbar + App Wiring

**Files:**
- Modify: `src/frontend/src/components/Navbar.jsx`
- Modify: `src/frontend/src/App.jsx`

**Interfaces:**
- Consumes: `ListenView`, `MinimalPairsView`, `ProgressView` components
- Produces: 6 primary tabs + "⋮" overflow menu with Collecteur + Canvas

- [ ] **Step 1: Update Navbar.jsx**

New `tabs` array (primary — always visible):
```js
const tabs = [
  { id: 'practice',  label: 'Pratiquer', icon: Camera },
  { id: 'study',     label: 'Voir (3D)', icon: Eye },
  { id: 'listen',    label: 'Écouter',   icon: Headphones },
  { id: 'pairs',     label: 'Paires',    icon: GitMerge },
  { id: 'quiz',      label: 'Quiz',      icon: Award },
  { id: 'progress',  label: 'Progrès',   icon: TrendingUp },
];
const overflowTabs = [
  { id: 'collector', label: 'Collecteur', icon: Database },
  { id: 'canvas',    label: 'Canvas',     icon: LayoutGrid },
];
```

Add state `showOverflow: boolean` for the ⋮ dropdown. Import `Headphones`, `GitMerge`, `TrendingUp` from `lucide-react`.

Overflow dropdown: absolute-positioned div below the ⋮ button, `zIndex: 200`, same glass style as the header.

- [ ] **Step 2: Update App.jsx**

Add imports:
```js
import ListenView from './components/ListenView.jsx';
import MinimalPairsView from './components/MinimalPairsView.jsx';
import ProgressView from './components/ProgressView.jsx';
```

Add render cases:
```jsx
{currentMode === 'listen' && <ListenView onSelectPracticeSign={handleSelectPracticeSign} />}
{currentMode === 'pairs' && <MinimalPairsView onSelectPracticeSign={handleSelectPracticeSign} />}
{currentMode === 'progress' && <ProgressView onSelectPracticeSign={handleSelectPracticeSign} />}
```

- [ ] **Step 3: Final build verification**

```bash
cd src/frontend && npm run build
```
Expected: zero errors, all chunks < 600KB gzip.

- [ ] **Step 4: Run all existing tests**

```bash
cd src/frontend && node tests/test_evaluate_sign.js && node tests/test_alphabet_evaluator.js && node tests/test_phase4_evaluation.js
```
Expected: 47 + 19 + 6 = 72 assertions pass.

- [ ] **Step 5: Final commit**

```bash
git add src/frontend/src/components/Navbar.jsx src/frontend/src/App.jsx
git commit -m "feat: wire Navbar and App with Listen, Pairs, Progress views — pedagogical overhaul complete"
```
