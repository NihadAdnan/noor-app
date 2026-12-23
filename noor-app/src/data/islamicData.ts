import type { IslamicEventDef } from '../lib/prayerUtils';
import type { CityLocation, DuaItem, NameOfAllah, SurahDetail, SurahSummary, TasbihPreset } from '../types';

export const PRESET_CITIES: CityLocation[] = [
  { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125, timeZone: 'Asia/Dhaka' },
  { name: 'Chattogram', country: 'Bangladesh', lat: 22.3569, lng: 91.7832, timeZone: 'Asia/Dhaka' },
  { name: 'Sylhet', country: 'Bangladesh', lat: 24.8949, lng: 91.8687, timeZone: 'Asia/Dhaka' },
  { name: 'Rajshahi', country: 'Bangladesh', lat: 24.3745, lng: 88.6042, timeZone: 'Asia/Dhaka' },
  { name: 'Khulna', country: 'Bangladesh', lat: 22.8456, lng: 89.5403, timeZone: 'Asia/Dhaka' },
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
    reference: 'Ash-Sharh 94:5–6'
  },
  {
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    english: 'Unquestionably, by the remembrance of Allah hearts are assured.',
    bangla: 'জেনে রাখো, আল্লাহর স্মরণেই অন্তরসমূহ প্রশান্তি লাভ করে।',
    reference: 'Ar-Ra\'d 13:28'
  },
  {
    arabic: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ',
    english: 'And whoever relies upon Allah — then He is sufficient for him.',
    bangla: 'আর যে ব্যক্তি আল্লাহর ওপর ভরসা করে, তার জন্য তিনিই যথেষ্ট।',
    reference: 'At-Talaq 65:3'
  },
  {
    arabic: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ',
    english: 'Our Lord, give us in this world [that which is] good and in the Hereafter [that which is] good and protect us from the punishment of the Fire.',
    bangla: 'হে আমাদের রব, আমাদেরকে দুনিয়াতে কল্যাণ দান করুন এবং আখিরাতেও কল্যাণ দান করুন এবং আমাদেরকে জাহান্নামের আজাব থেকে রক্ষা করুন।',
    reference: 'Al-Baqarah 2:201'
  }
];

export const DAILY_HADITHS = [
  {
    text: 'The best among you are those who have the best manners and character.',
    source: 'Sahih al-Bukhari 3559'
  },
  {
    text: 'Purity is half of faith, and praise be to Allah fills the scale.',
    source: 'Sahih Muslim 223'
  },
  {
    text: 'The most beloved deeds to Allah are those that are most consistent, even if they are small.',
    source: 'Sahih al-Bukhari 6464'
  },
  {
    text: 'Whoever relieves a believer’s distress of the distressful aspects of this world, Allah will rescue him from a difficulty of the difficulties of the Hereafter.',
    source: 'Sahih Muslim 2699'
  }
];

export const TASBIH_PRESETS: TasbihPreset[] = [
  {
    id: 'subhanallah',
    label: 'SubhanAllah',
    arabic: 'سُبْحَانَ اللَّهِ',
    meaning: 'Glory be to Allah',
    banglaMeaning: 'আল্লাহ পবিত্র',
    defaultGoal: 33
  },
  {
    id: 'alhamdulillah',
    label: 'Alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    meaning: 'All praise is due to Allah',
    banglaMeaning: 'সমস্ত প্রশংসা আল্লাহর জন্য',
    defaultGoal: 33
  },
  {
    id: 'allahuakbar',
    label: 'Allahu Akbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    meaning: 'Allah is the Greatest',
    banglaMeaning: 'আল্লাহ সর্বশ্রেষ্ঠ',
    defaultGoal: 34
  },
  {
    id: 'astaghfirullah',
    label: 'Astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    meaning: 'I seek forgiveness from Allah',
    banglaMeaning: 'আমি আল্লাহর কাছে ক্ষমা প্রার্থনা করছি',
    defaultGoal: 99
  },
  {
    id: 'salawat',
    label: 'Durood / Salawat',
    arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ',
    meaning: 'O Allah, send blessings upon Muhammad',
    banglaMeaning: 'হে আল্লাহ, মুহাম্মদ (সা.)-এর ওপর দরুদ ও শান্তি বর্ষণ করুন',
    defaultGoal: 100
  }
];

