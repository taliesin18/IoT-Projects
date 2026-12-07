# DevOps Daily

A free, offline Android study app for DevOps interview practice: a daily question, a 17-topic roadmap with source-checked lessons, spaced-repetition practice, and a notebook you can export as Markdown.

Plain ES modules in `www/`, wrapped by Capacitor 8 for Android. No bundler, no backend.

## Develop

```
npm install
npm test
npm run validate
python -m http.server -d www 8080
```

Open http://localhost:8080 (phone width is 360 px).

UI work uses the Impeccable design skill: `npx impeccable install` in this folder, then restart Claude Code. It is a local tool install and is not committed.

## Build the APK

Needs Node 22+, Java 21 and Android SDK 36. Build steps are added in plan Task 8.

See `AGENTS.md` for project rules and `docs/HANDOFF.md` for background.
