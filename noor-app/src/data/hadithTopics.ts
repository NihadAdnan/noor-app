import type { TKey } from '../lib/i18n';

/*
 * The topics of the Hadith page. They are made of the chapters in which the collectors themselves put their hadiths, so no
 * hadith is sorted by us or by a machine. Every chapter of every book is in exactly one topic (checked by scripts/check-texts.mjs).
 *
 * Two chapters stand where their hadiths belong rather than where their name in the source points: Nasa'i 35 ("Agriculture")
 * holds the oaths and vows, and most of Ibn Majah 15 ("Charity") is about loans and debts.
 */

export type TopicGroupId = 'faith' | 'quran' | 'prayer' | 'pillars' | 'character' | 'family' | 'daily' | 'dealings' | 'history' | 'hereafter';

export interface HadithTopic {
  id: string;
  name: TKey;
  /** Chapters of each book, by their number in data/hadithIndex.json */
  in: Record<string, number[]>;
}

export const TOPIC_GROUPS: Array<{ id: TopicGroupId; name: TKey; topics: HadithTopic[] }> = [
  {
    id: 'faith', name: 'Faith and knowledge', topics: [
      { id: 'faith', name: 'Faith (Iman)', in: { bukhari: [2, 97], muslim: [1, 51], tirmidhi: [40], nasai: [47] } },
      { id: 'sunnah', name: 'Following the Sunnah', in: { bukhari: [95, 96], abudawud: [42], ibnmajah: [0] } },
      { id: 'knowledge', name: 'Knowledge', in: { bukhari: [3], muslim: [47], abudawud: [26], tirmidhi: [41] } },
      { id: 'destiny', name: 'Divine decree (Qadar)', in: { bukhari: [82], muslim: [46], tirmidhi: [32], malik: [46] } }
    ]
  },
  {
    id: 'quran', name: 'Quran, dua and remembrance', topics: [
      { id: 'quran', name: 'Virtues of the Quran', in: { bukhari: [1, 66], abudawud: [32], tirmidhi: [45, 46], malik: [15] } },
      { id: 'tafsir', name: 'Meaning of the verses', in: { bukhari: [65], muslim: [56], tirmidhi: [47] } },
      { id: 'dua', name: 'Dua and dhikr', in: { bukhari: [80], muslim: [48], tirmidhi: [48], nasai: [50], ibnmajah: [34], malik: [60] } },
      { id: 'heart', name: 'Repentance and a soft heart', in: { bukhari: [81, 94], muslim: [49, 50, 55], tirmidhi: [36, 37, 44], ibnmajah: [37] } }
    ]
  },
  {
    id: 'prayer', name: 'Purity and prayer', topics: [
      { id: 'purity', name: 'Wudu, ghusl and purity', in: { bukhari: [4, 5, 7], muslim: [2], abudawud: [1, 33], tirmidhi: [1], nasai: [1, 2, 4], ibnmajah: [1], malik: [2] } },
      { id: 'menses', name: 'Menstruation', in: { bukhari: [6], muslim: [3], nasai: [3] } },
      { id: 'adhan', name: 'Prayer times, adhan and jamaat', in: { bukhari: [9, 10], nasai: [6, 7, 10], ibnmajah: [2, 3], malik: [1, 8] } },
      { id: 'prayer', name: 'How to pray', in: { bukhari: [8, 17, 21, 22], muslim: [4], abudawud: [2, 7], tirmidhi: [2], nasai: [5, 9, 11, 12, 13], ibnmajah: [5], malik: [3, 4, 14] } },
      { id: 'mosques', name: 'Mosques', in: { bukhari: [20], muslim: [5], nasai: [8], ibnmajah: [4] } },
      { id: 'friday', name: 'Friday (Jumu‘ah)', in: { bukhari: [11], muslim: [7], tirmidhi: [4], nasai: [14], malik: [5] } },
      { id: 'night', name: 'Night and voluntary prayers', in: { bukhari: [14, 19, 31], abudawud: [5, 6, 8], tirmidhi: [3], nasai: [20], malik: [6, 7] } },
      { id: 'travel', name: 'Prayer on a journey or in fear', in: { bukhari: [12, 18], muslim: [6], abudawud: [4], tirmidhi: [6], nasai: [15, 18], malik: [9, 11] } },
      { id: 'eid', name: 'The two Eids', in: { bukhari: [13], muslim: [8], tirmidhi: [5], nasai: [19], malik: [10] } },
      { id: 'rain', name: 'Prayers for rain and eclipses', in: { bukhari: [15, 16], muslim: [9, 10], abudawud: [3], nasai: [16, 17], malik: [12, 13] } }
    ]
  },
  {
    id: 'pillars', name: 'Zakat, fasting and Hajj', topics: [
      { id: 'zakat', name: 'Zakat and charity', in: { bukhari: [24], muslim: [12], abudawud: [9], tirmidhi: [7], nasai: [23], ibnmajah: [8], malik: [17, 58] } },
      { id: 'fasting', name: 'Fasting and Ramadan', in: { bukhari: [30, 32, 33], muslim: [13, 14], abudawud: [14], tirmidhi: [8], nasai: [22], ibnmajah: [7], malik: [18, 19] } },
      { id: 'hajj', name: 'Hajj and Umrah', in: { bukhari: [25, 26, 27, 28], muslim: [15], abudawud: [11], tirmidhi: [9], nasai: [24], ibnmajah: [25], malik: [20] } },
      { id: 'sacrifice', name: 'Qurbani and Aqiqah', in: { bukhari: [71, 73], muslim: [35], abudawud: [16], tirmidhi: [19], nasai: [40, 41, 43], ibnmajah: [26], malik: [23, 26] } },
      { id: 'madinah', name: 'Madinah', in: { bukhari: [29], malik: [45] } }
    ]
  },
  {
    id: 'character', name: 'Good character', topics: [
      { id: 'manners', name: 'Good manners', in: { bukhari: [78], muslim: [38, 40, 41], abudawud: [43], tirmidhi: [43], ibnmajah: [33], malik: [47, 54, 56] } },
      { id: 'kinship', name: 'Kindness and family ties', in: { muslim: [45], tirmidhi: [27] } },
      { id: 'greetings', name: 'Salam and asking permission', in: { bukhari: [79], muslim: [39], tirmidhi: [42], malik: [53] } }
    ]
  },
  {
    id: 'family', name: 'Family life', topics: [
      { id: 'marriage', name: 'Marriage and children', in: { bukhari: [67, 69], muslim: [16, 17], abudawud: [12], tirmidhi: [11, 12], nasai: [26, 36], ibnmajah: [9], malik: [28, 30] } },
      { id: 'divorce', name: 'Divorce', in: { bukhari: [68], muslim: [18, 19], abudawud: [13], tirmidhi: [13], nasai: [27], ibnmajah: [10], malik: [29] } },
      { id: 'inheritance', name: 'Wills and inheritance', in: { bukhari: [55, 85], muslim: [23, 25], abudawud: [18, 19], tirmidhi: [29, 30], nasai: [30], ibnmajah: [22, 23], malik: [27, 37] } },
      { id: 'gifts', name: 'Gifts and endowments', in: { bukhari: [51], muslim: [24], tirmidhi: [31], nasai: [29, 31, 32, 33, 34], ibnmajah: [14] } },
      { id: 'funerals', name: 'Death and funerals', in: { bukhari: [23], muslim: [11], abudawud: [21], tirmidhi: [10], nasai: [21], ibnmajah: [6], malik: [16] } }
    ]
  },
  {
    id: 'daily', name: 'Daily life', topics: [
      { id: 'food', name: 'Food', in: { bukhari: [70], abudawud: [28], tirmidhi: [25], ibnmajah: [29] } },
      { id: 'drinks', name: 'Drinks', in: { bukhari: [74], muslim: [36], abudawud: [27], tirmidhi: [26], nasai: [51], ibnmajah: [30], malik: [42] } },
      { id: 'hunting', name: 'Hunting and slaughter', in: { bukhari: [72], muslim: [34], abudawud: [17], tirmidhi: [18], nasai: [42], ibnmajah: [27, 28], malik: [24, 25] } },
      { id: 'clothes', name: 'Clothes and appearance', in: { bukhari: [77], muslim: [37], abudawud: [34, 35, 36], tirmidhi: [24], nasai: [48], ibnmajah: [32], malik: [48, 51] } },
      { id: 'medicine', name: 'Illness and medicine', in: { bukhari: [75, 76], abudawud: [29, 30], tirmidhi: [28], ibnmajah: [31], malik: [50] } },
      { id: 'dreams', name: 'Dreams', in: { bukhari: [91], muslim: [42], tirmidhi: [34], ibnmajah: [35], malik: [52] } }
    ]
  },
  {
    id: 'dealings', name: 'Dealings and justice', topics: [
      { id: 'trade', name: 'Buying and selling', in: { bukhari: [34, 35], muslim: [21], abudawud: [23], tirmidhi: [14], nasai: [44], ibnmajah: [12], malik: [31] } },
      { id: 'loans', name: 'Loans, wages and property', in: { bukhari: [36, 37, 38, 39, 40, 41, 42, 43, 45, 47, 48], muslim: [22, 31], abudawud: [10, 24], ibnmajah: [15, 16, 17, 18], malik: [32, 33, 34, 35] } },
      { id: 'judges', name: 'Judges, witnesses and disputes', in: { bukhari: [44, 46, 52, 53, 54, 90], muslim: [30], abudawud: [25], tirmidhi: [15, 35], nasai: [49], ibnmajah: [13], malik: [36] } },
      { id: 'oaths', name: 'Oaths and vows', in: { bukhari: [83, 84], muslim: [26, 27], abudawud: [22], tirmidhi: [20], nasai: [35], ibnmajah: [11], malik: [22] } },
      { id: 'crimes', name: 'Crimes and punishments', in: { bukhari: [86, 87, 88, 89], muslim: [28, 29], abudawud: [40, 41], tirmidhi: [16, 17], nasai: [37, 45, 46], ibnmajah: [20, 21], malik: [41, 43, 44] } },
      { id: 'slaves', name: 'Freeing slaves', in: { bukhari: [49, 50], muslim: [20], abudawud: [31], ibnmajah: [19], malik: [38, 39, 40] } },
      { id: 'leaders', name: 'Leaders and government', in: { bukhari: [58, 93], muslim: [33], abudawud: [20], nasai: [38, 39], malik: [55] } },
      { id: 'jihad', name: 'Jihad', in: { bukhari: [56, 57], muslim: [32], abudawud: [15], tirmidhi: [22, 23], nasai: [25, 28], ibnmajah: [24], malik: [21] } }
    ]
  },
  {
    id: 'history', name: 'Prophets and Companions', topics: [
      { id: 'prophets', name: 'Creation and the prophets', in: { bukhari: [59, 60] } },
      { id: 'prophet', name: 'The Prophet Muhammad ﷺ', in: { bukhari: [61], muslim: [43], malik: [49, 61] } },
      { id: 'battles', name: 'The battles of the Prophet ﷺ', in: { bukhari: [64], tirmidhi: [21] } },
      { id: 'companions', name: 'The Companions', in: { bukhari: [62, 63], muslim: [44], tirmidhi: [49] } }
    ]
  },
  {
    id: 'hereafter', name: 'The Hereafter', topics: [
      { id: 'signs', name: 'Signs of the Last Hour', in: { bukhari: [92], muslim: [54], abudawud: [37, 38, 39], tirmidhi: [33], ibnmajah: [36] } },
      { id: 'paradise', name: 'Judgement, Paradise and Hell', in: { muslim: [52, 53], tirmidhi: [38, 39], malik: [57] } }
    ]
  }
];

export const HADITH_TOPICS = TOPIC_GROUPS.flatMap(g => g.topics);

/** Things people look for that run through many chapters. Each one is an ordinary search for that word. */
export const LOOKED_FOR: Array<{ en: string; bn: string }> = [
  { en: 'parents', bn: 'পিতা-মাতা' },
  { en: 'neighbor', bn: 'প্রতিবেশী' },
  { en: 'patience', bn: 'ধৈর্য' },
  { en: 'truth', bn: 'সত্য' },
  { en: 'anger', bn: 'রাগ' },
  { en: 'mercy', bn: 'দয়া' },
  { en: 'orphan', bn: 'ইয়াতীম' },
  { en: 'backbiting', bn: 'গীবত' },
  { en: 'modesty', bn: 'লজ্জা' },
  { en: 'sleep', bn: 'ঘুম' }
];
