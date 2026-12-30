import { useEffect, useRef, useState } from 'react';
import { AudioLines, CalendarDays, Check, ChevronLeft, ChevronRight, Library, Minus, Plus, Repeat, Square } from 'lucide-react';
import {
  addDays, countAyahs, forgetSurah, HIFZ_RECITER, isKnown, juzSpans, knownIn, knownSurahs, markKnown, nextAyahs, planSpans, rateNow, setPlan, todayKey, todaysWork, useHifz,
  type HifzView, type Plan, type Portion, type Span
} from '../../lib/hifz';
import { getLang, num, surahMeaning, surahName, digits, t } from '../../lib/i18n';
import { getAyahAudioUrl, surahMeta, SURAHS } from '../../lib/quranApi';
import { findSurahs } from '../../lib/quranSearch';
import { useListPageSize } from '../../lib/useListPageSize';
import { canCheck, CHECKER_MB, useChecker } from '../../lib/reciteCheck';
import { playVoice, stopVoice } from '../../lib/voice';
import { Pager } from '../Pager';
import { ProgressRing } from '../ProgressRing';
import { Empty, PageTitle, SearchField, Skeleton } from '../ui';
import { useAyahs } from './ayahs';
import { CheckerDialog } from './CheckerDialog';
import { Lesson } from './Lesson';
import { Revise } from './Revise';

interface HifzScreenProps {
  view: HifzView;
  onOpen: (view: HifzView) => void;
  onReplace: (view: HifzView) => void;
  onBack: () => void;
  onToast: (text: string) => void;
}

const nameOf = (surah: number) => surahName(surahMeta(surah)!);
const describe = (spans: Span[]) => spans.map(({ surah, from, to }) => `${nameOf(surah)} ${digits(from === to ? from : `${from}–${to}`)}`).join(', ');
/** Spans that follow each other become one */
const joinSpans = (spans: Span[]) =>
  spans.reduce<Span[]>((list, { surah, from, to }) => {
    const last = list.at(-1);
    if (last?.surah === surah && last.to === from - 1) last.to = to;
    else list.push({ surah, from, to });
    return list;
  }, []);
const spansOf = (ayahs: Array<{ surah: number; ayah: number }>) => joinSpans(ayahs.map(({ surah, ayah }) => ({ surah, from: ayah, to: ayah })));
const dateText = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLang() === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

export function HifzScreen(props: HifzScreenProps) {
  const { view, onReplace, onBack, onToast } = props;
  useEffect(() => () => stopVoice(), []);

  if (view.page === 'learn') {
    return <Lesson key={`${view.surah}:${view.ayah}`} surah={view.surah} ayah={view.ayah} onClose={onBack} onToast={onToast} onNext={(surah, ayah) => onReplace({ page: 'learn', surah, ayah })} />;
  }
  if (view.page === 'revise') return <Revise key={`${view.surah}:${view.from}`} span={view} onClose={onBack} onToast={onToast} />;
  if (view.page === 'plan') return <PlanPage {...props} juz={view.juz} />;
  if (view.page === 'progress') return <Progress {...props} by={view.by ?? 'surah'} list={view.list ?? 0} />;
  if (view.page === 'juz') return <JuzPage key={view.juz} {...props} juz={view.juz} />;
  if (view.page === 'surah') return <SurahPage key={view.surah} {...props} surah={view.surah} />;
  return <Home {...props} />;
}

function Row({ icon, title, sub, onClick, children }: { icon: React.ReactNode; title: string; sub: string; onClick?: () => void; children?: React.ReactNode }) {
  const inside = (
    <>
      {icon}
      <span className="hz-row-text"><strong>{title}</strong><small>{sub}</small></span>
      {children ?? (onClick && <ChevronRight size={18} color="var(--text-muted)" aria-hidden="true" />)}
    </>
  );
  return onClick ? <button type="button" className="hz-row" onClick={onClick}>{inside}</button> : <div className="hz-row">{inside}</div>;
}

