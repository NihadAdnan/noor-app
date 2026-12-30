import { useEffect, useState } from 'react';
import { ExternalLink, RotateCcw } from 'lucide-react';
import { ask } from '../lib/ask';
import { digits, latin, num, t } from '../lib/i18n';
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
/** One bhori or tola, as jewellers here weigh */
const BHORI_GRAMS = 11.664;

const search = (what: string) => `https://www.google.com/search?q=${encodeURIComponent(what)}`;
/** Where the price of today can be read */
const PRICE_PAGES: Record<AppSettings['currency'], string> = {
  BDT: 'https://www.bajus.org/gold-price',
  USD: search('gold and silver price per gram in USD'),
  GBP: search('gold and silver price per gram in GBP'),
  SAR: search('gold and silver price per gram in SAR')
};

const SAVED_KEY = 'noor_zakat_v1';

function loadAmounts(): Record<string, string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '{}');
    return saved && typeof saved === 'object' ? Object.fromEntries(Object.entries(saved).filter(([, v]) => typeof v === 'string')) : {};
  } catch {
    return {};
  }
}

/** Digits with one decimal point */
const cleanAmount = (text: string) => latin(text).replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 15);

const ASSETS = [
  { id: 'cash', label: 'Cash & bank savings' },
  { id: 'metals', label: 'Gold & silver (today’s value)' },
  { id: 'business', label: 'Business stock' },
  { id: 'investments', label: 'Shares & investments' },
  { id: 'owed', label: 'Money owed to you' }
] as const;

const RULES = [
  { title: 'One lunar year', text: 'Zakat is due once your wealth has stayed at or above the nisab for one Hijri year.' },
  { title: 'What to leave out', text: 'Your home, car, furniture, clothes and work tools are not counted.' },
  { title: 'Gold jewellery you wear', text: 'The Hanafi school counts it. Many other scholars do not. Follow the school you trust.' },
  { title: 'Who can receive it', text: 'The Quran names eight groups in 9:60, starting with the poor and the needy.' }
] as const;

interface ZakatToolProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

