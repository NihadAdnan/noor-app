# Noor — Islamic companion app

React 19 + Vite web app, packaged for Android with Capacitor 9.

Features: prayer times with alerts, Al-Quran with audio, authentic hadiths from 7 books, Qibla compass (true north),
Tasbih, Duas, Hijri calendar and Islamic events, Names of Allah, Zakat estimator, nearby
mosques, and the **Barakah shop** (the store in `../store`).

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npx tsc -b && npm run lint
```

The shop section reads `GET <store>/api/app/feed` and opens product pages in an in-app
browser. The store address comes from `VITE_STORE_URL` (default
`https://noor-store.onrender.com`); put it in `.env.local` to point at a local store,
for example `VITE_STORE_URL=http://10.0.2.2:3000` for the Android emulator.

## Hadith library

`public/hadith/` and `src/data/hadithIndex.json` are generated; don't edit them by hand.
`node scripts/build-hadith.mjs` rebuilds them. The selection rules (what counts as authentic),
source and corrections are described at the top of that script.

## Android

Capacitor CLI 9 needs Node 24 or newer.

```bash
npm run build
npx cap sync android      # with Node 24+
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Needs JDK 21 and the Android SDK (platform 37, build-tools 36). Set `sdk.dir` in
`android/local.properties`.

### Native pieces

- `MainActivity.java`: compass sensor fusion, screen-rotation remap, and pausing sensors
  when the Qibla screen is not open (`NoorCompassPlugin`).
- Prayer alerts (prayer times, the three forbidden times and Tahajjud) are scheduled 30 days ahead and
  re-synced when the app opens (`src/lib/prayerAlerts.ts`). `NoorAlertsPlugin` / `AlertScheduler` set the
  alarms and `AlertNotification` draws a verse or hadith about salah (`src/data/salahReminders.ts`) on a
  picture for the time of day. `@capacitor/local-notifications` handles permissions, the channel and
  browser notifications.
- `node scripts/build-alert-images.mjs` redraws those pictures (`res/drawable-nodpi/alert_*.webp`).