/** Where the checker of recitations is downloaded, and removed */
function CheckerRow() {
  const checker = useChecker();
  const [isOpen, setOpen] = useState(false);
  if (!canCheck()) return null;
  return (
    <>
      <Row
        icon={<AudioLines size={20} aria-hidden="true" />}
        title={t('Recitation checker')}
        sub={
          checker.state === 'ready' ? t('On your phone. Record yourself in a lesson.')
          : checker.state === 'loading' ? t('Downloading… {percent}%', { percent: digits(Math.floor(checker.part * 100)) })
          : checker.state === 'failed' ? t('The download stopped. Tap to go on.')
          : t('Hears your mistakes • {mb} MB, once', { mb: CHECKER_MB })
        }
        onClick={() => setOpen(true)}
      />
      {isOpen && <CheckerDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/** Said in every prayer, or short and well known */
const BEGIN_WITH = [1, 112, 113, 114, 108];

/** One surah, or the part of it that is in a juz, with how much of it is known */
function SurahRow({ surah, span, known, onClick }: { surah: number; span?: Span; known: number; onClick: () => void }) {
  const meta = surahMeta(surah)!;
  const count = span ? span.to - span.from + 1 : meta.numberOfAyahs;
  return (
    <Row
      icon={<ProgressRing progress={known / count} size={40} width={3.5} className="hz-ring">{known === count ? <Check size={17} strokeWidth={3} aria-hidden="true" /> : digits(surah)}</ProgressRing>}
      title={nameOf(surah)}
      sub={known === count ? t('By heart') : known > 0 ? t('{known} of {total} ayahs by heart', { known, total: count }) : count === meta.numberOfAyahs ? t('{count} ayahs', { count }) : t('Ayahs {from} to {to}', { from: span!.from, to: span!.to })}
      onClick={onClick}
    >
      <span className="hz-row-arabic font-arabic" lang="ar" aria-hidden="true">{meta.name.replace('سُورَةُ ', '')}</span>
    </Row>
  );
}

/* ---------------------------------------------------------------- home */

function Home({ onOpen, onBack, onToast }: HifzScreenProps) {
  const hifz = useHifz();
  const work = todaysWork(hifz);
  const [playing, setPlaying] = useState<string | null>(null);
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);

  if (!hifz.plan && hifz.portions.length === 0) {
    const how: Array<[string, string]> = [
      [t('Learn an ayah in four steps'), t('Listen, repeat, hide the words, recite from memory.')],
      [t('See how each word is said'), t('Tap a word to see the mouth move, letter by letter.')],
      [t('Keep it'), t('Noor asks you again on the right day, so that you do not forget.')]
    ];
    return (
      <div className="stack-md">
        <PageTitle title={t('Memorize the Quran')} sub={t('A little every day')} onBack={onBack} />
        <section className="card hz-card">
          <ol className="hz-how-list">{how.map(([title, sub], i) => <li key={title}><span>{digits(i + 1)}</span><div><strong>{title}</strong><small>{sub}</small></div></li>)}</ol>
          <button type="button" className="btn btn-primary" onClick={() => onOpen({ page: 'plan' })}>{t('Make my plan')}</button>
          <button type="button" className="btn btn-outline" onClick={() => onOpen({ page: 'progress' })}>{t('I already know some surahs')}</button>
        </section>
        <section className="card hz-card hz-links" aria-labelledby="hz-short">
          <h2 id="hz-short">{t('Or begin with a short surah')}</h2>
          {BEGIN_WITH.map(n => <SurahRow key={n} surah={n} known={0} onClick={() => onOpen({ page: 'surah', surah: n })} />)}
        </section>
        <section className="card hz-card hz-links"><CheckerRow /></section>
        <p className="hz-note">{t('No login is needed. Your progress is kept on this phone only.')}</p>
      </div>
    );
  }

  const toLearn = work.fresh.length;
  const toRevise = work.recent.length + work.old.length;
  const doneCount = work.learned + work.revised;
  const total = toLearn + toRevise + doneCount;
  const openPortion = ({ surah, from, to }: Portion) => onOpen({ page: 'revise', surah, from, to });
  const start = work.recent[0] ? () => openPortion(work.recent[0]) : work.fresh[0] ? () => onOpen({ page: 'learn', ...work.fresh[0] }) : work.old[0] ? () => openPortion(work.old[0]) : null;
  const known = countAyahs(hifz.portions);
  const extra = nextAyahs(hifz, 1).at(0);

  const tasks = [
    { id: 'recent', title: t('Revise what is new'), spans: work.recent as Span[], open: work.recent[0] && (() => openPortion(work.recent[0])) },
    { id: 'fresh', title: t('Learn new ayahs'), spans: spansOf(work.fresh), open: work.fresh[0] && (() => onOpen({ page: 'learn', ...work.fresh[0] })) },
    { id: 'old', title: t('Keep the old strong'), spans: work.old as Span[], open: work.old[0] && (() => openPortion(work.old[0])) }
  ].filter(task => task.spans.length > 0);

  // Today's ayahs again and again: what was learned today, and what comes next
  const tomorrow = addDays(todayKey(), 1);
  const loop = joinSpans([...hifz.portions.filter(p => p.gap === 1 && p.due === tomorrow), ...spansOf(nextAyahs(hifz, hifz.plan?.day ?? 0))]);
  const toggleLoop = async () => {
    if (playing) {
      run.current++;
      stopVoice();
      return setPlaying(null);
    }
    const mine = ++run.current;
    const list = loop.flatMap(s => Array.from({ length: s.to - s.from + 1 }, (_, i) => ({ surah: s.surah, ayah: s.from + i })));
    for (let i = 0; ; i = (i + 1) % list.length) {
      setPlaying(`${nameOf(list[i].surah)} ${digits(list[i].ayah)}`);
      const how = await playVoice(getAyahAudioUrl(list[i].surah, list[i].ayah, HIFZ_RECITER), { rate: rateNow() });
      if (mine !== run.current) return;
      if (how !== 'done') {
        setPlaying(null);
        if (how === 'failed') onToast(t('The recitation could not be loaded. Check your internet connection.'));
        return;
      }
    }
  };

  return (
    <div className="stack-md">
      <PageTitle title={t('Memorize')} sub={known === 1 ? t('1 ayah by heart') : t('{n} ayahs by heart', { n: num(known) })} onBack={onBack} />

      <section className="card hz-card" aria-labelledby="hz-today">
        <div className="hz-today">
          <ProgressRing progress={total ? doneCount / total : hifz.plan ? 1 : 0} size={64} width={6}>
            <span className="tabular-nums fw-700">{digits(total ? `${doneCount}/${total}` : '')}{!total && <Check size={26} aria-hidden="true" />}</span>
          </ProgressRing>
          <div>
            <h2 id="hz-today">{t('Today')}</h2>
            <p>{tasks.length === 0 ? (hifz.plan ? t('All done for today, alhamdulillah') : t('Nothing to revise today')) : [toLearn > 0 && (toLearn === 1 ? t('1 ayah to learn') : t('{n} ayahs to learn', { n: toLearn })), toRevise > 0 && (toRevise === 1 ? t('1 part to revise') : t('{n} parts to revise', { n: toRevise }))].filter(Boolean).join(' • ')}</p>
          </div>
        </div>
        {tasks.map(task => (
          <Row key={task.id} icon={<span className="hz-tick" />} title={task.title} sub={describe(task.spans.slice(0, 3)) + (task.spans.length > 3 ? '…' : '')} onClick={task.open} />
        ))}
        {start ? (
          <button type="button" className="btn btn-primary" onClick={start}>{doneCount > 0 ? t('Continue') : t('Start')}</button>
        ) : !hifz.plan ? (
          <button type="button" className="btn btn-primary" onClick={() => onOpen({ page: 'plan' })}>{t('Make my plan')}</button>
        ) : extra ? (
          <button type="button" className="btn btn-outline" onClick={() => onOpen({ page: 'learn', ...extra })}>{t('Learn one more ayah')}</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => onOpen({ page: 'plan' })}>{t('Choose what comes next')}</button>
        )}
      </section>

      <section className="card hz-card hz-links">
        {loop.length > 0 && (
          <Row icon={<Repeat size={20} aria-hidden="true" />} title={playing ? t('Playing {name}', { name: playing }) : t('Listen on repeat')} sub={playing ? t('Tap to stop') : describe(loop.slice(0, 2)) + (loop.length > 2 ? '…' : '')} onClick={() => void toggleLoop()}>
            {playing ? <Square size={16} fill="currentColor" aria-hidden="true" /> : undefined}
          </Row>
        )}
        <Row icon={<CalendarDays size={20} aria-hidden="true" />} title={t('My plan')} sub={hifz.plan ? `${hifz.plan.by === 'juz' ? t('Juz {n}', { n: hifz.plan.n }) : nameOf(hifz.plan.n)} • ${t('{n} new a day', { n: hifz.plan.day })}` : t('Not made yet')} onClick={() => onOpen({ page: 'plan' })} />
        <Row icon={<Library size={20} aria-hidden="true" />} title={t('All surahs and juz')} sub={t('What you know, and what is left')} onClick={() => onOpen({ page: 'progress' })} />
        <CheckerRow />
      </section>
      <p className="hz-note">{t('Your progress is kept on this phone only. If you delete the app, it is gone.')}</p>
    </div>
  );
}

/* ---------------------------------------------------------------- plan */

function PlanPage({ juz, onBack, onToast }: HifzScreenProps & { juz?: number }) {
  const hifz = useHifz();
  const [plan, setDraft] = useState<Plan>(juz ? { by: 'juz', n: juz, fromEnd: juz === 30, day: hifz.plan?.day ?? 3 } : hifz.plan ?? { by: 'juz', n: 30, fromEnd: true, day: 3 });
  const spans = planSpans(plan);
  const total = countAyahs(spans);
  const left = total - spans.reduce((n, s) => n + knownIn(hifz.portions, s), 0);
  const days = Math.ceil(left / plan.day);
  const change = (next: Partial<Plan>) => setDraft(p => ({ ...p, ...next }));

  return (
    <div className="stack-md hz-plan">
      <PageTitle title={t('My plan')} sub={t('You can change it any day')} onBack={onBack} />
      <section className="card hz-card">
        <h2>{t('What do you want to memorize?')}</h2>
        <div className="segmented" role="group" aria-label={t('What do you want to memorize?')}>
          <button type="button" className={plan.by === 'juz' ? 'active' : ''} aria-pressed={plan.by === 'juz'} onClick={() => plan.by !== 'juz' && change({ by: 'juz', n: 30, fromEnd: true })}>{t('A juz')}</button>
          <button type="button" className={plan.by === 'surah' ? 'active' : ''} aria-pressed={plan.by === 'surah'} onClick={() => plan.by !== 'surah' && change({ by: 'surah', n: 67, fromEnd: false })}>{t('A surah')}</button>
        </div>
        {plan.by === 'juz' ? (
          <>
            <div className="hz-juz" role="group" aria-label={t('Juz')}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map(n => (
                <button type="button" key={n} className={plan.n === n ? 'active' : ''} aria-pressed={plan.n === n} aria-label={t('Juz {n}', { n })} onClick={() => change({ n, fromEnd: n === 30 })}>{digits(n)}</button>
              ))}
            </div>
            {spans.length > 1 && (
              <div className="segmented" role="group" aria-label={t('Where to begin')}>
                {[true, false].map(fromEnd => (
                  <button type="button" key={String(fromEnd)} className={plan.fromEnd === fromEnd ? 'active' : ''} aria-pressed={plan.fromEnd === fromEnd} onClick={() => change({ fromEnd })}>
                    {t('From {surah}', { surah: nameOf(planSpans({ ...plan, fromEnd })[0].surah) })}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <select className="input-field" value={plan.n} aria-label={t('A surah')} onChange={e => change({ n: Number(e.target.value) })}>
            {Array.from({ length: 114 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{digits(n)}. {nameOf(n)} ({t('{count} ayahs', { count: surahMeta(n)!.numberOfAyahs })})</option>)}
          </select>
        )}
      </section>
      <section className="card hz-card">
        <h2 id="hz-day">{t('New ayahs a day')}</h2>
        <div className="hz-count" role="group" aria-labelledby="hz-day">
          <button type="button" className="btn btn-soft" aria-label={t('Fewer')} disabled={plan.day <= 1} onClick={() => change({ day: plan.day - 1 })}><Minus size={20} /></button>
          <output className="tabular-nums">{digits(plan.day)}</output>
          <button type="button" className="btn btn-soft" aria-label={t('More')} disabled={plan.day >= 20} onClick={() => change({ day: plan.day + 1 })}><Plus size={20} /></button>
        </div>
        <p className="hz-promise" role="status">
          {left === 0 ? t('You know all of this already, alhamdulillah') : (
            <><strong>{t('Done by {date}', { date: dateText(addDays(todayKey(), days - 1)) })}</strong>{t('{left} ayahs left. A little revision comes on top every day.', { left: num(left) })}</>
          )}
        </p>
      </section>
      <button type="button" className="btn btn-primary" disabled={left === 0} onClick={() => { setPlan(plan); onToast(t('Your plan is saved')); onBack(); }}>{t('Save my plan')}</button>
    </div>
  );
}

/* ------------------------------------------------------------ progress */

const ALL_AYAHS = SURAHS.reduce((n, s) => n + s.numberOfAyahs, 0);

function Progress({ by, list, onOpen, onReplace, onBack }: HifzScreenProps & { by: 'surah' | 'juz'; list: number }) {
  const { portions } = useHifz();
  const [search, setSearch] = useState('');
  const pageSize = useListPageSize();
  const top = useRef<HTMLDivElement>(null);
  const known = countAyahs(portions);
  const surahs = knownSurahs(portions);
  const found = findSurahs(search);
  const page = Math.min(list, Math.max(0, Math.ceil(SURAHS.length / pageSize) - 1));
  const shown = search.trim() ? found : SURAHS.slice(page * pageSize, (page + 1) * pageSize);
  return (
    <div className="stack-md">
      <PageTitle title={t('All surahs and juz')} sub={t('Open one to learn from it, or to mark what you know')} onBack={onBack} />
      <section className="card hz-total" aria-label={t('What you know by heart')}>
        <span><strong className="tabular-nums">{digits(surahs)}</strong>{surahs === 1 ? t('surah by heart') : t('surahs by heart')}</span>
        <span><strong className="tabular-nums">{num(known)}</strong>{t('of {total} ayahs', { total: num(ALL_AYAHS) })}</span>
        <i aria-hidden="true"><b style={{ width: `${(known / ALL_AYAHS) * 100}%` }} /></i>
      </section>
      <div className="segmented" role="group" aria-label={t('Show by')}>
        <button type="button" className={by === 'surah' ? 'active' : ''} aria-pressed={by === 'surah'} onClick={() => onReplace({ page: 'progress', by: 'surah' })}>{t('By surah')}</button>
        <button type="button" className={by === 'juz' ? 'active' : ''} aria-pressed={by === 'juz'} onClick={() => onReplace({ page: 'progress', by: 'juz' })}>{t('By juz')}</button>
      </div>
      {by === 'surah' ? (
        <>
          <SearchField value={search} onChange={setSearch} placeholder={t('Name, meaning or number…')} label={t('Search surahs')} />
          {shown.length === 0 ? <Empty>{t('No matching Surahs found.')}</Empty> : (
            <div className="card hz-card hz-links hz-surahs list-top" ref={top}>
              {shown.map(s => <SurahRow key={s.number} surah={s.number} known={knownIn(portions, { surah: s.number, from: 1, to: s.numberOfAyahs })} onClick={() => onOpen({ page: 'surah', surah: s.number })} />)}
            </div>
          )}
          {!search.trim() && (
            <Pager page={page} pageSize={pageSize} total={SURAHS.length} label={t('Pages of surahs')} top={top} describe={(first, last) => `${nameOf(first + 1)} – ${nameOf(last + 1)}`} onPage={next => onReplace({ page: 'progress', by, list: next })} />
          )}
        </>
      ) : (
        <div className="hz-juz-tiles">
          {Array.from({ length: 30 }, (_, i) => {
            const spans = juzSpans(i + 1);
            const share = spans.reduce((n, s) => n + knownIn(portions, s), 0) / countAyahs(spans);
            return (
              <button type="button" key={i} className="card" onClick={() => onOpen({ page: 'juz', juz: i + 1 })}>
                <strong>{t('Juz {n}', { n: i + 1 })}</strong>
                <small>{nameOf(spans[0].surah)}</small>
                <span className="sr-only">{t('{percent} percent by heart', { percent: Math.floor(share * 100) })}</span>
                <i aria-hidden="true"><b style={{ width: `${share * 100}%` }} /></i>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function JuzPage({ juz, onOpen, onReplace, onBack }: HifzScreenProps & { juz: number }) {
  const hifz = useHifz();
  const { portions } = hifz;
  const spans = juzSpans(juz);
  const known = spans.reduce((n, s) => n + knownIn(portions, s), 0);
  const total = countAyahs(spans);
  const [next] = nextAyahs({ plan: { by: 'juz', n: juz, fromEnd: false, day: 1 }, portions }, 1);
  const isPlan = hifz.plan?.by === 'juz' && hifz.plan.n === juz;
  const opening = useAyahs(spans[0].surah)?.[spans[0].from - 1];
  const pageSize = useListPageSize();
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  return (
    <div className="stack-md">
      <PageTitle title={t('Juz {n}', { n: juz })} sub={t('{known} of {total} ayahs by heart', { known, total })} onBack={onBack} />
      <section className="card hz-card">
        <i className="hz-bar" aria-hidden="true"><b style={{ width: `${(known / total) * 100}%` }} /></i>
        {next && <button type="button" className="btn btn-primary" onClick={() => onOpen({ page: 'learn', ...next })}>{t('Learn {surah}, ayah {ayah}', { surah: nameOf(next.surah), ayah: next.ayah })}</button>}
        {next && !isPlan && <button type="button" className="btn btn-outline" onClick={() => onOpen({ page: 'plan', juz })}>{t('Make this juz my plan')}</button>}
        {!next && <p className="hz-promise">{t('You know this juz by heart, alhamdulillah')}</p>}
      </section>
      <div className="card hz-card hz-links hz-surahs list-top" ref={top}>
        {spans.slice(page * pageSize, (page + 1) * pageSize).map(span => (
          <SurahRow key={span.surah} surah={span.surah} span={span} known={knownIn(portions, span)} onClick={() => onOpen({ page: 'surah', surah: span.surah })} />
        ))}
      </div>
      <Pager page={page} pageSize={pageSize} total={spans.length} label={t('Pages of the list')} top={top} onPage={setPage} />
      <nav className="hz-two" aria-label={t('Other juz')}>
        <button type="button" className="btn btn-soft" disabled={juz === 1} onClick={() => onReplace({ page: 'juz', juz: juz - 1 })}><ChevronLeft size={18} aria-hidden="true" /> {t('Juz {n}', { n: Math.max(1, juz - 1) })}</button>
        <button type="button" className="btn btn-soft" disabled={juz === 30} onClick={() => onReplace({ page: 'juz', juz: juz + 1 })}>{t('Juz {n}', { n: Math.min(30, juz + 1) })} <ChevronRight size={18} aria-hidden="true" /></button>
      </nav>
      {opening && (
        <section className="card hz-card hz-opening" aria-labelledby="hz-opening">
          <h2 id="hz-opening">{t('How this juz begins')}</h2>
          <p className="ayah-arabic" lang="ar" dir="rtl">{opening.arabic}</p>
          <p>{getLang() === 'bn' ? opening.bangla : opening.english}</p>
          <small>{nameOf(spans[0].surah)} {digits(`${spans[0].surah}:${spans[0].from}`)}</small>
        </section>
      )}
    </div>
  );
}

const AYAHS_ON_PAGE = 8;

/** Every ayah of a surah: begin with any of them */
function AyahList({ surah, next, onOpen }: { surah: number; next: number; onOpen: (ayah: number) => void }) {
  const { portions } = useHifz();
  const ayahs = useAyahs(surah);
  const [chosen, setChosen] = useState<number | null>(null);
  const top = useRef<HTMLElement>(null);
  if (!ayahs) return <Skeleton rows={4} />;
  if (!ayahs.length) return <Empty>{t('This surah could not be opened.')}</Empty>;
  // Open where the learning goes on
  const page = chosen ?? Math.floor((Math.min(next, ayahs.length) - 1) / AYAHS_ON_PAGE);
  return (
    <>
      <section className="card hz-card hz-links list-top" ref={top} aria-labelledby="hz-ayahs">
        <h2 id="hz-ayahs">{t('Choose an ayah to learn')}</h2>
        {ayahs.slice(page * AYAHS_ON_PAGE, (page + 1) * AYAHS_ON_PAGE).map(a => {
          const isDone = isKnown(portions, surah, a.numberInSurah);
          return (
            <button type="button" key={a.numberInSurah} className="hz-row hz-ayah" onClick={() => onOpen(a.numberInSurah)}>
              <span className="sr-only">{t('Ayah {ayah}', { ayah: a.numberInSurah })}{isDone && `, ${t('By heart')}`}</span>
              <span className={`hz-tick${isDone ? ' is-done' : ''}`} aria-hidden="true">{isDone ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : digits(a.numberInSurah)}</span>
              <span className="font-arabic" lang="ar" dir="rtl">{a.arabic}</span>
            </button>
          );
        })}
      </section>
      <Pager page={page} pageSize={AYAHS_ON_PAGE} total={ayahs.length} label={t('Pages of the list')} top={top} onPage={setChosen} />
    </>
  );
}

function SurahPage({ surah, onOpen, onBack, onToast }: HifzScreenProps & { surah: number }) {
  const { portions } = useHifz();
  const meta = surahMeta(surah)!;
  const total = meta.numberOfAyahs;
  const known = knownIn(portions, { surah, from: 1, to: total });
  const mine = portions.filter(p => p.surah === surah).sort((a, b) => a.from - b.from);
  const [sure, setSure] = useState(false);
  const pageSize = useListPageSize();
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  let next = 1;
  while (next <= total && knownIn(portions, { surah, from: next, to: next })) next++;

  return (
    <div className="stack-md">
      <PageTitle title={nameOf(surah)} sub={known ? t('{known} of {total} ayahs by heart', { known, total }) : `${surahMeaning(meta)} • ${t('{count} ayahs', { count: total })}`} onBack={onBack} />
      {known < total && (
        <section className="card hz-card">
          <button type="button" className="btn btn-primary" onClick={() => onOpen({ page: 'learn', surah, ayah: next })}>{known ? t('Continue with ayah {ayah}', { ayah: next }) : t('Start with ayah {ayah}', { ayah: next })}</button>
          <button type="button" className="btn btn-outline" onClick={() => { markKnown({ surah, from: 1, to: total }); onToast(t('Marked. Noor will ask you to revise it from tomorrow.')); }}>{t('I know this surah already')}</button>
        </section>
      )}
      {mine.length > 0 && (
        <>
          <section className="card hz-card hz-links list-top" ref={top} aria-label={t('Revision')}>
            {mine.slice(page * pageSize, (page + 1) * pageSize).map(p => (
              <Row
                key={p.from}
                icon={<Repeat size={18} aria-hidden="true" />}
                title={p.from === p.to ? t('Ayah {ayah}', { ayah: p.from }) : t('Ayahs {from} to {to}', { from: p.from, to: p.to })}
                sub={p.due <= todayKey() ? t('Revise today') : t('Revise on {date}', { date: dateText(p.due) })}
                onClick={() => onOpen({ page: 'revise', surah, from: p.from, to: p.to })}
              />
            ))}
          </section>
          <Pager page={page} pageSize={pageSize} total={mine.length} label={t('Pages of the list')} top={top} onPage={setPage} />
        </>
      )}
      <AyahList surah={surah} next={next} onOpen={ayah => onOpen({ page: 'learn', surah, ayah })} />
      {mine.length > 0 && (
          <button type="button" className="btn btn-outline" onClick={() => { if (!sure) return setSure(true); forgetSurah(surah); setSure(false); onToast(t('Removed from what you know')); }}>
            {sure ? t('Tap again to remove it') : t('I do not know it by heart')}
          </button>
      )}
    </div>
  );
}
