import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft, ChevronRight, CloudOff, Flame, HandHeart, Loader2, LogOut, Minus, Plus, SlidersHorizontal, Star, Trash2, UserRound
} from 'lucide-react';
import { TRACKERS, type TrackerDef } from '../data/trackers';
import { DUAS } from '../data/duas';
import { ask } from '../lib/ask';
import { feedback } from '../lib/feedback';
import { digits, formatDate, isBangla, latin, num, t, tr } from '../lib/i18n';
import { deleteAccount, loginExpired, logOut, renameAccount, type Account } from '../lib/account';
import { addDays, allTrackers, PRAYED, SALAH, salahName, weekday, type SalahId, type Tracker } from '../lib/tracker';
import { LoginPanel } from './LoginPanel';
import { ProgressRing } from './ProgressRing';
import { CheckDraw, SalahBeads } from './SalahBeads';
import { PageTitle } from './ui';

export type TrackerView = 'customise' | 'account' | 'login';

interface TrackerScreenProps {
  /** Back to the page it was opened from; not there when it was opened from the menu */
  onBack?: () => void;
  account: Account | null;
  tracker: Tracker;
  finishingLogin: boolean;
  view: TrackerView | null;
  onViewChange: (view: TrackerView | null) => void;
  /** Prayers of today whose time has not come yet */
  isAhead: (id: SalahId) => boolean;
  onOpenTasbih: () => void;
  onOpenDuas: () => void;
  onToast: (msg: string) => void;
}

export function TrackerScreen(props: TrackerScreenProps) {
  if (props.finishingLogin || (!props.account && (props.view === 'login' || props.view === 'account'))) {
    return <LoginPanel finishing={props.finishingLogin} onBack={props.view ? () => props.onViewChange(null) : props.onBack} />;
  }
  if (props.view === 'customise') return <Customise tracker={props.tracker} onBack={() => props.onViewChange(null)} />;
  if (props.view === 'account' && props.account) return <AccountPage {...props} account={props.account} />;
  return <Day {...props} />;
}

const dayName = (day: string, style: 'short' | 'long') =>
  formatDate(new Date(`${day}T12:00:00Z`), { weekday: style, timeZone: 'UTC' });
const dateName = (day: string) =>
  formatDate(new Date(`${day}T12:00:00Z`), { day: 'numeric', month: 'short', timeZone: 'UTC' });
const percent = (score: number) => Math.floor(score * 100 + 1e-9);

/** Heading of a column of days */
const weekdayLetter = (day: string) =>
  isBangla() ? ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ'][weekday(day)] : dayName(day, 'short')[0];

/** Counts up to the new number instead of jumping */
function useCountUp(target: number): number {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const begin = performance.now();
    let frame = 0;
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (t - begin) / 700));
      from.current = Math.round(start + (target - start) * (1 - (1 - k) ** 3));
      setShown(from.current);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

/* ---------------------------------------------------------------- day */

