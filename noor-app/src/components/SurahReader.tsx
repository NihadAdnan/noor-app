import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, BookOpenText, ChevronLeft, ChevronRight, Copy, Headphones, Languages, Loader2, Pause, Play, RotateCw } from 'lucide-react';
import { digits, reference, surahMeaning, surahName, t, tr } from '../lib/i18n';
import { HIFZ_RECITER, rateNow } from '../lib/hifz';
import { usePlayer } from '../lib/player';
import { BASMALA, fetchSurahDetail, firstAyah, RECITERS, surahMeta } from '../lib/quranApi';
import type { OpenSurah } from '../lib/usePlace';
import type { AppSettings, AyahDetail, SurahDetail, SurahSummary } from '../types';
import { surahAudioFiles, surahAudioMb, surahAudioName } from '../lib/playback';
import { OfflineButton } from './OfflineButton';
import { SoundSheet } from './SoundSheet';
import { TafsirSheet } from './TafsirSheet';
import { BackButton, Empty, ReadingOptions, Skeleton } from './ui';

/** Ayahs added at a time: the longest surah has 286 */
const PART = 20;

interface SurahReaderProps {
  surah: SurahSummary;
  at: OpenSurah;
  settings: AppSettings;
  isSaved: boolean;
  savedAyahs: number[];
  onToggleAyah: (ayah: number) => void;
  onToast: (msg: string) => void;
  onBack: () => void;
  onOpenSurah: (surah: number) => void;
  onToggleSaved: () => void;
  /** The ayah at the top of the screen, once the scrolling stops */
  onRead: (ayah: number) => void;
  onChangeReciter: (id: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

export function SurahReader({ surah, at, settings, isSaved, savedAyahs, onToggleAyah, onToast, onBack, onOpenSurah, onToggleSaved, onRead, onChangeReciter, onUpdateSettings }: SurahReaderProps) {
  const start = at.ayah ?? 1;
  const player = usePlayer();
  const { track } = player;
  const isHere = track?.surah === surah.number && !track.loop;
  /** The recitation of this surah; null = not started */
  const recitation = isHere ? player.state : null;
  /** The ayah being recited; null = none */
  const playingAyah = (isHere && track.ayah) || null;
  const onPlayAyah = (ayah: number) => {
    if (playingAyah === ayah) player.toggle();
    // A surah begins with the basmala
    else player.play({ surah: surah.number, ayah: ayah === 1 ? firstAyah(surah.number) : ayah, reciter: settings.reciter });
  };
  const [detail, setDetail] = useState<SurahDetail | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** The ayah whose tafsir is open */
  const [explained, setExplained] = useState<number | null>(null);
  /** The ayah that is open in Bangla and English letters */
  const [spelled, setSpelled] = useState<number | null>(null);
  /** Where "ayah by ayah" begins: the place the reader came to, or where a sheet was closed */
  const [from, setFrom] = useState(start);
  const [range, setRange] = useState(() => ({ from: start <= 10 ? 0 : start - 1, to: start - 1 + PART }));
  /** An ayah to go to as soon as it is on the page */
  const goal = useRef<number | null>(start > 1 ? start : null);

  useEffect(() => {
    let active = true;
    void fetchSurahDetail(surah.number).then(d => active && setDetail(d));
    return () => {
      active = false;
    };
  }, [surah, attempt]);

  useLayoutEffect(() => {
    if (!detail || goal.current === null) return;
    const ayah = document.getElementById(`ayah-${goal.current}`);
    if (ayah) window.scrollTo(0, window.scrollY + ayah.getBoundingClientRect().top - 16);
    goal.current = null;
  }, [detail, range]);

  const goTo = (ayah: number) => {
    goal.current = ayah;
    setRange(r => (ayah > r.from && ayah <= r.to ? { ...r } : { from: ayah - 1, to: ayah - 1 + PART }));
  };

  /** The transliteration begins by itself. An ayah that was paused goes on from the same word. */
  const openLetters = (ayah: number) => {
    if (isHere && track.ayah === ayah && track.reciter === HIFZ_RECITER && !track.isOver) {
      player.setRate(rateNow());
      if (player.state === 'paused') player.toggle();
    } else player.play({ surah: surah.number, ayah, reciter: HIFZ_RECITER, rate: rateNow() });
    setSpelled(ayah);
  };

  /** After a sheet, the surah is where the sheet was */
  const close = (reached: number) => {
    setSpelled(null);
    setExplained(null);
    setFrom(reached);
    const box = document.getElementById(`ayah-${reached}`)?.getBoundingClientRect();
    if (!box || box.bottom < 90 || box.top > window.innerHeight - 200) goTo(reached);
  };

  const total = detail?.ayahs.length ?? 0;
  const hasMore = range.to < total;
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setRange(r => ({ ...r, to: r.to + PART }));
      },
      { rootMargin: '1200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, range.to]);

  // Remember how far the reader is
  const read = useRef(onRead);
  useEffect(() => {
    read.current = onRead;
  });
  const { peek } = at;
  useEffect(() => {
    if (peek) return;
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const top = [...document.querySelectorAll<HTMLElement>('.ayah')].find(e => e.getBoundingClientRect().bottom > 90);
        if (top) read.current(Number(top.id.slice(5)));
      }, 300);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [peek]);

  // The page follows the voice, unless the reader has scrolled away from it
  const heard = useRef<number | null>(null);
  useEffect(() => {
    const before = heard.current;
    heard.current = playingAyah;
    if (!playingAyah || !detail || before === playingAyah) return;
    const box = (n: number) => document.getElementById(`ayah-${n}`)?.getBoundingClientRect();
    const last = before ? box(before) : undefined;
    if (before && !(last && last.bottom > 0 && last.top < window.innerHeight - 150)) return;
    const now = box(playingAyah);
    if (!now) goTo(playingAyah);
    else if (now.top < 0 || now.bottom > window.innerHeight - 150) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: window.scrollY + now.top - 16, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [playingAyah, detail]);

  const copy = async (a: AyahDetail) => {
    const text = [a.arabic, lang !== 'bn' && a.english, lang !== 'en' && a.bangla, `[${reference(`${surah.englishName} ${surah.number}:${a.numberInSurah}`)}]`];
    try {
      await navigator.clipboard.writeText(text.filter(Boolean).join('\n\n'));
      onToast(t('Ayah copied with its reference'));
    } catch {
      onToast(t('Could not copy'));
    }
  };

  const lang = settings.translationLang;
  const before = surahMeta(surah.number - 1);
  const after = surahMeta(surah.number + 1);
  const failed = !!detail && total === 0;

  return (
    <div className="stack-md">
      <div className="row-between reader-top">
        <BackButton onClick={onBack} />
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={onToggleSaved} aria-pressed={isSaved}>
            {isSaved ? <BookmarkCheck size={17} color="var(--gold)" /> : <Bookmark size={17} />}
            <span>{isSaved ? t('Saved') : t('Save')}<span className="sr-only">: {surahName(surah)}</span></span>
          </button>
        </div>
      </div>

      <div className="hero-card reader-title">
        <div className="hero-content">
          <div className="font-arabic" lang="ar" dir="rtl">{surah.name}</div>
          <h1>{surahName(surah)}</h1>
          <p>{surahMeaning(surah)} • {tr(surah.revelationType)} • {t('{count} ayahs', { count: surah.numberOfAyahs })}</p>
        </div>
      </div>

      <section className="card by-itself" aria-labelledby="by-itself">
        <div>
          <h2 id="by-itself">{t('Ayah by ayah, by itself')}</h2>
          {from > 1 ? (
            <button type="button" onClick={() => { setFrom(1); goTo(1); }}>{t('Begin at ayah 1')}</button>
          ) : null}
          <small>{t('From ayah {ayah}', { ayah: from })}</small>
        </div>
        <div className="by-itself-ways">
          <button type="button" onClick={() => (recitation ? player.toggle() : onPlayAyah(from))} aria-busy={recitation === 'loading'}>
            <span aria-hidden="true">{recitation === 'loading' ? <Loader2 size={22} className="spin" /> : recitation === 'playing' ? <Pause size={22} /> : <Headphones size={22} />}</span>
            {recitation === 'loading' ? t('Loading…') : recitation === 'playing' ? t('Pause') : t('Listen')}
          </button>
          <button type="button" disabled={!total} onClick={() => openLetters(from)}>
            <span aria-hidden="true"><Languages size={22} /></span>
            {t('Transliteration')}
          </button>
          <button type="button" disabled={!total} onClick={() => setExplained(from)}>
            <span aria-hidden="true"><BookOpenText size={22} /></span>
            {t('Explanation')}
          </button>
        </div>
      </section>

      <ReadingOptions settings={settings} onUpdateSettings={onUpdateSettings}>
        {total > PART && (
          <label className="option">
            <span>{t('Go to ayah')}</span>
            <select className="input-field" value="" onChange={e => goTo(Number(e.target.value))}>
              <option value="" disabled>{digits(`1–${total}`)}</option>
              {Array.from({ length: total }, (_, i) => <option key={i} value={i + 1}>{digits(i + 1)}</option>)}
            </select>
          </label>
        )}
        <label className="option">
          <span>{t('Reciter')}</span>
          <select className="input-field" value={settings.reciter} onChange={e => onChangeReciter(e.target.value)}>
            {RECITERS.map(r => <option key={r.id} value={r.id}>{tr(r.name)} — {tr(r.style)}</option>)}
          </select>
        </label>
        {detail && !failed && 'caches' in window && (
          <OfflineButton
            isAudio
            key={settings.reciter}
            name={surahAudioName(surah.number, settings.reciter)}
            files={surahAudioFiles(surah.number, settings.reciter)}
            title={t('Keep this recitation')}
            size={t('about {mb} MB', { mb: digits(surahAudioMb(detail.ayahs, settings.reciter).toFixed(1).replace(/^(\d{2,})\..*/, '$1')) })}
          />
        )}
      </ReadingOptions>

      {!detail ? (
        <Skeleton rows={3} height={180} />
      ) : failed ? (
        <Empty
          action={
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => {
                setDetail(null);
                setAttempt(n => n + 1);
              }}
            >
              <RotateCw size={16} /> {t('Try again')}
            </button>
          }
        >
          {t('This surah could not be opened. Check your internet and try again.')}
        </Empty>
      ) : (
        <div className="stack-sm">
          {range.from > 0 ? (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                goal.current = range.from + 1;
                setRange(r => ({ ...r, from: Math.max(0, r.from - PART) }));
              }}
            >
              {t('Show earlier ayahs')}
            </button>
          ) : (
            surah.number !== 1 && surah.number !== 9 && <p className="font-arabic basmala" lang="ar" dir="rtl">{BASMALA}</p>
          )}
          {detail.ayahs.slice(range.from, range.to).map(a => {
            const n = a.numberInSurah;
            const ref = digits(`${surah.number}:${n}`);
            const heardNow = playingAyah === n && recitation !== 'paused';
            const kept = savedAyahs.includes(n);
            return (
            <article key={n} id={`ayah-${n}`} className={`card ayah${peek && start === n ? ' is-target' : ''}${playingAyah === n ? ' is-playing' : ''}`} aria-current={playingAyah === n ? 'true' : undefined}>
              <div className="ayah-top">
                <span className="ayah-number tabular-nums">{ref}</span>
                <button type="button" className="btn-icon" onClick={() => onPlayAyah(n)} aria-label={heardNow ? t('Pause recitation') : t('Listen from ayah {ref}', { ref })}>
                  {heardNow ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button type="button" className={`btn-icon${kept ? ' is-kept' : ''}`} onClick={() => onToggleAyah(n)} aria-pressed={kept} aria-label={t('Save ayah {ref}', { ref })}>
                  {kept ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
                </button>
                <button type="button" className="btn-icon" onClick={() => void copy(a)} aria-label={t('Copy ayah {ref}', { ref })}>
                  <Copy size={17} />
                </button>
              </div>
              <p className="ayah-arabic" lang="ar" style={{ fontSize: settings.arabicFontSize }}>{a.arabic}</p>
              {lang !== 'bn' && a.english && <p className="ayah-translation" lang="en">{a.english}</p>}
              {lang !== 'en' && a.bangla && <p className="ayah-translation" lang="bn">{a.bangla}</p>}
              <div className="ayah-more">
                <button type="button" onClick={() => setExplained(n)}>
                  <BookOpenText size={16} aria-hidden="true" /> {t('Explanation')}<span className="sr-only">: {ref}</span>
                </button>
                <button type="button" onClick={() => openLetters(n)}>
                  <Languages size={16} aria-hidden="true" /> {t('Transliteration')}<span className="sr-only">: {ref}</span>
                </button>
              </div>
            </article>
            );
          })}
          {hasMore ? (
            <div ref={moreRef}><Skeleton rows={1} height={180} /></div>
          ) : (
              <nav className="reader-nav" aria-label={t('Other surahs')}>
                {before ? (
                  <button type="button" className="btn btn-outline" onClick={() => onOpenSurah(before.number)} aria-label={t('Previous surah: {name}', { name: surahName(before) })}>
                    <ChevronLeft size={17} /> {surahName(before)}
                  </button>
                ) : <span />}
                {after && (
                  <button type="button" className="btn btn-soft" onClick={() => onOpenSurah(after.number)} aria-label={t('Next surah: {name}', { name: surahName(after) })}>
                    {surahName(after)} <ChevronRight size={17} />
                  </button>
                )}
              </nav>
          )}
        </div>
      )}

      {spelled !== null && detail && (
        <SoundSheet
          surah={surah}
          ayah={spelled}
          count={total}
          arabicSize={settings.arabicFontSize}
          onAyah={setSpelled}
          onToast={onToast}
          onClose={() => close(spelled)}
        />
      )}

      {explained !== null && detail && (
        <TafsirSheet
          surah={surah}
          ayahs={detail.ayahs}
          ayah={explained}
          settings={settings}
          onAyah={setExplained}
          onUpdateSettings={onUpdateSettings}
          onToast={onToast}
          onClose={() => close(explained)}
        />
      )}
    </div>
  );
}
