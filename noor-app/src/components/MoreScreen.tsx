import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bell,
  Calculator,
  Calendar,
  ChevronRight,
  Info,
  MapPin,
  Moon,
  Palette,
  Scale,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Timer
} from 'lucide-react';
import { ISLAMIC_EVENTS, NAMES_OF_ALLAH } from '../data/islamicData';
import { APP_VERSION } from '../lib/appInfo';
import { DAYS_AHEAD, openExactAlarmSettings, requestAlertPermission, sendTestAlert, type AlertStatus } from '../lib/prayerAlerts';
import { effectiveHijriOffset, formatHijriDate, getHijriParts, getUpcomingIslamicEvents } from '../lib/prayerUtils';
import type { AppSettings, CalcMethodId } from '../types';

export type MoreView = 'calendar' | 'zakat' | 'names';

interface MoreScreenProps {
  settings: AppSettings;
  view: MoreView | null;
  onViewChange: (view: MoreView | null) => void;
  alertStatus: AlertStatus | null;
  onAlertStatusChange: (status: AlertStatus) => void;
  onToast: (msg: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenLocationModal: () => void;
  onOpenShop: () => void;
}

const DAY_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

const CURRENCY_SYMBOLS: Record<AppSettings['currency'], string> = {
  BDT: '৳',
  USD: '$',
  GBP: '£',
  SAR: 'SAR '
};

const CALC_METHODS: Array<{ id: CalcMethodId; label: string }> = [
  { id: 'Karachi', label: 'Karachi (Univ. of Islamic Sciences)' },
  { id: 'MWL', label: 'Muslim World League' },
  { id: 'ISNA', label: 'ISNA (North America)' },
  { id: 'Egypt', label: 'Egyptian General Authority' },
  { id: 'UmmAlQura', label: 'Umm al-Qura, Makkah' }
];

export function MoreScreen(props: MoreScreenProps) {
  const { view, onViewChange } = props;
  const back = () => onViewChange(null);
  if (view === 'calendar') return <SubPage title="Islamic Calendar" onBack={back}><CalendarTool {...props} /></SubPage>;
  if (view === 'zakat') return <SubPage title="Zakat Calculator" onBack={back}><ZakatTool {...props} /></SubPage>;
  if (view === 'names') return <SubPage title="99 Names of Allah" onBack={back}><NamesTool /></SubPage>;
  return <MoreHome {...props} />;
}

/* ---------------------------------------------------------------- home */

function MoreHome({
  settings,
  onViewChange,
  alertStatus,
  onAlertStatusChange,
  onToast,
  onUpdateSettings,
  onOpenLocationModal,
  onOpenShop
}: MoreScreenProps) {
  const tz = settings.location.timeZone;
  const hijriOffset = effectiveHijriOffset(settings.hijriOffset, settings.location);
  const [today] = useState(() => new Date());
  const nextEvent = useMemo(
    () => getUpcomingIslamicEvents(ISLAMIC_EVENTS, today, hijriOffset, tz)[0],
    [today, hijriOffset, tz]
  );
  const alertsOn = Object.values(settings.prayerAlerts).some(Boolean);

  const allowNotifications = async () => {
    const permission = await requestAlertPermission();
    if (permission === 'granted') {
      onToast('Notifications allowed');
      if (alertStatus) onAlertStatusChange({ ...alertStatus, permission });
    } else if (permission === 'unsupported') {
      onToast('This browser cannot show notifications');
    } else {
      onToast('Notifications are blocked. Allow them for Noor in your phone settings.');
    }
  };

  const allowExactAlarms = async () => {
    const exact = await openExactAlarmSettings();
    if (alertStatus) onAlertStatusChange({ ...alertStatus, exact });
    onToast(exact ? 'Alerts will arrive on the exact minute' : 'Alerts may arrive a few minutes late');
  };

  const testAlert = async () => {
    try {
      const permission = await sendTestAlert(5);
      onToast(
        permission === 'granted'
          ? 'Test alert in 5 seconds — lock your phone to see it'
          : permission === 'unsupported'
            ? 'This browser cannot show notifications'
            : 'Allow notifications first'
      );
    } catch {
      onToast('Could not schedule the test alert');
    }
  };

  const alertSummary = !alertStatus
    ? 'Checking…'
    : alertStatus.permission === 'unsupported'
      ? 'Not available in this browser'
      : alertStatus.permission !== 'granted'
        ? 'Notifications are off'
        : !alertsOn
          ? 'All muted • tap a bell on Today'
          : alertStatus.native
            ? alertStatus.exact
              ? `On • ${alertStatus.scheduled} set for the next ${DAYS_AHEAD} days`
              : 'On • may arrive a few minutes late'
            : 'On while this page is open';

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">More</h1>
          <p className="page-subtitle">Tools, shop and settings</p>
        </div>
      </div>

      <section>
        <h2 className="settings-heading">Tools</h2>
        <div className="tool-grid">
          <ToolTile
            icon={<Calendar size={20} />}
            title="Islamic Calendar"
            subtitle={
              nextEvent
                ? `${nextEvent.name} • ${nextEvent.daysAway === 0 ? 'today' : nextEvent.daysAway === 1 ? 'tomorrow' : `in ${nextEvent.daysAway} days`}`
                : 'Upcoming dates'
            }
            onClick={() => onViewChange('calendar')}
          />
          <ToolTile icon={<Calculator size={20} />} title="Zakat" subtitle="2.5% calculator with nisab" onClick={() => onViewChange('zakat')} />
          <ToolTile icon={<Sparkles size={20} />} title="99 Names" subtitle="Asma ul Husna, English & Bangla" onClick={() => onViewChange('names')} />
          <ToolTile icon={<ShoppingBag size={20} />} title="Barakah Shop" subtitle="Prayer mats, Qurans, attar" onClick={onOpenShop} accent />
        </div>
      </section>

      <section>
        <h2 className="settings-heading">Prayer times</h2>
        <div className="settings-group">
          <SettingRow
            icon={<MapPin size={16} />}
            title="Location"
            detail={
              settings.locationMode === 'gps'
                ? `${settings.location.name} • follows GPS`
                : `${settings.location.name}, ${settings.location.country}`
            }
            onClick={onOpenLocationModal}
          />
          <SettingRow icon={<Bell size={16} />} title="Prayer alerts" detail={alertSummary}>
            {alertStatus && alertStatus.permission !== 'granted' && alertStatus.permission !== 'unsupported' && (
              <button className="btn btn-primary btn-sm" onClick={allowNotifications}>Allow</button>
            )}
            {alertStatus?.native && alertStatus.permission === 'granted' && !alertStatus.exact && alertsOn && (
              <button className="btn btn-primary btn-sm" onClick={allowExactAlarms}>Fix timing</button>
            )}
            {alertStatus?.permission === 'granted' && (
              <button className="btn btn-outline btn-sm" onClick={testAlert}>Test</button>
            )}
          </SettingRow>
          <SettingRow icon={<Timer size={16} />} title="Calculation method" detail="Karachi is standard for Bangladesh" stacked>
            <select
              className="input-field"
              value={settings.calcMethod}
              onChange={e => onUpdateSettings({ calcMethod: e.target.value as CalcMethodId })}
              aria-label="Calculation method"
            >
              {CALC_METHODS.map(m => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </SettingRow>
          <SettingRow icon={<Scale size={16} />} title="Asr method" detail="Changes the Asr time">
            <div className="segmented">
              {(['Hanafi', 'Shafi'] as const).map(m => (
                <button key={m} className={settings.madhab === m ? 'active' : ''} onClick={() => onUpdateSettings({ madhab: m })}>
                  {m === 'Shafi' ? "Shafi'i" : m}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
      </section>

      <section>
        <h2 className="settings-heading">Calendar</h2>
        <div className="settings-group">
          <SettingRow
            icon={<Moon size={16} />}
            title="Hijri date"
            detail={`${formatHijriDate(today, hijriOffset, tz)}${settings.hijriOffset === null ? ' • Auto' : ''}`}
            stacked
          >
            <div className="segmented">
              {([null, -1, 0, 1] as Array<number | null>).map(value => (
                <button
                  key={String(value)}
                  className={settings.hijriOffset === value ? 'active' : ''}
                  onClick={() => onUpdateSettings({ hijriOffset: value })}
                >
                  {value === null ? 'Auto' : value > 0 ? `+${value}` : value === 0 ? '0' : String(value)}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
        <p className="settings-note">Auto follows the Bangladesh moon sighting. Use −1 or +1 if your local date differs.</p>
      </section>

      <section>
        <h2 className="settings-heading">Appearance</h2>
        <div className="settings-group">
          <SettingRow icon={<Palette size={16} />} title="Theme">
            <div className="segmented">
              <button className={settings.theme === 'light' ? 'active' : ''} onClick={() => onUpdateSettings({ theme: 'light' })}>
                <Sun size={13} /> Light
              </button>
              <button className={settings.theme === 'dark' ? 'active' : ''} onClick={() => onUpdateSettings({ theme: 'dark' })}>
                <Moon size={13} /> Dark
              </button>
            </div>
          </SettingRow>
        </div>
      </section>

      <section>
        <div className="settings-group">
          <SettingRow icon={<Info size={16} />} title="About Noor" detail={`Version ${APP_VERSION} • Ad-free • Bangla & English`} />
        </div>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- tools */

function CalendarTool({ settings }: MoreScreenProps) {
  const tz = settings.location.timeZone;
  const hijriOffset = effectiveHijriOffset(settings.hijriOffset, settings.location);
  const [today] = useState(() => new Date());
  const hijriYear = getHijriParts(today, hijriOffset, tz)?.year;
  const events = useMemo(() => getUpcomingIslamicEvents(ISLAMIC_EVENTS, today, hijriOffset, tz), [today, hijriOffset, tz]);
  return (
    <section className="card" style={{ padding: 20 }}>
      <div className="section-heading">
        <h2>Today: {formatHijriDate(today, hijriOffset, tz)}</h2>
        {hijriYear && <span className="pill pill-primary" style={{ fontSize: 11 }}>{hijriYear} AH</span>}
      </div>
      <div className="stack-sm">
        {events.map(ev => (
          <div key={ev.name} className="row-between" style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--bg)' }}>
            <div>
              <div className="fw-600 text-sm">{ev.name}</div>
              <div className="text-xs muted">{ev.hijri}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="text-xs fw-600 tabular-nums" style={{ color: 'var(--gold)' }}>
                ~{ev.date.toLocaleDateString('en-US', { ...DAY_FORMAT, ...(tz ? { timeZone: tz } : {}) })}
              </div>
              <div className="text-xs faint">
                {ev.daysAway === 0 ? 'Today' : ev.daysAway === 1 ? 'Tomorrow' : `in ${ev.daysAway} days`}
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs faint" style={{ margin: '10px 0 0' }}>
        Dates depend on moon sighting and may shift by a day. You can adjust the Hijri date in More → Calendar.
      </p>
    </section>
  );
}

function ZakatTool({ settings, onUpdateSettings }: MoreScreenProps) {
  const [savings, setSavings] = useState(250000);
  const [debts, setDebts] = useState(0);
  const [nisab, setNisab] = useState(0);
  const netZakatable = Math.max(0, savings - debts);
  const belowNisab = nisab > 0 && netZakatable < nisab;
  const zakatDue = belowNisab ? 0 : Math.round(netZakatable * 0.025);
  const sym = CURRENCY_SYMBOLS[settings.currency];

  const field = (label: string, value: number, set: (n: number) => void, placeholder?: string) => (
    <label className="stack-sm" style={{ gap: 6 }}>
      <span className="text-xs muted fw-600">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        className="input-field tabular-nums"
        value={placeholder ? value || '' : value}
        placeholder={placeholder}
        onChange={e => set(Math.max(0, Number(e.target.value) || 0))}
      />
    </label>
  );

  return (
    <section className="card stack-md" style={{ padding: 20 }}>
      <div className="section-heading" style={{ marginBottom: 0 }}>
        <h2>2.5% of your net savings</h2>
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
      <div className="stack-sm">
        {field(`Cash, savings, gold & investments (${sym.trim()})`, savings, setSavings)}
        {field(`Immediate debts / liabilities (${sym.trim()})`, debts, setDebts)}
        {field(`Nisab threshold today (${sym.trim()}, optional)`, nisab, setNisab, 'Value of 612.36 g silver or 87.48 g gold')}
      </div>
      <div className="row-between" style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--primary-soft)' }}>
        <div>
          <div className="text-xs" style={{ color: 'var(--primary)' }}>Estimated Zakat due</div>
          <div className="text-xs muted">
            {belowNisab
              ? 'Below nisab: no Zakat is due'
              : `Net assets: ${sym}${netZakatable.toLocaleString()}${nisab ? '' : ' • add nisab to check'}`}
          </div>
        </div>
        <div className="tabular-nums fw-700" style={{ fontSize: 22, color: 'var(--primary)' }}>
          {sym}{zakatDue.toLocaleString()}
        </div>
      </div>
      <p className="text-xs faint" style={{ margin: 0 }}>An estimate only. Ask a scholar about your own situation.</p>
    </section>
  );
}

function NamesTool() {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const names = NAMES_OF_ALLAH.filter(
    n => !q || n.transliteration.toLowerCase().includes(q) || n.meaning.toLowerCase().includes(q) || n.bangla.toLowerCase().includes(q)
  );
  return (
    <div className="stack-md">
      <div style={{ position: 'relative' }}>
        <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
        <input
          className="input-field"
          style={{ paddingLeft: 36 }}
          placeholder="Search by name or meaning…"
          value={query}
          onChange={e => setQuery(e.target.value)}
          aria-label="Search names"
        />
      </div>
      <p className="text-xs muted" style={{ margin: 0 }}>{NAMES_OF_ALLAH.length} of the 99 Names, with English & Bangla meanings</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
        {names.map(n => (
          <div
            key={n.number}
            style={{ padding: '14px 12px', borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border-subtle)', textAlign: 'center' }}
          >
            <div className="font-arabic" style={{ fontSize: 24, color: 'var(--primary)', lineHeight: 1.4 }}>{n.arabic}</div>
            <div className="fw-700 text-sm" style={{ marginTop: 4 }}>{n.transliteration}</div>
            <div className="text-xs muted" style={{ marginTop: 2 }}>{n.meaning}</div>
            <div className="text-xs faint" style={{ marginTop: 2 }}>{n.bangla}</div>
          </div>
        ))}
      </div>
      {names.length === 0 && <p className="text-sm muted" style={{ margin: 0 }}>No names match “{query}”.</p>}
    </div>
  );
}

/* ---------------------------------------------------------------- building blocks */

function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="stack-lg">
      <div className="row" style={{ gap: 12 }}>
        <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onBack} aria-label="Back to More">
          <ArrowLeft size={18} />
        </button>
        <h1 className="page-title" style={{ margin: 0 }}>{title}</h1>
      </div>
      {children}
    </div>
  );
}

function ToolTile({
  icon,
  title,
  subtitle,
  onClick,
  accent
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  accent?: boolean;
}) {
  return (
    <button type="button" className={`tool-tile${accent ? ' tool-tile-accent' : ''}`} onClick={onClick}>
      <span className="tool-tile-icon">{icon}</span>
      <span className="tool-tile-title">{title}</span>
      <span className="tool-tile-sub">{subtitle}</span>
    </button>
  );
}

function SettingRow({
  icon,
  title,
  detail,
  onClick,
  stacked,
  children
}: {
  icon: ReactNode;
  title: string;
  detail?: string;
  onClick?: () => void;
  /** Put the control under the text (for wide controls). */
  stacked?: boolean;
  children?: ReactNode;
}) {
  const text = (
    <>
      <span className="settings-icon">{icon}</span>
      <span className="settings-text">
        <span className="settings-title">{title}</span>
        {detail && <span className="settings-detail">{detail}</span>}
      </span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="settings-row settings-row-link" onClick={onClick}>
        <span className="settings-row-main">
          {text}
          <ChevronRight size={18} className="settings-chevron" />
        </span>
      </button>
    );
  }
  return (
    <div className={`settings-row${stacked ? ' settings-row-stacked' : ''}`}>
      <div className="settings-row-main">{text}</div>
      {children && <div className="settings-control">{children}</div>}
    </div>
  );
}
