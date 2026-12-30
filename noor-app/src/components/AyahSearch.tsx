import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, RotateCw } from 'lucide-react';
import { digits, num, surahName, t } from '../lib/i18n';
import { findNamedAyah, findPlace, isArabicHit, searchAyahs, type AyahHit } from '../lib/quranSearch';
import { parseQuery } from '../lib/searchQuery';
import { SURAHS } from '../lib/quranApi';
import type { SurahSummary, TranslationLang } from '../types';
import { Marked } from './Marked';
import { Empty, Skeleton } from './ui';

const PAGE = 12;

interface AyahSearchProps {
  query: string;
  /** Whether an ayah belongs to the chosen tab */
  isIn: (surah: SurahSummary, ayah: number) => boolean;
  hasSurahs: boolean;
  lang: TranslationLang;
  onOpen: (surah: number, ayah: number) => void;
  onShowAll?: () => void;
}

/** What is found inside the surahs: a place like 2:255, and the ayahs with the typed words */
export function AyahSearch({ query, isIn, hasSurahs, lang, onOpen, onShowAll }: AyahSearchProps) {
  const [found, setFound] = useState<AyahHit[] | 'failed' | null>(null);
  const [count, setCount] = useState(PAGE);
  const [attempt, setAttempt] = useState(0);
  const place = useMemo(() => findPlace(query), [query]);
  const named = useMemo(() => findNamedAyah(query), [query]);
  const words = useMemo(() => parseQuery(query).words, [query]);
  const isWords = !place && !named && words.length > 0 && !/^[\d০-৯\s:]+$/.test(query);
  useEffect(() => {
    if (!isWords) return;
    let active = true;
    const timer = window.setTimeout(() => searchAyahs(query).then(hits => active && setFound(hits), () => active && setFound('failed')), 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, isWords, attempt]);

  if (place) {
    return (
      <button type="button" className="card row-between saved-ayah" onClick={() => onOpen(place.surah.number, place.ayah)}>
        <span className="fw-600">{place.juz ? `${t('Juz {n}', { n: place.juz })} • ` : ''}{surahName(place.surah)} {digits(`${place.surah.number}:${place.ayah}`)}</span>
        <ArrowRight size={18} color="var(--primary)" aria-hidden="true" />
      </button>
    );
  }
  // Known by a name that is not in the text itself, so the words are not searched
  if (named) {
    const surah = SURAHS[named.surah - 1];
    return (
      <button type="button" className="card row-between saved-ayah" onClick={() => onOpen(named.surah, named.from)}>
        <span>
          <span className="fw-600" style={{ display: 'block' }}>{t(named.name)}</span>
          <span className="text-sm muted">{surahName(surah)} {digits(`${named.surah}:${named.from}${named.to > named.from ? `–${named.to}` : ''}`)}</span>
        </span>
        <ArrowRight size={18} color="var(--primary)" aria-hidden="true" />
      </button>
    );
  }
  if (!isWords) return hasSurahs ? null : <Empty>{t('Nothing was found in the Quran for this.')}</Empty>;
  if (found === 'failed') {
    return (
      <Empty action={<button type="button" className="btn btn-soft" onClick={() => { setFound(null); setAttempt(n => n + 1); }}><RotateCw size={16} /> {t('Try again')}</button>}>
        {t('The search did not work. Try again.')}
      </Empty>
    );
  }
  if (!found) return <Skeleton rows={3} height={110} />;
  const hits = found.filter(h => isIn(h.surah, h.ayah.numberInSurah));
  if (!hits.length) {
    if (hasSurahs) return null;
    return (
      <Empty action={onShowAll && <button type="button" className="btn btn-soft" onClick={onShowAll}>{t('Search the whole Quran')}</button>}>
        {t('Nothing was found in the Quran for this.')}
      </Empty>
    );
  }
  return (
    <section className="stack-sm" aria-labelledby="ayahs-found">
      <h2 id="ayahs-found" className="settings-heading" role="status">{t('Ayahs ({count})', { count: num(hits.length) })}</h2>
      {hits.slice(0, count).map(({ surah, ayah, field }) => (
        <button type="button" key={`${surah.number}:${ayah.numberInSurah}`} className="card hadith-list-item ayah-hit" onClick={() => onOpen(surah.number, ayah.numberInSurah)}>
          <span className="fw-600 text-sm hadith-hit-ref">{surahName(surah)} {digits(`${surah.number}:${ayah.numberInSurah}`)}</span>
          <span className="font-arabic ayah-hit-arabic" lang="ar" dir="rtl">
            {field === 'arabic' ? ayah.arabic.split(/([ \u00A0])/).map((word, i) => (word.trim() && isArabicHit(word, words) ? <mark key={i}>{word}</mark> : word)) : ayah.arabic}
          </span>
          <span className="text-sm" lang={field === 'english' || (field === 'arabic' && lang === 'en') ? 'en' : 'bn'}>
            {field === 'arabic' ? (lang === 'en' ? ayah.english : ayah.bangla ?? ayah.english) : <Marked text={field === 'english' ? ayah.english : ayah.bangla ?? ''} words={words} />}
          </span>
        </button>
      ))}
      {count < hits.length && <button type="button" className="btn btn-outline" onClick={() => setCount(n => n + PAGE)}>{t('Show more')}</button>}
    </section>
  );
}
