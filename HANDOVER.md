# Handover

Last updated: 29 December 2026, after version 2.3.

## Where things stand

- **Everything is on `main`.** Version 2.3 (Android version code 16) is published as the pre-release `v2.3-test`:
  https://github.com/NihadAdnan/noor-app/releases/tag/v2.3-test
- **2.0:** midnight blue and gold design on every page.
- **2.1:** tafsir (Bangla and English, short or detailed, with Listen), hadiths and tafsir moved out of the app to
  Cloudflare, offline saving, 20 fixes from a full review, About page. The APK went from 37 MB to 9 MB.
- **2.2:** long hadiths fold ("Read the full hadith"), quoted words in gold, the notes of Tirmidhi and Abu Dawud in their own
  section, and one compact page bar for all lists.
- **2.3:** Memorize (hifz), opened from the Quran page: a plan by juz or surah, each ayah in four steps (listen, repeat, hide,
  recite), a moving mouth for every letter, and revision after 1, 3, 7, 15 and 30 days. No login; progress stays on the phone.
  The whole design is calmer: one plain title per page, one picture (Today), no decorative calligraphy.
- The live store, https://noor-store.onrender.com, deploys by itself when a push to `main` changes `store/**`.

## Next

1. **Waiting for the owner's answer:** should the hadith search treat নামাজ, নামায and সালাত as the same word? Today নামাজ finds
   nothing in Bukhari, because its translation says সালাত. Search code: `noor-app/src/lib/searchText.ts` and `hadithApi.ts`.
   Changing the words in the search files needs a new library version; widening the typed word in the app does not.
2. **Waiting for the owner's phone test of 2.1 to 2.3:** recording in Memorize (microphone permission), "Listen on repeat" with the
   screen locked, the page bar, long hadiths, Listen in Bangla (the phone needs a Bangla voice), and offline books.
   None of this was tested on a real phone.
3. An idea the owner accepted for later: login only to back up the Memorize progress.

## Before a public release

- Get permission from the tafsir publishers, and check the terms of the Quran text and translations.
- Someone knowledgeable should check the Bangla Al-Mukhtasar (about 1,500 broken letters were repaired by
  `scripts/build-tafsir.mjs`), how Listen reads short forms such as রাঃ, and the religious wording written in Bangla.
- A tajweed teacher should check the mouth drawings (`src/lib/mouth.ts`) and the rules (`src/lib/pronounce.ts`).
- Check the terms of the recitations (everyayah.com) and of quran.com's word recordings and meanings. Its API v4 is marked as
  deprecated; the app only shows the meaning of a word when the answer comes, and works without it.
- Leave out the notification test button (`NotificationTester`): build without `VITE_TEST_TOOLS=1`.
- Add a contact address to the privacy page, publish that page at a public address for Google Play, and get a domain.
- Fill in the `[bracketed]` texts on the store's About, Contact and other pages. Payments and SMS are still in test mode.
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

Only on the first computer: the design skills for Claude (Anthropic's frontend-design, Vercel's web-design-guidelines, Impeccable),
the Cloudflare login, the local test database of the store, and the browser test scripts. None of them is needed to continue.

## Publishing a version

1. Raise `versionCode` and `versionName` in `noor-app/android/app/build.gradle`, and `APP_VERSION` in `noor-app/src/lib/appInfo.ts`.
2. In `noor-app/` (Git Bash): `VITE_TEST_TOOLS=1 npm run build && npx cap sync android`, then in `android/`: `./gradlew assembleDebug`.
   The library address comes from `.env.production`.
3. Check the version and signature of the APK, and that it contains the new build.
4. Commit and push to `main`, then:
   `gh release create v2.4-test Noor-2.4-test.apk --prerelease --target main --title "Noor 2.4 (test build)" --notes-file notes.md`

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
