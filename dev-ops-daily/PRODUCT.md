# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Plain HTML, CSS and ES modules in `www/`, no bundler, system font. Wrapped by Capacitor 8 for Android; the UI is mobile web in a WebView. Decided before init; see `docs/HANDOFF.md`.

## Users

One learner: an IT professional studying to become a professional DevOps engineer and to pass DevOps interviews. Uses the app on an Android phone, in short sessions of 10 to 20 minutes a day, often offline. Confirmed in the spec and by the user.

## Product Purpose

A free, offline study app that gives daily, bite-size, source-grounded practice from foundations to senior-level DevOps topics, plus a personal notebook for review before interviews. Success is a daily habit (question of the day, streak, XP, levels) and the learner being able to answer interview questions across the 17-topic curriculum.

## Positioning

Paid apps (DevMaxx, CoddyKit Pro, KodeKloud) gate most of their content. This app is free and works offline, and every lesson and question cites a primary source that a separate fact-checker agent has verified. Unsourced or unverified content does not ship.

## Operating Context

- Phone first: designed at 360 px width, with tablet and desktop only as a development preview.
- Fully offline after install; no network calls at runtime. External links open in the system browser.
- Progress and notes live in the WebView's `localStorage`, with JSON backup and restore and a Markdown notebook export through the Android share sheet.
- Five tabs, in order: Today, Roadmap, Practice, Notebook, Library.
- Practice uses Leitner spaced repetition (1, 3, 7, 14, 30 day intervals; a miss returns tomorrow). Question types: multiple choice and scenario (reveal the model answer, then mark "Got it" or "Missed it").

## Capabilities and Constraints

- No accounts, backend, sync, cloud services, in-app AI tutor, iOS build or hands-on labs.
- Nothing may cost money to run or use.
- Content is JSON data files, not code. Topics 1 to 8 ship verified in v1; topics 9 to 17 appear as draft stubs ("coming soon"). A draft topic is excluded from questions and practice.
- Cloud content is AWS-first and names the Azure equivalent where useful.
- Tier ids: foundations, core, advanced, professional. Question levels: junior, mid, senior.
- Ponytail rules apply to all code: no dependency, file or abstraction that the ladder rules out.
- Losing the learner's notes or progress without a way to back them up counts as a failure.

## Brand Commitments

Name "DevOps Daily". The spec keeps the prototype's colours as binding: sky #4fb3e8, ink #10223a, accent orange #ff7a1a, night #0b1726, with a dark mode. Fonts are the Android system font; the spec's Outfit and Inter were dropped in the plan. The prototype's two-curve logo in sky and orange is the app icon basis.

## Evidence on Hand

- `docs/prototype/index.html`: the web prototype ("DevOps Daily Trainer") to port layout, styles and library data from.
- `www/content/01-linux.json`: one fact-checked exemplar subtopic. No other lesson content exists yet.
- No user testimonials, usage data or screenshots of the final app exist. None may be invented.

## Product Principles

1. Truth over volume: a lesson that cannot be sourced and verified does not ship.
2. Built for a ten-minute session: the daily question and the next action are reachable in one tap.
3. The learner's own notes and progress are never lost silently; backup and restore are first-class.
4. Offline and free are non-negotiable, and so is staying small: no dependency the ladder rules out.
5. Show what is coming honestly: drafts are labelled as coming soon, never presented as finished.

## Accessibility & Inclusion

Readable and operable at 360 px width. Bottom tab bar at least 56 px tall with safe-area padding. All learner and content text is rendered as text, never as HTML. Meet WCAG AA contrast, including in the dark theme; the spec's `/impeccable audit` step enforces this on each tab at 360 px.
