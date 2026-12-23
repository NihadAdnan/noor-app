import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, RotateCcw, Search } from 'lucide-react';
import { DUAS_DATA, TASBIH_PRESETS } from '../data/islamicData';
import type { DuaItem } from '../types';
import { ShopPromo } from './Shop';

interface DhikrScreenProps {
  initialSubTab?: 'tasbih' | 'duas';
  tasbihCount: number;
  tasbihTotal: number;
  onUpdateTasbih: (count: number, total: number) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: Array<'All' | DuaItem['category']> = [
  'All',
  'Morning & Evening',
  'Meals',
  'Sleep',
  'Travel',
  'Protection',
  'Guidance'
];

export function DhikrScreen({
  initialSubTab = 'tasbih',
  tasbihCount,
  tasbihTotal,
  onUpdateTasbih,
  onToast
}: DhikrScreenProps) {
  const [subTab, setSubTab] = useState<'tasbih' | 'duas'>(initialSubTab);
  const [presetIdx, setPresetIdx] = useState(0);
  const [goal, setGoal] = useState(TASBIH_PRESETS[0].defaultGoal);
  const [popAnim, setPopAnim] = useState(false);

  const [duaCategory, setDuaCategory] = useState<'All' | DuaItem['category']>('All');
  const [duaSearch, setDuaSearch] = useState('');
  const [expandedDuaId, setExpandedDuaId] = useState<string | null>(DUAS_DATA[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const preset = TASBIH_PRESETS[presetIdx];
  const progress = goal === 0 ? (tasbihCount % 33) / 33 : Math.min(1, tasbihCount / goal);
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const handleTap = () => {
    const next = goal > 0 && tasbihCount >= goal ? 1 : tasbihCount + 1;
    onUpdateTasbih(next, tasbihTotal + 1);
    setPopAnim(true);
    setTimeout(() => setPopAnim(false), 160);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(18);
    }
    if (goal > 0 && next === goal) {
      onToast(`MashaAllah! Completed ${goal} × ${preset.label}`);
    }
  };

  const handleCopyDua = async (dua: DuaItem) => {
    const text = `${dua.title}\n${dua.arabic}\n${dua.transliteration}\n"${dua.english}"\n(${dua.reference})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(dua.id);
      onToast('Dua copied to clipboard');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onToast('Could not copy to clipboard');
    }
  };

  const filteredDuas = DUAS_DATA.filter(d => {
    const catOk = duaCategory === 'All' || d.category === duaCategory;
    const q = duaSearch.trim().toLowerCase();
    const searchOk =
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.english.toLowerCase().includes(q) ||
      d.bangla.toLowerCase().includes(q) ||
      d.transliteration.toLowerCase().includes(q);
    return catOk && searchOk;
  });

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Tasbih & Daily Duas</h1>
          <p className="page-subtitle">Remembrance and authentic prophetic supplications</p>
        </div>
        <span className="pill pill-primary tabular-nums">Lifetime: {tasbihTotal.toLocaleString()}</span>
      </div>

      <div className="segmented">
        <button className={subTab === 'tasbih' ? 'active' : ''} onClick={() => setSubTab('tasbih')}>
          Tasbih Counter
        </button>
        <button className={subTab === 'duas' ? 'active' : ''} onClick={() => setSubTab('duas')}>
          Daily Duas ({DUAS_DATA.length})
        </button>
      </div>

      {subTab === 'tasbih' ? (
        <div className="stack-md">
          {/* Preset Pills */}
          <div className="h-scroll">
            {TASBIH_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                className={`pill ${idx === presetIdx ? 'pill-primary' : ''}`}
                style={{
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  padding: '8px 14px',
                  fontWeight: idx === presetIdx ? 700 : 500
                }}
                onClick={() => {
                  if (idx === presetIdx) return;
                  if (tasbihCount > 0 && !window.confirm(`Start ${p.label}? Your current count of ${tasbihCount} will be reset (your lifetime total is kept).`)) {
                    return;
                  }
                  setPresetIdx(idx);
                  setGoal(p.defaultGoal);
                  onUpdateTasbih(0, tasbihTotal);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="card" style={{ padding: '24px 20px', textAlign: 'center' }}>
            <div className="font-arabic" style={{ fontSize: 34, color: 'var(--primary)', lineHeight: 1.5 }}>
              {preset.arabic}
            </div>
            <div className="fw-700" style={{ fontSize: 16, marginTop: 4 }}>{preset.label}</div>
            <div className="text-sm muted" style={{ marginTop: 2 }}>{preset.meaning} • {preset.banglaMeaning}</div>

            {/* Tap Ring */}
            <div style={{ display: 'flex', justifyContent: 'center', margin: '26px 0 18px' }}>
              <button
                className={popAnim ? 'tap-pop' : ''}
                onClick={handleTap}
                aria-label="Tap to increment Tasbih"
                style={{
                  width: 210,
                  height: 210,
                  borderRadius: '50%',
                  background: 'var(--bg)',
                  boxShadow: 'var(--shadow-md)',
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--border)'
                }}
              >
                <svg viewBox="0 0 210 210" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
                  <circle cx="105" cy="105" r={radius} fill="none" stroke="var(--bg-subtle)" strokeWidth="12" />
                  <circle
                    cx="105"
                    cy="105"
                    r={radius}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    style={{ transition: 'stroke-dashoffset 0.2s ease' }}
                  />
                </svg>
                <div>
                  <div className="tabular-nums" style={{ fontSize: 48, fontWeight: 700, lineHeight: 1 }}>
                    {tasbihCount}
                  </div>
                  <div className="text-xs muted" style={{ marginTop: 8 }}>
                    {goal === 0 ? '∞ Free count' : `of ${goal}`}
                  </div>
                </div>
              </button>
            </div>

            <div className="row-between" style={{ flexWrap: 'wrap', gap: 10, borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
              <div className="row" style={{ gap: 6 }}>
                <span className="text-xs muted fw-600">Goal:</span>
                {[33, 34, 99, 100, 0].map(g => (
                  <button
                    key={g}
                    className={`btn ${goal === g ? 'btn-soft' : 'btn-outline'}`}
                    style={{ padding: '5px 10px', fontSize: 12 }}
                    onClick={() => setGoal(g)}
                  >
                    {g === 0 ? '∞' : g}
                  </button>
                ))}
              </div>
              <button
                className="btn btn-outline"
                onClick={() => {
                  if (tasbihCount === 0 || window.confirm(`Reset the count of ${tasbihCount}?`)) onUpdateTasbih(0, tasbihTotal);
                }}
              >
                <RotateCcw size={14} /> Reset
              </button>
            </div>
          </div>

          <ShopPromo
            category="tasbih"
            title="Tasbih for your daily dhikr"
            subtitle="Olive wood, crystal & digital"
            placement="tasbih"
          />
        </div>
      ) : (
        <div className="stack-md">
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
            <input
              className="input-field"
              style={{ paddingLeft: 40 }}
              placeholder="Search Duas by topic or keyword…"
              value={duaSearch}
              onChange={e => setDuaSearch(e.target.value)}
            />
          </div>

          <div className="h-scroll">
            {CATEGORIES.map(cat => (
              <button
                key={cat}
                className={`pill ${duaCategory === cat ? 'pill-primary' : ''}`}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                onClick={() => setDuaCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="stack-sm">
            {filteredDuas.map(dua => {
              const isOpen = expandedDuaId === dua.id;
              return (
                <article key={dua.id} className="card" style={{ overflow: 'hidden' }}>
                  <button
                    className="row-between"
                    style={{ width: '100%', padding: '14px 18px', textAlign: 'left' }}
                    onClick={() => setExpandedDuaId(isOpen ? null : dua.id)}
                  >
                    <div>
                      <div className="text-xs fw-700" style={{ color: 'var(--gold)' }}>{dua.category}</div>
                      <div className="fw-600" style={{ fontSize: 14, marginTop: 2 }}>{dua.title}</div>
                    </div>
                    {isOpen ? <ChevronUp size={18} color="var(--text-muted)" /> : <ChevronDown size={18} color="var(--text-muted)" />}
                  </button>
                  {isOpen && (
                    <div style={{ padding: '0 18px 18px', borderTop: '1px solid var(--border-subtle)' }}>
                      <p className="ayah-arabic" style={{ fontSize: 23, margin: '14px 0 10px' }}>{dua.arabic}</p>
                      <p className="text-sm" style={{ margin: '0 0 8px', fontStyle: 'italic', color: 'var(--primary)' }}>
                        {dua.transliteration}
                      </p>
                      <p className="text-sm muted" style={{ margin: '0 0 6px', lineHeight: 1.65 }}>{dua.english}</p>
                      <p className="text-sm muted" style={{ margin: '0 0 12px', lineHeight: 1.65 }}>{dua.bangla}</p>
                      <div className="row-between">
                        <span className="text-xs faint">{dua.reference}</span>
                        <button className="btn btn-soft" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => handleCopyDua(dua)}>
                          {copiedId === dua.id ? <Check size={13} /> : <Copy size={13} />}
                          {copiedId === dua.id ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
