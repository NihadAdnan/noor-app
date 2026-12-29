import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Library, Minus, Plus, Repeat, Square } from 'lucide-react';
import {
  addDays, countAyahs, forgetSurah, HIFZ_RECITER, juzSpans, knownIn, knownSurahs, markKnown, nextAyahs, planSpans, rateNow, setPlan, todayKey, todaysWork, useHifz,
  type HifzView, type Plan, type Portion, type Span
} from '../../lib/hifz';
import { getLang, num, surahMeaning, surahName, digits, t } from '../../lib/i18n';
import { getAyahAudioUrl, surahMeta } from '../../lib/quranApi';
import { useListPageSize } from '../../lib/useListPageSize';
import { playVoice, stopVoice } from '../../lib/voice';
import { Pager } from '../Pager';
import { ProgressRing } from '../ProgressRing';
import { PageTitle } from '../ui';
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
  if (view.page === 'plan') return <PlanPage {...props} />;
  if (view.page === 'progress') return <Progress {...props} />;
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
        <Row icon={<Library size={20} aria-hidden="true" />} title={t('All juz and surahs')} sub={t('What you know, and what is left')} onClick={() => onOpen({ page: 'progress' })} />
      </section>
      <p className="hz-note">{t('Your progress is kept on this phone only. If you delete the app, it is gone.')}</p>
    </div>
  );
}

/* ---------------------------------------------------------------- plan */

function PlanPage({ onBack, onToast }: HifzScreenProps) {
  const hifz = useHifz();
  const [plan, setDraft] = useState<Plan>(hifz.plan ?? { by: 'juz', n: 30, fromEnd: true, day: 3 });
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

/** Thirty petals for the thirty juz. A petal fills from the inside as its ayahs are memorized. */
function Petals({ shares }: { shares: number[] }) {
  return (
    <svg className="hz-petals" viewBox="-142 -142 284 284" aria-hidden="true">
      <defs>
        {shares.map((share, i) => share > 0 && share < 1 && (
          <linearGradient key={i} id={`hz-p${i}`} gradientUnits="userSpaceOnUse" x1="0" y1="-62" x2="0" y2="-138">
            <stop offset={share} stopColor="var(--gold)" /><stop offset={share} stopColor="var(--gold)" stopOpacity="0" />
          </linearGradient>
        ))}
      </defs>
      {shares.map((share, i) => (
        <path key={i} d="M0 -62C15 -84 13 -112 0 -138C-13 -112 -15 -84 0 -62Z" transform={`rotate(${i * 12 + 6})`} className={share > 0 ? 'is-on' : ''} style={{ fill: share >= 1 ? 'var(--gold)' : share > 0 ? `url(#hz-p${i})` : undefined }} />
      ))}
    </svg>
  );
}

function Progress({ onOpen, onBack }: HifzScreenProps) {
  const { portions } = useHifz();
  const juz = Array.from({ length: 30 }, (_, i) => {
    const spans = juzSpans(i + 1);
    return spans.reduce((n, s) => n + knownIn(portions, s), 0) / countAyahs(spans);
  });
  const surahs = knownSurahs(portions);
  return (
    <div className="stack-md">
      <PageTitle title={t('All juz and surahs')} sub={t('Open a juz to learn from it, or to mark what you know')} onBack={onBack} />
      <div className="hz-flower">
        <Petals shares={juz} />
        <p><strong>{digits(surahs)}</strong>{surahs === 1 ? t('surah by heart') : t('surahs by heart')}</p>
      </div>
      <div className="hz-juz">
        {juz.map((share, i) => (
          <button type="button" key={i} onClick={() => onOpen({ page: 'juz', juz: i + 1 })} aria-label={t('Juz {n}, {percent} percent by heart', { n: i + 1, percent: Math.floor(share * 100) })}>
            {digits(i + 1)}
            <i aria-hidden="true"><b style={{ width: `${share * 100}%` }} /></i>
          </button>
        ))}
      </div>
    </div>
  );
}

function JuzPage({ juz, onOpen, onBack }: HifzScreenProps & { juz: number }) {
  const { portions } = useHifz();
  const spans = juzSpans(juz);
  const known = spans.reduce((n, s) => n + knownIn(portions, s), 0);
  const total = countAyahs(spans);
  const pageSize = useListPageSize();
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  return (
    <div className="stack-md">
      <PageTitle title={t('Juz {n}', { n: juz })} sub={t('{known} of {total} ayahs by heart', { known, total })} onBack={onBack} />
      <div className="card hz-card hz-links list-top" ref={top}>
        {spans.slice(page * pageSize, (page + 1) * pageSize).map(span => {
          const n = knownIn(portions, span);
          const count = span.to - span.from + 1;
          return (
            <Row
              key={span.surah}
              icon={<span className={`hz-tick${n === count ? ' is-done' : ''}`}>{n === count ? <Check size={18} strokeWidth={3} aria-hidden="true" /> : digits(span.surah)}</span>}
              title={nameOf(span.surah)}
              sub={n === count ? t('By heart') : n > 0 ? t('{known} of {total} ayahs by heart', { known: n, total: count }) : count === surahMeta(span.surah)!.numberOfAyahs ? t('{count} ayahs', { count }) : t('Ayahs {from} to {to}', { from: span.from, to: span.to })}
              onClick={() => onOpen({ page: 'surah', surah: span.surah })}
            />
          );
        })}
      </div>
      <Pager page={page} pageSize={pageSize} total={spans.length} label={t('Pages of the list')} top={top} onPage={setPage} />
    </div>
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
          <button type="button" className="btn btn-outline" onClick={() => { if (!sure) return setSure(true); forgetSurah(surah); setSure(false); onToast(t('Removed from what you know')); }}>
            {sure ? t('Tap again to remove it') : t('I do not know it by heart')}
          </button>
        </>
      )}
    </div>
  );
}
