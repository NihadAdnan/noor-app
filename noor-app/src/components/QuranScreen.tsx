import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, Minus, Play, Plus, Search } from 'lucide-react';
import { fetchSurahDetail, fetchSurahIndex, RECITERS } from '../lib/quranApi';
import { useListPageSize } from '../lib/useListPageSize';
import type { AppSettings, SurahDetail, SurahSummary, TranslationLang } from '../types';
import { Pager } from './Pager';
import { ShopPromo } from './Shop';

type SurahFilter = 'all' | 'meccan' | 'medinan' | 'bookmarks';

interface QuranScreenProps {
  /** Open at this verse, e.g. from the verse of the day */
  openAt: { surah: number; ayah: number } | null;
  settings: AppSettings;
  bookmarks: number[];
  lastRead: { surahNumber: number; name: string } | null;
  onToggleBookmark: (surahNumber: number) => void;
  onUpdateLastRead: (surahNumber: number, name: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onPlaySurah: (surahNumber: number, surahName: string) => void;
  onChangeReciter: (reciterId: string) => void;
}

export function QuranScreen({
  openAt,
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
  const cameFrom = useRef<number | null>(null);

  const [activeSurah, setActiveSurah] = useState<SurahSummary | null>(null);
  const [surahDetail, setSurahDetail] = useState<SurahDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const openRequest = useRef(0);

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

  // Back from a surah: show the list where the reader left it
  useEffect(() => {
    if (activeSurah || cameFrom.current === null) return;
    const card = document.getElementById(`surah-${cameFrom.current}`);
    if (card) card.scrollIntoView({ block: 'center' });
    else window.scrollTo({ top: 0 });
    cameFrom.current = null;
  }, [activeSurah]);

  // Once the verses are on the page, go to the one that was asked for
  const scrollToAyah = useRef<number | null>(null);
  useEffect(() => {
    if (!surahDetail || scrollToAyah.current === null) return;
    document.getElementById(`ayah-${scrollToAyah.current}`)?.scrollIntoView({ block: 'start' });
    scrollToAyah.current = null;
  }, [surahDetail]);

  const openSurah = async (surah: SurahSummary, ayah?: number) => {
    // Only the latest tap may fill the reader (a slow earlier request must not overwrite it)
    const request = ++openRequest.current;
    setActiveSurah(surah);
    setPage(null);
    cameFrom.current = surah.number;
    setLoadingDetail(true);
    setSurahDetail(null);
    // A look at one verse does not move the reader's own place
    if (!ayah) onUpdateLastRead(surah.number, surah.englishName);
    scrollToAyah.current = ayah ?? null;
    window.scrollTo({ top: 0, behavior: ayah ? 'auto' : 'smooth' });
    const detail = await fetchSurahDetail(surah.number, surah);
    if (request !== openRequest.current) return;
    setSurahDetail(detail);
    setLoadingDetail(false);
  };

  const openVerse = useRef(openSurah);
  useEffect(() => {
    openVerse.current = openSurah;
  });
  useEffect(() => {
    const surah = openAt && surahs.find(s => s.number === openAt.surah);
    if (surah) void openVerse.current(surah, openAt.ayah);
  }, [openAt, surahs]);

  if (activeSurah) {
    const isBm = bookmarks.includes(activeSurah.number);
    return (
      <div className="stack-md">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            className="btn btn-outline"
            onClick={() => {
              openRequest.current++;
              setActiveSurah(null);
            }}
          >
            <ArrowLeft size={15} /> Back to Surahs
          </button>
          <div className="row" style={{ gap: 8 }}>
            <button
              className="btn btn-primary"
              onClick={() => onPlaySurah(activeSurah.number, activeSurah.englishName)}
            >
              <Play size={14} /> Listen
            </button>
            <button
              className="btn btn-outline"
              onClick={() => onToggleBookmark(activeSurah.number)}
              aria-label="Bookmark surah"
              style={{ color: isBm ? 'var(--gold)' : undefined }}
            >
              {isBm ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
              <span>{isBm ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {/* Reader Title Card */}
        <div className="hero-card" style={{ padding: '20px 24px', textAlign: 'center' }}>
          <div className="hero-content">
            <div className="font-arabic" style={{ fontSize: 30, lineHeight: 1.4 }}>{activeSurah.name}</div>
            <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{activeSurah.englishName}</div>
            <div style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
              {activeSurah.englishNameTranslation} • {activeSurah.revelationType} • {activeSurah.numberOfAyahs} Ayahs
            </div>
          </div>
        </div>

        {/* Reader Controls */}
        <div className="card row-between" style={{ padding: '12px 16px', flexWrap: 'wrap', gap: 12 }}>
          <label className="row" style={{ gap: 8, width: '100%' }}>
            <span className="text-xs muted fw-600">Reciter:</span>
            <select
              className="input-field"
              style={{ flex: 1, padding: '6px 10px', fontSize: 13 }}
              value={settings.reciter}
              onChange={e => onChangeReciter(e.target.value)}
              aria-label="Reciter"
            >
              {RECITERS.map(r => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.style}
                </option>
              ))}
            </select>
          </label>
          <div className="row" style={{ gap: 6 }}>
            <span className="text-xs muted fw-600">Translation:</span>
            {(['en', 'bn', 'both'] as TranslationLang[]).map(lang => (
              <button
                key={lang}
                className={`btn ${settings.translationLang === lang ? 'btn-soft' : 'btn-outline'}`}
                style={{ padding: '5px 10px', fontSize: 12 }}
                onClick={() => onUpdateSettings({ translationLang: lang })}
              >
                {lang === 'en' ? 'English' : lang === 'bn' ? 'বাংলা' : 'Both'}
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <span className="text-xs muted fw-600">Arabic Size:</span>
            <button
              className="btn btn-outline"
              style={{ padding: '5px 9px' }}
              onClick={() => onUpdateSettings({ arabicFontSize: Math.max(20, settings.arabicFontSize - 2) })}
              aria-label="Decrease Arabic font size"
            >
              <Minus size={13} />
            </button>
            <span className="text-xs tabular-nums fw-600" style={{ minWidth: 26, textAlign: 'center' }}>
              {settings.arabicFontSize}
            </span>
            <button
              className="btn btn-outline"
              style={{ padding: '5px 9px' }}
              onClick={() => onUpdateSettings({ arabicFontSize: Math.min(40, settings.arabicFontSize + 2) })}
              aria-label="Increase Arabic font size"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        {activeSurah.number !== 1 && activeSurah.number !== 9 && (
          <div
            className="card font-arabic"
            style={{ padding: '14px 18px', textAlign: 'center', fontSize: 24, color: 'var(--primary)' }}
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </div>
        )}

        {loadingDetail ? (
          <div className="card" style={{ padding: 36, textAlign: 'center' }}>
            <div className="muted text-sm">Loading Surah {activeSurah.englishName}…</div>
          </div>
        ) : (
          <div className="stack-sm">
            {surahDetail?.isOfflineFallback && (
              <div className="pill pill-gold" style={{ alignSelf: 'flex-start' }}>
                Showing offline preview copy
              </div>
            )}
            {surahDetail?.ayahs.map(ayah => (
              <article
                key={ayah.numberInSurah}
                id={`ayah-${ayah.numberInSurah}`}
                className={`card ayah${openAt?.surah === activeSurah.number && openAt.ayah === ayah.numberInSurah ? ' is-target' : ''}`}
                style={{ padding: '18px 20px' }}
              >
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <span
                    className="tabular-nums"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: 'var(--primary-soft)',
                      color: 'var(--primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700
                    }}
                  >
                    {ayah.numberInSurah}
                  </span>
                  <span className="text-xs muted">{activeSurah.number}:{ayah.numberInSurah}</span>
                </div>
                <p className="ayah-arabic" lang="ar" style={{ fontSize: settings.arabicFontSize, margin: '4px 0 14px' }}>
                  {ayah.arabic}
                </p>
                {(settings.translationLang === 'en' || settings.translationLang === 'both') && ayah.english && (
                  <p className="text-sm" style={{ margin: 0, lineHeight: 1.7, color: 'var(--text-muted)' }}>
                    {ayah.english}
                  </p>
                )}
                {(settings.translationLang === 'bn' || settings.translationLang === 'both') && ayah.bangla && (
                  <p
                    className="text-sm"
                    style={{
                      margin: settings.translationLang === 'both' ? '10px 0 0' : 0,
                      lineHeight: 1.75,
                      color: 'var(--text-muted)'
                    }}
                  >
                    {ayah.bangla}
                  </p>
                )}
              </article>
            ))}
            {surahDetail && (
              <ShopPromo
                category="quran-books"
                title="Read it in print"
                subtitle="Al-Quran with Bangla translation & more"
                placement="quran-reader"
              />
            )}
          </div>
        )}
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const filtered = surahs.filter(s => {
    const matchTab = subTab === 'all' || (subTab === 'bookmarks' ? bookmarks.includes(s.number) : s.revelationType.toLowerCase() === subTab);
    const matchSearch =
      !query ||
      s.englishName.toLowerCase().includes(query) ||
      s.englishNameTranslation.toLowerCase().includes(query) ||
      String(s.number) === query;
    return matchTab && matchSearch;
  });

  // Search results are shown together; everything else is paged
  const lastReadAt = lastRead ? filtered.findIndex(s => s.number === lastRead.surahNumber) : 0;
  const lastPage = Math.max(0, Math.ceil(filtered.length / pageSize) - 1);
  const current = Math.min(page ?? Math.floor(Math.max(0, lastReadAt) / pageSize), lastPage);
  const shown = query ? filtered : filtered.slice(current * pageSize, (current + 1) * pageSize);

  const lastReadMeta = lastRead ? surahs.find(s => s.number === lastRead.surahNumber) : surahs[0];

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Al-Quran</h1>
          <p className="page-subtitle">
            {isOffline ? 'Offline starter library (connect to load all 114 Surahs)' : `${surahs.length} Surahs • Arabic, English & Bangla`}
          </p>
        </div>
      </div>

      {/* Continue Reading Banner */}
      {lastReadMeta && (
        <button
          className="hero-card"
          style={{ width: '100%', textAlign: 'left', padding: '18px 22px' }}
          onClick={() => openSurah(lastReadMeta)}
        >
          <div className="hero-content row-between">
            <div>
              <div style={{ fontSize: 12, opacity: 0.82 }}>{lastRead ? 'Continue Reading' : 'Start Reading'}</div>
              <div style={{ fontSize: 20, fontWeight: 700, marginTop: 2 }}>{lastReadMeta.englishName}</div>
              <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>
                {lastReadMeta.englishNameTranslation} • {lastReadMeta.numberOfAyahs} Ayahs
              </div>
            </div>
            <div className="font-arabic" style={{ fontSize: 28 }}>{lastReadMeta.name.replace('سُورَةُ ', '')}</div>
          </div>
        </button>
      )}

      {/* Search & Filter */}
      <div style={{ position: 'relative' }}>
        <Search
          size={16}
          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }}
        />
        <input
          className="input-field"
          style={{ paddingLeft: 40 }}
          placeholder="Search Surah by name, meaning, or number…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="segmented list-top" ref={topRef}>
        {([['all', 'All'], ['meccan', 'Meccan'], ['medinan', 'Medinan'], ['bookmarks', bookmarks.length ? `Saved ${bookmarks.length}` : 'Saved']] as Array<[SurahFilter, string]>).map(([id, label]) => (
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

      {loadingIndex ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <div className="muted text-sm">Loading Surahs…</div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <div className="muted text-sm">{subTab === 'bookmarks' && !query ? 'Open a surah and tap Save to keep it here.' : 'No matching Surahs found.'}</div>
        </div>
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
                onClick={() => openSurah(s)}
                aria-label={`Surah ${s.number}, ${s.englishName}, ${s.englishNameTranslation}, ${s.numberOfAyahs} ayahs${isBm ? ', bookmarked' : ''}`}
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
                    {s.number}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: 6 }}>
                      <span className="fw-600" style={{ fontSize: 14 }}>{s.englishName}</span>
                      {isBm && <BookmarkCheck size={14} color="var(--gold)" />}
                    </div>
                    <div className="text-xs muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {s.englishNameTranslation} • {s.numberOfAyahs} ayahs
                    </div>
                  </div>
                </div>
                <div className="font-arabic" style={{ fontSize: 19, color: 'var(--primary)', flexShrink: 0, lineHeight: 1.4 }}>
                  {s.name.replace('سُورَةُ ', '')}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {!query && (
        <Pager page={current} pageSize={pageSize} total={filtered.length} label="Pages of surahs" top={topRef} onPage={setPage} />
      )}
    </div>
  );
}
