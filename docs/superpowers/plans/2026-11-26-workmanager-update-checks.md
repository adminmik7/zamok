# Guaranteed background update checks with WorkManager Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Check for a new release reliably while the app is in memory or the process has been killed, and post a notification in the shade — without the Android "Alarms & reminders" exact-alarm permission screen.

**Architecture:** A native `WorkManager` periodic job enqueued once from `MainActivity.onCreate()` runs independently of the WebView. It fetches the GitHub releases API with `HttpURLConnection`, compares `tag_name` with `BuildConfig.VERSION_NAME` using the same numeric version rules as JS, and posts a notification through `NotificationManagerCompat` on its own channel. It shares the seen-version list with the JS layer via Capacitor Preferences (`CapacitorStorage` / `zamok_update_seen_versions`) so the same version is never announced twice. The existing JS resume check stays for UI state; the JS `setInterval` polling added earlier is removed.

**Tech Stack:** Java 21 / Gradle 8.14 / AGP 8.13, `androidx.work:work-runtime`, `HttpURLConnection`, `org.json`-free regex parsing to keep local JVM unit tests possible, `NotificationCompat`, JUnit 4 for parser tests.

**Spec:** User request in conversation ("Для гарантированной проверки раз в N минут нужен нативный WorkManager"), `docs/DEVELOPMENT.md`, `src/core/update.js`, `src/core/update-notice.js`, `src/platform/native.js`.

## Global Constraints

- No comments in application code (Java, JS).
- Do not install the app on a phone without permission.
- Do not publish to GitHub without an explicit request.
- HTTPS only; `network_security_config.xml` already forbids cleartext.
- `minSdk 24`, `targetSdk 36`, `compileSdk 36`; WorkManager minimum periodic interval is 15 minutes — use exactly 15 minutes.
- GitHub unauthenticated API limit is 60 requests/hour; 15-minute polling stays well below it.
- `work-runtime` is not in the local Gradle cache — the first build needs network access to Google Maven.
- Work notification must not request exact alarms: no `setExact`, no `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`.

## Review Focus

- A notification posted by the worker must not appear twice from the JS resume/toast path — shared seen-version list must prevent it.
- The user leaving the app from Settings must still get a notification (current JS rule suppresses Settings only while active).
- If notification permission is denied, the worker must stay silent and not crash or spam.
- After reboot, work must continue without an extra `BOOT_COMPLETED` permission in our manifest (WorkManager handles it internally).
- A malformed GitHub response, HTTP 403/rate limit, or offline device must not produce a notification or a crash loop.
- Version comparison must match JS: `1.19.10` > `1.19.9`, `v` prefix ignored.
- Notification tap must open the app, not a blank task, and must not require `FLAG_ACTIVITY_NEW_TASK` misuse.
- Debug builds must be testable without publishing a new release.

---

### Task 1: Dependency and worker skeleton

**Files:**
- Modify: `android/variables.gradle` (add `workVersion`)
- Modify: `android/app/build.gradle` (add `implementation "androidx.work:work-runtime:$workVersion"`)
- Create: `android/app/src/main/java/ru/zamok/app/UpdateCheckWorker.java`

**Interfaces:**
- Consumes: Android application context, `WorkManager` runtime.
- Produces: `UpdateCheckWorker extends Worker` with `doWork()` returning `Result.success()` as a stub.

