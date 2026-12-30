import { useMemo, useState, type ReactNode } from 'react';
import {
  Bell,
  Calculator,
  Calendar,
  ChevronRight,
  Info,
  Languages,
  MapPin,
  Moon,
  Palette,
  Scale,
  Settings as SettingsIcon,
  ShoppingBag,
  ListChecks,
  Sparkles,
  Sun,
  Timer,
  Vibrate,
  Volume2
} from 'lucide-react';
import { ISLAMIC_EVENTS } from '../data/islamicData';
import { APP_VERSION } from '../lib/appInfo';
import { AboutPage } from './AboutPage';
import { feedback, playAlertSound, setFeedback } from '../lib/feedback';
import { digits, t, tr, type TKey } from '../lib/i18n';
import { sendTestAlert, type AlertStatus } from '../lib/prayerAlerts';
import { hasLocation } from '../lib/location';
import { effectiveHijriOffset, formatHijriDate, getUpcomingIslamicEvents, hasOwnMethod, methodFor } from '../lib/prayerUtils';
import type { AlertSound, AppSettings, CalcMethodId, FixedMethodId } from '../types';
import { startsLabel } from '../lib/islamicEvents';
import { CalendarTool } from './CalendarTool';
import { LanguageSwitch } from './LanguageChoice';
import { METHODS } from './PrayerDay';
import { NamesTool } from './NamesTool';
import { ZakatTool } from './ZakatTool';
import { PageTitle } from './ui';

export type MoreView = 'settings' | 'calendar' | 'zakat' | 'names' | 'about';

