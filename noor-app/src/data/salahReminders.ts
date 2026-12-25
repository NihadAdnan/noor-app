/*
 * Verses and hadiths about salah, shown in the prayer notifications.
 * The texts are cut word for word from the app's own Quran and hadith library (sahih and hasan only).
 */

export interface SalahReminder {
  ref: string;
  en: string;
  bn: string;
  /** Only for these times ('friday' = Dhuhr on Friday); left out = fits every time */
  when?: Array<'fajr' | 'dhuhr' | 'asr' | 'isha' | 'tahajjud' | 'friday'>;
}

export const SALAH_REMINDERS: SalahReminder[] = [
  {
    ref: 'Quran 2:43',
    en: 'And establish prayer and give zakah and bow with those who bow [in worship and obedience].',
    bn: 'আর নামায কায়েম কর, যাকাত দান কর এবং নামাযে অবনত হও তাদের সাথে, যারা অবনত হয়।'
  },
  {
    ref: 'Quran 2:153',
    en: 'O you who have believed, seek help through patience and prayer. Indeed, Allah is with the patient.',
    bn: 'হে মুমিন গন! তোমরা ধৈর্য্য ও নামাযের মাধ্যমে সাহায্য প্রার্থনা কর। নিশ্চিতই আল্লাহ ধৈর্য্যশীলদের সাথে রয়েছেন।'
  },
  {
    ref: 'Quran 2:238',
    en: 'Maintain with care the [obligatory] prayers and [in particular] the middle prayer and stand before Allah, devoutly obedient.',
    bn: 'সমস্ত নামাযের প্রতি যত্নবান হও, বিশেষ করে মধ্যবর্তী নামাযের ব্যাপারে। আর আল্লাহর সামনে একান্ত আদবের সাথে দাঁড়াও।'
  },
  {
    ref: 'Quran 4:103',
    en: 'Indeed, prayer has been decreed upon the believers a decree of specified times.',
    bn: 'নিশ্চয় নামায মুসলমানদের উপর ফরয নির্দিষ্ট সময়ের মধ্যে।'
  },
  {
    ref: 'Quran 14:40',
    en: 'My Lord, make me an establisher of prayer, and [many] from my descendants. Our Lord, and accept my supplication.',
    bn: 'হে আমার পালনকর্তা, আমাকে নামায কায়েমকারী করুন এবং আমার সন্তানদের মধ্যে থেকেও। হে আমাদের পালনকর্তা, এবং কবুল করুন আমাদের দোয়া।'
  },
  {
    ref: 'Quran 20:14',
    en: 'Indeed, I am Allah. There is no deity except Me, so worship Me and establish prayer for My remembrance.',
    bn: 'আমিই আল্লাহ আমি ব্যতীত কোন ইলাহ নেই। অতএব আমার এবাদত কর এবং আমার স্মরণার্থে নামায কায়েম কর।'
  },
  {
    ref: 'Quran 20:132',
    en: 'And enjoin prayer upon your family [and people] and be steadfast therein.',
    bn: 'আপনি আপনার পরিবারের লোকদেরকে নামাযের আদেশ দিন এবং নিজেও এর ওপর অবিচল থাকুন।'
  },
  {
    ref: 'Quran 23:1–2',
    en: 'Certainly will the believers have succeeded: They who are during their prayer humbly submissive.',
    bn: 'মুমিনগণ সফলকাম হয়ে গেছে, যারা নিজেদের নামাযে বিনয়-নম্র।'
  },
  {
    ref: 'Quran 24:56',
    en: 'And establish prayer and give zakah and obey the Messenger - that you may receive mercy.',
    bn: 'নামায কায়েম কর, যাকাত প্রদান কর এবং রসূলের আনুগত্য কর যাতে তোমরা অনুগ্রহ প্রাপ্ত হও।'
  },
  {
    ref: 'Quran 29:45',
    en: 'Establish prayer. Indeed, prayer prohibits immorality and wrongdoing, and the remembrance of Allah is greater.',
    bn: 'নামায কায়েম করুন। নিশ্চয় নামায অশ্লীল ও গর্হিত কার্য থেকে বিরত রাখে। আল্লাহর স্মরণ সর্বশ্রেষ্ঠ।'
  },
  {
    ref: 'Quran 31:17',
    en: 'O my son, establish prayer, enjoin what is right, forbid what is wrong, and be patient over what befalls you. Indeed, [all] that is of the matters [requiring] determination.',
    bn: 'হে বৎস, নামায কায়েম কর, সৎকাজে আদেশ দাও, মন্দকাজে নিষেধ কর এবং বিপদাপদে সবর কর। নিশ্চয় এটা সাহসিকতার কাজ।'
  },
  {
    ref: 'Quran 70:34–35',
    en: 'And those who [carefully] maintain their prayer: They will be in gardens, honored.',
    bn: 'এবং যারা তাদের নামাযে যত্নবান, তারাই জান্নাতে সম্মানিত হবে।'
  },
  {
    ref: 'Quran 87:14–15',
    en: 'He has certainly succeeded who purifies himself And mentions the name of his Lord and prays.',
    bn: 'নিশ্চয় সাফল্য লাভ করবে সে, যে শুদ্ধ হয় এবং তার পালনকর্তার নাম স্মরণ করে, অতঃপর নামায আদায় করে।'
  },
  {
    ref: 'Quran 6:162',
    en: 'Say, "Indeed, my prayer, my rites of sacrifice, my living and my dying are for Allah, Lord of the worlds."',
    bn: 'আপনি বলুনঃ আমার নামায, আমার কোরবাণী এবং আমার জীবন ও মরন বিশ্ব-প্রতিপালক আল্লাহরই জন্যে।'
  },
  {
    ref: 'Quran 17:78',
    when: ['fajr'],
    en: "Establish prayer at the decline of the sun [from its meridian] until the darkness of the night and [also] the Qur'an of dawn. Indeed, the recitation of dawn is ever witnessed.",
    bn: 'সূর্য ঢলে পড়ার সময় থেকে রাত্রির অন্ধকার পর্যন্ত নামায কায়েম করুন এবং ফজরের কোরআন পাঠও। নিশ্চয় ফজরের কোরআন পাঠ মুখোমুখি হয়।'
  },
  {
    ref: 'Quran 62:9',
    when: ['friday'],
    en: "O you who have believed, when [the adhan] is called for the prayer on the day of Jumu'ah [Friday], then proceed to the remembrance of Allah and leave trade. That is better for you, if you only knew.",
    bn: 'মুমিনগণ, জুমআর দিনে যখন নামাযের আযান দেয়া হয়, তখন তোমরা আল্লাহর স্মরণের পানে ত্বরা কর এবং বেচাকেনা বন্ধ কর। এটা তোমাদের জন্যে উত্তম যদি তোমরা বুঝ।'
  },
  {
    ref: 'Quran 17:79',
    when: ['tahajjud'],
    en: 'And from [part of] the night, pray with it as additional [worship] for you; it is expected that your Lord will resurrect you to a praised station.',
    bn: 'রাত্রির কিছু অংশ কোরআন পাঠ সহ জাগ্রত থাকুন। এটা আপনার জন্যে অতিরিক্ত। হয়ত বা আপনার পালনকর্তা আপনাকে মোকামে মাহমুদে পৌঁছাবেন।'
  },
  {
    ref: 'Quran 32:16',
    when: ['tahajjud'],
    en: 'They arise from [their] beds; they supplicate their Lord in fear and aspiration, and from what We have provided them, they spend.',
    bn: 'তাদের পার্শ্ব শয্যা থেকে আলাদা থাকে। তারা তাদের পালনকর্তাকে ডাকে ভয়ে ও আশায় এবং আমি তাদেরকে যে রিযিক দিয়েছি, তা থেকে ব্যয় করে।'
  },
  {
    ref: 'Quran 51:17–18',
    when: ['tahajjud'],
    en: 'They used to sleep but little of the night, And in the hours before dawn they would ask forgiveness.',
    bn: 'তারা রাত্রির সামান্য অংশেই নিদ্রা যেত, রাতের শেষ প্রহরে তারা ক্ষমাপ্রার্থনা করত।'
  },
  {
    ref: 'Quran 25:64',
    when: ['tahajjud'],
    en: 'And those who spend [part of] the night to their Lord prostrating and standing [in prayer].',
    bn: 'এবং যারা রাত্রি যাপন করে পালনকর্তার উদ্দেশ্যে সেজদাবনত হয়ে ও দন্ডায়মান হয়ে।'
  },
  {
    ref: 'Sahih Muslim 668',
    en: 'The similitude of five prayers is like an overflowing river passing by the gate of one of you in which he washes five times daily.',
    bn: "পাঁচ ওয়াক্ত সালাতকে তোমাদের কারোর বাড়ীর দরজার পাশ দিয়ে দু'কুল ছাপিয়ে উঠা প্রবহমান নদীর সাথে উপমা দেয়া যেতে পারে। আর ঐ নদীতে সে প্রতিদিন পাঁচবার করে গোসল করে।"
  },
  {
    ref: 'Sahih Muslim 233a',
    en: 'Five prayers and from one Friday prayer to (the next) Friday prayer is an expiation (of the sins committed in between their intervals) if major sins are not committed.',
    bn: 'পাঁচ ওয়াক্ত সালাত এবং এক জুমুআহ থেকে অন্য জুমুআহ এবং উভয়ের মধ্যবর্তী সময়ের সব গুনাহের জন্যে কাফফারাহ হয়ে যায় যদি সে কাবীরাহ গুনাহতে লিপ্ত না হয়।'
  },
  {
    ref: 'Sahih Muslim 482',
    en: 'The nearest a servant comes to his Lord is when he is prostrating himself, so make supplication (in this state).',
    bn: "বান্দার সিজদারত অবস্থায়ই তার প্রতিপালকের অনুগ্রহ লাভের সর্বোত্তম অবস্থা (বা মুহুর্ত)। অতএব তোমরা অধিক পরিমাণে দু'আ পড়ো।"
  },
  {
    ref: 'Sunan Ibn Majah 1424',
    en: 'No one prostrates to Allah but Allah will record one Hasanah (good reward) for him, and will erase thereby one bad deed and raise him in status one degree. So prostrate a great deal.',
    bn: 'যখন কোন বান্দা আল্লাহ্‌র জন্য একটি সিজদা করে, আল্লাহ এর বিনিময়ে তাকে একটি নেকী দান করেন, তার একটি গুনাহ মাফ করেন এবং তার মর্যাদা এক ধাপ উন্নত করেন। অতএব তোমরা অধিক সংখ্যায় সিজদা করো।'
  },
  {
    ref: 'Sunan Ibn Majah 277',
    en: 'Know that the best of your deeds is Salat (prayer).',
    bn: 'জেনে রাখো, তোমাদের আমলসমূহের মধ্যে সর্বোত্তম হল সালাত।'
  },
  {
    ref: "Jami' at-Tirmidhi 413",
    en: 'Indeed the first deed by which a servant will be called to account on the Day of Resurrection is his Salat. If it is complete, he is successful and saved, but if it is defective, he has failed and lost.',
    bn: 'কিয়ামতের দিন বান্দার কাজসমূহের মধ্যে সর্বপ্রথম নামাযের হিসাব নেয়া হবে। যদি (নিয়মিতভাবে) ঠিকমত নামায আদায় করা হয়ে থাকে তবে সে নাজাত পাবে এবং সফলকাম হবে। যদি নামায নষ্ট হয়ে থাকে তবে সে ব্যর্থ ও বিপর্যস্ত হবে।'
  },
  {
    ref: 'Sahih al-Bukhari 645',
    en: 'The prayer in congregation is twenty seven times superior to the prayer offered by a person alone.',
    bn: 'জামা‘আতে সালাতের ফাযীলত একাকী আদায়কৃত সালাত অপেক্ষা সাতাশ গুণ বেশী।'
  },
  {
    ref: 'Sahih al-Bukhari 662',
    en: 'Allah will prepare for him who goes to the mosque (every) morning and in the afternoon (for the congregational prayer) an honorable place in Paradise with good hospitality for (what he has done) every morning and afternoon goings.',
    bn: 'যে ব্যক্তি সকালে বা সন্ধ্যায় যতবার মসজিদে যায়, আল্লাহ্ তা‘আলা তার জন্য জান্নাতে ততবার মেহমানদারীর ব্যবস্থা করে রাখেন।'
  },
  {
    ref: 'Sunan Abi Dawud 426',
    en: 'Which of the actions is best? He replied: Observing prayer early in its period.',
    bn: 'রাসূলুল্লাহ সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম-কে সর্বোত্তম আমল সম্পর্কে জিজ্ঞেস করা হলে তিনি বলেন, সালাতের ওয়াক্ত হওয়ায় সাথে সাথে (প্রথম ওয়াক্তেই) সালাত আদায় করা।'
  },
  {
    ref: 'Sunan Abi Dawud 1319',
    en: 'When anything distressed the Prophet (ﷺ), he prayed.',
    bn: 'নবী সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম কোনো কঠিন সমস্যার সম্মুখীন হলে সালাত আদায় করতেন।'
  },
  {
    ref: 'Sahih al-Bukhari 574',
    when: ['fajr', 'asr'],
    en: "Whoever prays the two cool prayers ('Asr and Fajr) will go to Paradise.",
    bn: 'যে ব্যক্তি দুই শীতের (ফজর ও ‘আসরের) সালাত আদায় করবে, সে জান্নাতে প্রবেশ করবে।'
  },
  {
    ref: 'Sahih Muslim 634a',
    when: ['fajr', 'asr'],
    en: 'He who observes prayer before the rising of the sun and its setting, i.e. the dawn prayer and the afternoon prayer, would not enter the (Hell) fire.',
    bn: 'এমন কোন ব্যক্তি জাহান্নামে যাবে না, যে সূর্যোদয়ের পূর্বের এবং সূর্যাস্তের পূর্বের সালাত অর্থাৎ— ফাজর ও আসরের সালাত আদায় করে।'
  },
  {
    ref: 'Sahih Muslim 725a',
    when: ['fajr'],
    en: "The two rak'ahs at dawn are better than this world and what it contains.",
    bn: "ফজরের দু' রাকাআত (সুন্নাত) সালাত দুনিয়া ও তার সব কিছুর থেকে উত্তম।"
  },
  {
    ref: 'Sahih Muslim 656a',
    when: ['fajr', 'isha'],
    en: "He who observed the 'Isha' prayer in congregation, it was as if he prayed up to midnight, and he who prayed the morning prayer in congregation, it was as if he prayed the whole night.",
    bn: "যে ব্যক্তি জামা'আতের সাথে ইশার সালাত আদায় করল সে যেন অর্ধেক রাত পর্যন্ত সালাত আদায় করল। আর যে ব্যক্তি ফজরের সালাত জামাআতের সাথে আদায় করল সে যেন সারা রাত জেগে সালাত আদায় করল।"
  },
  {
    ref: 'Sahih al-Bukhari 657',
    when: ['fajr', 'isha'],
    en: "No prayer is heavier upon the hypocrites than the Fajr and the 'Isha' prayers and if they knew what is in them (in reward), they would have attended them, even if (it was) crawling.",
    bn: 'মুনাফিকদের জন্য ফজর ও ‘ইশার সালাত অপেক্ষা অধিক ভারী সালাত আর নেই। এ দু’ সালাতের কী ফাযীলাত, তা যদি তারা জানতো, তবে হামাগুড়ি দিয়ে হলেও তারা উপস্থিত হতো।'
  },
  {
    ref: 'Sunan Abi Dawud 561',
    when: ['fajr', 'isha'],
    en: 'Give good tidings to those who walk to the mosques in darkness for having a perfect light on the Day of Judgment.',
    bn: 'যারা অন্ধকার রাতে মসজিদে যাতায়াত করে তাদেরকে কিয়ামতের দিন পূর্ণজ্যোতির সুসংবাদ দাও।'
  },
  {
    ref: 'Sunan Abi Dawud 1269',
    when: ['dhuhr'],
    en: "If anyone keeps on praying regularly four rak'ahs before and four after the noon prayer, he will not enter the Hell-fire.",
    bn: 'যে ব্যক্তি নিয়মিতভাবে যুহরের পূর্বে চার রাক‘আত এবং পরে চার রাক‘আত সালাত আদায় করবে, তার জন্য জাহান্নাম হারাম করা হবে।'
  },
  {
    ref: 'Sahih al-Bukhari 552',
    when: ['asr'],
    en: "Whoever misses the 'Asr prayer (intentionally) then it is as if he lost his family and property.",
    bn: 'যদি কোন ব্যক্তির ‘আসরের সালাত ছুটে যায়, তাহলে যেন তার পরিবার-পরিজন ও মাল-সম্পদ সব কিছুই ধ্বংস হয়ে গেল।'
  },
  {
    ref: 'Sunan Abi Dawud 1271',
    when: ['asr'],
    en: "May Allah show mercy to a man who prays four rak'ahs before the afternoon prayer.",
    bn: 'আল্লাহ এমন ব্যক্তির উপর অনুগ্রহ করেন, যে ‘আসরের পূর্বে চার রাক‘আত সালাত আদায় করে।'
  },
  {
    ref: 'Sahih al-Bukhari 1145',
    when: ['tahajjud'],
    en: 'Our Lord, the Blessed, the Superior, comes every night down on the nearest Heaven to us when the last third of the night remains, saying: "Is there anyone to invoke Me, so that I may respond to invocation?"',
    bn: 'মহামহিম আল্লাহ্ তা‘আলা প্রতি রাতে রাতের শেষ তৃতীয়াংশ অবশিষ্ট থাকাকালে পৃথিবীর নিকটবর্তী আসমানে অবতরণ করে ঘোষণা করতে থাকেনঃ কে আছে এমন, যে আমাকে ডাকবে? আমি তার ডাকে সাড়া দিব।'
  },
  {
    ref: 'Sahih Muslim 757a',
    when: ['tahajjud'],
    en: 'There is an hour during the night in which no Muslim individual will ask Allah for good in this world and the next without His giving it to him; and that applies to every night.',
    bn: 'সারা রাতের মধ্যে এমন একটি বিশেষ সময় আছে যে সময়ে কোন মুসলিম আল্লাহর কাছে দুনিয়া ও আখিরাতের কোন কল্যাণ প্রার্থনা করলে তিনি তাকে তা দান করেন।'
  },
  {
    ref: 'Sahih Muslim 1163a',
    when: ['tahajjud'],
    en: 'The most excellent prayer after what is prescribed is prayer during the night.',
    bn: 'ফারয (ফরয) সালাতের পর সর্বোত্তম সালাত (সালাত/নামাজ/নামায) হচ্ছে রাতের সালাত।'
  },
  {
    ref: "Jami' at-Tirmidhi 3579",
    when: ['tahajjud'],
    en: 'The closest that the Lord is to a worshipper is during the last part of the night, so if you are able to be of those who remember Allah in that hour, then do so.',
    bn: "আল্লাহ তা'আলা শেষ রাতে তার বান্দার সবচেয়ে নিকটবর্তী হন। অতএব যারা এ সময় আল্লাহর যিকর করে (নামায পড়ে ও দু'আ করে), তুমি পারলে তাদের দলভুক্ত হয়ে যাও।"
  }
];
