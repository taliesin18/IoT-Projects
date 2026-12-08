# DevOps Daily: agent rules

A free, offline Android study app for one learner (an IT professional becoming a DevOps engineer). Daily questions, a 17-topic roadmap with lessons, spaced-repetition practice, a notebook with Markdown export. Plain ES modules in `www/` wrapped by Capacitor 8. No bundler.

Design: `docs/superpowers/specs/2026-12-07-devops-daily-design.md`. Plan: `docs/superpowers/plans/2026-12-07-devops-daily-v1.md`. Handoff and decided choices: `docs/HANDOFF.md`.

## Commands

| Command | What it does |
|---|---|
| `npm test` | `node --test` over `test/` |
| `npm run validate` | Validate `www/content/*.json` (fails on non-draft errors, warns on drafts) |
| `npm run android:sync` | `npx cap sync android` |
| `npm run android:build` | Sync, then `gradlew.bat assembleDebug` |
| `python -m http.server -d www 8080` | Browser preview |

## Ponytail rules (apply to all code)

Before writing code, climb the ladder and stop at the first rung that works:

1. Does this need to exist at all?
2. Is it already in the codebase?
3. Does the standard library do it?
4. Is there a native platform feature (browser, Android, Capacitor core)?
5. Is there an already-installed dependency that does it?
6. Can it be one line?
7. Only then write the minimum that works, plus one small test if it has logic.

Never skip, whatever the ladder says: validation at trust boundaries (saved data, imported backups, content files), handling that prevents data loss, security (render user and content text with `textContent` or `esc()`), accessibility.

Every change report ends with what was skipped or not checked.

## Content rules

- Primary sources first: official docs and vendor whitepapers (AWS, CNCF, Google SRE, DORA, NIST, OpenSSF). A reputable secondary source only when no primary exists.
- Every subtopic and every question has a source URL.
- Cloud content is AWS-first and names the Azure equivalent where useful.
- A shipped subtopic carries `verified: {by, date}`, stamped only after a fact-check PASS.
- A topic file with `"status": "draft"` is excluded from the app by the loader. The validator still checks it but reports warnings, not failures.
- Content is JSON in `www/content/`; the format is in the spec ("Content format"). Tier ids: `foundations | core | advanced | professional`. Question `type`: `mcq | scenario`. `level`: `junior | mid | senior`.

## Agents

Definitions live in `.claude/agents/`. Dispatch them as subagents.

| Agent | Dispatch when | Gets | Returns |
|---|---|---|---|
| `content-author` | Drafting a topic's lessons and questions | The topic's subtopic list and the content format | A topic file with `"status": "draft"` |
| `fact-checker` | After every draft, and after any edit to a claim | **Only** the draft JSON and its source URLs. Never the author's notes or reasoning. Always a fresh subagent. | Per claim `{claim, sourceUrl, status, note}` and a final `PASS` or `FAIL` |
| `interview-reviewer` | After the fact-check passes | The checked topic file | Fixes for realism, level labels, distractor quality. Changed claims go back to the fact-checker. |
| `code-reviewer` | After code changes, and once over the whole branch | The diff and these rules | Ponytail-style review findings |

The main session may act as content-author but never as fact-checker.
