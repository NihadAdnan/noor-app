import { useEffect, useRef } from 'react';
import { Check, ChevronRight, RotateCcw } from 'lucide-react';
import { TASBIH_PRESETS } from '../data/islamicData';
import type { HadithView } from '../lib/hadithApi';
import { PRAYER_SET, type Tasbih } from '../lib/useTasbih';
import { ShopPromo } from './Shop';
import { TasbihRing } from './TasbihRing';

interface TasbihPanelProps {
  tasbih: Tasbih;
  onOpenHadith: (view: HadithView) => void;
}

export function TasbihPanel({ tasbih, onOpenHadith }: TasbihPanelProps) {
  const { count, goal, step, preset } = tasbih;

  // On phones the row scrolls sideways: keep the chosen dhikr visible
  const pillsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = pillsRef.current;
    const pill = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && pill) row.scrollLeft += pill.getBoundingClientRect().left - row.getBoundingClientRect().left - 16;
  }, [preset.id]);

  const startSet = () => {
    if (tasbih.startSet()) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="stack-md">
      <div className="h-scroll tasbih-pills" ref={pillsRef}>
        {TASBIH_PRESETS.map(p => (
          <button
            key={p.id}
            className={`pill tasbih-pill ${p.id === preset.id ? 'pill-primary' : ''}`}
            aria-pressed={p.id === preset.id}
            onClick={() => tasbih.choose(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="card tasbih-counter">
        <div className="font-arabic tasbih-arabic" lang="ar">{preset.arabic}</div>
        <div className="fw-700" style={{ fontSize: 16, marginTop: 4 }}>{preset.label}</div>
        <div className="text-sm muted" style={{ marginTop: 2 }}>{preset.meaning} • {preset.banglaMeaning}</div>

        <TasbihRing progress={tasbih.progress} label={`Count ${preset.label}, now ${count}`} onTap={tasbih.tap}>
          <span className="tasbih-count tabular-nums">{count}</span>
          <span className="text-xs muted" style={{ display: 'block', marginTop: 8 }}>{goal === 0 ? 'Free count' : `of ${goal}`}</span>
          {count === 0 && <span className="text-xs" style={{ display: 'block', marginTop: 4, color: 'var(--primary)' }}>Tap to count</span>}
        </TasbihRing>

        <div className="row-between tasbih-controls">
          {step === null ? (
            <div className="row" style={{ gap: 6 }}>
              <span className="text-xs muted fw-600">Goal:</span>
              {[33, 34, 100, 0].map(g => (
                <button
                  key={g}
                  className={`btn btn-sm ${goal === g ? 'btn-soft' : 'btn-outline'}`}
                  aria-pressed={goal === g}
                  aria-label={g === 0 ? 'No goal' : `Goal ${g}`}
                  onClick={() => tasbih.setGoal(g)}
                >
                  {g === 0 ? '∞' : g}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-sm fw-600" style={{ color: 'var(--gold)' }}>After prayer • {step + 1} of {PRAYER_SET.length}</span>
          )}
          <button className="btn btn-outline" onClick={tasbih.reset}>
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </section>

      <div className="tasbih-stats">
        {([['Today', tasbih.today], ['Last 7 days', tasbih.weekTotal], ['Lifetime', tasbih.total]] as Array<[string, number]>).map(([label, value]) => (
          <div key={label} className="card">
            <div className="tabular-nums tasbih-stat">{value.toLocaleString('en-US')}</div>
            <div className="text-xs muted">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <section className="card tasbih-info">
          <h2>After every prayer</h2>
          <ol className="tasbih-steps">
            {PRAYER_SET.map((s, i) => {
              const done = step !== null && i < step;
              return (
                <li key={s.preset.id} className={step === i ? 'is-current' : ''}>
                  <span className="tasbih-step-mark">{done ? <Check size={13} aria-label="Done" /> : i + 1}</span>
                  <span style={{ flex: 1 }}>{s.preset.label}</span>
                  <span className="tabular-nums muted">{step === i ? `${count} / ${s.goal}` : `× ${s.goal}`}</span>
                </li>
              );
            })}
          </ol>
          <div className="tasbih-info-foot">
            <button className={`btn ${step === null ? 'btn-primary' : 'btn-outline'}`} onClick={startSet}>
              {step === null ? 'Start' : 'Start again'}
            </button>
            <button type="button" className="tasbih-source" onClick={() => onOpenHadith({ book: 'muslim', chapter: 5, target: '596a' })}>
              Sahih Muslim 596a <ChevronRight size={13} />
            </button>
          </div>
        </section>

        <section className="card tasbih-info">
          <h2>Why say {preset.label}?</h2>
          <p className="text-sm">{preset.virtue}</p>
          <div className="tasbih-info-foot">
            <button type="button" className="tasbih-source" onClick={() => onOpenHadith(preset.hadith)}>
              {preset.reference} <ChevronRight size={13} />
            </button>
          </div>
        </section>
      </div>

      <ShopPromo category="tasbih" title="Tasbih for your daily dhikr" subtitle="Olive wood, crystal & digital" placement="tasbih" />
    </div>
  );
}
