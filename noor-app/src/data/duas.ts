import type { DuaItem } from '../types';

/**
 * Every dua's Arabic was checked against the verse or hadith it cites in the bundled Quran and hadith
 * library. `hadith` opens that hadith in the app. Keep that check when adding more.
 */
export const DUAS: DuaItem[] = [
  {
    id: "dua-wake",
    category: "morning",
    title: "On waking up",
    arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ",
    transliteration: "Alhamdu lillahil-ladhi ahyana ba'da ma amatana wa ilayhin-nushur",
    english: "All praise is for Allah who gave us life after He caused us to die, and to Him is the resurrection.",
    bangla: "সমস্ত প্রশংসা আল্লাহর জন্য, যিনি আমাদের মৃত্যুর পর পুনরায় জীবন দান করেছেন এবং তাঁরই দিকে আমাদের পুনরুত্থান।",
    reference: "Sahih al-Bukhari 6312",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6312"
    }
  },
  {
    id: "dua-morning",
    category: "morning",
    title: "In the morning",
    arabic: "اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ",
    transliteration: "Allahumma bika asbahna wa bika amsayna wa bika nahya wa bika namutu wa ilaykan-nushur",
    english: "O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the resurrection.",
    bangla: "হে আল্লাহ, আপনার অনুগ্রহেই আমরা সকালে উপনীত হই ও সন্ধ্যায় উপনীত হই, আপনার ইচ্ছায় আমরা বাঁচি ও মরি এবং আপনারই দিকে পুনরুত্থান।",
    reference: "Sunan Abi Dawud 5068",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 43,
      target: "5068"
    }
  },
  {
    id: "dua-harm",
    category: "morning",
    title: "Protection from harm",
    arabic: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ",
    transliteration: "Bismillahil-ladhi la yadurru ma'asmihi shay'un fil-ardi wa la fis-sama'i wa huwas-Sami'ul-'Alim",
    english: "In the name of Allah, with whose name nothing on earth or in heaven can cause harm, and He is the All-Hearing, the All-Knowing.",
    bangla: "আল্লাহর নামে, যাঁর নামের সাথে আসমান ও জমিনের কোনো কিছুই ক্ষতি করতে পারে না; তিনি সর্বশ্রোতা, সর্বজ্ঞ।",
    when: "3 times, morning and evening",
    reference: "Jami' at-Tirmidhi 3388",
    grade: "Hasan Sahih",
    hadith: {
      book: "tirmidhi",
      chapter: 48,
      target: "3388"
    }
  },
  {
    id: "dua-words",
    category: "morning",
    title: "Refuge in the evening",
    arabic: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    transliteration: "A'udhu bikalimatillahit-tammati min sharri ma khalaq",
    english: "I seek refuge in the perfect words of Allah from the evil of what He has created.",
    bangla: "আমি আল্লাহর পরিপূর্ণ কালিমাসমূহের আশ্রয় চাই তাঁর সৃষ্টির অনিষ্ট থেকে।",
    reference: "Sahih Muslim 2709a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 48,
      target: "2709a"
    }
  },
  {
    id: "dua-content",
    category: "morning",
    title: "Pleased with Allah as Lord",
    arabic: "رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا وَبِمُحَمَّدٍ رَسُولًا",
    transliteration: "Raditu billahi rabban, wa bil-Islami dinan, wa bi-Muhammadin rasula",
    english: "I am pleased with Allah as Lord, with Islam as religion, and with Muhammad as Messenger.",
    bangla: "আমি আল্লাহকে রব হিসেবে, ইসলামকে দ্বীন হিসেবে এবং মুহাম্মাদ (সা.)-কে রাসূল হিসেবে পেয়ে সন্তুষ্ট।",
    reference: "Sunan Abi Dawud 1529",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 8,
      target: "1529"
    }
  },
  {
    id: "dua-subhan",
    category: "morning",
    title: "Glorifying Allah",
    arabic: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ",
    transliteration: "Subhanallahi wa bihamdih",
    english: "Glory and praise be to Allah.",
    bangla: "আল্লাহ পবিত্র এবং সমস্ত প্রশংসা তাঁরই।",
    when: "100 times a day",
    reference: "Sahih al-Bukhari 6405",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6405"
    }
  },
  {
    id: "dua-sleep",
    category: "sleep",
    title: "Before sleeping",
    arabic: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا",
    transliteration: "Bismika Allahumma amutu wa ahya",
    english: "In Your name, O Allah, I die and I live.",
    bangla: "হে আল্লাহ, আপনারই নামে আমি মৃত্যুবরণ করি এবং জীবিত হই।",
    reference: "Sahih al-Bukhari 6324",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6324"
    }
  },
  {
    id: "dua-punishment",
    category: "sleep",
    title: "Lying down to sleep",
    arabic: "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَجْمَعُ عِبَادَكَ",
    transliteration: "Allahumma qini 'adhabaka yawma tajma'u 'ibadak",
    english: "O Allah, protect me from Your punishment on the Day You gather Your servants.",
    bangla: "হে আল্লাহ, যেদিন আপনি আপনার বান্দাদের একত্র করবেন, সেদিন আমাকে আপনার আযাব থেকে রক্ষা করুন।",
    reference: "Jami' at-Tirmidhi 3398",
    grade: "Sahih",
    hadith: {
      book: "tirmidhi",
      chapter: 48,
      target: "3398"
    }
  },
  {
    id: "dua-surrender",
    category: "sleep",
    title: "Entrusting yourself to Allah",
    arabic: "اللَّهُمَّ أَسْلَمْتُ وَجْهِي إِلَيْكَ وَفَوَّضْتُ أَمْرِي إِلَيْكَ وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ رَغْبَةً وَرَهْبَةً إِلَيْكَ لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ اللَّهُمَّ آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ",
    transliteration: "Allahumma aslamtu wajhi ilayk, wa fawwadtu amri ilayk, wa alja'tu zahri ilayk, raghbatan wa rahbatan ilayk, la malja'a wa la manja minka illa ilayk. Allahumma amantu bikitabikal-ladhi anzalt, wa binabiyyikal-ladhi arsalt",
    english: "O Allah, I submit my face to You, entrust my affairs to You and rely on You, in hope and in fear of You. There is no refuge or safety from You except with You. O Allah, I believe in Your Book which You revealed and in Your Prophet whom You sent.",
    bangla: "হে আল্লাহ, আমি নিজেকে আপনার কাছে সমর্পণ করলাম, আমার বিষয় আপনার ওপর ন্যস্ত করলাম এবং আশা ও ভয় নিয়ে আপনার ওপর নির্ভর করলাম। আপনি ছাড়া কোনো আশ্রয় ও মুক্তির স্থান নেই। হে আল্লাহ, আপনার নাযিলকৃত কিতাব ও আপনার প্রেরিত নবীর প্রতি ঈমান আনলাম।",
    when: "After wudu, lying on the right side",
    reference: "Sahih al-Bukhari 247",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 4,
      target: "247"
    }
  },
  {
    id: "dua-wudu",
    category: "prayer",
    title: "After wudu",
    arabic: "أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَنَّ مُحَمَّدًا عَبْدُ اللَّهِ وَرَسُولُهُ",
    transliteration: "Ash-hadu an la ilaha illallahu wa anna Muhammadan 'abdullahi wa rasuluh",
    english: "I testify that there is no god but Allah and that Muhammad is the servant of Allah and His Messenger.",
    bangla: "আমি সাক্ষ্য দিচ্ছি যে, আল্লাহ ছাড়া কোনো ইলাহ নেই এবং মুহাম্মাদ (সা.) আল্লাহর বান্দা ও তাঁর রাসূল।",
    reference: "Sahih Muslim 234a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 2,
      target: "234a"
    }
  },
  {
    id: "dua-adhan",
    category: "prayer",
    title: "After the adhan",
    arabic: "اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ",
    transliteration: "Allahumma rabba hadhihid-da'watit-tammah, was-salatil-qa'imah, ati Muhammadanil-wasilata wal-fadilah, wab'athhu maqaman mahmudanil-ladhi wa'adtah",
    english: "O Allah, Lord of this perfect call and established prayer, grant Muhammad the wasilah and excellence, and raise him to the praised station You promised him.",
    bangla: "হে আল্লাহ, এই পরিপূর্ণ আহ্বান ও প্রতিষ্ঠিত সালাতের রব, মুহাম্মাদ (সা.)-কে ওসীলা ও মর্যাদা দান করুন এবং তাঁকে আপনার প্রতিশ্রুত প্রশংসিত স্থানে পৌঁছে দিন।",
    reference: "Sahih al-Bukhari 614",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 10,
      target: "614"
    }
  },
  {
    id: "dua-mosque-in",
    category: "prayer",
    title: "Entering the mosque",
    arabic: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
    transliteration: "Allahummaf-tah li abwaba rahmatik",
    english: "O Allah, open for me the gates of Your mercy.",
    bangla: "হে আল্লাহ, আমার জন্য আপনার রহমতের দরজাগুলো খুলে দিন।",
    reference: "Sahih Muslim 713a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 6,
      target: "713a"
    }
  },
  {
    id: "dua-mosque-out",
    category: "prayer",
    title: "Leaving the mosque",
    arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ",
    transliteration: "Allahumma inni as'aluka min fadlik",
    english: "O Allah, I ask You for Your bounty.",
    bangla: "হে আল্লাহ, আমি আপনার অনুগ্রহ প্রার্থনা করছি।",
    reference: "Sahih Muslim 713a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 6,
      target: "713a"
    }
  },
  {
    id: "dua-sitting",
    category: "prayer",
    title: "Between the two prostrations",
    arabic: "رَبِّ اغْفِرْ لِي رَبِّ اغْفِرْ لِي",
    transliteration: "Rabbighfir li, Rabbighfir li",
    english: "My Lord, forgive me. My Lord, forgive me.",
    bangla: "হে আমার রব, আমাকে ক্ষমা করুন। হে আমার রব, আমাকে ক্ষমা করুন।",
    reference: "Sunan Ibn Majah 897",
    grade: "Sahih",
    hadith: {
      book: "ibnmajah",
      chapter: 5,
      target: "897"
    }
  },
  {
    id: "dua-refuges",
    category: "prayer",
    title: "Before ending the prayer",
    arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ جَهَنَّمَ وَمِنْ عَذَابِ الْقَبْرِ وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ وَمِنْ شَرِّ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ",
    transliteration: "Allahumma inni a'udhu bika min 'adhabi jahannam, wa min 'adhabil-qabr, wa min fitnatil-mahya wal-mamat, wa min sharri fitnatil-masihid-dajjal",
    english: "O Allah, I seek refuge in You from the punishment of Hell, from the punishment of the grave, from the trials of life and death, and from the evil of the trial of the False Messiah.",
    bangla: "হে আল্লাহ, আমি আপনার আশ্রয় চাই জাহান্নামের আযাব, কবরের আযাব, জীবন ও মৃত্যুর ফিতনা এবং মাসীহ দাজ্জালের ফিতনার অনিষ্ট থেকে।",
    when: "After the final tashahhud",
    reference: "Sahih Muslim 588a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 5,
      target: "588a"
    }
  },
  {
    id: "dua-peace",
    category: "prayer",
    title: "After the prayer",
    arabic: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ ذَا الْجَلَالِ وَالْإِكْرَامِ",
    transliteration: "Allahumma antas-salamu wa minkas-salam, tabarakta dhal-jalali wal-ikram",
    english: "O Allah, You are Peace and from You comes peace. Blessed are You, Lord of Majesty and Honour.",
    bangla: "হে আল্লাহ, আপনিই শান্তি এবং আপনার থেকেই শান্তি আসে। আপনি বরকতময়, হে মহিমা ও সম্মানের অধিকারী।",
    when: "After saying Astaghfirullah 3 times",
    reference: "Sahih Muslim 591",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 5,
      target: "591"
    }
  },
  {
    id: "dua-help",
    category: "prayer",
    title: "Help me worship You well",
    arabic: "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ",
    transliteration: "Allahumma a'inni 'ala dhikrika wa shukrika wa husni 'ibadatik",
    english: "O Allah, help me to remember You, to thank You and to worship You well.",
    bangla: "হে আল্লাহ, আপনার যিকির, আপনার শোকর এবং উত্তমরূপে আপনার ইবাদত করতে আমাকে সাহায্য করুন।",
    when: "After every prayer",
    reference: "Sunan Abi Dawud 1522",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 8,
      target: "1522"
    }
  },
  {
    id: "dua-eat",
    category: "daily",
    title: "Before eating",
    arabic: "بِسْمِ اللَّهِ أَوَّلَهُ وَآخِرَهُ",
    transliteration: "Bismillahi awwalahu wa akhirah",
    english: "In the name of Allah at its beginning and at its end.",
    bangla: "আল্লাহর নামে, এর শুরুতে ও শেষে।",
    when: "Say “Bismillah” before eating. Say this if you forgot at the start.",
    reference: "Sunan Abi Dawud 3767",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 28,
      target: "3767"
    }
  },
  {
    id: "dua-ate",
    category: "daily",
    title: "After eating",
    arabic: "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ",
    transliteration: "Alhamdu lillahil-ladhi at'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah",
    english: "All praise is for Allah who fed me this and provided it for me without any power or strength of my own.",
    bangla: "সমস্ত প্রশংসা আল্লাহর জন্য, যিনি আমার কোনো শক্তি ও সামর্থ্য ছাড়াই আমাকে এই খাবার খাইয়েছেন ও রিযিক দিয়েছেন।",
    reference: "Jami' at-Tirmidhi 3458",
    grade: "Hasan",
    hadith: {
      book: "tirmidhi",
      chapter: 48,
      target: "3458"
    }
  },
  {
    id: "dua-host",
    category: "daily",
    title: "For someone who feeds you",
    arabic: "اللَّهُمَّ أَطْعِمْ مَنْ أَطْعَمَنِي وَأَسْقِ مَنْ أَسْقَانِي",
    transliteration: "Allahumma at'im man at'amani wa asqi man asqani",
    english: "O Allah, feed the one who fed me and give drink to the one who gave me drink.",
    bangla: "হে আল্লাহ, যে আমাকে খাইয়েছে তাকে আপনি খাওয়ান এবং যে আমাকে পান করিয়েছে তাকে আপনি পান করান।",
    reference: "Sahih Muslim 2055a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 36,
      target: "2055a"
    }
  },
  {
    id: "dua-iftar",
    category: "daily",
    title: "Breaking the fast",
    arabic: "ذَهَبَ الظَّمَأُ وَابْتَلَّتِ الْعُرُوقُ وَثَبَتَ الْأَجْرُ إِنْ شَاءَ اللَّهُ",
    transliteration: "Dhahabaz-zama'u wabtallatil-'uruq, wa thabatal-ajru in sha Allah",
    english: "The thirst is gone, the veins are moistened and the reward is confirmed, if Allah wills.",
    bangla: "পিপাসা দূর হলো, শিরা-উপশিরা সিক্ত হলো এবং আল্লাহ চাইলে সওয়াব নির্ধারিত হলো।",
    reference: "Sunan Abi Dawud 2357",
    grade: "Hasan",
    hadith: {
      book: "abudawud",
      chapter: 14,
      target: "2357"
    }
  },
  {
    id: "dua-toilet-in",
    category: "daily",
    title: "Entering the toilet",
    arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ",
    transliteration: "Allahumma inni a'udhu bika minal-khubuthi wal-khaba'ith",
    english: "O Allah, I seek refuge in You from evil and from evil beings.",
    bangla: "হে আল্লাহ, আমি আপনার কাছে অপবিত্র ও মন্দ জিনদের থেকে আশ্রয় চাই।",
    reference: "Sahih al-Bukhari 142",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 4,
      target: "142"
    }
  },
  {
    id: "dua-toilet-out",
    category: "daily",
    title: "Leaving the toilet",
    arabic: "غُفْرَانَكَ",
    transliteration: "Ghufranak",
    english: "I ask for Your forgiveness.",
    bangla: "আমি আপনার কাছে ক্ষমা চাই।",
    reference: "Sunan Abi Dawud 30",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 1,
      target: "30"
    }
  },
  {
    id: "dua-rain",
    category: "daily",
    title: "When it rains",
    arabic: "صَيِّبًا نَافِعًا",
    transliteration: "Sayyiban nafi'a",
    english: "(O Allah, make it) a beneficial rain.",
    bangla: "(হে আল্লাহ,) উপকারী বৃষ্টি দিন।",
    reference: "Sahih al-Bukhari 1032",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 15,
      target: "1032"
    }
  },
  {
    id: "dua-home",
    category: "travel",
    title: "Leaving home",
    arabic: "بِسْمِ اللَّهِ تَوَكَّلْتُ عَلَى اللَّهِ لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
    transliteration: "Bismillahi tawakkaltu 'alallah, la hawla wa la quwwata illa billah",
    english: "In the name of Allah, I place my trust in Allah. There is no might or power except with Allah.",
    bangla: "আল্লাহর নামে, আমি আল্লাহর ওপর ভরসা করলাম। আল্লাহর সাহায্য ছাড়া কোনো উপায় ও শক্তি নেই।",
    reference: "Sunan Abi Dawud 5095",
    grade: "Sahih",
    hadith: {
      book: "abudawud",
      chapter: 43,
      target: "5095"
    }
  },
  {
    id: "dua-ride",
    category: "travel",
    title: "Getting into a vehicle",
    arabic: "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنْقَلِبُونَ",
    transliteration: "Subhanal-ladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun",
    english: "Glory be to Him who has placed this at our service, for we could not have done it ourselves. And to our Lord we will surely return.",
    bangla: "পবিত্র সেই সত্তা, যিনি এটিকে আমাদের অধীন করে দিয়েছেন, অথচ আমরা একে বশ করতে সক্ষম ছিলাম না। আর আমরা অবশ্যই আমাদের রবের কাছে ফিরে যাব।",
    reference: "Quran 43:13-14"
  },
  {
    id: "dua-stop",
    category: "travel",
    title: "Stopping at a new place",
    arabic: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
    transliteration: "A'udhu bikalimatillahit-tammati min sharri ma khalaq",
    english: "I seek refuge in the perfect words of Allah from the evil of what He has created.",
    bangla: "আমি আল্লাহর পরিপূর্ণ কালিমাসমূহের আশ্রয় চাই তাঁর সৃষ্টির অনিষ্ট থেকে।",
    reference: "Sahih Muslim 2708a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 48,
      target: "2708a"
    }
  },
  {
    id: "dua-yunus",
    category: "hardship",
    title: "The dua of Yunus",
    arabic: "لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ",
    transliteration: "La ilaha illa anta subhanaka inni kuntu minaz-zalimin",
    english: "There is no god but You. Glory be to You. I have indeed been one of the wrongdoers.",
    bangla: "আপনি ছাড়া কোনো ইলাহ নেই, আপনি পবিত্র; নিশ্চয়ই আমি সীমালঙ্ঘনকারীদের অন্তর্ভুক্ত ছিলাম।",
    reference: "Quran 21:87"
  },
  {
    id: "dua-hasbuna",
    category: "hardship",
    title: "Allah is enough for us",
    arabic: "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
    transliteration: "Hasbunallahu wa ni'mal-wakil",
    english: "Allah is enough for us, and He is the best disposer of affairs.",
    bangla: "আল্লাহই আমাদের জন্য যথেষ্ট এবং তিনি কতই না উত্তম কর্মবিধায়ক।",
    reference: "Quran 3:173"
  },
  {
    id: "dua-worry",
    category: "hardship",
    title: "Worry, sadness and debt",
    arabic: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ وَالْعَجْزِ وَالْكَسَلِ وَالْجُبْنِ وَالْبُخْلِ وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ",
    transliteration: "Allahumma inni a'udhu bika minal-hammi wal-hazan, wal-'ajzi wal-kasal, wal-jubni wal-bukhl, wa dala'id-dayni wa ghalabatir-rijal",
    english: "O Allah, I seek refuge in You from worry and grief, from weakness and laziness, from cowardice and miserliness, from the burden of debt and from being overpowered by men.",
    bangla: "হে আল্লাহ, আমি আপনার আশ্রয় চাই দুশ্চিন্তা ও দুঃখ, অক্ষমতা ও অলসতা, ভীরুতা ও কৃপণতা, ঋণের বোঝা এবং মানুষের আধিপত্য থেকে।",
    reference: "Sahih al-Bukhari 6369",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6369"
    }
  },
  {
    id: "dua-distress",
    category: "hardship",
    title: "In distress",
    arabic: "لَا إِلَهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ لَا إِلَهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ لَا إِلَهَ إِلَّا اللَّهُ رَبُّ السَّمَوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ",
    transliteration: "La ilaha illallahul-'Azimul-Halim, la ilaha illallahu rabbul-'arshil-'azim, la ilaha illallahu rabbus-samawati wa rabbul-ardi wa rabbul-'arshil-karim",
    english: "There is no god but Allah, the Magnificent, the Forbearing. There is no god but Allah, Lord of the mighty Throne. There is no god but Allah, Lord of the heavens, Lord of the earth and Lord of the noble Throne.",
    bangla: "আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি মহান, সহনশীল। আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি মহান আরশের রব। আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি আসমানসমূহের রব, জমিনের রব এবং সম্মানিত আরশের রব।",
    reference: "Sahih al-Bukhari 6346",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6346"
    }
  },
  {
    id: "dua-loss",
    category: "hardship",
    title: "After a loss",
    arabic: "إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ اللَّهُمَّ أْجُرْنِي فِي مُصِيبَتِي وَأَخْلِفْ لِي خَيْرًا مِنْهَا",
    transliteration: "Inna lillahi wa inna ilayhi raji'un. Allahumma'jurni fi musibati wa akhlif li khayran minha",
    english: "We belong to Allah and to Him we return. O Allah, reward me in my affliction and replace it for me with something better.",
    bangla: "নিশ্চয়ই আমরা আল্লাহর এবং তাঁরই কাছে ফিরে যাব। হে আল্লাহ, আমার বিপদে আমাকে প্রতিদান দিন এবং এর চেয়ে উত্তম কিছু দান করুন।",
    reference: "Sahih Muslim 918a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 11,
      target: "918a"
    }
  },
  {
    id: "dua-sick",
    category: "hardship",
    title: "For someone who is sick",
    arabic: "اللَّهُمَّ رَبَّ النَّاسِ أَذْهِبِ الْبَاسَ اشْفِهِ وَأَنْتَ الشَّافِي لَا شِفَاءَ إِلَّا شِفَاؤُكَ شِفَاءً لَا يُغَادِرُ سَقَمًا",
    transliteration: "Allahumma rabban-nas, adhhibil-ba's, ishfihi wa antash-shafi, la shifa'a illa shifa'uk, shifa'an la yughadiru saqama",
    english: "O Allah, Lord of mankind, remove the harm and heal him, for You are the Healer. There is no healing but Yours, a healing that leaves no illness behind.",
    bangla: "হে আল্লাহ, মানুষের রব, কষ্ট দূর করুন এবং তাকে আরোগ্য দিন; আপনিই আরোগ্যদাতা। আপনার আরোগ্য ছাড়া কোনো আরোগ্য নেই, এমন আরোগ্য যা কোনো রোগ বাকি রাখে না।",
    reference: "Sahih al-Bukhari 5743",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 76,
      target: "5743"
    }
  },
  {
    id: "dua-sayyid",
    category: "forgive",
    title: "The best dua for forgiveness",
    arabic: "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    transliteration: "Allahumma anta rabbi la ilaha illa ant, khalaqtani wa ana 'abduk, wa ana 'ala 'ahdika wa wa'dika mastata't, a'udhu bika min sharri ma sana't, abu'u laka bini'matika 'alayya wa abu'u laka bidhanbi, faghfir li fa innahu la yaghfirudh-dhunuba illa ant",
    english: "O Allah, You are my Lord. There is no god but You. You created me and I am Your servant, and I keep Your covenant and promise as best I can. I seek refuge in You from the evil I have done. I acknowledge Your favour upon me and I admit my sin, so forgive me, for none forgives sins but You.",
    bangla: "হে আল্লাহ, আপনি আমার রব, আপনি ছাড়া কোনো ইলাহ নেই। আপনি আমাকে সৃষ্টি করেছেন এবং আমি আপনার বান্দা। আমি সাধ্যমতো আপনার অঙ্গীকার ও প্রতিশ্রুতির ওপর আছি। আমি আমার কৃতকর্মের অনিষ্ট থেকে আপনার আশ্রয় চাই। আমার প্রতি আপনার নিয়ামত স্বীকার করছি এবং আমার গুনাহ স্বীকার করছি। অতএব আমাকে ক্ষমা করুন, কারণ আপনি ছাড়া কেউ গুনাহ ক্ষমা করতে পারে না।",
    when: "Morning and evening (Sayyidul Istighfar)",
    reference: "Sahih al-Bukhari 6306",
    grade: "Sahih",
    hadith: {
      book: "bukhari",
      chapter: 80,
      target: "6306"
    }
  },
  {
    id: "dua-adam",
    category: "forgive",
    title: "The dua of Adam and Hawwa",
    arabic: "رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ",
    transliteration: "Rabbana zalamna anfusana wa in lam taghfir lana wa tarhamna lanakunanna minal-khasirin",
    english: "Our Lord, we have wronged ourselves. If You do not forgive us and have mercy on us, we will surely be among the losers.",
    bangla: "হে আমাদের রব, আমরা নিজেদের প্রতি যুলুম করেছি। আপনি যদি আমাদের ক্ষমা না করেন এবং দয়া না করেন, তবে আমরা অবশ্যই ক্ষতিগ্রস্তদের অন্তর্ভুক্ত হব।",
    reference: "Quran 7:23"
  },
  {
    id: "dua-qadr",
    category: "forgive",
    title: "On Laylat al-Qadr",
    arabic: "اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي",
    transliteration: "Allahumma innaka 'afuwwun tuhibbul-'afwa fa'fu 'anni",
    english: "O Allah, You are Pardoning and You love to pardon, so pardon me.",
    bangla: "হে আল্লাহ, আপনি ক্ষমাশীল, ক্ষমা করতে ভালোবাসেন; অতএব আমাকে ক্ষমা করুন।",
    reference: "Sunan Ibn Majah 3850",
    grade: "Sahih",
    hadith: {
      book: "ibnmajah",
      chapter: 34,
      target: "3850"
    }
  },
  {
    id: "dua-spouse",
    category: "family",
    title: "For your spouse and children",
    arabic: "رَبَّنَا هَبْ لَنَا مِنْ أَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ أَعْيُنٍ وَاجْعَلْنَا لِلْمُتَّقِينَ إِمَامًا",
    transliteration: "Rabbana hab lana min azwajina wa dhurriyyatina qurrata a'yunin waj'alna lil-muttaqina imama",
    english: "Our Lord, grant us spouses and children who are the joy of our eyes, and make us an example for the righteous.",
    bangla: "হে আমাদের রব, আমাদের এমন স্ত্রী ও সন্তান দান করুন যারা আমাদের চোখ জুড়ায় এবং আমাদের মুত্তাকীদের জন্য আদর্শ করুন।",
    reference: "Quran 25:74"
  },
  {
    id: "dua-parents",
    category: "family",
    title: "For your parents",
    arabic: "رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا",
    transliteration: "Rabbir-hamhuma kama rabbayani saghira",
    english: "My Lord, have mercy on them as they raised me when I was small.",
    bangla: "হে আমার রব, তাঁদের প্রতি দয়া করুন, যেমন তাঁরা শৈশবে আমাকে লালন-পালন করেছেন।",
    reference: "Quran 17:24"
  },
  {
    id: "dua-salah",
    category: "family",
    title: "To keep up the prayer",
    arabic: "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ",
    transliteration: "Rabbij-'alni muqimas-salati wa min dhurriyyati, Rabbana wa taqabbal du'a",
    english: "My Lord, make me and my descendants steadfast in prayer. Our Lord, accept my supplication.",
    bangla: "হে আমার রব, আমাকে ও আমার বংশধরদের সালাত কায়েমকারী করুন। হে আমাদের রব, আমার দোয়া কবুল করুন।",
    reference: "Quran 14:40"
  },
  {
    id: "dua-good",
    category: "guidance",
    title: "Good in both worlds",
    arabic: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    transliteration: "Rabbana atina fid-dunya hasanatan wa fil-akhirati hasanatan wa qina 'adhaban-nar",
    english: "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    bangla: "হে আমাদের রব, আমাদের দুনিয়াতে কল্যাণ দিন, আখিরাতেও কল্যাণ দিন এবং আগুনের আযাব থেকে আমাদের রক্ষা করুন।",
    reference: "Quran 2:201"
  },
  {
    id: "dua-knowledge",
    category: "guidance",
    title: "For knowledge",
    arabic: "رَبِّ زِدْنِي عِلْمًا",
    transliteration: "Rabbi zidni 'ilma",
    english: "My Lord, increase me in knowledge.",
    bangla: "হে আমার রব, আমার জ্ঞান বৃদ্ধি করে দিন।",
    reference: "Quran 20:114"
  },
  {
    id: "dua-ease",
    category: "guidance",
    title: "Before speaking or an exam",
    arabic: "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي وَاحْلُلْ عُقْدَةً مِنْ لِسَانِي يَفْقَهُوا قَوْلِي",
    transliteration: "Rabbish-rah li sadri, wa yassir li amri, wahlul 'uqdatan min lisani, yafqahu qawli",
    english: "My Lord, open my heart, make my task easy, and untie the knot from my tongue so that they may understand my words.",
    bangla: "হে আমার রব, আমার বক্ষ প্রশস্ত করুন, আমার কাজ সহজ করুন এবং আমার জিহ্বার জড়তা দূর করুন, যাতে তারা আমার কথা বুঝতে পারে।",
    when: "The dua of Musa",
    reference: "Quran 20:25-28"
  },
  {
    id: "dua-heart",
    category: "guidance",
    title: "A steadfast heart",
    arabic: "يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ",
    transliteration: "Ya Muqallibal-qulub, thabbit qalbi 'ala dinik",
    english: "O Turner of hearts, keep my heart firm upon Your religion.",
    bangla: "হে অন্তরসমূহের পরিবর্তনকারী, আমার অন্তরকে আপনার দ্বীনের ওপর অবিচল রাখুন।",
    reference: "Jami' at-Tirmidhi 2140",
    grade: "Sahih",
    hadith: {
      book: "tirmidhi",
      chapter: 32,
      target: "2140"
    }
  },
  {
    id: "dua-deviate",
    category: "guidance",
    title: "Not to go astray",
    arabic: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَدُنْكَ رَحْمَةً إِنَّكَ أَنْتَ الْوَهَّابُ",
    transliteration: "Rabbana la tuzigh qulubana ba'da idh hadaytana wa hab lana min ladunka rahmah, innaka antal-Wahhab",
    english: "Our Lord, do not let our hearts deviate after You have guided us, and grant us mercy from Yourself. You are the Bestower.",
    bangla: "হে আমাদের রব, আমাদের হিদায়াত দেওয়ার পর আমাদের অন্তরকে বক্র করবেন না এবং আপনার পক্ষ থেকে আমাদের রহমত দান করুন। নিশ্চয়ই আপনি মহাদাতা।",
    reference: "Quran 3:8"
  },
  {
    id: "dua-piety",
    category: "guidance",
    title: "Guidance and contentment",
    arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى",
    transliteration: "Allahumma inni as'alukal-huda wat-tuqa wal-'afafa wal-ghina",
    english: "O Allah, I ask You for guidance, piety, chastity and self-sufficiency.",
    bangla: "হে আল্লাহ, আমি আপনার কাছে হিদায়াত, তাকওয়া, চারিত্রিক পবিত্রতা ও অভাবমুক্ততা চাই।",
    reference: "Sahih Muslim 2721a",
    grade: "Sahih",
    hadith: {
      book: "muslim",
      chapter: 48,
      target: "2721a"
    }
  }
];
