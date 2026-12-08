<div align="center">
  <img src="assets/icon.png" width="88" height="88" alt="Priori App Logo" />
  <h1>Priori App</h1>
  <p><strong>Cross-Platform iOS &amp; Android Client for Self-Hosted <a href="https://github.com/kldhsh123/Priori">Priori</a></strong></p>
  <p>
    <strong>English</strong> · <a href="readme/README.md">简体中文</a>
  </p>
  <p>
    <img src="https://img.shields.io/badge/release-v0.1.0-002fa7" alt="Release v0.1.0" />
    <img src="https://img.shields.io/badge/Expo-SDK%2053-000020?logo=expo&logoColor=white" alt="Expo SDK 53" />
    <img src="https://img.shields.io/badge/React%20Native-0.79-61DAFB" alt="React Native 0.79" />
  </p>
</div>

---

## Features

- **Hardened Self-Hosted Sign-In**: Connects to any self-hosted Priori `v0.1.0+` server via Bearer token authentication (`expo-secure-store`) with built-in **TOTP 2FA & Recovery Code** step-2 verification.
- **Unified Inbox & Pending Triage**: Instant filters (`Needs reply`, `Waiting`, `Deadline`), full-text search, and incremental delta sync (`/api/v1/messages/changes`).
- **Responsive HTML Reader & AI Assistant**: Full-height auto-scaling HTML email rendering (`react-native-webview`) with plain-text toggle, **AI Analysis** card, one-tap **Mark done**, **Re-analyze**, **AI Multi-Language Translation** (`中文` / `EN` / `日本語`), and **AI Reply Drafts**.
- **Privacy-Aware Push Notifications**: Supports **iOS APNs** & **Android FCM** via `expo-notifications`, plus **Self-Hosted Direct Notification Mode (`local://`)** for GMS-free Android devices, with 3 privacy levels (`full`, `sender_only`, `hidden`) and deep-link navigation straight to the thread.
- **Account Security Controls**: Change the administrator password and remotely revoke active browser or mobile sessions directly from the app.
- **Bilingual UI**: English by default, automatically switching to Simplified Chinese on `zh*` system locales.

---

## Release Packages (Android APK & iOS IPA)

- **Main Server & Web Repository**: [https://github.com/kldhsh123/Priori](https://github.com/kldhsh123/Priori)
- **Mobile Releases**: [https://github.com/kldhsh123/Priori-App/releases](https://github.com/kldhsh123/Priori-App/releases)
  - **Automated Dual-Platform CI/CD (`Android APK` + `iOS IPA`)**: Publishing a GitHub Release (e.g. tag & title `v0.1.0`) automatically triggers [`.github/workflows/build-ios-ipa.yml`](.github/workflows/build-ios-ipa.yml) in parallel on `ubuntu-latest` and `macos-15` to compile and attach **both `Priori-v0.1.0-android.apk` and `Priori-v0.1.0-ios.ipa`** directly to the Release!
    - *Optional persistent Android signing*: Add `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` under GitHub **Settings → Secrets and variables → Actions** to sign CI APKs with your persistent release keystore (falls back to a valid installable Gradle signature if unset).
    - *iOS installation*: Install `Priori-v0.1.0-ios.ipa` on any iPhone / iPad using **AltStore**, **SideStore**, **Sideloadly**, or **Feather** with a free Apple ID, or build a signed App Store / TestFlight binary via `eas build --platform ios` ([`eas.json`](eas.json) included).

---

## Quick Start (Development)

```bash
npm install
npm run check:locales
npm run typecheck
npx expo start
```

## Cloud Native Builds (EAS — iOS & Android)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform ios
eas build --platform android
```
