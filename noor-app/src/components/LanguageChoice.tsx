import { ArrowRight } from 'lucide-react';
import { SETTINGS_KEY, type AppSettings } from '../types';
import { setLang, useLang, type Lang } from '../lib/i18n';
import { KhatamRule } from './Khatam';
import { SceneArt } from './PageTop';

const LANGUAGES: Array<{ id: Lang; name: string; hint: string }> = [
  { id: 'bn', name: 'বাংলা', hint: 'পুরো অ্যাপ বাংলায়' },
  { id: 'en', name: 'English', hint: 'The whole app in English' }
];

/** The verses, hadiths and duas follow the language of the app; it can be changed on their own pages */
function saveTranslation(lang: Lang) {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<AppSettings>;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...saved, translationLang: lang }));
  } catch { /* ignore */ }
}

/** The very first screen. It is in both languages, because nobody has chosen one yet. */
export function LanguageChoice() {
  return (
    <main className="lang-choice">
      <SceneArt art="today" />
      <div className="lang-choice-inner">
        <img src="./icon.svg" alt="" width="72" height="72" />
        <p className="lang-salam" lang="ar" dir="rtl">السَّلَامُ عَلَيْكُمْ</p>
        <KhatamRule />
        <h1>
          <span lang="bn">আপনার ভাষা বেছে নিন</span>
          <span lang="en">Choose your language</span>
        </h1>
        <div className="lang-options">
          {LANGUAGES.map(({ id, name, hint }) => (
            <button
              type="button"
              key={id}
              lang={id}
              onClick={() => {
                saveTranslation(id);
                setLang(id);
                window.scrollTo({ top: 0 });
              }}
            >
              <span>
                <strong>{name}</strong>
                <small>{hint}</small>
              </span>
              <ArrowRight size={20} aria-hidden="true" />
            </button>
          ))}
        </div>
        <p className="lang-later">
          <span lang="bn">পরে “আরও” পাতা থেকে বদলাতে পারবেন।</span>
          <span lang="en">You can change it later under More.</span>
        </p>
      </div>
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
