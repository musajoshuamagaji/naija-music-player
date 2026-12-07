# Naija Music

A premium, mobile-first personal music player for web and Android (Capacitor). Import audio files stored on your device; the app keeps the audio blobs and library metadata in IndexedDB on that device.

## Features
- Import multiple local audio files
- Search by track title, artist or album
- Play/pause, next/previous, seek and volume
- Shuffle and repeat queue
- Like/unlike tracks and view Liked Songs
- Responsive desktop and phone layouts
- Capacitor Android wrapper and GitHub Actions APK build

## Important notes
- This is a **local music player**, not a licensed music streaming service. It does not include commercial songs or download music from third-party services. Import audio you own or are allowed to use.
- Your imported audio stays in the browser/app's local storage. It is not automatically synced between the website and APK, and clearing app/browser storage can remove it.
- Playlists can be created as named collections in this starter version; adding/removing tracks from individual playlists is reserved for a follow-up feature update.
- Audio format support depends on the Android/browser audio codecs.

## Run the website locally
Install Node.js 20+ and run:

```bash
npm install
npm run dev
```

Open the local address printed by Vite (usually `http://localhost:5173`).

## Deploy the website
1. Create a GitHub repository and upload this project.
2. In Vercel, import the repository.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
4. Deploy. No API keys are required.

## Build Android APK
### Local build (computer with Android Studio)
```bash
npm install
npm run build
npx cap add android
npx cap sync android
npx cap open android
```
In Android Studio, wait for Gradle sync, then choose **Build > Build Bundle(s) / APK(s) > Build APK(s)**.

### Phone-only build using GitHub Actions
1. Upload the project files to a new GitHub repository (keep the `.github/workflows/android-apk.yml` file).
2. Open the repository on GitHub in your phone browser.
3. Tap **Actions**. If prompted, enable workflows.
4. Select **Build Android APK**, tap **Run workflow**, then **Run workflow** again.
5. Wait for the workflow to finish successfully.
6. Open that workflow run, scroll to **Artifacts**, and download `naija-music-debug-apk`.
7. Extract the downloaded ZIP and install `app-debug.apk`. Android may ask you to allow installs from your browser or file manager; only enable it for the app you are using to install the APK.

The GitHub Actions workflow creates a **debug APK** for testing. A Play Store release needs a separately signed release build and a secure signing key.
