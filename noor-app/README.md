# Noor — Islamic companion app

React 19 + Vite web app, packaged for Android with Capacitor 9.

Features: prayer times with alerts, Al-Quran with audio and tafsir, Memorize (hifz), authentic hadiths from 7 books, Qibla compass (true north),
Tasbih, Duas, Hijri calendar and Islamic events, Names of Allah, Zakat estimator, nearby
mosques, and the **Barakah shop** (the store in `../store`).

## Develop

```bash
npm install
npm run dev          # http://localhost:5173
npx tsc -b && npm run lint
npm run check-sounds # the Quran in Bangla and English letters, against two independent works (needs internet)
npm run check-texts  # the Quran, dua and reminder texts are unchanged; run it before every release
npm run check-times  # the prayer times against the official Ramadan timetable of all 64 districts
node scripts/qa-crawl.mjs 390 844 bn dark   # opens every page in Chrome and lists what looks wrong
```

The shop section reads `GET <store>/api/app/feed` and opens product pages in an in-app
browser. The store address comes from `VITE_STORE_URL` (default
`https://noor-store.onrender.com`); put it in `.env.local` to point at a local store,
for example `VITE_STORE_URL=http://10.0.2.2:3000` for the Android emulator.

## Hadith and tafsir library

Hadiths, tafsir and the search index are small files on Cloudflare Pages (`VITE_LIBRARY_URL` in `.env.production`), loaded a few at
a time by `src/lib/library.ts` and kept on the phone. The Quran text itself is inside the app.

`npm run library` builds them into `../library/v1`, with `src/data/hadithIndex.json` and `src/data/tafsirParts.json`; don't edit these
by hand. The selection rules (what counts as authentic), sources and corrections are described at the top of the
`scripts/build-*.mjs` files. During `npm run dev` the app reads `../library`, unless `VITE_LIBRARY_URL` is set in
`.env.development.local`. `node scripts/build-brackets.mjs` makes
`public/search/`: which words of the search index stand only in brackets or were corrected later. Run it after a change of
`hadithFixes.json` or of the search words. Read "The library on Cloudflare" in `../HANDOVER.md` before uploading.

## Tracker

`TrackerScreen` tracks the five prayers, good deeds and duas per day. It works without an account: then everything
stays on the phone. Logging in backs it up (`src/lib/account.ts`; the server is in the store, see "Noor app accounts" in
`store/README.md`), and what was marked before goes along.

- A day runs from Fajr to Fajr (`trackerDay` in `src/lib/tracker.ts`), then the next one starts empty.
- Changes are saved on the phone first and sent to the account when there is a connection. If two phones differ, the
  newest change wins.
- The deeds people can choose from are in `src/data/trackers.ts`. Tasbih counts and "I read this" on a dua feed it.

## Web version

`npm run build` also makes `dist/sw.js` from `src/sw.js` (see `vite.config.ts`), so the web version opens without internet after the
first visit. `src/lib/webApp.ts` starts it and follows the text size of the phone (`--type` in the styles). It is not used
during `npm run dev` or in the Android app. Browsers cannot remind anyone while Noor is closed; the page says so.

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
- Home screen widgets: `PrayerWidgets` (Today's prayers, Next prayer) and `TasbihWidget`. The app sends them
  100 days of prayer periods and the tasbih count (`src/lib/widgets.ts`), so they work while it is closed. Taps on
  the tasbih widget are kept in `TasbihStore` and added to the app's own count when it opens.
- Prayer alerts (prayer times, the three forbidden times and Tahajjud) are worked out for a year and
  re-synced when the app opens (`src/lib/prayerAlerts.ts`). Android allows few alarms at a time, so the list is kept in a file and
  only the next 60 are set; each alarm that goes off, and a restart, sets the following ones. `NoorAlertsPlugin` / `AlertScheduler` set the
  alarms and `AlertNotification` draws a verse or hadith about salah (`src/data/salahReminders.ts`) on a
  picture for the time of day. `@capacitor/local-notifications` handles permissions and browser
  notifications. `AlertChannels` holds the sounds: Android fixes the sound of a channel, so a changed sound needs a
  new channel id.
- Recitation: `RecitationService` keeps it playing with the screen off and shows the controls on the lock screen
  (`NoorPlaybackPlugin`, `src/lib/playback.ts`; browsers use the Media Session). There is one player for the whole app: `src/lib/player.ts` and `PlayerBar`.
- Taps: `feedback('mark')` in `src/lib/feedback.ts` plays a sound and vibrates (`NoorFeedbackPlugin` on Android,
  quiet on silent mode and during recitation). Buttons without their own feedback vibrate lightly.
  `node scripts/build-sounds.mjs` makes every sound (`res/raw/*.wav`).
- Memorize: `src/components/hifz/` (pages) and `src/lib/hifz.ts` (plan, progress and revision days, kept in localStorage as
  `noor_hifz_v1`). `voice.ts` plays the recitation, `pronounce.ts` finds the letters and tajweed rules of a word, and `mouth.ts`
  holds the mouth position of each letter. Normal is the reciter's own pace (1x), Slow is the same recording at 0.67x.
  `public/quran/times.json` says when each word is recited; `scripts/build-word-times.mjs` makes it. Six ayahs have no
  times (7:87, 37:152, 58:22, 59:14, 78:40, 95:8): there the words do not light up, everything else works.
  Single words come from quran.com. Its files are numbered by word, without the pause marks, so `wordAudioUrl` builds the
  address itself: the links in quran.com's own answers are wrong for 2,706 ayahs.
- Today: `DayNiche` (the arch of the day with the countdown, can be dragged), `PrayerDay` (the times and reminders) and `TasbihPill`. The sky behind it
  follows the hour (`skyAt` in `src/lib/prayerDay.ts`).
- Long lists: `FastScroll` shows a handle at the side of every page whose items carry `data-jump` (the name in its bubble).
- Hadith topics: `src/data/hadithTopics.ts`. Every chapter of the six books is in exactly one topic; `check-texts` checks that.
- Qibla: `src/lib/compass.ts` holds the rules (what counts as facing it) and the maths of a tilted phone.
- Mosques of Bangladesh are in the app, `public/mosques/` (© OpenStreetMap contributors, ODbL), made by `node scripts/build-mosques.mjs`. The
  live map is still asked, for what is newer. Run the script again before a release.
- `node scripts/build-alert-images.mjs` redraws the pictures of the alerts (`res/drawable-nodpi/alert_*.webp`).
