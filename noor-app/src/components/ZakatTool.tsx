import { useState } from 'react';
import type { AppSettings } from '../types';

const CURRENCY_SYMBOLS: Record<AppSettings['currency'], string> = {
  BDT: '৳',
  USD: '$',
  GBP: '£',
  SAR: 'SAR '
};

/** Nisab weights in grams: 200 dirhams of silver, 20 dinars of gold. */
const NISAB_GRAMS = { silver: 612.36, gold: 87.48 };
type Metal = keyof typeof NISAB_GRAMS;

const ASSETS = [
  { id: 'cash', label: 'Cash & bank savings' },
  { id: 'metals', label: 'Gold & silver (today’s value)' },
  { id: 'business', label: 'Business stock' },
  { id: 'investments', label: 'Shares & investments' },
  { id: 'owed', label: 'Money owed to you' }
];

const RULES = [
  { title: 'One lunar year', text: 'Zakat is due once your wealth has stayed at or above the nisab for one Hijri year.' },
  { title: 'What to leave out', text: 'Your home, car, furniture, clothes and work tools are not counted.' },
  { title: 'Gold jewellery you wear', text: 'The Hanafi school counts it. Many other scholars do not. Follow the school you trust.' },
  { title: 'Who can receive it', text: 'The Quran names eight groups in 9:60, starting with the poor and the needy.' }
];

interface ZakatToolProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

export function ZakatTool({ settings, onUpdateSettings }: ZakatToolProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [metal, setMetal] = useState<Metal>('silver');

  const sym = CURRENCY_SYMBOLS[settings.currency];
  const amount = (id: string) => Math.max(0, Number(values[id]) || 0);
  const money = (n: number) => `${sym}${Math.round(n).toLocaleString('en-US')}`;

  const total = ASSETS.reduce((sum, a) => sum + amount(a.id), 0);
  const debts = amount('debts');
  const net = Math.max(0, total - debts);
  const nisab = amount(`${metal}Price`) * NISAB_GRAMS[metal];
  const belowNisab = nisab > 0 && net < nisab;
  const due = belowNisab ? 0 : net * 0.025;

  const status =
    net === 0
      ? 'Enter what you own to see your Zakat.'
      : nisab === 0
        ? `Add the ${metal} price to check whether you reach the nisab.`
        : belowNisab
          ? 'Your net wealth is below the nisab, so no Zakat is due.'
          : 'You reach the nisab. This is due if a lunar year has passed.';

  const field = (id: string, label: string) => (
    <label key={id} className="zakat-field">
      <span className="text-xs muted fw-600">{label}</span>
      <span className="zakat-input">
        <span className="muted" aria-hidden="true">{sym.trim()}</span>
        <input
          type="number"
          inputMode="decimal"
          min={0}
          className="tabular-nums"
          placeholder="0"
          value={values[id] ?? ''}
          onChange={e => setValues(prev => ({ ...prev, [id]: e.target.value }))}
        />
      </span>
    </label>
  );

  return (
    <div className="stack-md">
      <section className="hero-card zakat-result" aria-live="polite">
        <div className="hero-content">
          <div style={{ fontSize: 13, opacity: 0.88 }}>{nisab > 0 ? 'Zakat due' : 'Estimated Zakat'} • 2.5%</div>
          <div className="zakat-due tabular-nums">{money(due)}</div>
          <div style={{ fontSize: 13, opacity: 0.92 }}>{status}</div>
          <dl className="zakat-totals tabular-nums">
            <div><dt>Assets</dt><dd>{money(total)}</dd></div>
            <div><dt>Debts</dt><dd>{money(debts)}</dd></div>
            <div><dt>Net wealth</dt><dd>{money(net)}</dd></div>
            <div><dt>Nisab</dt><dd>{nisab > 0 ? money(nisab) : '—'}</dd></div>
          </dl>
        </div>
      </section>

      <section className="card zakat-section">
        <div className="section-heading" style={{ marginBottom: 14 }}>
          <h2>What you own</h2>
          <select
            className="input-field"
            style={{ width: 'auto', padding: '5px 10px', fontSize: 12 }}
            value={settings.currency}
            onChange={e => onUpdateSettings({ currency: e.target.value as AppSettings['currency'] })}
            aria-label="Currency"
          >
            <option value="BDT">BDT (৳)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="SAR">SAR</option>
          </select>
        </div>
        <div className="grid-2">
          {ASSETS.map(a => field(a.id, a.label))}
          {field('debts', 'Debts due now (subtracted)')}
        </div>
      </section>

      <section className="card zakat-section">
        <div className="section-heading" style={{ marginBottom: 6 }}>
          <h2>Nisab: the minimum</h2>
          <div className="segmented">
            {(['silver', 'gold'] as Metal[]).map(m => (
              <button key={m} className={metal === m ? 'active' : ''} aria-pressed={metal === m} onClick={() => setMetal(m)}>
                {m === 'silver' ? 'Silver' : 'Gold'}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm muted" style={{ margin: '0 0 14px', lineHeight: 1.6 }}>
          {metal === 'silver'
            ? 'The value of 612.36 g (52.5 tola) of silver. It is the lower minimum, so more people give.'
            : 'The value of 87.48 g (7.5 tola) of gold. It is the higher minimum.'}
        </p>
        {field(`${metal}Price`, `Today’s ${metal} price for 1 gram`)}
      </section>

      <h2 className="settings-heading" style={{ margin: '6px 0 -4px' }}>Good to know</h2>
      <div className="grid-2">
        {RULES.map(r => (
          <section key={r.title} className="card" style={{ padding: 16 }}>
            <h3 className="text-sm fw-700" style={{ margin: '0 0 4px' }}>{r.title}</h3>
            <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.6 }}>{r.text}</p>
          </section>
        ))}
      </div>

      <section className="card" style={{ padding: 18 }}>
        <p className="text-sm" style={{ margin: 0, lineHeight: 1.7 }}>
          “When you possess two hundred dirhams and one year passes on them, five dirhams are payable. Nothing is incumbent
          on you, that is, on gold, till it reaches twenty dinars.”
        </p>
        <p className="text-xs muted" style={{ margin: '8px 0 0' }}>Sunan Abi Dawud 1573 • Sahih (Al-Albani)</p>
      </section>

      <p className="text-xs faint" style={{ margin: 0 }}>An estimate only. Ask a scholar about your own situation.</p>
    </div>
  );
}
