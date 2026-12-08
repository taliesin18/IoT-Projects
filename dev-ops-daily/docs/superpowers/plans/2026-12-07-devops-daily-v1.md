# DevOps Daily v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline Android study app (Capacitor) with daily questions, a 17-topic roadmap with lessons, spaced-repetition practice, a notebook with Markdown export, and verified content for topics 1–8.

**Architecture:** Plain ES-module web app in `www/` (no bundler), wrapped by Capacitor 8 for Android. Pure logic lives in small `www/lib/*.js` modules tested with `node --test`; `www/app.js` renders the five tabs. Content is JSON in `www/content/`, checked by `tools/validate-content.mjs` and produced by author → fact-checker → interview-reviewer subagents.

**Tech Stack:** HTML/CSS/ES modules, Impeccable design skill (pbakaus/impeccable) for UI work, Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`, `@capacitor/share`, `@capacitor/filesystem`), Node 22 `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-07-devops-daily-design.md`

## Global Constraints

- Project root: `C:\work\local\IoT-Projects\dev-ops-daily` (sandbox path `$HOME/mnt/dev-ops-daily`).
- App id `com.taliesin.devopsdaily`, app name `DevOps Daily`, Capacitor `webDir` = `www`.
- Android: minSdk 24, target/compile SDK 36, Gradle 8.14, Java 21.
- Works fully offline after install; no network calls at runtime; links open in the system browser.
- Colours: sky `#4fb3e8`, ink `#10223a`, accent orange `#ff7a1a`, night `#0b1726`.
- Tabs, in order: Today · Roadmap · Practice · Notebook · Library.
- Tier ids `foundations | core | advanced | professional`; question `type` `mcq | scenario`; `level` `junior | mid | senior`.
- Leitner intervals 1, 3, 7, 14, 30 days; a miss returns tomorrow.
- Cloud content is AWS-first, naming the Azure equivalent.
- Every subtopic and question has a source URL; every shipped subtopic has `verified: {by, date}`; topic files with `"status": "draft"` are excluded from the app.
- Ponytail rules (in `AGENTS.md`) apply to all code: no dependency, file or abstraction that the ladder rules out.

**Plan-level calls (deviations from spec, Ponytail-driven):**
- No Vite: Capacitor serves `www/` directly, so a bundler adds nothing. Dev preview: `npx http-server www` or `python -m http.server -d www`.
- Fonts: Android's system font (Roboto) via `system-ui` instead of bundling Outfit/Inter — the sandbox can't download font files, and system fonts are offline by definition. Can be revisited.
- Built in Claude Code on the user's Windows machine (see `docs/HANDOFF.md`), so `npm install`, Gradle and the APK build run locally.

## Review Focus

1. **Cleared or corrupt saved data** (WebView storage wiped, invalid JSON, older shape) → app starts with defaults and never crashes. Test in Task 2 (`loadState`).
2. **Day boundaries** — streak across local midnight, skipped days, device clock moved backwards → streak resets to 1 or holds, never negative or doubled. Test in Task 2.
3. **Broken or draft content file** — one malformed or draft topic → it is excluded and the rest load; the validator names the file and field. Tests in Tasks 1 and 4.
4. **Hostile or odd note text** (`<script>`, Markdown characters, 10k-character note) → rendered as text, exported intact. Test in Task 3; UI uses `textContent` (Task 5).
5. **Importing a bad backup** (wrong file, truncated JSON, missing `version`) → rejected with a message, current data untouched. Test in Task 3 (`parseBackup`).

---

### Task 1: Project skeleton, agent rules and content validator

**Files:**
- Create: `package.json`, `capacitor.config.json`, `.gitignore`, `README.md`, `AGENTS.md`, `CLAUDE.md`
- Create: `.claude/agents/content-author.md`, `.claude/agents/fact-checker.md`, `.claude/agents/interview-reviewer.md`, `.claude/agents/code-reviewer.md`
- Create: `tools/validate-content.mjs`, `www/content/index.json`
- Test: `test/validate-content.test.mjs`, fixtures in `test/fixtures/`

