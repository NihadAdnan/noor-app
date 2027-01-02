# Noor: instructions for Claude

Read [HANDOVER.md](HANDOVER.md) first. It says where the work stopped, what is still open, and what a new computer needs.
Update it whenever a version is finished or something important changes. This repository is public: never write keys,
passwords, email addresses or other personal details in it.

## The project

- `noor-app/`: the Islamic companion app (React 19, Vite, TypeScript, Capacitor for Android). See `noor-app/README.md`.
- `store/`: the Barakah shop, and the accounts for the app's tracker (Next.js 16). See `store/README.md` and `store/AGENTS.md`.
- `library/`: the hadith, tafsir and search files on Cloudflare. `library/v1` is generated and not in git.

## How the owner likes to work

- Commit, push, publish and upload **only when the owner asks**. Finish and test on the laptop first, then ask.
- Use plain, short, simple English in messages. After a change, say what to look at and where.
- If something you said turns out to be wrong, say so.
- "Publish the APK" means a GitHub pre-release with a direct download link (steps in HANDOVER.md).
- Never ask for keys or passwords in the chat. They go in Render's environment settings.
- Every admin page and action of the store begins with `await requireAdmin()`.
- Don't touch the live store's database or its users' data.

## Design rules

- One look everywhere: midnight blue and gold, dark first, light also supported. No green theme, and no separate colour per page.
  The one exception, asked for by the owner: the Qibla page turns green when the phone faces the Qibla and red when it does not.
- Calm, simple and self-explanatory. Inspired by Islamic geometry, never a generic template.
- The owner found too much calligraphy and decoration overwhelming (2.3). Every page starts with one plain title (`PageTitle`).
  No pictures: Today has a plain sky in the colours of the hour. Arabic is for Quran, hadith, duas and names, not for decoration.
- A label must be true: "Normal" speed is really the reciter's normal pace, and "Slow" is really slower.
- No half-empty pages or gaps. No pagination anywhere (the owner does not want it): a long list is one list with the handle at the side (`FastScroll`).
- The tafsir is read, not spoken: no phone voice. Listening, transliteration and explanation go on to the next ayah by themselves, with a pause button.
- Arabic is right to left in a proper Arabic font, never letter-spaced. Never cut off Quran text or put it over a busy background.
- Contrast WCAG AA, touch targets at least 44px, and it must work on a 360px phone, sideways, on a laptop and with large text.
- Every interface text goes through `t('English text')` and needs its Bangla in `noor-app/src/i18n/bn.ts`.

## Religious content

- Only authentic texts, always with a reference. Never reword, shorten or invent Quran, hadith or tafsir text.
- Run `npm run check-texts` in `noor-app/` after any change near these texts. How they are made and corrected: "Sacred texts" in HANDOVER.md.
- Notifications and widgets never show a location. Forbidden prayer times are only marked during those times.
