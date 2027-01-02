# Handover

Last updated: 3 January 2027, at version 2.10.

## Continue from here

- 2.10 is finished, pushed and published. It was tested in the browser and on an Android 14 emulator. No work is half done.
- **Not tested on a real phone:** the compass, how fast the location comes, a phone that is strict with apps in the background.
- **Open question to the owner:** update the web version for iPhones from 2.6 to 2.10? Asked, not answered yet. Do it only after a yes
  (steps under "The web version").
- **Waiting for the owner:** the test on a real phone, and a hafiz or qari who reads the transliteration.
- The APK size was discussed: 14.6 MB "is fine for now" (2.10 is 1 MB larger). If it must be smaller: the engine of the recitation checker (4.5 MB,
  `ort-wasm-simd-threaded`) could be downloaded together with its models, and the alert sounds are in the APK twice (about 0.5 MB).
- What the owner corrected in 2.8, true for every page: show **one** language, the one chosen in the app, with a switch where another one is
  useful; do not mix languages in labels that stand together; and give a reason beside anything a reader may not understand.

## Where things stand

- **Version 2.10 (Android version code 23) is on `main` and published as the pre-release `v2.10-test`**:
  https://github.com/NihadAdnan/noor-app/releases/tag/v2.10-test
  The web version for iPhones is still 2.6.
  The APK was built on a computer without Noor's signing key, so it is a separate app, "Noor Test" (`com.noor.companion.test`), made with
  `./gradlew clean assembleDebug -PsideBySide`. The last APK that updates the real app is 2.4. The test APKs 2.6 to 2.10 have the same key
  (SHA-256 `e4b95533…92b57539`), so they update each other. An APK built on another computer does not update them.
- **2.0:** midnight blue and gold design on every page.
- **2.1:** tafsir (Bangla and English, short or detailed, with Listen), hadiths and tafsir moved out of the app to
  Cloudflare, offline saving, 20 fixes from a full review, About page. The APK went from 37 MB to 9 MB.
- **2.2:** long hadiths fold ("Read the full hadith"), quoted words in gold, the notes of Tirmidhi and Abu Dawud in their own
  section, and one compact page bar for all lists.
- **2.3:** Memorize (hifz), opened from the Quran page: a plan by juz or surah, each ayah in four steps (listen, repeat, hide,
  recite), a moving mouth for every letter, and revision after 1, 3, 7, 15 and 30 days. No login; progress stays on the phone.
  The whole design is calmer: one plain title per page, one picture (Today), no decorative calligraphy.
- **2.4:** a full test of everything. All issues and results are in [docs/QA-2.4.md](docs/QA-2.4.md). The largest part is corrections
  of Quran marks and hadith texts, right prayer times far north, on-time reminders, and safer store pages.
- **2.5:**
  - Search in all hadiths at once (`HadithSearch.tsx`, `searchHadiths` in `hadithApi.ts`): "Bukhari 52", words, "exact words", -word,
    filters (book, narrator, any word, grade, order), spelling help and recent searches. Search inside the Quran: `quranSearch.ts`.
  - Memorize: by surah or by juz, any ayah can be chosen, a line on Today, and no more half-empty pages. Qibla has quick cities.
  - Noor checks a recorded recitation on the phone (`reciteCheck.ts`, `reciteWorker.ts`, `reciteScore.ts`). The model (25 MB, Apache 2.0)
    is downloaded from huggingface.co when the user asks, at a fixed version with its fingerprint checked. It judges words only, not vowels
    or tajweed. Tested with 3 reciters it was not trained on: 588 words, none wrongly "missed", 3 "unsure"; 91% of added wrong words
    "missed". **Not tested with ordinary voices or on a real phone.** It makes the APK about 4 MB larger (`onnxruntime-web`).