**Interfaces:**
- Produces: `validateTopic(topic: object, fileName: string) -> string[]` (list of human-readable errors, empty if valid); CLI `node tools/validate-content.mjs` exits 1 if any non-draft file has errors, prints draft errors as warnings.
- Produces: `www/content/index.json` = `{"topics": ["01-linux.json", …]}` (order = roadmap order).

- [ ] **Step 1:** `git init`; write `package.json` scripts: `"test": "node --test"`, `"validate": "node tools/validate-content.mjs"`, `"android:sync": "npx cap sync android"`, `"android:build": "npx cap sync android && cd android && gradlew.bat assembleDebug"`; dependencies `@capacitor/core`, `@capacitor/android`, `@capacitor/share`, `@capacitor/filesystem` at `^8`, devDependency `@capacitor/cli` `^8`. `.gitignore`: `node_modules/`, `android/app/build/`, `android/build/`, `.gradle/`, `*.apk` outside `releases/`.
- [ ] **Step 2:** Write `AGENTS.md`: project summary; commands; the Ponytail ladder and never-skip list verbatim from the spec; content rules (primary sources first, AWS-first, `verified` stamp, drafts); the four agent roles with when to dispatch each and the rule that the fact-checker is a fresh subagent given only the draft JSON + source URLs. `CLAUDE.md` = one line: `See AGENTS.md.` Each `.claude/agents/*.md` holds that agent's prompt (frontmatter `name`, `description`; body: inputs, steps, output format). Fact-checker output: per claim `{claim, sourceUrl, status: supported|unsupported|unclear, note}` and a final `PASS|FAIL`.
- [ ] **Step 3: Write failing tests** in `test/validate-content.test.mjs`:
  - valid fixture → `[]`
  - question without `source.url` → error containing `k8s-ts-01` and `source`
  - mcq with `answer` outside `options` → error containing `answer`
  - scenario without `modelAnswer` → error
  - subtopic without `verified` → error containing `verified`
  - duplicate question id within a topic → error containing `duplicate`
  - unknown `tier` or `level` → error
- [ ] **Step 4:** Run `node --test test/validate-content.test.mjs` → FAIL (module missing).
- [ ] **Step 5:** Implement `validateTopic` and the CLI (reads `www/content/index.json`, validates each listed file, treats `status: "draft"` errors as warnings).
- [ ] **Step 6:** Run `npm test` → all pass.
- [ ] **Step 7:** Commit `chore: skeleton, agent rules, content validator`.

### Task 2: Core logic — dates, streak, XP, spaced repetition, daily pick, saved state

**Files:**
- Create: `www/lib/dates.js`, `www/lib/progress.js`, `www/lib/srs.js`, `www/lib/daily.js`
- Test: `test/progress.test.mjs`, `test/srs.test.mjs`, `test/daily.test.mjs`

**Interfaces:**
- Produces (`dates.js`): `localDay(date = new Date()) -> "YYYY-MM-DD"`, `daysBetween(a, b) -> number` (local calendar days), `addDays(day, n) -> "YYYY-MM-DD"`.
- Produces (`progress.js`): `defaultState() -> State`; `loadState(raw: string|null) -> State`; `serializeState(state) -> string`; `recordActivity(state, today) -> State` (streak); `addXp(state, n) -> State`; `levelFor(xp) -> {name, pct, next}`; `STORAGE_KEY = "devops-daily-v1"`.
  `State = {version: 1, xp, streak, lastDay, daily: {[day]: 0|1}, learned: {[subtopicId]: day}, cards: {[questionId]: {box, due}}, notes: {[subtopicId]: {text, updated}}, missed: {[questionId]: day}}`.
  Levels (xp floor → name): 0 Intern, 150 Junior, 500 Associate, 1100 Mid-level, 2000 Senior, 3500 Staff, 5500 Principal.
