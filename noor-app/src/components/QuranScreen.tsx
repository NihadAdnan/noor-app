import { useEffect, useRef, useState } from 'react';
import { BookMarked, BookmarkCheck, ChevronRight } from 'lucide-react';
import { SURAHS_BN } from '../i18n/bnData';
import { digits, latin, reference, surahMeaning, surahName, t } from '../lib/i18n';
import { fetchSurahIndex, surahMeta } from '../lib/quranApi';
import { useListPageSize } from '../lib/useListPageSize';
import type { OpenSurah } from '../lib/usePlace';
import type { AppSettings, SurahSummary } from '../types';
import { Pager } from './Pager';
import { SurahReader, type Recitation } from './SurahReader';
import { Empty, SearchField, Skeleton, PageTitle } from './ui';

type SurahFilter = 'all' | 'meccan' | 'medinan' | 'bookmarks';

export interface SavedAyah {
  surah: number;
  ayah: number;
}

interface QuranScreenProps {
  /** The open surah; null = the list */
  reading: OpenSurah | null;
  onOpen: (surah: OpenSurah) => void;
  /** Another surah in place of the open one */
  onReplace: (surah: OpenSurah) => void;
  onBack: () => void;
  recitation: { surah: number; ayah: number; state: Recitation } | null;
  savedAyahs: SavedAyah[];
  onToggleAyah: (surah: number, ayah: number) => void;
  onPlayAyah: (surah: number, surahName: string, ayah: number) => void;
  onQuiet: () => void;
  onOpenHifz: () => void;
  onToast: (msg: string) => void;
  settings: AppSettings;
  bookmarks: number[];
  lastRead: { surahNumber: number; name: string; ayah?: number } | null;
  onToggleBookmark: (surahNumber: number) => void;
  onUpdateLastRead: (surahNumber: number, name: string, ayah: number) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onPlaySurah: (surahNumber: number, surahName: string) => void;
  onChangeReciter: (reciterId: string) => void;
}