export const DUAS_DATA: DuaItem[] = [
  {
    id: 'dua-morning',
    category: 'Morning & Evening',
    title: 'Gratitude in the Morning',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    transliteration: 'Alhamdu lillahil-ladhi ahyana ba\'da ma amatana wa ilayhin-nushur',
    english: 'All praise is for Allah who gave us life after having taken it from us and unto Him is the resurrection.',
    bangla: 'সমস্ত প্রশংসা আল্লাহর জন্য যিনি আমাদেরকে মৃত্যুর পর পুনরায় জীবন দান করেছেন এবং তাঁরই দিকে আমাদের পুনরুত্থান।',
    reference: 'Sahih al-Bukhari 6312'
  },
  {
    id: 'dua-eating',
    category: 'Meals',
    title: 'Before Eating',
    arabic: 'بِسْمِ اللَّهِ',
    transliteration: 'Bismillah',
    english: 'In the name of Allah. (If forgotten at the start: Bismillahi awwalahu wa akhirahu.)',
    bangla: 'আল্লাহর নামে শুরু করছি। (ভুলে গেলে: বিসমিল্লাহি আউয়ালাহু ওয়া আখিরাহু।)',
    reference: 'Sunan Abi Dawud 3767'
  },
  {
    id: 'dua-after-eating',
    category: 'Meals',
    title: 'After Eating',
    arabic: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ',
    transliteration: 'Alhamdu lillahil-ladhi at\'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah',
    english: 'All praise is due to Allah who has given me this food and sustained me with it without any effort or power on my part.',
    bangla: 'সমস্ত প্রশংসা আল্লাহর জন্য যিনি আমাকে এই খাবার খাইয়েছেন এবং আমার কোনো শক্তি ও সামর্থ্য ছাড়াই আমাকে রিজিক দান করেছেন।',
    reference: 'Jami` at-Tirmidhi 3458'
  },
  {
    id: 'dua-sleep',
    category: 'Sleep',
    title: 'Before Sleeping',
    arabic: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    transliteration: 'Bismika Allahumma amutu wa ahya',
    english: 'In Your name, O Allah, I die and I live.',
    bangla: 'হে আল্লাহ, আপনারই নামে আমি মৃত্যুবরণ করি এবং জীবিত হই।',
    reference: 'Sahih al-Bukhari 6312'
  },
  {
    id: 'dua-leaving-home',
    category: 'Travel',
    title: 'Leaving the Home',
    arabic: 'بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'Bismillahi tawakkaltu \'alallah, wa la hawla wa la quwwata illa billah',
    english: 'In the name of Allah, I place my trust in Allah, and there is no might nor power except with Allah.',
    bangla: 'আল্লাহর নামে, আমি আল্লাহর ওপর ভরসা করলাম। আল্লাহর সাহায্য ছাড়া কোনো উপায় ও শক্তি নেই।',
    reference: 'Sunan Abi Dawud 5095'
  },
  {
    id: 'dua-knowledge',
    category: 'Guidance',
    title: 'Seeking Beneficial Knowledge',
    arabic: 'رَبِّ زِدْنِي عِلْمًا',
    transliteration: 'Rabbi zidni \'ilma',
    english: 'My Lord, increase me in knowledge.',
    bangla: 'হে আমার রব, আমার জ্ঞান বৃদ্ধি করে দিন।',
    reference: 'Surah Ta-Ha 20:114'
  },
  {
    id: 'dua-guidance',
    category: 'Guidance',
    title: 'Steadfastness of the Heart',
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَىٰ دِينِكَ',
    transliteration: 'Ya Muqallibal-qulub, thabbit qalbi \'ala dinik',
    english: 'O Turner of the hearts, keep my heart firm upon Your religion.',
    bangla: 'হে অন্তরসমূহের পরিবর্তনকারী, আমার অন্তরকে আপনার দ্বীনের ওপর অবিচল রাখুন।',
    reference: 'Jami` at-Tirmidhi 2140'
  },
  {
    id: 'dua-protection',
    category: 'Protection',
    title: 'Seeking Protection from Harm',
    arabic: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    transliteration: 'Bismillahil-ladhi la yadurru ma\'asmihi shay\'un fil-ardi wa la fis-sama\'i wa huwas-Sami\'ul-\'Alim',
    english: 'In the name of Allah with whose name nothing can cause harm on earth nor in heaven, and He is the All-Hearing, the All-Knowing.',
    bangla: 'আল্লাহর নামে, যাঁর নামের সাথে আসমান ও জমিনের কোনো কিছুই ক্ষতি করতে পারে না; তিনি সর্বশ্রোতা, সর্বজ্ঞ।',
    reference: 'Sunan Abi Dawud 5088'
  }
];

