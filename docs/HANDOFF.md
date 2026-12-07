# Handoff: DevOps Daily

Moved from a claude.ai chat on 2026-12-07. Everything decided so far is in this folder.

## Read in this order

1. `docs/superpowers/specs/2026-12-07-devops-daily-design.md` — approved design.
2. `docs/superpowers/plans/2026-12-07-devops-daily-v1.md` — implementation plan (8 tasks). The user has reviewed it; the remaining open choice is the execution method (recommended: **Native**, i.e. superpowers:executing-plans, with one fresh whole-branch review at the end; content agents run regardless).
3. `docs/prototype/index.html` — the web prototype to port logic, styles and library data from.

## The user

- IT background, studying to become a professional DevOps engineer and pass interviews. Uses the app on an Android phone.
- Wants everything free and offline. AWS-first cloud content.
- Earlier Capacitor project for reference: `C:\work\local\IoT-Projects\robocode` (Vite + Capacitor 8, `node --test`, Java 21, minSdk 24, SDK 36).

## Decisions already made (don't reopen)

- Stack: plain ES modules in `www/` + Capacitor 8 Android. No Vite (Ponytail). System font.
- Tabs: Today · Roadmap · Practice · Notebook · Library.
- 17-topic curriculum; v1 ships topics 1–8 verified, 9–17 as draft stubs, then added in batches.
- Every lesson and question cites a source and is checked by a fresh fact-checker subagent before shipping.
- Notes per lesson + missed questions → Notebook, exportable as Markdown via the share sheet.
- Tooling the user asked for: **Superpowers** (process), **Ponytail** (minimal code; rules go into `AGENTS.md`), **Impeccable** (UI design; used in Task 5).

## One-time setup in Claude Code

Run these as separate prompts inside Claude Code, opened in this folder:

```
/plugin install superpowers@claude-plugins-official
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail
/plugin marketplace add pbakaus/impeccable
```

Then open `/plugin` and install Impeccable from that marketplace. (Alternative for Impeccable: run `npx impeccable install` in a terminal in this folder.) Restart Claude Code after installing.

Check the machine has: Node 22+, npm, git, Java 21 (Android Studio's bundled JDK is fine), Android SDK 36.

## Kickoff prompt

> Read docs/HANDOFF.md, then the spec and plan it lists. Use Native execution (superpowers:executing-plans) and start with Task 1.
