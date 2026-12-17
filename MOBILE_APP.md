# Mobile app (Android & iOS)

The app wraps the same web code with [Capacitor](https://capacitorjs.com). The native projects live in `frontend/android` and `frontend/ios`.
The API must be online over **HTTPS** (see DEPLOYMENT.md) because the app talks to it over the internet.

## Requirements

- Node.js 22+
- **Android:** [Android Studio](https://developer.android.com/studio) (includes the SDK and Java)
- **iOS:** a Mac with Xcode 16+ and CocoaPods (`brew install cocoapods`)

## Build

```bash
cd frontend
npm install
# point the app to your live API
echo "NEXT_PUBLIC_API_URL=https://makaan24.com/api" > .env.local
echo "NEXT_PUBLIC_SITE_URL=https://makaan24.com" >> .env.local

npm run cap:android   # builds the web app, syncs it into android/ and opens Android Studio
npm run cap:ios       # same for iOS (opens Xcode)
```

In **Android Studio**: wait for Gradle sync → *Run ▶* to test on a phone/emulator → *Build › Generate Signed App Bundle* to create the `.aab` for Google Play.

In **Xcode**: select the *App* target → *Signing & Capabilities* → choose your team → *Product › Archive* to upload to App Store Connect.

## What the app build contains

`npm run build:app` creates a static export (`BUILD_TARGET=app`): listings open via `/property/?id=…` instead of the server-rendered `/l/<id>/` pages. The login token is stored in the iOS Keychain / Android Keystore (secure storage plugin), Android backups are disabled, and links `makaan24://…` (e.g. `makaan24://l/<id>`) open inside the app. HTTPS App Links / Universal Links need the final domain plus `/.well-known/assetlinks.json` and `apple-app-site-association` – add them when the domain is fixed.

Store checklist: privacy policy URL = `https://<domain>/datenschutz/`, account deletion is available in the app (Konto › Sicherheit & Datenschutz), data-safety / privacy labels: email, name, optional phone, photos, messages; no tracking, no ads SDKs.

## After changing the web code

```bash
npm run cap:sync
```

## App identity

- App ID: `com.makaan24.app` (change in `capacitor.config.ts` **before** the first store upload — it cannot be changed later)
- Icons and splash screens are generated from `frontend/resources/` with `npx @capacitor/assets generate`.

## Store accounts

- Google Play Console: one-time fee (25 USD)
- Apple Developer Program: 99 USD per year
- Both stores require a privacy policy URL: use `https://<your-domain>/legal/`.
