import { useState } from 'react';
import { Calendar, MapPin, Moon, Search, Sun } from 'lucide-react';
import { ISLAMIC_EVENTS, NAMES_OF_ALLAH } from '../data/islamicData';
import type { AppSettings, CalcMethodId } from '../types';

interface MoreScreenProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenLocationModal: () => void;
}

const CURRENCY_SYMBOLS: Record<AppSettings['currency'], string> = {
  BDT: '৳',
  USD: '$',
  GBP: '£',
  SAR: 'SAR '
};

export function MoreScreen({ settings, onUpdateSettings, onOpenLocationModal }: MoreScreenProps) {
  const [savings, setSavings] = useState(250000);
  const [debts, setDebts] = useState(0);
  const [nameQuery, setNameQuery] = useState('');

  const netZakatable = Math.max(0, savings - debts);
  const zakatDue = Math.round(netZakatable * 0.025);
  const sym = CURRENCY_SYMBOLS[settings.currency];

  const filteredNames = NAMES_OF_ALLAH.filter(n => {
    const q = nameQuery.trim().toLowerCase();
    return (
      !q ||
      n.transliteration.toLowerCase().includes(q) ||
      n.meaning.toLowerCase().includes(q) ||
      n.bangla.toLowerCase().includes(q)
    );
  });

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Tools & Settings</h1>
          <p className="page-subtitle">Hijri calendar, Asma ul Husna, Zakat calculator & preferences</p>
        </div>
      </div>

      {/* Calendar + Zakat Grid */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card" style={{ padding: 20 }}>
          <div className="section-heading">
            <h2 className="row" style={{ gap: 8 }}>
              <Calendar size={16} color="var(--primary)" /> Upcoming Islamic Dates
            </h2>
            <span className="pill pill-primary" style={{ fontSize: 11 }}>1448 AH</span>
          </div>
          <div className="stack-sm">
            {ISLAMIC_EVENTS.map(ev => (
              <div
                key={ev.name}
                className="row-between"
                style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg)' }}
              >
                <div>
                  <div className="fw-600 text-sm">{ev.name}</div>
                  <div className="text-xs muted">{ev.hijri}</div>
                </div>
                <span className="text-xs fw-600 tabular-nums" style={{ color: 'var(--gold)' }}>
                  ~{ev.approxDate}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Zakat Calculator */}
        <section id="zakat-section" className="card stack-md" style={{ padding: 20 }}>
          <div className="section-heading" style={{ marginBottom: 0 }}>
            <h2>Zakat Calculator (2.5%)</h2>
            <select
              className="input-field"
              style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }}
              value={settings.currency}
              onChange={e => onUpdateSettings({ currency: e.target.value as AppSettings['currency'] })}
            >
              <option value="BDT">BDT (৳)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="SAR">SAR</option>
            </select>
          </div>
          <div className="stack-sm">
            <label className="stack-sm" style={{ gap: 6 }}>
              <span className="text-xs muted fw-600">Cash, savings, gold & investments ({sym.trim()})</span>
              <input
                type="number"
                min={0}
                className="input-field tabular-nums"
                value={savings}
                onChange={e => setSavings(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
            <label className="stack-sm" style={{ gap: 6 }}>
              <span className="text-xs muted fw-600">Immediate debts / liabilities ({sym.trim()})</span>
              <input
                type="number"
                min={0}
                className="input-field tabular-nums"
                value={debts}
                onChange={e => setDebts(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>
          </div>
          <div
            className="row-between"
            style={{
              padding: '14px 16px',
              borderRadius: 12,
              background: 'var(--primary-soft)'
            }}
          >
            <div>
              <div className="text-xs" style={{ color: 'var(--primary)' }}>Estimated Zakat Due</div>
              <div className="text-xs muted">Net assets: {sym}{netZakatable.toLocaleString()}</div>
            </div>
            <div className="tabular-nums fw-700" style={{ fontSize: 22, color: 'var(--primary)' }}>
              {sym}{zakatDue.toLocaleString()}
            </div>
          </div>
        </section>
      </div>

      {/* Asma ul Husna */}
      <section className="card stack-md" style={{ padding: 20 }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Asma ul Husna (Selected Names of Allah)</h2>
            <p className="text-xs muted" style={{ margin: '2px 0 0' }}>Browse with Arabic calligraphy, English & Bangla meanings</p>
          </div>
          <div style={{ position: 'relative', minWidth: 200 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
            <input
              className="input-field"
              style={{ padding: '7px 12px 7px 32px', fontSize: 13 }}
              placeholder="Filter names…"
              value={nameQuery}
              onChange={e => setNameQuery(e.target.value)}
            />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
          {filteredNames.map(n => (
            <div
              key={n.number}
              style={{
                padding: '14px 12px',
                borderRadius: 14,
                background: 'var(--bg)',
                border: '1px solid var(--border-subtle)',
                textAlign: 'center'
              }}
            >
              <div className="font-arabic" style={{ fontSize: 24, color: 'var(--primary)', lineHeight: 1.4 }}>
                {n.arabic}
              </div>
              <div className="fw-700 text-sm" style={{ marginTop: 4 }}>{n.transliteration}</div>
              <div className="text-xs muted" style={{ marginTop: 2 }}>{n.meaning}</div>
              <div className="text-xs faint" style={{ marginTop: 2 }}>{n.bangla}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Preferences */}
      <section className="card stack-md" style={{ padding: 20 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>App Preferences</h2>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <div className="fw-600 text-sm">Appearance</div>
            <div className="text-xs muted">Switch between Warm Parchment and Night Emerald</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button
              className={`btn ${settings.theme === 'light' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => onUpdateSettings({ theme: 'light' })}
            >
              <Sun size={14} /> Light
            </button>
            <button
              className={`btn ${settings.theme === 'dark' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => onUpdateSettings({ theme: 'dark' })}
            >
              <Moon size={14} /> Dark
            </button>
          </div>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <div className="fw-600 text-sm">Prayer Location</div>
            <div className="text-xs muted">{settings.location.name}, {settings.location.country}</div>
          </div>
          <button className="btn btn-outline" onClick={onOpenLocationModal}>
            <MapPin size={14} /> Change City
          </button>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-subtle)' }}>
          <div>
            <div className="fw-600 text-sm">Calculation Method</div>
            <div className="text-xs muted">Karachi is standard for Bangladesh & South Asia</div>
          </div>
          <select
            className="input-field"
            style={{ width: 'auto', minWidth: 180 }}
            value={settings.calcMethod}
            onChange={e => onUpdateSettings({ calcMethod: e.target.value as CalcMethodId })}
          >
            <option value="Karachi">Univ. of Islamic Sciences, Karachi</option>
            <option value="MWL">Muslim World League</option>
            <option value="ISNA">ISNA (North America)</option>
            <option value="Egypt">Egyptian General Authority</option>
            <option value="UmmAlQura">Umm al-Qura, Makkah</option>
          </select>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="fw-600 text-sm">Asr Juristic Method</div>
            <div className="text-xs muted">Recalculates today's Asr prayer time immediately</div>
          </div>
          <div className="segmented" style={{ minWidth: 190 }}>
            <button
              className={settings.madhab === 'Hanafi' ? 'active' : ''}
              onClick={() => onUpdateSettings({ madhab: 'Hanafi' })}
            >
              Hanafi
            </button>
            <button
              className={settings.madhab === 'Shafi' ? 'active' : ''}
              onClick={() => onUpdateSettings({ madhab: 'Shafi' })}
            >
              Shafi'i
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
