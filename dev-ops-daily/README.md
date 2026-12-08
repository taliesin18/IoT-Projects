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

Needs Node 22+, Java 21 and Android SDK 36 (Android Studio installs the SDK). One-time setup on Windows:

```
npm install
npx cap add android
```

The generated `android/` project is committed. `android/variables.gradle` sets minSdk 24 and compile and target SDK 36. Point Gradle at your SDK by creating `android/local.properties` (git-ignored) with a forward-slash path:

```
sdk.dir=C:/Users/YOU/AppData/Local/Android/Sdk
```

Build a debug APK:

```
npm run validate
npm run android:build
```

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to your phone (or `adb install -r`) and install it. Allow installs from unknown sources if asked.

## Update content or code

1. Edit `www/` or a topic file in `www/content/` (pull the latest with `git pull`).
2. `npm run validate` and `npm test` must pass.
3. `npm run android:build`.
4. Reinstall the new APK over the old one with `adb install -r`; your progress and notes are kept because they live in the app's storage.

Releases: put a built APK in `releases/` if you want to keep it (the folder is the only place `.apk` files are not git-ignored).

## Check on a phone

Install the APK, turn on airplane mode, then confirm: the app opens, Today shows a question, a lesson note survives a force-stop and reopen, and Notebook, Export opens the share sheet.

See `AGENTS.md` for project rules and `docs/HANDOFF.md` for background.