- **2.6:**
  - **Location** (`lib/gps.ts`, `lib/location.ts`, Android `NoorLocationPlugin.java`): the phone's own GPS until it is exact to about 150 m,
    asked again when the app is opened. A position is only replaced by a better or a really different one. A rough position is
    said to be rough, and mosques are not listed from it. A place can also be searched by name (Nominatim, only on the button:
    its rules forbid search while typing).
  - **Mosques** (`lib/mosqueApi.ts`, `lib/useMosques.ts`): every mosque on OpenStreetMap around the spot, without a limit that could drop the
    nearest. Shrines and Eid fields are left out. A mosque that is not on OpenStreetMap cannot be shown.
  - **Prayer times**: see "Prayer times" below. The method is "Automatic" now; a saved "Karachi" becomes Automatic once (`times: 2`).
  - **Popups**: every question (location, notifications, exact alarms, microphone, download, "are you sure?") goes through `ask()` in
    `lib/ask.ts`, shown by `AskDialog.tsx`. Never use `window.confirm` or a message in the page for this.
  - **Search** ignores words in brackets of the translations, because they are the translator's explanation (`withoutBrackets`).
  - **Recitation checker**: see "The recitation checker" below.
- **2.7:** the issues of a test of the app, the web version and the shop.
  - **Search:** more spellings, "-word" and corrected hadiths count exactly (`public/search/`, made by `scripts/build-brackets.mjs`).
  - **Reminders** for a year, not 30 days: `alerts.json` on the phone holds them, and 60 alarms are set at a time (`AlertScheduler.java`).
  - **Recitation** goes on with the screen off and has controls on the lock screen (`RecitationService.java`, `lib/playback.ts`). Saved surahs
    also play offline.
  - **Tracker without an account.** Logging in is only the backup.
  - **Web version:** opens offline (`src/sw.js`), Back and reload stay in the app, and it says truly that an iPhone gets no reminders.
  - **Text size** of the phone is followed up to 2x (`--type`). Names for screen readers match the visible text.
  - **Prayer times abroad:** "Automatic" says when it does not know the country's own method. An old position is said to be old.
  - **Shop:** midnight blue and gold, dark and light, Bangla and English, both taken from the app. No codes on the screen and no pretend
    payments on the live site (`store/src/lib/services.ts`): until SMS is connected, only cash on delivery, orders are marked "Phone number
    not checked", and new shop accounts are closed. Invented star ratings and "sold" numbers are gone.
  - **Transliteration:** a button beside Tafsir under every ayah. See "The Quran in Bangla and English letters" below.
- **2.8:** Transliteration shows one script with a switch, and the reason of every sign. In English the tafsir button is "Explanation".
- **2.9:** twelve wishes of the owner.
  - **Language page** made new. **Today:** countdown with seconds, the prayers on the curve of the sun, a sky in the colours of the hour in
    place of the mosque picture, and the tasbih as a small button in the first line.
  - **Location and mosques:** the last exact position (up to 12 hours old) is used at once and replaced by the new one; 12,114 mosques of Bangladesh
    are in the app (`public/mosques/`). On the laptop the mosques stand there less than a second after opening.
  - **No pagination:** `Pager` is gone; `FastScroll` is the handle at the side.
  - **Quran, ayah by ayah by itself:** Listen, Transliteration and Explanation go on to the next ayah (`AutoFoot.tsx`, `useReadingPace.ts`). The
    explanation recites the ayah and then moves the text at a reading pace; a touch holds it. The phone voice (`speech.ts`) is gone.
    The reasons of the signs are shown for a tapped word, and all together in one guide.
  - **Hadith by topic** (`hadithTopics.ts`): 10 groups. The chapters are the collectors' own; only the grouping is Noor's.
  - **Qibla** (`compass.ts`): "facing the Kaaba" within 3°, still valid within 45° to each side. Sources: Tirmidhi 342 and Ibn Majah 1011
    ("What is between the east and the west is Qiblah"), Dar al-Ifta al-Misriyyah 6453, IslamQA 101449. Scholars differ on the exact number, and the page says
    to turn as exactly as one can. Within 20 km of the Kaaba the 45° rule is not used.
  - **Blank page after the recent apps:** `MainActivity.java` asks the web view to draw again, and makes it new if Android ended its process.
