import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { SETTINGS_KEY, type AppSettings } from '../types';
import { setLang, useLang, type Lang } from '../lib/i18n';
import { star } from '../lib/khatam';

const LANGUAGES: Array<{ id: Lang; name: string; letter: string }> = [
  { id: 'bn', name: 'বাংলা', letter: 'অ' },
  { id: 'en', name: 'English', letter: 'Aa' }
];

/* Not in i18n/bn.ts: these change with the mark, before a language is chosen for the app */
const WORDS: Record<Lang, Record<'name' | 'about' | 'choose' | 'go' | 'later', string>> = {
  bn: {
    name: 'নূর',
    about: 'নামাজ, কুরআন, হাদিস ও দোয়া, এক জায়গায়',
    choose: 'আপনার ভাষা বেছে নিন',
    go: 'এগিয়ে যান',
    later: 'পরে “আরও” পাতা থেকে বদলাতে পারবেন।'
  },
  en: {
    name: 'Noor',
    about: 'Prayer, Quran, hadith and duas in one place',
    choose: 'Choose your language',
    go: 'Continue',
    later: 'You can change it later under More.'
  }
};

/** The verses, hadiths and duas follow the language of the app; it can be changed on their own pages */
function saveTranslation(lang: Lang) {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<AppSettings>;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...saved, translationLang: lang }));
  } catch { /* ignore */ }
}

/** Bangla for a phone that is set to Bangla or stands in Bangladesh */
function likely(): Lang {
  if (navigator.languages.some(l => l.toLowerCase().startsWith('bn'))) return 'bn';
  return ['Asia/Dhaka', 'Asia/Dacca'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'bn' : 'en';
}

/** The very first screen. Everything on it is in the language that is marked, so the choice is seen at once. */
export function LanguageChoice() {
  const [lang, pick] = useState(likely);
  const words = WORDS[lang];

  const start = (event: FormEvent) => {
    event.preventDefault();
    saveTranslation(lang);
    setLang(lang);
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="lang-choice" lang={lang}>
      <div className="lang-brand">
        <div className="lang-mark" aria-hidden="true">
          <svg className="lang-star" viewBox="0 0 200 200">
            <polygon points={star(100, 98)} />
            <polygon points={star(100, 78)} />
          </svg>
          <svg className="lang-star is-back" viewBox="0 0 200 200">
            <polygon points={star(100, 88)} />
          </svg>
          <img src="./icon.svg" alt="" width="84" height="84" />
        </div>
        <h1>{words.name}</h1>
        <p>{words.about}</p>
      </div>

      <form className="lang-panel" onSubmit={start}>
        <fieldset>
          <legend>{words.choose}</legend>
          <div className="lang-cards">
            {LANGUAGES.map(({ id, name, letter }) => (
              <label key={id} lang={id}>
                <input type="radio" name="language" value={id} checked={lang === id} onChange={() => pick(id)} />
                <span className="lang-letter" aria-hidden="true">{letter}</span>
                <span className="lang-name">{name}</span>
                <span className="lang-check" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="lang-go">
          {words.go} <ArrowRight size={20} aria-hidden="true" />
        </button>
        <p>{words.later}</p>
      </form>
    </main>
  );
}

/** The same choice on the More page */
export function LanguageSwitch({ onChange }: { onChange: (lang: Lang) => void }) {
  const current = useLang();
  return (
    <div className="segmented">
      {LANGUAGES.map(({ id, name }) => (
        <button
          type="button"
          key={id}
          lang={id}
          className={current === id ? 'active' : ''}
          aria-pressed={current === id}
          onClick={() => {
            if (current === id) return;
            onChange(id);
            setLang(id);
          }}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