- Produces (`srs.js`): `review(card|undefined, correct: boolean, today) -> {box, due}`; `dueIds(cards, today, ids) -> string[]`; `nextId(cards, today, ids, rand = Math.random) -> string|null` (due first, else unseen, else null).
- Produces (`daily.js`): `dailyIndex(day, count) -> number` (stable per day, cycles through all before repeating).
- XP values: daily correct 30 / wrong 10; practice correct 10 / wrong 2; learned subtopic 50.

- [ ] **Step 1: Write failing tests:**
  - `loadState(null)`, `loadState("{bad")`, `loadState('{"xp":"x"}')` → equal to `defaultState()`; `loadState` of an older state missing `notes` → keeps `xp`, adds empty `notes`.
  - `recordActivity`: lastDay null → streak 1; yesterday → +1; same day → unchanged; 3 days ago → 1; lastDay in the future (clock moved back) → streak unchanged, lastDay unchanged.
  - `daysBetween("2026-12-31","2027-01-01") === 1`; `addDays("2026-02-28",1) === "2026-03-01"`.
  - `levelFor(0).name === "Intern"`, `levelFor(150).name === "Junior"`, `levelFor(5600).pct === 100`.
  - `review(undefined, true, d)` → `{box:1, due: addDays(d,1)}`; box 1 correct → box 2 due +3; box 5 correct → stays 5 due +30; any wrong → box 1 due +1.
  - `nextId` returns a due id before any unseen id; returns null when all seen and none due.
  - `dailyIndex` same day → same index; 30 consecutive days with count 30 → 30 distinct indexes.
- [ ] **Step 2:** Run `npm test` → FAIL.
- [ ] **Step 3:** Implement the four modules (pure functions, no DOM, no storage access; `dailyIndex` = `daysBetween("2026-01-01", day)` mod `count`, made non-negative).
- [ ] **Step 4:** Run `npm test` → PASS.
- [ ] **Step 5:** Commit `feat: progress, streak, srs and daily logic`.

### Task 3: Notebook and backup

**Files:**
- Create: `www/lib/notebook.js`
- Test: `test/notebook.test.mjs`

**Interfaces:**
- Consumes: `State` (Task 2); topic objects (Task 4 shape, from the spec).
- Produces: `setNote(state, subtopicId, text, now) -> State` (empty text deletes the note); `markMissed(state, questionId, day) -> State`; `notebookEntries(state, topics, query = "") -> Array<{topicId, topicTitle, kind: "note"|"missed", subtopicTitle, text, day, question?}>` sorted newest first, filtered case-insensitively on title + text; `toMarkdown(entries, generatedDay) -> string`; `makeBackup(state) -> string` (`{"app":"devops-daily","version":1,"state":…}`); `parseBackup(text) -> {ok: true, state} | {ok: false, error: string}`.