- **2.10:** seven wishes of the owner.
  - **Prayer times on Today** (`DayNiche.tsx`, `lib/niche.ts`, `PrayerDay.tsx`): the day as the arch of a mihrab. The sun or moon stands on it where the day is;
    drag it, or tap a prayer, to look at another hour; the sky follows and it glides back to now. The other times are under "More times".
  - The section "Test notifications" is gone. The small Test button beside "Prayer alerts" in Settings is still there.
  - **One player for the whole app** (`lib/player.ts`, `PlayerBar.tsx`): the recitation goes on over every page, in the background and with the phone locked.
    Lessons, tapped words and the microphone pause it. Transliteration recites and goes on where it was paused; the explanation is silent until asked.
  - **Mosques:** the 10 nearest.
  - **Hadith faster:** the first 2 hadiths of every chapter and the chapter keys are in the app (`public/hadith/`, about 1 MB, made by
    `scripts/build-hadith-first.mjs`); the rest still comes from Cloudflare. Run it again after a change of the library.
  - **Blank page after the recent apps, the real cause:** each return worked out 100 days of widget times before the page was drawn (1.4 s on the emulator).
    Now it is done once a day or after a change, and after the page is drawn: 0.2 to 0.3 s. The fix in 2.9 did not touch this cause.
    Never do heavy work directly in `visibilitychange`.
  - The bars of the phone follow the theme of Noor (`paintBars`); they were white on a phone in light mode.
- The live store, https://noor-store.onrender.com, deploys by itself when a push to `main` changes `store/**`.

## Next

1. More words that mean the same can be added to `SAME` in `noor-app/src/lib/searchText.ts` (now নামাজ, নামায, সালাত, and রোজা, রোযা,
   সিয়াম, সাওম, and রমজান, রমযান, with their spellings, as the owner asked). Ask before adding others.
2. **Waiting for the owner's phone test of 2.1 to 2.10:** first reminders after a restart, the controls on the lock screen, the location, the mosques and the recitation checker with a real voice.
   Also offline books, widgets and the
   compass. None of this was tested on a real phone.
3. An idea the owner accepted for later: login only to back up the Memorize progress.
4. When a library version 2 is made, `scripts/build-hadith.mjs` puts the hadith corrections into it. Then `public/search/` is not needed.
5. **"Get the app" in the shop still downloads 1.3.2:** it takes the newest full release with a file `Noor.apk`, and everything after that is a
   pre-release. A full release needs the APK signed with the first computer's key.
