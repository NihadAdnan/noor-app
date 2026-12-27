import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * Reads a tafsir aloud with the voice of the phone. Arabic is left out: a machine voice must not read the Quran,
 * and Bangla and English voices cannot pronounce it anyway.
 */

type Lang = 'bn' | 'en';
const VOICES: Record<Lang, string[]> = { bn: ['bn-BD', 'bn-IN', 'bn'], en: ['en-US', 'en-GB', 'en-IN', 'en'] };

const ARABIC_PART = /[\s(«﴿"“'‘[]*[\u0600-\u06FF\uFB50-\uFDF9\uFDFB-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\uFB50-\uFDF9\uFDFB-\uFDFF\uFE70-\uFEFF\s\u200c-\u200f.,«»()-]*[»﴾"”'’\]]*/g;
/** Women whose names come before (রাঃ) in the texts */
const WOMEN = /(আয়েশা|আয়েশা|ফাতিমা|ফাতেমা|হাফসা|হাফসাহ|খাদিজা|খাদীজা|আসমা|সাফিয়া|সাফিয়া|সাফিয়্যা|যায়নাব|যয়নব|যায়নাব|মাইমুনা|মায়মূনা|সাওদা|সাওদাহ|জুওয়াইরিয়া|সালমা|হাবীবা|হানী|উম্মে [\u0980-\u09FF]+)\s*$/;

/** What the voice should say: short forms in full, and no footnote numbers */
export function spokenText(text: string, lang: Lang): string {
  let s = text.replace(/\[[\d০-৯]{1,3}\]/g, ' ');
  if (lang === 'bn') {
    s = s
      .replace(/\(আা?রব[িী]\)/g, ' ')
      .replace(/\((?:সঃ|সাঃ|স\.|সা\.)\)|ﷺ/g, ' সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম')
      .replace(/\s*\((?:রাঃ|রা\.)\)/g, (_all, at: number, whole: string) => (WOMEN.test(whole.slice(Math.max(0, at - 30), at)) ? ' রাদিয়াল্লাহু আনহা' : ' রাদিয়াল্লাহু আনহু'))
      .replace(/\s*\((?:রঃ|রহঃ|রহ\.)\)/g, ' রাহিমাহুল্লাহ')
      .replace(/\s*\((?:আঃ|আ\.)\)/g, ' আলাইহিস সালাম')
      // ঃ at the end of a word stands for a colon here
      .replace(/ঃ(?![\u0980-\u09FF])/g, ': ');
  } else {
    s = s.replace(/\s*\(?ﷺ\)?/g, ', peace be upon him,');
  }
  s = s.replace(ARABIC_PART, ' ').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').replace(/ ([,।.])/g, '$1').trim();
  return /[\p{L}\p{N}]/u.test(s) ? s : '';
}

/** Voices stop on long texts, so they get a sentence or two at a time */
export function chunksOf(text: string, limit = 220): string[] {
  const out: string[] = [];
  for (const sentence of text.match(/[^।.!?]+[।.!?]*["”’)]*\s*/g) ?? [text]) {
    const last = out.at(-1);
    if (last && last.length + sentence.length <= limit) out[out.length - 1] = last + sentence;
    else if (sentence.length <= limit) out.push(sentence);
    else {
      // A very long sentence: cut between words
      let rest = sentence;
      while (rest.length > limit) {
        const comma = rest.lastIndexOf(',', limit);
        const cut = comma > limit / 2 ? comma + 1 : Math.max(1, rest.lastIndexOf(' ', limit));
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      out.push(rest);
    }
  }
  return out.map(x => x.trim()).filter(Boolean);
}

async function voiceFor(lang: Lang): Promise<string | null> {
  // A browser needs a moment to list its voices
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const tag of VOICES[lang]) {
      const { supported } = await TextToSpeech.isLanguageSupported({ lang: tag }).catch(() => ({ supported: false }));
      if (supported) return tag;
    }
    await new Promise(done => window.setTimeout(done, 250));
  }
  return null;
}

export type Speech = 'off' | 'starting' | 'speaking';

/**
 * Reads the paragraphs one after another. `key` names the text: another text stops the voice.
 * After a stop it goes on at the paragraph where it was.
 */
export function useSpeech(key: string, paragraphs: string[], lang: Lang, onProblem: (why: 'no-voice' | 'failed') => void) {
  const [now, setNow] = useState<{ key: string; state: Speech; at: number }>({ key, state: 'off', at: 0 });
  /** Changes when the voice is stopped, so that an older round knows it is over */
  const round = useRef(0);
  const current = now.key === key ? now : { key, state: 'off' as const, at: 0 };

  const silence = useCallback(() => {
    round.current++;
    void TextToSpeech.stop().catch(() => {});
  }, []);
  useEffect(() => silence, [key, silence]);

  const stop = useCallback(() => {
    silence();
    setNow(was => ({ ...was, state: 'off' }));
  }, [silence]);

  const start = async () => {
    const mine = ++round.current;
    const over = () => round.current !== mine;
    const from = current.at;
    setNow({ key, state: 'starting', at: from });
    const voice = await voiceFor(lang);
    if (over()) return;
    if (!voice) {
      setNow({ key, state: 'off', at: from });
      return onProblem('no-voice');
    }
    try {
      for (let at = from; at < paragraphs.length; at++) {
        const text = spokenText(paragraphs[at], lang);
        if (!text) continue;
        setNow({ key, state: 'speaking', at });
        for (const part of chunksOf(text)) {
          await TextToSpeech.speak({ text: part, lang: voice, rate: 1 });
          if (over()) return;
        }
      }
      setNow({ key, state: 'off', at: 0 });
    } catch {
      if (over()) return;
      setNow(was => ({ ...was, state: 'off' }));
      onProblem('failed');
    }
  };

  return { state: current.state, at: current.at, start, stop };
}