export function QuranScreen({
  reading,
  onOpen,
  onReplace,
  onBack,
  recitation,
  savedAyahs,
  onToggleAyah,
  onPlayAyah,
  onQuiet,
  onOpenHifz,
  onToast,
  settings,
  bookmarks,
  lastRead,
  onToggleBookmark,
  onUpdateLastRead,
  onUpdateSettings,
  onPlaySurah,
  onChangeReciter
}: QuranScreenProps) {
  const [surahs, setSurahs] = useState<SurahSummary[]>([]);
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [subTab, setSubTab] = useState<SurahFilter>('all');
  const [search, setSearch] = useState('');
  // Until a page is chosen, the list opens where the last read surah is
  const [page, setPage] = useState<number | null>(null);
  const pageSize = useListPageSize();
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    fetchSurahIndex().then(({ list, offline }) => {
      if (!mounted) return;
      setSurahs(list);
      setIsOffline(offline);
      setLoadingIndex(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const openSurah = (number: number, ayah?: number) => {
    setPage(null);
    onOpen({ number, ayah });
  };

  // Opening a surah makes it the place to continue from. The surah that was read last keeps its ayah until the reader scrolls.
  const active = reading ? surahMeta(reading.number) : undefined;
  const isNewPlace = !!reading && !reading.peek && lastRead?.surahNumber !== reading.number;
  const note = useRef(onUpdateLastRead);
  useEffect(() => {
    note.current = onUpdateLastRead;
  });
  useEffect(() => {
    if (active && isNewPlace) note.current(active.number, active.englishName, 1);
  }, [active, isNewPlace]);

  if (reading && active) {
    return (
      <SurahReader
        key={`${reading.number}/${reading.ayah ?? ''}`}
        surah={active}
        at={reading}
        settings={settings}
        isSaved={bookmarks.includes(active.number)}
        recitation={recitation?.surah === active.number ? recitation.state : null}
        playingAyah={recitation?.surah === active.number ? recitation.ayah || null : null}
        savedAyahs={savedAyahs.filter(s => s.surah === active.number).map(s => s.ayah)}
        onPlayAyah={ayah => onPlayAyah(active.number, active.englishName, ayah)}
        onToggleAyah={ayah => onToggleAyah(active.number, ayah)}
        onToast={onToast}
        onBack={onBack}
        onOpenSurah={number => onReplace({ number })}
        onToggleSaved={() => onToggleBookmark(active.number)}
        onRead={ayah => onUpdateLastRead(active.number, active.englishName, ayah)}
        onQuiet={onQuiet}
        onListen={() => onPlaySurah(active.number, active.englishName)}
        onChangeReciter={onChangeReciter}
        onUpdateSettings={onUpdateSettings}
      />
    );
  }

  const query = search.trim().toLowerCase();
  const filtered = surahs.filter(s => {
    const matchTab = subTab === 'all' || (subTab === 'bookmarks' ? bookmarks.includes(s.number) : s.revelationType.toLowerCase() === subTab);
    const matchSearch =
      !query ||
      s.englishName.toLowerCase().includes(query) ||
      s.englishNameTranslation.toLowerCase().includes(query) ||
      SURAHS_BN[s.number - 1].some(name => name.includes(query)) ||
      String(s.number) === latin(query);
    return matchTab && matchSearch;
  });

  // Search results are shown together; everything else is paged
  const lastReadAt = lastRead ? filtered.findIndex(s => s.number === lastRead.surahNumber) : 0;
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page ?? Math.floor(Math.max(0, lastReadAt) / pageSize), lastPage);
  const shown = query ? filtered : filtered.slice(current * pageSize, (current + 1) * pageSize);

  const savedCount = bookmarks.length + savedAyahs.length;
  const lastAyah = lastRead?.ayah ?? 1;
  const lastReadMeta = lastRead ? surahs.find(s => s.number === lastRead.surahNumber) : surahs[0];

  return (
    <div className="stack-md">
      <PageTitle
        title={t('Al-Quran')}
        sub={isOffline ? t('Offline starter library (connect to load all 114 Surahs)') : t('{count} surahs with translation', { count: surahs.length })}
        action={<button type="button" className="btn btn-soft" onClick={onOpenHifz}><BookMarked size={18} aria-hidden="true" /> {t('Memorize')}</button>}
      />

      {/* Continue Reading Banner */}
      {lastReadMeta && (
        <button
          className="hero-card"
          style={{ width: '100%', textAlign: 'left', padding: '18px 22px' }}
          onClick={() => openSurah(lastReadMeta.number, lastAyah > 1 ? lastAyah : undefined)}
        >
          <div className="hero-content row-between">
            <div>
              <div style={{ fontSize: 12, opacity: 0.82 }}>{lastRead ? t('Continue Reading') : t('Start Reading')}</div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{surahName(lastReadMeta)}</div>
              <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>
                {lastAyah > 1 ? t('Ayah {ayah} of {count}', { ayah: lastAyah, count: lastReadMeta.numberOfAyahs }) : `${surahMeaning(lastReadMeta)} • ${t('{count} ayahs', { count: lastReadMeta.numberOfAyahs })}`}
              </div>
            </div>
            <div className="font-arabic" style={{ fontSize: 28 }}>{lastReadMeta.name.replace('سُورَةُ ', '')}</div>
          </div>
        </button>
      )}

      {/* Search & Filter */}
      <SearchField value={search} onChange={setSearch} placeholder={t('Name, meaning or number…')} label={t('Search surahs')} />

      <div className="segmented list-top" ref={topRef}>
        {([['all', t('All')], ['meccan', t('Meccan')], ['medinan', t('Medinan')], ['bookmarks', savedCount ? t('Saved {count}', { count: savedCount }) : t('Saved')]] as Array<[SurahFilter, string]>).map(([id, label]) => (
          <button
            key={id}
            className={subTab === id ? 'active' : ''}
            aria-pressed={subTab === id}
            onClick={() => {
              setSubTab(id);
              setPage(0);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'bookmarks' && !query && savedAyahs.length > 0 && (
        <div className="grid-2">
          {savedAyahs.map(s => {
            const meta = surahMeta(s.surah);
            return meta && (
              <button type="button" key={`${s.surah}:${s.ayah}`} className="card row-between saved-ayah" onClick={() => onOpen({ number: s.surah, ayah: s.ayah, peek: true })}>
                <BookmarkCheck size={18} color="var(--gold)" aria-hidden="true" />
                <span className="fw-600">{reference(`${meta.englishName} ${s.surah}:${s.ayah}`)}</span>
                <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}

      {loadingIndex ? (
        <Skeleton rows={6} className="grid-2" />
      ) : filtered.length === 0 ? (
        subTab === 'bookmarks' && !query ? (
          savedAyahs.length === 0 && <Empty>{t('Save a surah, or an ayah in it, to keep it here.')}</Empty>
        ) : (
          <Empty action={<button type="button" className="btn btn-soft" onClick={() => { setSearch(''); setSubTab('all'); }}>{t('Show all surahs')}</button>}>
            {t('No matching Surahs found.')}
          </Empty>
        )
      ) : (
        <div className="grid-2">
          {shown.map(s => {
            const isBm = bookmarks.includes(s.number);
            return (
              <button
                type="button"
                key={s.number}
                id={`surah-${s.number}`}
                className="card row-between"
                style={{ padding: '14px 16px', cursor: 'pointer', width: '100%', textAlign: 'left', color: 'var(--text)' }}
                onClick={() => openSurah(s.number)}
                aria-label={`${t('Surah {number}, {name}, {meaning}, {count} ayahs', { number: s.number, name: surahName(s), meaning: surahMeaning(s), count: s.numberOfAyahs })}${isBm ? `, ${t('Saved')}` : ''}`}
              >
                <div className="row" style={{ gap: 12, minWidth: 0 }}>
                  <div
                    className="tabular-nums"
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                      fontWeight: 700,
                      flexShrink: 0
                    }}
                  >
                    {digits(s.number)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="fw-600" style={{ fontSize: 14 }}>{surahName(s)}</span>
                      {isBm && <BookmarkCheck size={14} color="var(--gold)" />}
                    </div>
                    <div className="text-xs muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {surahMeaning(s)} • {t('{count} ayahs', { count: s.numberOfAyahs })}
                    </div>
                  </div>
                </div>
                <div className="font-arabic" style={{ fontSize: 19, color: 'var(--text-muted)', flexShrink: 0, lineHeight: 1.4 }}>
                  {s.name.replace('سُورَةُ ', '')}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!query && (
        <Pager
          page={current}
          pageSize={pageSize}
          total={filtered.length}
          label={t('Pages of surahs')}
          top={topRef}
          describe={(first, last) => [...new Set([first, last])].map(i => surahName(filtered[i])).join(' – ')}
          onPage={setPage}
        />
      )}
    </div>
  );
}