export function ZakatTool({ settings, onUpdateSettings }: ZakatToolProps) {
  const [values, setValues] = useState(loadAmounts);
  const clear = async () => {
    const said = await ask({ icon: 'question', title: t('Clear all amounts?'), text: t('You then begin again with an empty form.'), yes: t('Clear'), no: t('Keep them'), danger: true });
    if (said === 'yes') setValues({});
  };
  const [metal, setMetal] = useState<Metal>('silver');
  useEffect(() => {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(values)); } catch { /* ignore */ }
  }, [values]);
  const isFilled = Object.entries(values).some(([id, v]) => id !== 'unit' && v);

  const sym = CURRENCY_SYMBOLS[settings.currency];
  const amount = (id: string) => Math.max(0, Number(values[id]) || 0);
  const money = (n: number) => `${sym}${num(Math.round(n))}`;

  const total = ASSETS.reduce((sum, a) => sum + amount(a.id), 0);
  const debts = amount('debts');
  const net = Math.max(0, total - debts);
  const perBhori = values.unit === 'bhori';
  const nisab = (amount(`${metal}Price`) / (perBhori ? BHORI_GRAMS : 1)) * NISAB_GRAMS[metal];
  const belowNisab = nisab > 0 && net < nisab;
  const due = belowNisab ? 0 : net * 0.025;

  /** Without the price nobody can say whether Zakat is due */
  const unknown = nisab === 0 && net > 0;

  const status =
    net === 0
      ? t('Enter what you own to see your Zakat.')
      : nisab === 0
        ? metal === 'silver'
          ? t('Enter today’s silver price below. It shows whether your Zakat is due.')
          : t('Enter today’s gold price below. It shows whether your Zakat is due.')
        : belowNisab
          ? t('Your net wealth is below the nisab, so no Zakat is due.')
          : t('You reach the nisab. This is due if a lunar year has passed.');

  const field = (id: string, label: string) => (
    <label key={id} className="zakat-field">
      <span className="text-xs muted fw-600">{label}</span>
      <span className="zakat-input">
        <span className="muted" aria-hidden="true">{sym.trim()}</span>
        <input
          type="text"
          inputMode="decimal"
          className="tabular-nums"
          placeholder={digits('0')}
          value={digits(values[id] ?? '')}
          onChange={e => setValues(prev => ({ ...prev, [id]: cleanAmount(e.target.value) }))}
        />
      </span>
    </label>
  );

  return (
    <div className="stack-md">
      <section className="hero-card zakat-result" aria-live="polite">
        <div className="hero-content">
          <div style={{ fontSize: 'calc(13px * var(--type))', opacity: 0.88 }}>{t('Zakat due')} • {digits('2.5%')}</div>
          <div className="zakat-due tabular-nums">{unknown ? '—' : money(due)}</div>
          <div style={{ fontSize: 'calc(13px * var(--type))', opacity: 0.92 }}>{status}</div>
          <dl className="zakat-totals tabular-nums">
            <div><dt>{t('Assets')}</dt><dd>{money(total)}</dd></div>
            <div><dt>{t('Debts')}</dt><dd>{money(debts)}</dd></div>
            <div><dt>{t('Net wealth')}</dt><dd>{money(net)}</dd></div>
            <div><dt>{t('Nisab')}</dt><dd>{nisab > 0 ? money(nisab) : '—'}</dd></div>
          </dl>
        </div>
      </section>

      <section className="card zakat-section">
        <div className="section-heading" style={{ marginBottom: 6 }}>
          <h2>{t('Nisab: the minimum')}</h2>
          <div className="segmented">
            {(['silver', 'gold'] as Metal[]).map(m => (
              <button key={m} className={metal === m ? 'active' : ''} aria-pressed={metal === m} onClick={() => setMetal(m)}>
                {m === 'silver' ? t('Silver') : t('Gold')}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm muted" style={{ margin: '0 0 14px', lineHeight: 1.6 }}>
          {metal === 'silver'
            ? t('The value of 612.36 g (52.5 tola) of silver. It is the lower minimum, so more people give.')
            : t('The value of 87.48 g (7.5 tola) of gold. It is the higher minimum.')}
        </p>
        <div className="segmented zakat-unit" role="group" aria-label={t('Price for')}>
          {[['', t('1 gram')], ['bhori', t('1 bhori (tola)')]].map(([id, label]) => (
            <button type="button" key={id} className={(values.unit ?? '') === id ? 'active' : ''} aria-pressed={(values.unit ?? '') === id} onClick={() => setValues(prev => ({ ...prev, unit: id }))}>{label}</button>
          ))}
        </div>
        {field(`${metal}Price`, metal === 'silver' ? t('Today’s silver price') : t('Today’s gold price'))}
        <a className="zakat-help" href={PRICE_PAGES[settings.currency]} target="_blank" rel="noopener noreferrer">
          {settings.currency === 'BDT' ? t('See today’s price at the Bangladesh Jewellers Association (BAJUS)') : t('Search today’s price on the web')} <ExternalLink size={15} aria-hidden="true" />
        </a>
      </section>

      <section className="card zakat-section">
        <div className="section-heading" style={{ marginBottom: 14 }}>
          <h2>{t('What you own')}</h2>
          <select
            className="input-field"
            style={{ width: 'auto' }}
            value={settings.currency}
            onChange={e => onUpdateSettings({ currency: e.target.value as AppSettings['currency'] })}
            aria-label={t('Currency')}
          >
            <option value="BDT">BDT (৳)</option>
            <option value="USD">USD ($)</option>
            <option value="GBP">GBP (£)</option>
            <option value="SAR">SAR</option>
          </select>
        </div>
        <div className="grid-2">
          {ASSETS.map(a => field(a.id, t(a.label)))}
          {field('debts', t('Debts due now (subtracted)'))}
        </div>
        <div className="zakat-kept">
          <p className="text-xs muted">{t('Your amounts stay on this phone only.')}</p>
          {isFilled && (
            <button type="button" className="btn btn-outline" onClick={() => void clear()}>
              <RotateCcw size={15} /> {t('Clear')}
            </button>
          )}
        </div>
      </section>

      <h2 className="settings-heading" style={{ margin: '6px 0 -4px' }}>{t('Good to know')}</h2>
      <div className="grid-2">
        {RULES.map(r => (
          <section key={r.title} className="card" style={{ padding: 16 }}>
            <h3 className="text-sm fw-700" style={{ margin: '0 0 4px' }}>{t(r.title)}</h3>
            <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.6 }}>{t(r.text)}</p>
          </section>
        ))}
      </div>

      <section className="card" style={{ padding: 18 }}>
        <p className="text-sm" style={{ margin: 0, lineHeight: 1.7 }}>
          {t('“When you possess two hundred dirhams and one year passes on them, five dirhams are payable. Nothing is incumbent on you, that is, on gold, till it reaches twenty dinars.”')}
        </p>
        <p className="text-xs muted" style={{ margin: '8px 0 0' }}>{t('Sunan Abi Dawud 1573 • Sahih (Al-Albani)')}</p>
      </section>

      <p className="text-xs faint" style={{ margin: 0 }}>{t('An estimate only. Ask a scholar about your own situation.')}</p>
    </div>
  );
}