interface MoreScreenProps {
  settings: AppSettings;
  view: MoreView | null;
  onViewChange: (view: MoreView | null) => void;
  onOpenTracker: () => void;
  alertStatus: AlertStatus | null;
  onAllowAlerts: () => void;
  onAllowExact: () => void;
  onToast: (msg: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenLocationModal: () => void;
  onOpenShop: () => void;
}

const CALC_METHODS = Object.keys(METHODS) as FixedMethodId[];

const ALERT_SOUNDS: Array<{ id: AlertSound; label: TKey; detail: TKey }> = [
  { id: 'noor', label: 'Noor', detail: 'A soft tone, different for forbidden times and Tahajjud' },
  { id: 'phone', label: 'Phone', detail: "Your phone's usual notification sound" },
  { id: 'vibrate', label: 'Vibrate', detail: 'No sound, only vibration' }
];

export function MoreScreen(props: MoreScreenProps) {
  const { view, onViewChange } = props;
  const back = () => onViewChange(null);
  if (view === 'calendar') return <SubPage title={t('Islamic Calendar')} onBack={back}><CalendarTool {...props} /></SubPage>;
  if (view === 'zakat') return <SubPage title={t('Zakat Calculator')} onBack={back}><ZakatTool {...props} /></SubPage>;
  if (view === 'names') return <SubPage title={t('99 Names of Allah')} onBack={back}><NamesTool {...props} /></SubPage>;
  if (view === 'settings') return <Settings {...props} />;
  if (view === 'about') return <AboutPage onBack={back} />;
  return <MoreHome {...props} />;
}

/* ---------------------------------------------------------------- home */

function MoreHome({ settings, onViewChange, onOpenShop, onOpenTracker }: MoreScreenProps) {
  const tz = settings.location.timeZone;
  const hijriOffset = effectiveHijriOffset(settings.hijriOffset, settings.location);
  const [today] = useState(() => new Date());
  const nextEvent = useMemo(
    () => getUpcomingIslamicEvents(ISLAMIC_EVENTS, today, hijriOffset, tz)[0],
    [today, hijriOffset, tz]
  );
  return (
    <div className="stack-lg">
      <PageTitle title={t('More')} />

      <div className="settings-group">
        <SettingRow icon={<SettingsIcon size={17} />} title={t('Settings')} detail={t('Language, location, prayer times and sounds')} onClick={() => onViewChange('settings')} />
      </div>

      <section>
        <h2 className="settings-heading">{t('Tools')}</h2>
        <div className="tool-grid">
          <ToolTile icon={<ListChecks size={20} />} title={t('My Tracker')} subtitle={t('Salah, Quran, dhikr and duas, day by day')} onClick={onOpenTracker} wide />
          <ToolTile
            icon={<Calendar size={20} />}
            title={t('Islamic Calendar')}
            subtitle={
              nextEvent
                ? `${tr(nextEvent.name)} • ${startsLabel(nextEvent)}`
                : t('Upcoming dates')
            }
            onClick={() => onViewChange('calendar')}
          />
          <ToolTile icon={<Calculator size={20} />} title={t('Zakat')} subtitle={t('Work out what you owe')} onClick={() => onViewChange('zakat')} />
          <ToolTile icon={<Sparkles size={20} />} title={t('99 Names')} subtitle={t('Learn them with their meanings')} onClick={() => onViewChange('names')} />
          <ToolTile icon={<ShoppingBag size={20} />} title={t('Barakah Shop')} subtitle={t('Prayer mats, Qurans, attar')} onClick={onOpenShop} />
        </div>
      </section>

      <div className="settings-group">
        <SettingRow icon={<Info size={16} />} title={t('About and privacy')} detail={t('Version {version} • No outside ads', { version: digits(APP_VERSION) })} onClick={() => onViewChange('about')} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ settings */

function Settings({
  settings,
  onViewChange,
  alertStatus,
  onAllowAlerts,
  onAllowExact,
  onToast,
  onUpdateSettings,
  onOpenLocationModal
}: MoreScreenProps) {
  const tz = settings.location.timeZone;
  const hijriOffset = effectiveHijriOffset(settings.hijriOffset, settings.location);
  const [today] = useState(() => new Date());
  const alertsOn = Object.values(settings.prayerAlerts).some(Boolean);

  const testAlert = async () => {
    try {
      const permission = await sendTestAlert(settings);
      onToast(
        permission === 'granted'
          ? t('Test alert in 5 seconds — lock your phone to see it')
          : permission === 'unsupported'
            ? t('This browser cannot show notifications')
            : t('Allow notifications first')
      );
    } catch {
      onToast(t('Could not schedule the test alert'));
    }
  };

  const alertSummary = !hasLocation(settings)
    ? t('Set your location first')
    : !alertStatus
    ? t('Checking…')
    : alertStatus.permission === 'unsupported'
      ? t('Only in the Noor app for Android phones')
      : alertStatus.permission !== 'granted'
        ? t('Notifications are off')
        : !alertsOn
          ? t('All muted • tap a bell on Today')
          : alertStatus.native
            ? alertStatus.exact
              ? t('On • set for the next 12 months')
              : t('On • may arrive up to an hour late')
            : t('On while this page is open');

  return (
    <div className="stack-lg">
      <PageTitle title={t('Settings')} onBack={() => onViewChange(null)} />

      <section>
        <h2 className="settings-heading">{t('Appearance')}</h2>
        <div className="settings-group">
          <SettingRow icon={<Languages size={16} />} title={t('Language')} detail={t('Also for notifications and widgets')}>
            <LanguageSwitch onChange={lang => onUpdateSettings({ translationLang: lang })} />
          </SettingRow>
          <SettingRow icon={<Palette size={16} />} title={t('Theme')}>
            <div className="segmented">
              <button className={settings.theme === 'light' ? 'active' : ''} aria-pressed={settings.theme === 'light'} onClick={() => onUpdateSettings({ theme: 'light' })}>
                <Sun size={13} /> {t('Light')}
              </button>
              <button className={settings.theme === 'dark' ? 'active' : ''} aria-pressed={settings.theme === 'dark'} onClick={() => onUpdateSettings({ theme: 'dark' })}>
                <Moon size={13} /> {t('Dark')}
              </button>
            </div>
          </SettingRow>
        </div>
      </section>

      <section id="prayer-settings">
        <h2 className="settings-heading">{t('Prayer times')}</h2>
        <div className="settings-group">
          <SettingRow
            icon={<MapPin size={16} />}
            title={t('Location')}
            detail={
              !hasLocation(settings)
                ? t('Not set yet. Tap to choose')
                : settings.locationMode === 'gps'
                ? t('{name} • follows your phone', { name: tr(settings.location.name) })
                : `${tr(settings.location.name)}, ${tr(settings.location.country)}`
            }
            onClick={onOpenLocationModal}
          />
          <SettingRow icon={<Bell size={16} />} title={t('Prayer alerts')} detail={alertSummary}>
            {alertStatus && alertStatus.permission !== 'granted' && alertStatus.permission !== 'unsupported' && (
              <button className="btn btn-primary btn-sm" onClick={onAllowAlerts}>{t('Allow')}</button>
            )}
            {alertStatus?.native && alertStatus.permission === 'granted' && !alertStatus.exact && alertsOn && (
              <button className="btn btn-primary btn-sm" onClick={onAllowExact}>{t('Fix timing')}</button>
            )}
            {alertStatus?.permission === 'granted' && (
              <button className="btn btn-outline btn-sm" onClick={testAlert}>{t('Test')}</button>
            )}
          </SettingRow>
          <SettingRow icon={<Timer size={16} />} title={t('Calculation method')} detail={settings.calcMethod === 'Auto' ? `${t('Now: {method}', { method: t(METHODS[methodFor('Auto', settings.location)]) })}${hasOwnMethod(settings.location) ? '' : `. ${t('Mosques in your country may use another one. Compare with yours.')}`}` : t('Automatic is right for most people')} stacked>
            <select
              className="input-field"
              value={settings.calcMethod}
              onChange={e => onUpdateSettings({ calcMethod: e.target.value as CalcMethodId })}
              aria-label={t('Calculation method')}
            >
              <option value="Auto">{t('Automatic, by country')}</option>
              {CALC_METHODS.map(id => (
                <option key={id} value={id}>{t(METHODS[id])}</option>
              ))}
            </select>
          </SettingRow>
          <SettingRow icon={<Scale size={16} />} title={t('Asr method')} detail={t('Changes the Asr time')}>
            <div className="segmented">
              {(['Hanafi', 'Shafi'] as const).map(m => (
                <button key={m} className={settings.madhab === m ? 'active' : ''} aria-pressed={settings.madhab === m} onClick={() => onUpdateSettings({ madhab: m })}>
                  {m === 'Shafi' ? t("Shafi'i") : t(m)}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
      </section>

      <section>
        <h2 className="settings-heading">{t('Sound and vibration')}</h2>
        <div className="settings-group">
          <SettingRow
            icon={<Bell size={16} />}
            title={t('Notification sound')}
            detail={t(ALERT_SOUNDS.find(s => s.id === settings.alertSound)?.detail ?? 'Notification sound')}
            stacked
          >
            <div className="segmented">
              {ALERT_SOUNDS.map(s => (
                <button
                  key={s.id}
                  className={settings.alertSound === s.id ? 'active' : ''}
                  aria-pressed={settings.alertSound === s.id}
                  onClick={() => {
                    onUpdateSettings({ alertSound: s.id });
                    if (s.id === 'noor') playAlertSound('alert_prayer');
                  }}
                >
                  {t(s.label)}
                </button>
              ))}
            </div>
          </SettingRow>
          <SettingRow icon={<Volume2 size={16} />} title={t('Sounds in the app')} detail={t('Tasbih, tracker and saving')}>
            <OnOff label={t('Sounds in the app')} on={settings.sounds} onChange={sounds => {
              setFeedback({ sounds, vibration: settings.vibration });
              if (sounds) feedback('mark');
              onUpdateSettings({ sounds });
            }} />
          </SettingRow>
          <SettingRow icon={<Vibrate size={16} />} title={t('Vibration')} detail={t('A light touch when you tap a button')}>
            <OnOff label={t('Vibration')} on={settings.vibration} onChange={vibration => {
              setFeedback({ sounds: settings.sounds, vibration });
              onUpdateSettings({ vibration });
            }} />
          </SettingRow>
        </div>
        <p className="settings-note">{t('When your phone is on silent, Noor makes no sound.')}</p>
      </section>

      <section>
        <h2 className="settings-heading">{t('Calendar')}</h2>
        <div className="settings-group">
          <SettingRow
            icon={<Moon size={16} />}
            title={t('Hijri date')}
            detail={`${formatHijriDate(today, hijriOffset, tz)}${settings.hijriOffset === null ? ` • ${t('Auto')}` : ''}`}
            stacked
          >
            <div className="segmented">
              {([null, -1, 0, 1] as Array<number | null>).map(value => (
                <button
                  key={String(value)}
                  className={settings.hijriOffset === value ? 'active' : ''}
                  aria-pressed={settings.hijriOffset === value}
                  onClick={() => onUpdateSettings({ hijriOffset: value })}
                >
                  {value === null ? t('Auto') : digits(value > 0 ? `+${value}` : value === 0 ? '0' : `−${-value}`)}
                </button>
              ))}
            </div>
          </SettingRow>
        </div>
        <p className="settings-note">{t('Auto follows the Bangladesh moon sighting. Use −1 or +1 if your local date differs.')}</p>
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- building blocks */

function SubPage({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <div className="stack-lg">
      <PageTitle title={title} onBack={onBack} />
      {children}
    </div>
  );
}

function OnOff({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {[false, true].map(value => (
        <button key={String(value)} className={on === value ? 'active' : ''} aria-pressed={on === value} onClick={() => on !== value && onChange(value)}>
          {value ? t('On') : t('Off')}
        </button>
      ))}
    </div>
  );
}

function ToolTile({
  icon,
  title,
  subtitle,
  onClick,
  wide
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <button type="button" className={`tool-tile${wide ? ' tool-tile-wide' : ''}`} onClick={onClick}>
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
