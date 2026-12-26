import type { IslamicEventDef } from '../lib/prayerUtils';
import type { CityLocation, SurahDetail, SurahSummary, TasbihPreset } from '../types';

export const PRESET_CITIES: CityLocation[] = [
  { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125, timeZone: 'Asia/Dhaka' },
  { name: 'Chattogram', country: 'Bangladesh', lat: 22.3569, lng: 91.7832, timeZone: 'Asia/Dhaka' },
  { name: 'Sylhet', country: 'Bangladesh', lat: 24.8949, lng: 91.8687, timeZone: 'Asia/Dhaka' },
  { name: 'Rajshahi', country: 'Bangladesh', lat: 24.3745, lng: 88.6042, timeZone: 'Asia/Dhaka' },
  { name: 'Khulna', country: 'Bangladesh', lat: 22.8456, lng: 89.5403, timeZone: 'Asia/Dhaka' },
  { name: 'Barishal', country: 'Bangladesh', lat: 22.7010, lng: 90.3535, timeZone: 'Asia/Dhaka' },
  { name: 'Rangpur', country: 'Bangladesh', lat: 25.7439, lng: 89.2752, timeZone: 'Asia/Dhaka' },
  { name: 'Mymensingh', country: 'Bangladesh', lat: 24.7471, lng: 90.4203, timeZone: 'Asia/Dhaka' },
  { name: 'Makkah', country: 'Saudi Arabia', lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh' },
  { name: 'Madinah', country: 'Saudi Arabia', lat: 24.4672, lng: 39.6112, timeZone: 'Asia/Riyadh' },
  { name: 'London', country: 'United Kingdom', lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' },
  { name: 'New York', country: 'United States', lat: 40.7128, lng: -74.0060, timeZone: 'America/New_York' },
  { name: 'Kuala Lumpur', country: 'Malaysia', lat: 3.1390, lng: 101.6869, timeZone: 'Asia/Kuala_Lumpur' }
];

export const DAILY_VERSES = [
  {
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    english: 'For indeed, with hardship [will be] ease. Indeed, with hardship [will be] ease.',
    bangla: 'নিশ্চয়ই কষ্টের সাথেই রয়েছে স্বস্তি। অবশ্যই কষ্টের সাথে রয়েছে স্বস্তি।',
    reference: 'Ash-Sharh 94:5–6',
    surah: 94,
    ayah: 5
  },
  {
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    bangla: 'জেনে রাখো, আল্লাহর স্মরণেই অন্তরসমূহ প্রশান্তি লাভ করে।',
    reference: 'Ar-Ra\'d 13:28',
    surah: 13,
    ayah: 28
  },
  {
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    english: 'And whoever relies upon Allah — then He is sufficient for him.',
    bangla: 'আর যে ব্যক্তি আল্লাহর ওপর ভরসা করে, তার জন্য তিনিই যথেষ্ট।',
    reference: 'At-Talaq 65:3',
    surah: 65,
    ayah: 3
  },
  {
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    english: 'Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire.',
    bangla: 'হে আমাদের রব, আমাদেরকে দুনিয়াতে কল্যাণ দান করুন এবং আখিরাতেও কল্যাণ দান করুন এবং আমাদেরকে জাহান্নামের আজাব থেকে রক্ষা করুন।',
    reference: 'Al-Baqarah 2:201',
    surah: 2,
    ayah: 201
  }
];

/** Arabic and Bangla are the passages of the same hadiths in public/hadith */
export const DAILY_HADITHS = [
  {
    text: 'The best among you are those who have the best manners and character.',
    source: 'Sahih al-Bukhari 3559',
    arabic: 'إِنَّ مِنْ خِيَارِكُمْ أَحْسَنَكُمْ أَخْلاَقًا',
    bangla: 'তোমাদের মধ্যে সেই ব্যক্তিই সর্বোত্তম যে নৈতিকতায় সর্বোত্তম।',
    view: { book: 'bukhari', chapter: 61, target: '3559' }
  },
  {
    text: 'Purity is half of faith, and praise be to Allah fills the scale.',
    source: 'Sahih Muslim 223',
    arabic: 'الطُّهُورُ شَطْرُ الإِيمَانِ وَالْحَمْدُ لِلَّهِ تَمْلأُ الْمِيزَانَ',
    bangla: 'পবিত্রতা হল ঈমানের অর্ধেক অংশ। আলহামদু লিল্লা-হ মিযানের পরিমাপকে পরিপূর্ণ করে দিবে।',
    view: { book: 'muslim', chapter: 2, target: '223' }
  },
  {
    text: 'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
    source: 'Sahih al-Bukhari 6464',
    arabic: 'وَأَنَّ أَحَبَّ الأَعْمَالِ أَدْوَمُهَا إِلَى اللَّهِ، وَإِنْ قَلَّ',
    bangla: 'আল্লাহর কাছে সর্বাধিক প্রিয় ‘আমল হলো, যা সদাসর্বদা নিয়মিত করা হয় যদিও তা অল্প হয়।',
    view: { book: 'bukhari', chapter: 81, target: '6464' }
  },
  {
    text: 'Whoever relieves a believer’s distress of the distressful aspects of this world, Allah will rescue him from a difficulty of the difficulties of the Hereafter.',
    source: 'Sahih Muslim 2699',
    arabic: 'مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللَّهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ',
    bangla: 'যে লোক কোন ঈমানদারের দুনিয়া থেকে কোন মুসীবাত দূর করে দিবে, আল্লাহ তা’আলা বিচার দিবসে তার থেকে মুসীবাত সরিয়ে দিবেন।',
    view: { book: 'muslim', chapter: 48, target: '2699a' }
  }
];

export const TASBIH_PRESETS: TasbihPreset[] = [
  {
    id: 'subhanallah',
    label: 'SubhanAllah',
    arabic: 'سُبْحَانَ اللَّهِ',
    meaning: 'Glory be to Allah',
    banglaMeaning: 'আল্লাহ পবিত্র',
    defaultGoal: 33,
    virtue: 'The Prophet ﷺ said that the phrases dearest to Allah are four: SubhanAllah, Alhamdulillah, La ilaha illallah and Allahu Akbar.',
    reference: 'Sahih Muslim 2137a',
    hadith: { book: 'muslim', chapter: 38, target: '2137a' }
  },
  {
    id: 'alhamdulillah',
    label: 'Alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    meaning: 'All praise is due to Allah',
    banglaMeaning: 'সমস্ত প্রশংসা আল্লাহর জন্য',
    defaultGoal: 33,
    virtue: 'The Prophet ﷺ said that the phrases dearest to Allah are four: SubhanAllah, Alhamdulillah, La ilaha illallah and Allahu Akbar.',
    reference: 'Sahih Muslim 2137a',
    hadith: { book: 'muslim', chapter: 38, target: '2137a' }
  },
  {
    id: 'allahuakbar',
    label: 'Allahu Akbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    meaning: 'Allah is the Greatest',
    banglaMeaning: 'আল্লাহ সর্বশ্রেষ্ঠ',
    defaultGoal: 34,
    virtue: 'The Prophet ﷺ said that the phrases dearest to Allah are four: SubhanAllah, Alhamdulillah, La ilaha illallah and Allahu Akbar.',
    reference: 'Sahih Muslim 2137a',
    hadith: { book: 'muslim', chapter: 38, target: '2137a' }
  },
  {
    id: 'astaghfirullah',
    label: 'Astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    meaning: 'I seek forgiveness from Allah',
    banglaMeaning: 'আমি আল্লাহর কাছে ক্ষমা প্রার্থনা করছি',
    defaultGoal: 100,
    virtue: 'The Prophet ﷺ told people to turn to Allah in repentance, and said that he himself did so a hundred times a day.',
    reference: 'Sahih Muslim 2702b',
    hadith: { book: 'muslim', chapter: 48, target: '2702b' }
  },
  {
    id: 'salawat',
    label: 'Durood / Salawat',
    arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ',
    meaning: 'O Allah, send blessings upon Muhammad',
    banglaMeaning: 'হে আল্লাহ, মুহাম্মাদ (সা.)-এর ওপর রহমত বর্ষণ করুন',
    defaultGoal: 100,
    virtue: 'Whoever sends one blessing on the Prophet ﷺ, Allah blesses that person ten times.',
    reference: 'Sahih Muslim 408',
    hadith: { book: 'muslim', chapter: 4, target: '408' }
  },
  {
    id: 'bihamdihi',
    label: 'SubhanAllahi wa bihamdihi',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    meaning: 'Glory and praise be to Allah',
    banglaMeaning: 'আল্লাহ পবিত্র এবং সমস্ত প্রশংসা তাঁরই',
    defaultGoal: 100,
    virtue: 'Whoever says it a hundred times in a day has their sins forgiven, even if they are as much as the foam of the sea.',
    reference: 'Sahih al-Bukhari 6405',
    hadith: { book: 'bukhari', chapter: 80, target: '6405' }
  },
  {
    id: 'tahlil',
    label: 'La ilaha illallah',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    meaning: 'There is no god but Allah alone, without partner. His is the dominion and the praise, and He has power over all things',
    banglaMeaning: 'আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি একক, তাঁর কোনো শরিক নেই; রাজত্ব ও প্রশংসা তাঁরই এবং তিনি সবকিছুর ওপর ক্ষমতাবান',
    defaultGoal: 100,
    virtue: 'Saying it a hundred times in a day brings a reward like freeing ten slaves, a hundred good deeds written, a hundred bad deeds erased, and protection from Satan until evening.',
    reference: 'Sahih al-Bukhari 6403',
    hadith: { book: 'bukhari', chapter: 80, target: '6403' }
  },
  {
    id: 'hawqala',
    label: 'La hawla wa la quwwata',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    meaning: 'There is no might or power except with Allah',
    banglaMeaning: 'আল্লাহর সাহায্য ছাড়া কোনো উপায় ও শক্তি নেই',
    defaultGoal: 100,
    virtue: 'The Prophet ﷺ called it one of the treasures of Paradise.',
    reference: 'Sahih al-Bukhari 6384',
    hadith: { book: 'bukhari', chapter: 80, target: '6384' }
  }
];

// Hijri month (1-12) and day; the Gregorian dates are worked out at runtime.
export const ISLAMIC_EVENTS: IslamicEventDef[] = [
  { name: 'Islamic New Year', month: 1, day: 1 },
  { name: 'Ashura', month: 1, day: 10, note: 'Fasting today is recommended, along with the 9th (Muslim 1134a, 1162b).' },
  { name: 'Laylat al-Miraj', month: 7, day: 27, night: true, note: 'The exact date of the Night Journey is not established in authentic hadith.' },
  { name: "Shab-e-Barat (15 Sha'ban)", month: 8, day: 15, night: true, note: 'Scholars differ about special worship on this night.' },
  { name: 'Start of Ramadan', month: 9, day: 1 },
  { name: 'Laylat al-Qadr (27th night)', month: 9, day: 27, night: true, note: 'The exact night is not certain. Seek it in the odd nights of the last ten (Bukhari 2017).' },
  { name: 'Eid al-Fitr', month: 10, day: 1 },
  { name: 'Day of Arafah', month: 12, day: 9, note: 'Fasting today is recommended for those not on Hajj (Muslim 1162b).' },
  { name: 'Eid al-Adha', month: 12, day: 10 }
];

export const OFFLINE_SURAH_INDEX: SurahSummary[] = [
  { number: 1, name: 'سُورَةُ ٱلْفَاتِحَةِ', englishName: 'Al-Fatihah', englishNameTranslation: 'The Opening', numberOfAyahs: 7, revelationType: 'Meccan' },
  { number: 2, name: 'سُورَةُ البَقَرَةِ', englishName: 'Al-Baqarah', englishNameTranslation: 'The Cow', numberOfAyahs: 286, revelationType: 'Medinan' },
  { number: 18, name: 'سُورَةُ الكَهْفِ', englishName: 'Al-Kahf', englishNameTranslation: 'The Cave', numberOfAyahs: 110, revelationType: 'Meccan' },
  { number: 36, name: 'سُورَةُ يسٓ', englishName: 'Ya-Sin', englishNameTranslation: 'Yaseen', numberOfAyahs: 83, revelationType: 'Meccan' },
  { number: 55, name: 'سُورَةُ الرَّحْمَٰنِ', englishName: 'Ar-Rahman', englishNameTranslation: 'The Beneficent', numberOfAyahs: 78, revelationType: 'Medinan' },
  { number: 67, name: 'سُورَةُ المُلْكِ', englishName: 'Al-Mulk', englishNameTranslation: 'The Sovereignty', numberOfAyahs: 30, revelationType: 'Meccan' },
  { number: 94, name: 'سُورَةُ الشَّرْحِ', englishName: 'Ash-Sharh', englishNameTranslation: 'The Relief', numberOfAyahs: 8, revelationType: 'Meccan' },
  { number: 112, name: 'سُورَةُ الإِخْلَاصِ', englishName: 'Al-Ikhlas', englishNameTranslation: 'Sincerity', numberOfAyahs: 4, revelationType: 'Meccan' },
  { number: 113, name: 'سُورَةُ الفَلَقِ', englishName: 'Al-Falaq', englishNameTranslation: 'The Dawn', numberOfAyahs: 5, revelationType: 'Meccan' },
  { number: 114, name: 'سُورَةُ النَّاسِ', englishName: 'An-Nas', englishNameTranslation: 'Mankind', numberOfAyahs: 6, revelationType: 'Meccan' }
];

export const OFFLINE_SURAH_DETAILS: Record<number, SurahDetail> = {
  1: {
    meta: OFFLINE_SURAH_INDEX[0],
    isOfflineFallback: true,
    ayahs: [
      { numberInSurah: 1, arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.', bangla: 'শুরু করছি আল্লাহর নামে যিনি পরম করুণাময়, অতি দয়ালু।' },
      { numberInSurah: 2, arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', english: '[All] praise is [due] to Allah, Lord of the worlds —', bangla: 'যাবতীয় প্রশংসা আল্লাহ তা’আলার যিনি সকল সৃষ্টি জগতের পালনকর্তা।' },
      { numberInSurah: 3, arabic: 'الرَّحْمَٰنِ الرَّحِيمِ', english: 'The Entirely Merciful, the Especially Merciful,', bangla: 'যিনি নিতান্ত মেহেরবান ও দয়ালু।' },
      { numberInSurah: 4, arabic: 'مَالِكِ يَوْمِ الدِّينِ', english: 'Sovereign of the Day of Recompense.', bangla: 'যিনি বিচার দিনের মালিক।' },
      { numberInSurah: 5, arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', english: 'It is You we worship and You we ask for help.', bangla: 'আমরা একমাত্র তোমারই ইবাদত করি এবং শুধুমাত্র তোমারই সাহায্য প্রার্থনা করি।' },
      { numberInSurah: 6, arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', english: 'Guide us to the straight path —', bangla: 'আমাদেরকে সরল পথ দেখাও,' },
      { numberInSurah: 7, arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', english: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.', bangla: 'সে সমস্ত লোকের পথ, যাদেরকে তুমি নেয়ামত দান করেছ; তাদের পথ নয়, যাদের প্রতি তোমার গজব নাযিল হয়েছে এবং যারা পথভ্রষ্ট হয়েছে।' }
    ]
  },
  112: {
    meta: OFFLINE_SURAH_INDEX[7],
    isOfflineFallback: true,
    ayahs: [
      { numberInSurah: 1, arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ', english: 'Say, "He is Allah, [who is] One,', bangla: 'বলুন, তিনি আল্লাহ, এক।' },
      { numberInSurah: 2, arabic: 'اللَّهُ الصَّمَدُ', english: 'Allah, the Eternal Refuge.', bangla: 'আল্লাহ অমুখাপেক্ষী।' },
      { numberInSurah: 3, arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ', english: 'He neither begets nor is born,', bangla: 'তিনি কাউকে জন্ম দেননি এবং কেউ তাঁকে জন্ম দেয়নি।' },
      { numberInSurah: 4, arabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', english: 'Nor is there to Him any equivalent."', bangla: 'এবং তাঁর সমতুল্য কেউ নেই।' }
    ]
  }
};