6. In Google Cloud, the name and logo of the login page (the owner's account).

## How to test

In `noor-app/`:

- `npm run check-texts`: Quran (number of ayahs and a fingerprint of the Arabic), duas, reminders, daily texts, names and the keys of
  the hadith corrections. **Run it before every release.** Without `library/v1` it skips the hadiths and says so. If it fails, a sacred text was changed: find out why, never just update it.
- `npm run check-sounds`: the Quran in Bangla and English letters, against two independent works (it downloads them). Run it after any
  change in `src/lib/transliterate.ts`; only when it passes may the fingerprints `SPELLED` in `check-texts.mjs` be renewed.
- `npm run check-times`: the times of all 64 districts against the official timetable of Ramadan 1448.
- `npx tsc -b` (also finds missing Bangla) and `npx oxlint src`.
- `node scripts/qa-crawl.mjs 390 844 bn dark` with `npm run dev` running: opens all pages in Chrome and lists overflow, small
  targets, buttons without a name, cut text, mixed languages and script errors. Use other sizes, `en` and `light` too. Names like sunnah.com, and days of the calendar at 320px are known and accepted.
  A GAP on the shop page only means that the local store is not running.
- Test the built files from the APK, not only the dev server.

On Android, an emulator with Android 14 shows what a new installation gets. Exact alarms are off there, so test both ways:
`adb shell appops set com.noor.companion SCHEDULE_EXACT_ALARM allow` (or `default`). With `adb root`, `adb shell date @seconds` jumps to
just before a prayer.

In `store/`: `npx next typegen && npx tsc --noEmit`, `npx eslint src`, `npx next build`. Do load tests only against `localhost`, with the
local database. Every new admin page and action must begin with `await requireAdmin()`; the layout does not protect them.

## Sacred texts: where they come from

- **Quran:** `noor-app/public/quran/*.json`, made by `scripts/build-quran.mjs` from Tanzil (Uthmani 1.1). See `SOURCE.txt` there.
  The Arabic may not be changed, and Tanzil's credit on the About page must stay.
- **Pronunciation:** `src/lib/pronounce.ts` and `quranWords.ts` read the marks of that text.

### The Quran in Bangla and English letters

`src/lib/transliterate.ts` makes them on the phone from the marks of the Tanzil text; `SoundSheet.tsx` shows them. No finished copy is used:
no complete Bangla one with a free licence was found, and the English ones found have mistakes or need permission.

- The reading is Hafs, in one breath to the end of the ayah, with a stop at the obligatory sign ۘ. Joined and nasal sounds are written as they
  are heard ("mir rabbihim"). Words with a reading of their own (2:72, 2:245, 7:69, 11:41, 12:11, 41:44, the opening letters) are in the file.
- English follows the ALA-LC letters (ḥ ṣ ḍ ṭ ẓ ā ī ū). Bangla follows the tables on Bangla Wikipedia, with a dot for ح ص ض ط ق ز.
- Checked on all 6,236 ayahs: 471,080 sounds against quranic-phonemizer, 311,878 consonants and long vowels against quran-transcript (both MIT),
  and both spellings read back to the same sounds. The differences left are listed with their reason in `check-sounds.mjs`.
- The sheet shows the Arabic and **one** script: the app's language, or the one chosen on its switch (kept until the app's language changes).
  The reasons of the signs (`src/data/soundSigns.ts`) are shown for the word that is tapped, and all in one guide, not under every ayah. A new sign needs its reason there.
- The two buttons are both in the language of the app: "Explanation" and "Transliteration", in Bangla তাফসির and উচ্চারণ.
- Bangla here is set in Noto Sans Bengali. **Anek Bangla draws ু and ূ under the wrong letter after a letter with a dot** (ক়ূ, হ়ূ).
- Sound: the ayah by Mishary Rashid Alafasy (everyayah.com) with the word times of the Memorize pages, single words from quran.com. In about 130 of
  77,429 words the word time is far too short, so that word hardly lights up. The sound itself is right.
- **A person who knows tajweed has not read it yet.** Ask one before a full release.

### Hadith corrections

The published library cannot be changed, so corrections are in the app: `src/data/hadithFixes.json`, applied by
`src/lib/hadithFixes.ts` each time a file is read, also a saved one. Form: book → first number of the hadith (or `x` and the
continuous number) → the new `a` (Arabic), `e` (English), `b` (Bangla). `""` = left out, because it belonged to another hadith.
`part: 1` = the Bangla covers only a part, so the English is shown too.

Rules: a text is only moved to its own hadith, completed from another copy, or left out. Never write one yourself. The corrections were
found by comparing three copies by computer and reading each case; someone with knowledge should still check them.

### Prayer times

`src/lib/prayerUtils.ts` uses the `adhan` package. North of 48° it takes the twilight-angle rule, and where the sun does not rise or
set the nearest day that has both. A time after midnight still belongs to the evening before (`prayerDay.ts`, `tracker.ts`).

