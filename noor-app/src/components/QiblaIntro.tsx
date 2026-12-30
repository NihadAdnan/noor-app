import { useEffect, useState } from 'react';
import { PRESET_CITIES } from '../data/islamicData';
import { digits, reference, t, tr } from '../lib/i18n';
import { fetchSurahDetail } from '../lib/quranApi';
import type { AyahDetail, CityLocation, TranslationLang } from '../types';

/** The ayah about the Qibla */
export function QiblaVerse({ lang }: { lang: TranslationLang }) {
  const [verse, setVerse] = useState<AyahDetail | null>(null);
  useEffect(() => {
    let mounted = true;
    void fetchSurahDetail(2).then(detail => {
      if (mounted) setVerse(detail.ayahs[143] ?? null);
    });
    return () => {
      mounted = false;
    };
  }, []);
  if (!verse) return null;
  return (
    <section className="card qibla-verse" aria-label={reference('Quran 2:144')}>
      <div className="text-xs fw-600" style={{ color: 'var(--gold-text)' }}>{t('The Qibla in the Quran')} • {reference('Al-Baqarah 2:144')}</div>
      <p className="ayah-arabic" lang="ar" style={{ fontSize: 'calc(22px * var(--type))', margin: '10px 0 12px' }}>{verse.arabic}</p>
      {lang !== 'bn' && <p className="text-sm" style={{ margin: 0, lineHeight: 1.7 }}>{verse.english}</p>}
      {lang !== 'en' && verse.bangla && <p className="text-sm" lang="bn" style={{ margin: '8px 0 0', lineHeight: 1.7 }}>{verse.bangla}</p>}
    </section>
  );
}

/** Under the question where the user is: the quickest answers, and what comes after */
export function QiblaIntro({ lang, onSelectCity }: { lang: TranslationLang; onSelectCity: (city: CityLocation) => void }) {
  const steps = [t('Give your location, or tap a city.'), t('Hold the phone flat, away from metal.'), t('Turn until the needle points up to the Kaaba.')];
  return (
    <>
      <section className="card hz-card" aria-labelledby="qibla-cities">
        <h2 id="qibla-cities">{t('Quick choice')}</h2>
        <div className="qibla-cities">
          {PRESET_CITIES.filter(c => c.country === 'Bangladesh').slice(0, 8).map(c => (
            <button type="button" key={c.name} className="btn btn-soft" onClick={() => onSelectCity(c)}>{tr(c.name)}</button>
          ))}
        </div>
      </section>
      <section className="card hz-card" aria-labelledby="qibla-how">
        <h2 id="qibla-how">{t('How it works')}</h2>
        <ol className="hz-how-list">{steps.map((step, i) => <li key={step}><span>{digits(i + 1)}</span><div><strong>{step}</strong></div></li>)}</ol>
      </section>
      <QiblaVerse lang={lang} />
    </>
  );
}