// Hijri month (1-12) and day; the Gregorian dates are worked out at runtime.
export const ISLAMIC_EVENTS: IslamicEventDef[] = [
  { name: 'Islamic New Year', month: 1, day: 1 },
  { name: 'Ashura', month: 1, day: 10 },
  { name: 'Laylat al-Miraj', month: 7, day: 27 },
  { name: "Shab-e-Barat (15 Sha'ban)", month: 8, day: 15 },
  { name: 'Start of Ramadan', month: 9, day: 1 },
  { name: 'Laylat al-Qadr (27th night)', month: 9, day: 27 },
  { name: 'Eid al-Fitr', month: 10, day: 1 },
  { name: 'Day of Arafah', month: 12, day: 9 },
  { name: 'Eid al-Adha', month: 12, day: 10 }
];

export const NAMES_OF_ALLAH: NameOfAllah[] = [
  { number: 1, arabic: 'الرَّحْمَٰنُ', transliteration: 'Ar-Rahman', meaning: 'The Most Merciful', bangla: 'পরম করুণাময়' },
  { number: 2, arabic: 'الرَّحِيمُ', transliteration: 'Ar-Rahim', meaning: 'The Bestower of Mercy', bangla: 'অতি দয়ালু' },
  { number: 3, arabic: 'الْمَلِكُ', transliteration: 'Al-Malik', meaning: 'The King and Owner', bangla: 'সর্বময় অধিপতি' },
  { number: 4, arabic: 'الْقُدُّوسُ', transliteration: 'Al-Quddus', meaning: 'The Most Pure', bangla: 'অতি পবিত্র' },
  { number: 5, arabic: 'السَّلَامُ', transliteration: 'As-Salam', meaning: 'The Source of Peace', bangla: 'শান্তিদাতা' },
  { number: 6, arabic: 'الْمُؤْمِنُ', transliteration: 'Al-Mu\'min', meaning: 'The Giver of Security', bangla: 'নিরাপত্তা দানকারী' },
  { number: 7, arabic: 'الْمُهَيْمِنُ', transliteration: 'Al-Muhaymin', meaning: 'The Guardian', bangla: 'সংরক্ষক ও তত্ত্বাবধায়ক' },
  { number: 8, arabic: 'الْعَزِيزُ', transliteration: 'Al-Aziz', meaning: 'The All-Mighty', bangla: 'পরাক্রমশালী' },
  { number: 9, arabic: 'الْجَبَّارُ', transliteration: 'Al-Jabbar', meaning: 'The Compeller', bangla: 'মহাপ্রতাপশালী' },
  { number: 10, arabic: 'الْمُتَكَبِّرُ', transliteration: 'Al-Mutakabbir', meaning: 'The Supreme', bangla: 'সর্বশ্রেষ্ঠ গৌরবময়' },
  { number: 11, arabic: 'الْخَالِقُ', transliteration: 'Al-Khaliq', meaning: 'The Creator', bangla: 'সৃষ্টিকর্তা' },
  { number: 12, arabic: 'الْبَارِئُ', transliteration: 'Al-Bari\'', meaning: 'The Evolver', bangla: 'সঠিক রূপদানকারী' },
  { number: 13, arabic: 'الْمُصَوِّرُ', transliteration: 'Al-Musawwir', meaning: 'The Fashioner', bangla: 'আকৃতি দানকারী' },
  { number: 14, arabic: 'الْغَفَّارُ', transliteration: 'Al-Ghaffar', meaning: 'The All-Forgiving', bangla: 'পরম ক্ষমাশীল' },
  { number: 15, arabic: 'الْقَهَّارُ', transliteration: 'Al-Qahhar', meaning: 'The Subduer', bangla: 'সর্বজয়ী' },
  { number: 16, arabic: 'الْوَهَّابُ', transliteration: 'Al-Wahhab', meaning: 'The Supreme Bestower', bangla: 'মহাদাতা' },
  { number: 17, arabic: 'الرَّزَّاقُ', transliteration: 'Ar-Razzaq', meaning: 'The Provider', bangla: 'রিজিকদাতা' },
  { number: 18, arabic: 'الْفَتَّاحُ', transliteration: 'Al-Fattah', meaning: 'The Opener', bangla: 'কল্যাণের দ্বার উন্মোচনকারী' },
  { number: 19, arabic: 'الْعَلِيمُ', transliteration: 'Al-Alim', meaning: 'The All-Knowing', bangla: 'সর্বজ্ঞ' },
  { number: 20, arabic: 'اللَّطِيفُ', transliteration: 'Al-Latif', meaning: 'The Subtle One', bangla: 'সূক্ষ্মদর্শী ও দয়ালু' },
  { number: 21, arabic: 'الْخَبِيرُ', transliteration: 'Al-Khabir', meaning: 'The All-Aware', bangla: 'সর্ববিষয়ে অবহিত' },
  { number: 22, arabic: 'الْحَلِيمُ', transliteration: 'Al-Halim', meaning: 'The Most Forbearing', bangla: 'অতি সহনশীল' },
  { number: 23, arabic: 'الْغَفُورُ', transliteration: 'Al-Ghafur', meaning: 'The Great Forgiver', bangla: 'অতি ক্ষমাশীল' },
  { number: 24, arabic: 'الشَّكُورُ', transliteration: 'Ash-Shakur', meaning: 'The Most Appreciative', bangla: 'গুণগ্রাহী' },
  { number: 25, arabic: 'الْكَرِيمُ', transliteration: 'Al-Karim', meaning: 'The Most Generous', bangla: 'মহানুভব ও দানশীল' },
  { number: 26, arabic: 'الْوَدُودُ', transliteration: 'Al-Wadud', meaning: 'The Most Loving', bangla: 'প্রেমময়' },
  { number: 27, arabic: 'الْحَكِيمُ', transliteration: 'Al-Hakim', meaning: 'The All-Wise', bangla: 'প্রজ্ঞাময়' },
  { number: 28, arabic: 'الْوَكِيلُ', transliteration: 'Al-Wakil', meaning: 'The Trustee', bangla: 'কর্মবিধায়ক' },
  { number: 29, arabic: 'الْحَقُّ', transliteration: 'Al-Haqq', meaning: 'The Absolute Truth', bangla: 'চিরসত্য' },
  { number: 30, arabic: 'النُّورُ', transliteration: 'An-Nur', meaning: 'The Light', bangla: 'জ্যোতির্ময়' }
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