function Day({ onBack, account, tracker, onViewChange, isAhead, onOpenTasbih, onOpenDuas }: TrackerScreenProps) {
  const { today } = tracker;
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const isToday = day === today;
  const [openSalah, setOpenSalah] = useState<SalahId | null>(null);
  const [burst, setBurst] = useState(0);

  const pick = (next: string) => {
    setPicked(next === today ? null : next);
    setOpenSalah(null);
  };

  const prayed = tracker.prayed(day);
  const excused = tracker.isExcused(day);
  const deeds = tracker.trackersOn(day);
  const deedsDone = tracker.deedsDone(day);
  const score = tracker.score(day);
  const shownPercent = useCountUp(percent(score));
  const streak = tracker.streak();

  const mark = (id: SalahId, value: number) => {
    const old = tracker.get(day, `salah:${id}`);
    tracker.change(day, `salah:${id}`, () => value);
    if (old === 0 && value > 0 && prayed === 4) {
      setBurst(n => n + 1);
      feedback('complete');
    } else feedback(value > 0 ? 'mark' : 'unmark');
  };
  const tapBead = (id: SalahId) => {
    if (tracker.get(day, `salah:${id}`) === 0) {
      mark(id, PRAYED.onTime);
      setOpenSalah(id);
    } else setOpenSalah(open => (open === id ? null : id));
  };

  const left = SALAH.length - prayed;
  const message =
    score >= 1 ? t('Everything done, alhamdulillah')
    : excused ? t('Rest easy, dhikr and duas still count')
    : prayed === 5 ? t('All five prayers, alhamdulillah')
    : !isToday ? t('{prayed} of 5 prayers marked', { prayed })
    : prayed === 0 && score === 0 ? t('Bismillah, let’s begin')
    : left === 1 ? t('{left} prayer to go', { left }) : t('{left} prayers to go', { left });

  return (
    <div className="stack-md tracker">
      <PageTitle
        title={isToday ? t('My tracker') : dayName(day, 'long')}
        onBack={onBack}
        sub={isToday ? t('{date} • new page at Fajr', { date: `${dayName(day, 'long')}, ${dateName(day)}` }) : dateName(day)}
        action={
          <button type="button" className="tracker-avatar" onClick={() => onViewChange(account ? 'account' : 'login')} aria-label={account ? t('My account') : t('Log in')}>
            {account?.user.name.trim() ? account.user.name.trim()[0].toUpperCase() : <UserRound size={18} />}
          </button>
        }
      />

      <section className="hero-card tracker-hero">
        <div className="hero-content tracker-hero-top">
          <ProgressRing progress={score} size={112} width={10} className="is-hero">
            <span className="tracker-percent tabular-nums">{digits(shownPercent)}<small>%</small></span>
          </ProgressRing>
          <div style={{ minWidth: 0 }}>
            <div className="tracker-message" role="status">{message}</div>
            <div className="tracker-facts">
              <span><Flame size={15} /> {streak === 1 ? t('{streak} day with all five', { streak }) : t('{streak} days with all five', { streak })}</span>
              {deeds.length > 0 && <span><Star size={15} /> {t('{deedsDone} of {deeds} good deeds', { deedsDone, deeds: deeds.length })}</span>}
            </div>
          </div>
        </div>
        <div className="hero-content tracker-week">
          {[6, 5, 4, 3, 2, 1, 0].map(ago => {
            const d = addDays(today, -ago);
            const s = tracker.score(d);
            return (
              <button
                type="button"
                key={d}
                className={d === day ? 'is-picked' : ''}
                aria-pressed={d === day}
                aria-current={ago === 0 ? 'date' : undefined}
                onClick={() => pick(d)}
              >
                <span>{dayName(d, 'short')}</span>
                <ProgressRing progress={s} size={32} width={3.5} className="is-hero">
                  <span className="tabular-nums" style={{ fontSize: 'calc(12px * var(--type))', fontWeight: 600 }}>{digits(Number(d.slice(8)))}</span>
                </ProgressRing>
                <span className="sr-only">{t('{percent} percent', { percent: percent(s) })}</span>
              </button>
            );
          })}
        </div>
      </section>

      {!isToday && (
        <button type="button" className="btn btn-soft" onClick={() => pick(today)}><ArrowLeft size={15} /> {t('Back to today')}</button>
      )}

      <section className="card tracker-salah">
        {burst > 0 && <Burst key={burst} />}
        <div className="row-between">
          <h2 className="tracker-heading">{t('Salah')}</h2>
          <span className="text-xs muted tabular-nums">{excused ? t('Excused') : t('{prayed} of 5', { prayed })}</span>
        </div>
        {!excused && (
          <SalahBeads tracker={tracker} day={day} isAhead={id => isToday && isAhead(id)} selected={openSalah} onTap={tapBead} />
        )}
        {!excused && openSalah && tracker.get(day, `salah:${openSalah}`) > 0 && (
          <div className="salah-how" key={openSalah}>
            <span className="text-xs muted fw-600">{t('How did you pray {salah}?', { salah: t(salahName(openSalah, day)) })}</span>
            <div className="salah-how-options">
              {([[t('On time'), PRAYED.onTime], [t("In jama'ah"), PRAYED.jamaah], [t('Made up late'), PRAYED.late]] as const).map(([label, value]) => {
                const on = tracker.get(day, `salah:${openSalah}`) === value;
                return (
                  <button type="button" key={value} className={on ? 'is-on' : ''} aria-pressed={on} onClick={() => mark(openSalah, value)}>
                    {label}
                  </button>
                );
              })}
              <button
                type="button"
                className="is-undo"
                onClick={() => {
                  mark(openSalah, 0);
                  setOpenSalah(null);
                }}
              >
                {t('Not prayed')}
              </button>
            </div>
          </div>
        )}
        <button type="button" className="tracker-excuse" aria-pressed={excused} onClick={() => tracker.change(day, 'excused', v => (v > 0 ? 0 : 1))}>
          {excused ? t('Track salah again') : t('Excused from salah this day? Your streak stays.')}
        </button>
      </section>

      <section className="stack-sm">
        <div className="row-between">
          <h2 className="tracker-heading">{t('Good deeds')}</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onViewChange('customise')}><SlidersHorizontal size={14} /> {t('Customise')}</button>
        </div>
        {deeds.length > 0 ? (
          <div className="deeds">
            {deeds.map((d, i) => (
              <Deed
                key={d.id}
                index={i}
                deed={d}
                value={tracker.valueOf(day, d)}
                onChange={next => tracker.change(day, d.id, next)}
                onOpen={!isToday ? undefined : d.source === 'tasbih' ? onOpenTasbih : d.source === 'duas' ? onOpenDuas : undefined}
              />
            ))}
          </div>
        ) : (
          <button type="button" className="card tracker-empty" onClick={() => onViewChange('customise')}>
            <Plus size={18} /> {t('Choose what you want to track')}
          </button>
        )}
      </section>

      <DuasRead tracker={tracker} day={day} onOpenDuas={onOpenDuas} />
      <Month tracker={tracker} day={day} onPick={d => {
        pick(d);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }} />

      {!account && (
        <section className="card tracker-keep">
          <p>{loginExpired() ? t('You were logged out. Please log in again.') : t('Your tracker is saved only on this phone. Log in to keep it when you change or lose your phone.')}</p>
          <button type="button" className="btn btn-soft" onClick={() => onViewChange('login')}>{t('Log in')}</button>
        </section>
      )}
      {account && tracker.sync === 'offline' && (
        <p className="tracker-offline" role="status"><CloudOff size={15} /> {t('Saved on this phone. It will sync when you are online.')}</p>
      )}
    </div>
  );
}

