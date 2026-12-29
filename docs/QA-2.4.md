# Full test before version 2.4 (30 December 2026)

Every issue that was found, and what was done. "Library" means the hadith files on Cloudflare.

## Quran, hadith and tafsir

| # | Issue | Result |
|---|---|---|
| 1 | About 6,600 false small meems after ordinary tanween in the Arabic Quran text | Fixed: text is now exactly Tanzil Uthmani 1.1, 0 differences in 6,236 ayahs |
| 2 | The pronunciation lesson was wrong for 151 words ending in نٍ | Fixed |
| 3 | English of another hadith under some hadiths (Bukhari 2624, Nasai, Tirmidhi, Muslim 2525a) | Fixed |
| 4 | About 64 entries in Malik showed comments that belong to the entry before | Fixed from a second copy, or left out with a note |
| 5 | Bangla of another hadith (Bukhari, Abu Dawud, Malik and others) | Moved to its own hadith; where the right text is not known it is left out |
| 6 | Bangla that covers only a part of the hadith (about 190) | Marked, and the full English is shown with it |
| 7 | About 1,128 Bukhari texts in Bangla began with the heading of the chapter | Fixed |
| 8 | Arabic cut off in the middle of a sentence in 21 hadiths; Tirmidhi 2521 had other Arabic | Completed from a third copy |
| 9 | Small spelling mistakes in narrators' names in Bangla (Nasai 3572, 1907; Malik 526) | **Open**: a translator's text is not reworded |
| 10 | When a surah could not be opened, the app could show other texts | Removed: it now says so and offers to try again |
| 11 | নামাজ, নামায and সালাত gave different search results | Fixed: one word in every spelling |
| 12 | The daily verses had other Bangla than the Quran page; a typing mistake in 2:201 | Fixed |
| 13 | The credit that Tanzil requires was missing | Added |

## Prayer times and reminders

| # | Issue | Result |
|---|---|---|
| 14 | Far north in summer: Fajr and Isha at the same minute (London), and a crash north of the Arctic Circle | Fixed |
| 15 | Umm al-Qura: Isha 30 minutes too early in Ramadan | Fixed |
| 16 | Android 14 and later may hold a reminder back for up to an hour. The app only said "a few minutes", and only under More | Fixed: Today asks for the permission, and the wording is true |

## App

| # | Issue | Result |
|---|---|---|
| 17 | Damaged saved data could keep the app from opening | Fixed |
| 18 | Meaning and number of ayahs were cut off in the surah list on small phones or with large text | Fixed |
| 19 | Very quick taps on the tasbih could be lost (21 of 100 in the test) | Fixed: 100 of 100 |

## Store

| # | Issue | Result |
|---|---|---|
| 20 | The login check of the admin area was only in the layout, which does not protect the pages themselves | Fixed: every page checks it |
| 21 | Many guesses of an SMS code at the same moment were not all counted | Fixed |
| 22 | Cancelling an order twice at once could add the stock twice; a cancelled order that was brought back did not take its stock again | Fixed |
| 23 | No security headers | Added |
| 24 | The "Get app" banner had the old green icon | Fixed |

## What was tested

- Quran Arabic and English against Tanzil. Arabic of all 31,475 hadiths against two other copies. 45 duas, 43 reminder texts, 99 Names,
  chapter and surah names, alignment of all five tafsir books.
- Prayer times for 8 cities and 6 dates against aladhan.com: within 1 minute, Asr up to 2 near the equinox. Order of the times on
  1,830 days, Qibla for 6 cities, magnetic correction, Hijri dates, widget schedule over clock changes, juz borders.
- 18 pages in Bangla and English, dark and light, at 320, 360, 390, 768, 844 (sideways) and 1280 px, and with 130% text:
  overflow, names of buttons, touch size, cut text, mixed languages, headings, errors. Contrast in both themes.
- No internet and "Try again", strange search texts, 120 quick page changes, memory.
- Android 14 emulator: update from 2.3 with all data kept, back button, sideways, large text, a real reminder with the app closed,
  reminders after a restart.
- Store on the laptop: about 3,300 requests from up to 40 visitors at once without a failure, wrong input, parallel guesses and
  saves, one whole order and its cancellation.

## Not tested

A real phone, widgets on a home screen, the microphone, "Listen on repeat" with the screen locked, the compass sensor,
and the live store and library under load (on purpose).