- [ ] **Step 1: Add the WorkManager dependency and version variable**
- [ ] **Step 2: Create the worker class with an empty `doWork()`**
- [ ] **Step 3: Run `.\gradlew.bat assembleDebug` from `android\` with the local JDK/SDK environment — expect BUILD SUCCESSFUL**
- [ ] **Step 4: Commit**

### Task 2: Native release parser and version comparison

**Files:**
- Create: `android/app/src/main/java/ru/zamok/app/UpdateRelease.java`
- Test: `android/app/src/test/java/ru/zamok/app/UpdateReleaseTest.java`

**Interfaces:**
- Consumes: raw GitHub release JSON string.
- Produces: `UpdateRelease.parse(String json)` returning `{version, tag, body, apkUrl, sha256}` or `null`; `UpdateRelease.isNewer(String candidate, String current)`.
- Parsing is deliberately narrow regex extraction: `tag_name`, `body` (JSON-unescaped), first `.apk` `browser_download_url`, `SHA-256: [a-f0-9]{64}` from body.

- [ ] **Step 1: Write local JUnit tests for version comparison, tag parsing, APK URL and SHA-256 extraction, and malformed input**
- [ ] **Step 2: Run `.\gradlew.bat testDebugUnitTest` — expect the new tests to fail**
- [ ] **Step 3: Implement `UpdateRelease` with `java.util.regex` only (no Android framework classes)**
- [ ] **Step 4: Run the unit tests again — expect PASS**
- [ ] **Step 5: Commit**

### Task 3: Worker network fetch, seen-version storage, notification

**Files:**
- Modify: `android/app/src/main/java/ru/zamok/app/UpdateCheckWorker.java`
- Create: `android/app/src/main/res/drawable/ic_stat_zamok.xml` (white monochrome notification icon)

**Interfaces:**
- Consumes: `UpdateRelease`, `BuildConfig.VERSION_NAME`, `HttpURLConnection`, `NotificationManagerCompat`, SharedPreferences `CapacitorStorage` key `zamok_update_seen_versions`.
- Produces: a notification on channel `zamok_updates` with title "Zamok", body "Доступна версия X", `PendingIntent` to `MainActivity` with extras `from_update_notification=true` and `release_url`.

- [ ] **Step 1: Implement HTTPS GET of `https://api.github.com/repos/adminmik7/zamok/releases/latest` with 10 s connect / 15 s read timeouts and required headers**
- [ ] **Step 2: Parse with `UpdateRelease.parse`; return `Result.failure()` on bad HTTP/malformed body, `Result.retry()` on `IOException`**
- [ ] **Step 3: Read `zamok_update_seen_versions` from `CapacitorStorage`, append the new version if absent (keep last 20), write back — same shape JS expects**
- [ ] **Step 4: Check `NotificationManagerCompat.areNotificationsEnabled()`; create channel `zamok_updates` (importance DEFAULT) on Android 8+ and post via `NotificationCompat.Builder` with `FLAG_IMMUTABLE | FLAG_UPDATE_CURRENT`**
- [ ] **Step 5: Commit**

### Task 4: Scheduling from startup and removing JS polling

**Files:**
- Create: `android/app/src/main/java/ru/zamok/app/UpdateScheduler.java`
- Modify: `android/app/src/main/java/ru/zamok/app/MainActivity.java`
- Modify: `src/main.js`

**Interfaces:**
- Consumes: application context; `UpdateCheckWorker`.
- Produces: one unique periodic work request `zamok-update-check` with `NetworkType.CONNECTED`, 15-minute interval, `ExistingPeriodicWorkPolicy.UPDATE`.

- [ ] **Step 1: Add `UpdateScheduler.schedule(Context)` and call it from `MainActivity.onCreate()` after `super.onCreate()`**
- [ ] **Step 2: Remove `startBackgroundUpdateChecks()`, `backgroundUpdateTimer`, `BACKGROUND_UPDATE_CHECK_MS` and their call from `src/main.js`; keep the final check on background and the resume check**
- [ ] **Step 3: Keep `notifyUpdate()` background-capable so JS resume notices still work; shared seen list prevents duplicates**
- [ ] **Step 4: Run `npm test` — expect all tests PASS; run `assembleDebug` — expect BUILD SUCCESSFUL**
- [ ] **Step 5: Commit**

### Task 5: Verification and documentation

**Files:**
- Modify: `docs/DEVELOPMENT.md` (note native periodic check and debug interval hook)

- [ ] **Step 1: In debug builds use a 1-minute interval gated by `BuildConfig.DEBUG`; verify a test release produces a shade notification without the "Alarms & reminders" screen**
- [ ] **Step 2: Verify that after granting/denying notification permission the worker behaves silently or posts once as expected**
- [ ] **Step 3: Verify reboot persistence by restarting the device/emulator without reinstalling**
- [ ] **Step 4: Run full `npm test` and `npm run apk`; record results in this file's execution notes**
- [ ] **Step 5: Commit**

## Execution notes

- Not implemented yet — plan saved on 2026-11-26 for a later session.