- [ ] **Step 1: Write failing tests:**
  - note with `<script>alert(1)</script>` and `**bold**` → `toMarkdown` contains both strings unchanged (export is raw text; escaping is the UI's job).
  - a 10 000-character note survives `setNote` → `toMarkdown` intact.
  - `toMarkdown` groups by topic: `# DevOps Daily notebook`, then `## <topic title>`, then `### <subtopic title>` per entry; missed questions include prompt, correct answer and source URL.
  - query `"oom"` returns only entries whose title or text contains it.
  - `parseBackup("not json")`, `parseBackup('{"app":"other"}')`, `parseBackup('{"app":"devops-daily"}')` (no version) → `ok: false` with a message; round-trip `parseBackup(makeBackup(s))` → `ok: true`, deep-equals `s`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: notebook entries, markdown export, backup`.

### Task 4: Content loader and first sample topic

**Files:**
- Create: `www/lib/content.js`, `www/content/01-linux.json` (one subtopic, verified, as the format exemplar), `www/content/library.json`
- Test: `test/content.test.mjs`

**Interfaces:**
- Consumes: `validateTopic` (Task 1) — tests only.
- Produces: `loadContent(fetchJson: (path) => Promise<any>) -> Promise<{topics: Topic[], questions: Map<id, {q, topic, subtopic}>, errors: string[]}>` — reads `content/index.json`, skips files that fail to load or have `status: "draft"`, records an error string per skipped file; `allQuestionIds(content) -> string[]`.
- Produces: `library.json` = `{"resources": [{id, kind, title, desc, url, topics: [topicId]}], "trends": [{title, text, topicId}]}` — ported from the prototype's `LIB` and `TR` arrays (prototype at `docs/prototype/index.html`).

- [ ] **Step 1: Write failing tests:** with a fake `fetchJson`: one good file, one draft, one that rejects → `topics.length === 1`, `errors.length === 2`, each error names its file; question map contains the good file's question ids.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; write the sample Linux subtopic through the content pipeline in Task 7's steps (author → fact-check) so the exemplar is genuinely verified. **Step 4:** `npm test` and `npm run validate` → PASS.
- [ ] **Step 5:** Commit `feat: content loader, library data, linux exemplar`.

### Task 5: App UI — five tabs, lesson screen, practice, notebook

**Files:**
- Create: `www/index.html`, `www/styles.css`, `www/app.js`

**Interfaces:**
- Consumes: everything in `www/lib/` (Tasks 2–4).
- Produces: `#today`, `#roadmap`, `#practice`, `#notebook`, `#library` hash routes, and `#lesson-<subtopicId>`; state persisted to `localStorage[STORAGE_KEY]` via `serializeState` on every change (wrapped in try/catch).

Behaviour (port layout and look from the prototype; spec "App structure" section is the source of truth):
- Header: streak, XP, level bar. Bottom tab bar ≥ 56 px tall, safe-area padding.
- Today: daily question (`dailyIndex` over all loaded question ids), tier progress strip, next unlearned subtopic, due count.
- Roadmap: topics grouped by tier; subtopics show learned tick; tap → lesson screen (body, key points, sources, notes textarea with autosave on input debounced 500 ms, "Practice this subtopic", "Mark learned" +50 XP once).
- Practice: topic filter chips; mcq → tap option, show right/wrong + explanation + source; scenario → Reveal button, model answer, then "Got it" / "Missed it". Wrong/missed → `markMissed`. Memory boxes summary.
- Notebook: search box, entries grouped by topic, Export button (Task 6).
- Library: resources (searchable) and trends.
- All content and user text rendered with `textContent` or an `esc()` helper; external links `target="_blank" rel="noopener"`.
- If `loadContent` returns errors, show a small dismissible banner listing skipped files.

- [ ] **Step 0 (Impeccable):** Run `/impeccable init` (or `teach-impeccable` in older versions) and answer it from the spec's "Look" section and audience (one learner, phone-first, offline, studying 10–20 min a day). Then `/impeccable shape` the five tabs and the lesson screen before writing code. Keep the spec's colours.
- [ ] **Step 1:** Build the UI.
- [ ] **Step 2: Verify in a browser:** `python3 -m http.server -d www 8080`, open `http://localhost:8080` at 360 px and 900 px widths. Checklist: daily question answers once per day; lesson note survives reload; wrong practice answer appears in Notebook; a note containing `<b>x</b>` shows the literal tags; clearing localStorage and reloading shows a fresh app with no errors in the console.
- [ ] **Step 2b (Impeccable):** Run `/impeccable audit` on each tab at 360 px, fix every accessibility and contrast finding, then `/impeccable polish`. Ponytail still applies: polish must not add dependencies.
- [ ] **Step 3:** Run `npm test` → PASS (no regressions).
- [ ] **Step 4:** Commit `feat: app UI with five tabs, lessons, practice, notebook`.

### Task 6: Export and backup on Android

**Files:**
- Create: `www/lib/share.js`
- Modify: `www/app.js` (Notebook export button; Library → "Backup & restore" section)

**Interfaces:**
- Consumes: `toMarkdown`, `makeBackup`, `parseBackup` (Task 3).
- Produces: `shareText(fileName, text) -> Promise<"shared"|"copied">` — on native (`Capacitor.isNativePlatform()`), write to `Directory.Cache` with `@capacitor/filesystem` and open the share sheet with `@capacitor/share`; in a browser, copy to clipboard and return `"copied"`.

- [ ] **Step 1:** Implement `shareText`; wire Export notebook (`devops-notebook-YYYY-MM-DD.md`) and Back up progress (`devops-backup-YYYY-MM-DD.json`); Restore uses `<input type="file" accept=".json,application/json">` → `parseBackup` → on `ok:false` show the error and leave state untouched; on success replace state and re-render.
- [ ] **Step 2: Verify in a browser:** Export copies Markdown; Restore with a text file shows the error and keeps progress; Restore with a real backup restores XP and notes.
- [ ] **Step 3:** Commit `feat: notebook export and backup via share sheet`.

### Task 7: Verified content for topics 1–8 (repeat per topic)

**Files (per topic):** `www/content/0N-<slug>.json` for 01-linux, 02-networking, 03-scripting, 04-git, 05-cicd, 06-containers, 07-kubernetes, 08-aws; append to `www/content/index.json`. Topics 9–17 get draft stubs (`status: "draft"`, titles and subtopic titles only) so the Roadmap shows what's coming.

**Interfaces:**
- Consumes: the JSON format (spec "Content format"), agent prompts (Task 1).

For each topic:
- [ ] **Step 1:** Dispatch **content-author** with the topic's subtopic list (spec "Curriculum"): per subtopic a 150–300-word lesson, 3–6 key points, ≥ 1 primary source, ≥ 3 questions (≥ 1 scenario; mix of junior/mid/senior), each with explanation and source. Writes the file with `"status": "draft"`.
- [ ] **Step 2:** Dispatch a fresh **fact-checker** with only the draft file and its URLs. It fetches each source and checks every claim. FAIL items go back to the author once; anything still unsupported is removed.
- [ ] **Step 3:** Dispatch **interview-reviewer**: realism, level labels, distractor quality; apply fixes (re-check any changed claim with the fact-checker).
- [ ] **Step 4:** Stamp `verified: {by: "fact-checker", date}` per subtopic, remove `status`, run `npm run validate` and `npm test` → PASS.
- [ ] **Step 5:** Commit `content: <topic> verified`.

### Task 8: Android build and APK

**Files:**
- Create (generated on Windows): `android/`; Modify: `android/variables.gradle` (minSdk 24, compile/target 36); Create: `releases/` (gitignored except README)

- [ ] **Step 1:** User runs on Windows in `dev-ops-daily`: `npm install`, then `npx cap add android`.
- [ ] **Step 2:** Set `android/variables.gradle` values; add app icon (simple vector: the prototype's two-curve logo in sky/orange) via Android Studio → New → Image Asset.
- [ ] **Step 3:** `npm run android:build` (or Android Studio, Gradle JDK = Java 21 → Build APK). Expected: `android/app/build/outputs/apk/debug/app-debug.apk`.
- [ ] **Step 4: Verify on phone:** install APK; airplane mode on; app opens, Today shows a question, a lesson note persists after force-stop and reopen, Export opens the share sheet.
- [ ] **Step 5:** README: build and update steps (`git pull`/edit content → `npm run validate` → `npm run android:build` → reinstall). Commit `build: android project and release notes`.

---

## Self-review notes

- Spec coverage: tabs (T5), curriculum + tiers (T7, T4), content format + grounding + agents (T1, T7), storage + backup (T2, T3, T6), look (T5), tests (T1–T4), build (T8), release scope with drafts (T1, T4, T7). Trends moved into Library (T4/T5) as the spec says.
- Fonts and Vite are deliberate deviations, listed under Plan-level calls.