/** Small stars flying out when the fifth prayer is marked */
function Burst() {
  return (
    <span className="burst" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} style={{ ['--a' as string]: `${(360 / 14) * i}deg`, ['--d' as string]: `${70 + (i % 3) * 34}px`, animationDelay: `${(i % 4) * 40}ms` }} />
      ))}
    </span>
  );
}

interface DeedProps {
  deed: TrackerDef;
  index: number;
  value: number;
  onChange: (next: (value: number) => number) => void;
  onOpen?: () => void;
}

function Deed({ deed, index, value, onChange, onOpen }: DeedProps) {
  const { icon: Icon, goal, step = 1 } = deed;
  const done = value >= goal;
  const isCheck = goal === 1 && !deed.source;
  const press = (next: number) => {
    feedback(next < value ? 'unmark' : next >= goal && !done && !isCheck ? 'goal' : 'mark');
    onChange(() => next);
  };
  return (
    <div className={`card deed ${done ? 'is-done' : ''}`} style={{ animationDelay: `${index * 45}ms` }}>
      <ProgressRing progress={value / goal} size={44} width={3.5}><Icon size={18} /></ProgressRing>
      <div className="deed-text">
        <span className="fw-600">{tr(deed.name)}</span>
        <span className="text-xs muted tabular-nums">
          {isCheck ? (done ? t('Done, alhamdulillah') : deed.hint ? tr(deed.hint) : t('Once today')) : (
            <>
              {deed.source === 'duas' ? digits(value) : (
                <input
                  className="deed-number"
                  type="text"
                  inputMode="numeric"
                  aria-label={t('{name}: {unit} today', { name: tr(deed.name), unit: tr(deed.unit ?? 'count') })}
                  style={{ width: `${Math.max(1, String(value).length) + 1.6}ch` }}
                  value={digits(value)}
                  onFocus={e => e.target.select()}
                  onChange={e => onChange(() => Number(latin(e.target.value).replace(/\D/g, '').slice(0, 6)))}
                />
              )}{' '}
              {t('of {goal} {unit}', { goal, unit: tr(deed.unit ?? '') })}
            </>
          )}
        </span>
      </div>
      {isCheck ? (
        <button
          type="button"
          className={`deed-check ${done ? 'is-on' : ''}`}
          aria-pressed={done}
          aria-label={tr(deed.name)}
          onClick={() => press(value > 0 ? 0 : 1)}
        >
          {done && <CheckDraw />}
        </button>
      ) : deed.source ? (
        onOpen && (
          <button type="button" className="btn btn-soft btn-sm" onClick={onOpen}>
            {deed.source === 'duas' ? t('Read') : t('Count')} <ChevronRight size={14} />
          </button>
        )
      ) : (
        <div className="deed-steps">
          <button type="button" onClick={() => press(Math.max(0, value - step))} disabled={value === 0} aria-label={t('{name}: {step} less', { name: tr(deed.name), step })}><Minus size={16} /></button>
          <button type="button" onClick={() => press(value + step)} aria-label={t('{name}: {step} more', { name: tr(deed.name), step })}>
            {step > 1 ? <span className="tabular-nums">+{digits(step)}</span> : <Plus size={16} />}
          </button>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- duas */

function DuasRead({ tracker, day, onOpenDuas }: { tracker: Tracker; day: string; onOpenDuas: () => void }) {
  const read = tracker.duasOn(day).map(d => ({ ...d, title: DUAS.find(x => x.id === d.id)?.title ?? 'Dua' }))
    .map(d => ({ ...d, title: tr(d.title) }));
  const total = read.reduce((sum, d) => sum + d.count, 0);
  const isToday = day === tracker.today;
  return (
    <section className="card tracker-duas">
      <div className="row-between">
        <h2 className="tracker-heading">{isToday ? t('Duas read today') : t('Duas read')}</h2>
        {total > 0 && <span className="text-xs muted tabular-nums">{t(total === 1 ? '{count} time' : '{count} times', { count: total })}</span>}
      </div>
      {read.map(d => (
        <div className="tracker-dua" key={d.id}>
          <HandHeart size={16} color="var(--primary)" />
          <span className="text-sm fw-600" style={{ flex: 1, minWidth: 0 }}>{d.title}</span>
          <div className="deed-steps">
            <button type="button" onClick={() => tracker.change(day, `dua:${d.id}`, v => v - 1)} aria-label={t('{title}: one less', { title: d.title })}><Minus size={15} /></button>
            <span className="tabular-nums fw-700 text-sm" aria-label={t('Read {count} times', { count: d.count })}>{digits(d.count)}</span>
            <button type="button" onClick={() => tracker.change(day, `dua:${d.id}`, v => v + 1)} aria-label={t('{title}: one more', { title: d.title })}><Plus size={15} /></button>
          </div>
        </div>
      ))}
      {read.length === 0 && (
        <p className="text-sm muted" style={{ margin: 0 }}>
          {isToday ? t('Tap “I read this” under any dua and it appears here.') : t('No duas were marked on this day.')}
        </p>
      )}
      {isToday && <button type="button" className="btn btn-soft" onClick={onOpenDuas}><HandHeart size={15} /> {read.length ? t('Read another dua') : t('Open the duas')}</button>}
    </section>
  );
}

/* -------------------------------------------------------------- month */

function Month({ tracker, day, onPick }: { tracker: Tracker; day: string; onPick: (day: string) => void }) {
  const { today } = tracker;
  // Whole weeks, so every column is one weekday
  const first = addDays(today, -(28 + weekday(today)));
  const days = Array.from({ length: 35 }, (_, i) => addDays(first, i));
  const past = days.filter(d => d <= today);
  const sum = (count: (d: string) => number) => past.reduce((n, d) => n + count(d), 0);
  const stats: Array<[string, number]> = [
    [t('Prayers'), sum(tracker.prayed)],
    [t("In jama'ah"), sum(d => SALAH.filter(id => tracker.get(d, `salah:${id}`) === PRAYED.jamaah).length)],
    [t('Full days'), sum(d => (tracker.prayed(d) === 5 ? 1 : 0))],
    [t('Duas read'), sum(d => tracker.duasOn(d).reduce((n, x) => n + x.count, 0))]
  ];
  return (
    <section className="card tracker-month">
      <div>
        <h2 className="tracker-heading">{t('Last five weeks')}</h2>
        <p className="text-xs muted" style={{ margin: 0 }}>{t('Tap a day to see or correct it')}</p>
      </div>
      <div className="month-body">
        <div className="month-grid">
          {days.slice(0, 7).map(d => <span key={d} className="month-weekday">{weekdayLetter(d)}</span>)}
          {days.map(d => {
            const s = tracker.score(d);
            return (
              <button
                type="button"
                key={d}
                className={`month-day ${d === day ? 'is-picked' : ''}`}
                data-level={s === 0 ? 0 : s >= 1 ? 4 : Math.ceil(s * 3)}
                disabled={d > today}
                title={`${dateName(d)}: ${digits(percent(s))}%`}
                aria-label={t('{date}, {percent} percent', { date: dateName(d), percent: percent(s) })}
                onClick={() => onPick(d)}
              >
                {digits(Number(d.slice(8)))}
              </button>
            );
          })}
        </div>
        <div className="month-side">
          <div className="month-stats">
            {stats.map(([label, n]) => (
              <div key={label}><strong className="tabular-nums">{num(n)}</strong><span>{label}</span></div>
            ))}
          </div>
          <div className="month-legend" aria-hidden="true">
            {t('Less')} {[0, 1, 2, 3, 4].map(l => <i key={l} className="month-day" data-level={l} />)} {t('All done')}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------- customise */

const MAX_CUSTOM = 20;

function Customise({ tracker, onBack }: { tracker: Tracker; onBack: () => void }) {
  const { prefs, setPrefs } = tracker;
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('1');
  const list = allTrackers(prefs);

  const toggle = (id: string) => {
    const on = prefs.enabled.includes(id);
    setPrefs({ ...prefs, enabled: on ? prefs.enabled.filter(x => x !== id) : [...prefs.enabled, id] });
  };
  const changeGoal = (d: TrackerDef, text: string) => {
    const n = Math.min(100_000, Math.max(1, Number(text.replace(/\D/g, '')) || 1));
    if (d.custom) setPrefs({ ...prefs, custom: prefs.custom.map(c => (c.id === d.id ? { ...c, goal: n } : c)) });
    else setPrefs({ ...prefs, goals: { ...prefs.goals, [d.id]: n } });
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const id = `my-${Date.now().toString(36)}`;
    setPrefs({
      ...prefs,
      enabled: [...prefs.enabled, id],
      custom: [...prefs.custom, { id, name: name.trim(), goal: Math.min(100_000, Math.max(1, Number(goal) || 1)) }]
    });
    setName('');
    setGoal('1');
  };
  const remove = async (d: TrackerDef) => {
    const said = await ask({ icon: 'remove', title: t('Remove “{name}” from your tracker?', { name: d.name }), text: t('It will no longer be on your list.'), yes: t('Remove'), no: t('Keep it'), danger: true });
    if (said !== 'yes') return;
    setPrefs({ ...prefs, enabled: prefs.enabled.filter(x => x !== d.id), custom: prefs.custom.filter(c => c.id !== d.id) });
  };

  return (
    <div className="stack-md">
      <PageTitle title={t('Customise')} sub={t('Choose your good deeds and daily goals')} onBack={onBack} />
      <div className="deeds">
        {list.map((d, i) => {
          const on = prefs.enabled.includes(d.id);
          // A simple check has no goal to change
          const countable = d.custom || TRACKERS.find(x => x.id === d.id)!.goal > 1;
          return (
            <div className={`card deed ${on ? '' : 'is-off'}`} key={d.id} style={{ animationDelay: `${i * 25}ms` }}>
              <span className="dua-tile-icon"><d.icon size={19} /></span>
              <div className="deed-text">
                <span className="fw-600">{tr(d.name)}</span>
                <span className="text-xs muted">
                  {countable && on ? (
                    <GoalField key={d.goal} deed={d} onSave={text => changeGoal(d, text)} />
                  ) : d.hint ? tr(d.hint) : (countable ? t('{goal} {unit} a day', { goal: d.goal, unit: tr(d.unit ?? 'time') }) : t('Once a day'))}
                </span>
              </div>
              {d.custom && <button type="button" className="btn-icon" onClick={() => void remove(d)} aria-label={t('Remove {name}', { name: tr(d.name) })}><Trash2 size={16} /></button>}
              <button type="button" role="switch" aria-checked={on} aria-label={t('Track {name}', { name: tr(d.name) })} className="switch" onClick={() => toggle(d.id)}><span /></button>
            </div>
          );
        })}
      </div>
      <form className="card tracker-add" onSubmit={add}>
        <h2 className="tracker-heading">{t('Add your own')}</h2>
        <div className="tracker-add-fields">
          <input className="input-field" placeholder={t('For example: Call my parents')} aria-label={t('Name')} maxLength={40} value={name} onChange={e => setName(e.target.value)} />
          <label className="text-sm muted">
            <input className="input-field" inputMode="numeric" aria-label={t('Times a day')} value={digits(goal)} onChange={e => setGoal(latin(e.target.value).replace(/\D/g, '').slice(0, 6))} /> {t('times a day')}
          </label>
          <button className="btn btn-primary" disabled={!name.trim() || prefs.custom.length >= MAX_CUSTOM}><Plus size={16} /> {t('Add')}</button>
        </div>
        {prefs.custom.length >= MAX_CUSTOM && <p className="text-xs muted" style={{ margin: 0 }}>{t('You can add up to {count} of your own.', { count: MAX_CUSTOM })}</p>}
      </form>
    </div>
  );
}

/** Saves when leaving the field, so a goal can be cleared while typing a new one */
function GoalField({ deed, onSave }: { deed: TrackerDef; onSave: (text: string) => void }) {
  const [text, setText] = useState(String(deed.goal));
  return (
    <>
      {t('Goal:')}{' '}
      <input
        className="deed-number"
        inputMode="numeric"
        aria-label={t('Daily goal for {name}', { name: tr(deed.name) })}
        style={{ width: `${Math.max(2, text.length) + 1.6}ch` }}
        value={digits(text)}
        onFocus={e => e.target.select()}
        onChange={e => setText(latin(e.target.value).replace(/\D/g, '').slice(0, 6))}
        onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={() => {
          if (!Number(text)) setText(String(deed.goal));
          else if (Number(text) !== deed.goal) onSave(text);
        }}
      />{' '}
      {tr(deed.unit ?? 'time')}
    </>
  );
}

/* ------------------------------------------------------------ account */

function AccountPage({ account, tracker, onViewChange, onToast }: TrackerScreenProps & { account: Account }) {
  const [name, setName] = useState(account.user.name);
  const [busy, setBusy] = useState<'name' | 'out' | 'delete' | null>(null);

  const saveName = async (e: FormEvent) => {
    e.preventDefault();
    setBusy('name');
    try {
      await renameAccount(name.trim());
      onToast(t('Name saved'));
    } catch (err) {
      onToast((err as Error).message);
    }
    setBusy(null);
  };
  const leave = async () => {
    setBusy('out');
    // What was marked on this phone must reach the account first
    if (!(await tracker.syncNow()) && (await ask({ icon: 'question', title: t('Log out anyway?'), text: t('You are offline. Changes that are not saved to your account yet will be lost.'), yes: t('Log out'), no: t('Stay logged in'), danger: true })) !== 'yes') {
      setBusy(null);
      return;
    }
    await logOut();
    tracker.forget();
    onViewChange(null);
    onToast(t('You are logged out'));
  };
  const remove = async () => {
    const said = await ask({ icon: 'remove', title: t('Delete your account?'), text: t('Your account and everything in your tracker will be deleted. This cannot be undone.'), yes: t('Delete'), no: t('Keep it'), danger: true });
    if (said !== 'yes') return;
    setBusy('delete');
    try {
      await deleteAccount();
      tracker.forget();
      onViewChange(null);
      onToast(t('Your account was deleted'));
    } catch (err) {
      onToast((err as Error).message);
      setBusy(null);
    }
  };

  return (
    <div className="stack-md">
      <PageTitle title={t('My account')} sub={account.user.email ?? t('Used for your tracker')} onBack={() => onViewChange(null)} />
      <form className="card tracker-add" onSubmit={saveName}>
        <label className="tracker-heading" htmlFor="account-name">{t('Your name')}</label>
        <div className="row">
          <input id="account-name" className="input-field" autoComplete="name" maxLength={60} placeholder={t('Optional')} value={name} onChange={e => setName(e.target.value)} />
          <button className="btn btn-primary" disabled={busy !== null || name.trim() === account.user.name}>{busy === 'name' ? <Loader2 size={16} className="spin" /> : t('Save')}</button>
        </div>
      </form>
      <section className="card tracker-add">
        <h2 className="tracker-heading">{t('Your data')}</h2>
        <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.65 }}>
          {t('Your tracker is saved to your account, so it follows you to a new phone. Only you see it here. This account is separate from the Barakah shop.')}
        </p>
        <button type="button" className="btn btn-outline" onClick={() => void leave()} disabled={busy !== null}>
          {busy === 'out' ? <Loader2 size={16} className="spin" /> : <LogOut size={16} />} {t('Log out')}
        </button>
        <button type="button" className="btn tracker-delete" onClick={() => void remove()} disabled={busy !== null}>
          {busy === 'delete' ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />} {t('Delete my account')}
        </button>
      </section>
    </div>
  );
}