The rule for the minutes is the one the Islamic Foundation Bangladesh prints on its timetable for Ramadan 1448 (corrected on 17 December
2026, islamicfoundation.gov.bd): the sun at 18°, the end of Sahri rounded down, and Fajr and Iftar rounded up. For a whole district Sahri
follows its eastern edge, and Fajr and Iftar its western edge. The edges in `src/data/districts.ts` were worked out from that timetable:
5616 of 5760 times are the same minute, and the other 144 are one minute to the safe side. The table is in `scripts/ramadan-1448.json`.
**Only Ramadan 1448 was compared.** With GPS the times are for the spot itself, so they can differ from the district's table by a few minutes.
Outside Bangladesh, "Automatic" takes the method of the country, told from the time zone.

### The recitation checker

`reciteCheck.ts` (download and result), `reciteWorker.ts` (runs the models), `reciteAlign.ts` (which word, letter and vowel was heard).
Two models, 200 MB together, at fixed versions with their fingerprint checked, in pieces, so a stopped download goes on:

- `mrmuminov/quran-fastconformer-ctc-ar` (CC BY 4.0, from NVIDIA's Arabic FastConformer) decides about words and letters.
- `ridloabelian/quran-recitation-align-v2` (Apache 2.0) decides about the vowels, in voices it can follow.

Phones with 2 GB of memory or less, or where the big model failed to start twice, use only the small one. Measured on this computer:

| Test | Result |
| --- | --- |
| Well-known reciters, complete (43 ayahs of 4 reciters, 668 words) | no wrong mark |
| One word left out / replaced (40 each) | 40 / 40 found |
| One wrong vowel (spliced in, one reciter, 66) | 59 found |
| Ordinary people, labelled correct (54 recordings, 215 words) | 3 "missed", 21 "say again" (2.5: 30 and 66) |

It is not perfect and does not judge tajweed; the page says so. The vowels could be followed in only 18 of those 54 recordings.

## Before a public release

- Get permission from the tafsir publishers, and check the terms of the Quran text and translations.
- Someone knowledgeable should check the Bangla Al-Mukhtasar (about 1,500 broken letters were repaired by
  `scripts/build-tafsir.mjs`), and the religious wording written in Bangla.
- A tajweed teacher should check the mouth drawings (`src/lib/mouth.ts`) and the rules (`src/lib/pronounce.ts`).
- Check the terms of the recitations (everyayah.com) and of quran.com's word recordings and meanings. Its API v4 is marked as
  deprecated; the app only shows the meaning of a word when the answer comes, and works without it.
- Build without `VITE_TEST_TOOLS=1` (it shows test tools on the login page).
- Add a contact address to the privacy page, publish that page at a public address for Google Play, and get a domain.
- Shop: fill in `NEXT_PUBLIC_WHATSAPP`, `STORE_EMAIL` and `STORE_ADDRESS` in Render, connect SMS and payments (`store/README.md`), replace the
  sample products, and check the promises (delivery times, hours, returns). Shop accounts made before 2.7 may have a phone number
  that was never proven, because the code was shown on the screen then.
- `USE_EXACT_ALARM` is in the app since 2.6, so reminders are on time without asking. Google Play only allows it for alarm and calendar
  apps: explain there that prayer reminders are the main purpose, or take it out of the manifest.
- Find a complete Bangla text for the hadiths marked as a part.
- Check that the old Google client secret was deleted.
- The APKs are debug builds. Google Play needs a release build with its own signing key.

## Setting up another computer

1. Install Git, Node 24, JDK 21 and the Android SDK (platform 37, build-tools 36). Log in to GitHub with `gh auth login`.
2. `git clone https://github.com/NihadAdnan/noor-app.git`, then run `npm install` in `noor-app/` and in `store/`.
3. **Copy the signing key from the first computer:** `.android/debug.keystore` in the Windows user folder, to the same place on the
   new one. Do it before building an APK. With another key, Android refuses the update, and uninstalling the old app deletes its data.
   Copy it privately (for example on a USB stick), never into this repository. To check it, the SHA-256 that
   `apksigner verify --print-certs` shows for an APK must begin with `615c90ae` and end with `f417cfd4`.
4. Create `noor-app/.env.development.local`:

   ```
   VITE_STORE_URL=http://localhost:3000
   VITE_LIBRARY_URL=https://noor-app-library.pages.dev
   ```

   The second line makes hadiths and tafsir open without building the library on that computer.
5. Copy `store/.env.example` to `store/.env.local`, set `ADMIN_PASSWORD` and `SESSION_SECRET` to anything, and leave `DATABASE_URL`
   empty for a local test database. Then run `npm run db:setup` in `store/`.
6. Create `noor-app/android/local.properties` with `sdk.dir=` and the path of the Android SDK.
7. Run `npm run dev` in both folders: app at http://localhost:5173, store at http://localhost:3000.

The computer used for 2.6 to 2.10 has no signing key, no Cloudflare login and no `library/v1`. Its Node, JDK and Android SDK are in the
folder `android-build` of the Windows user, with `build-apk.sh` (runs Gradle with the right JDK) and an Android 14 emulator (`avd/noor.avd`). It is not in git. `npx cap sync` needs the Node 24
in that folder (the computer's own Node is 22). If the folder is gone, download those tools again.

Only on the first computer: the design skills for Claude (Anthropic's frontend-design, Vercel's web-design-guidelines, Impeccable),
the Cloudflare login, the local test database of the store, and the browser test scripts. None of them is needed to continue.

## Publishing a version

1. Raise `versionCode` and `versionName` in `noor-app/android/app/build.gradle`, and `APP_VERSION` in `noor-app/src/lib/appInfo.ts`.
2. In `noor-app/` (Git Bash): `VITE_TEST_TOOLS=1 npm run build && npx cap sync android`, then in `android/`: `./gradlew clean assembleDebug`.
   **Without Noor's signing key** (see "Setting up another computer", step 3) add `-PsideBySide`: it makes the separate app "Noor Test"
   (without `clean` the APK keeps old files and grows).
   The library address comes from `.env.production`.
3. Run the checks under "How to test". Check the version and signature of the APK, and that it contains the new build.
4. Commit and push to `main`, then:
   `gh release create v3.0-test Noor-3.0-test.apk --prerelease --target main --title "Noor 3.0 (test build)" --notes-file notes.md`

### The web version (for iPhones)

https://nihadadnan.github.io/noor-app/ is the branch `gh-pages` (`APP_VERSION` is shown in More, About), built without `VITE_TEST_TOOLS`. On an iPhone: open it in Safari,
Share, "Add to Home Screen". It does not update by itself: run `npm run build`, replace all files of that branch with `dist/` (keep
`.nojekyll`) and push. It has no reminders on an iPhone and no widgets. After the first visit it opens without internet; hadiths and
recitations need it unless they were saved. **Not tested on a real iPhone.**

## The library on Cloudflare

- Address: https://noor-app-library.pages.dev (Cloudflare Pages project `noor-app-library`, free plan, 16,111 files; the limit is 20,000).
- The app keeps these files for good, so **never change a file inside `v1`**. New texts go in a new version: change `VERSION` in
  `noor-app/src/lib/library.ts` and the output folder in the three `scripts/build-*.mjs`.
- **An upload replaces the whole site.** Never upload from a computer where `library/v1` is missing or incomplete: hadiths and tafsir
  would stop opening in every installed app. `npm run library` in `noor-app/` rebuilds it (needs internet; it should give
  31,475 hadiths). Two versions together would pass the file limit, so plan that first.
- Upload, after `npx wrangler login`:
  `npx wrangler pages deploy library --project-name=noor-app-library --branch=main`
- Errors 522 in the first minute after an upload are normal.
