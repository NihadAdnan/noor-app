import { Bell, BellOff, BookOpen, Compass, Coins, HeartHandshake, MapPin, Sparkles } from 'lucide-react';
import { DAILY_HADITHS, DAILY_VERSES } from '../data/islamicData';
import { formatCountdown, formatGregorianDate, formatHijriDate } from '../lib/prayerUtils';
import type { AppSettings, PrayerItem, TabId } from '../types';

interface TodayScreenProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  nextPrayer: PrayerItem;
  countdownSeconds: number;
  onToggleAlert: (prayerId: string) => void;
  onNavigate: (tab: TabId, sub?: string) => void;
  onOpenLocationModal: () => void;
}

export function TodayScreen({
  settings,
  prayers,
  nextPrayer,
  countdownSeconds,
  onToggleAlert,
  onNavigate,
  onOpenLocationModal
}: TodayScreenProps) {
  const now = new Date();
  const dayIndex = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
  const dailyVerse = DAILY_VERSES[dayIndex % DAILY_VERSES.length];
  const dailyHadith = DAILY_HADITHS[dayIndex % DAILY_HADITHS.length];

  return (
    <div className="stack-lg">
      {/* Page Header */}
      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <div className="text-xs muted fw-600" style={{ marginBottom: 2 }}>As-salamu alaykum</div>
          <h1 className="page-title">{formatHijriDate(now)}</h1>
          <p className="page-subtitle">{formatGregorianDate(now)}</p>
        </div>
        <button className="pill" onClick={onOpenLocationModal} aria-label="Change location">
          <MapPin size={14} />
          <span>{settings.location.name}, {settings.location.country === 'Bangladesh' ? 'BD' : settings.location.country}</span>
        </button>
      </div>

      {/* Hero Next Prayer Card */}
      <div className="hero-card">
        <div className="hero-content row-between" style={{ flexWrap: 'wrap', gap: 16 }}>
          <div>
            <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.82 }}>
              Next Prayer • {settings.calcMethod} • {settings.madhab}
            </div>
            <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 4, lineHeight: 1.15 }}>
              {nextPrayer.name}
            </div>
            <div style={{ fontSize: 14, opacity: 0.9, marginTop: 4 }}>
              Starts at <strong>{nextPrayer.formatted}</strong>
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="font-arabic" style={{ fontSize: 28, opacity: 0.92, lineHeight: 1.3 }}>
              {nextPrayer.arabic}
            </div>
            <div
              className="tabular-nums"
              style={{
                marginTop: 8,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                background: 'rgba(255,255,255,0.16)',
                border: '1px solid rgba(255,255,255,0.24)'
              }}
            >
              −{formatCountdown(countdownSeconds)}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="quick-actions">
        <button className="quick-action-btn" onClick={() => onNavigate('qibla')}>
          <span className="quick-action-icon">
            <Compass size={19} />
          </span>
          <span>Qibla</span>
        </button>
        <button className="quick-action-btn" onClick={() => onNavigate('dhikr', 'tasbih')}>
          <span className="quick-action-icon">
            <Sparkles size={19} />
          </span>
          <span>Tasbih</span>
        </button>
        <button className="quick-action-btn" onClick={() => onNavigate('dhikr', 'duas')}>
          <span className="quick-action-icon">
            <HeartHandshake size={19} />
          </span>
          <span>Duas</span>
        </button>
        <button className="quick-action-btn" onClick={() => onNavigate('more', 'zakat')}>
          <span className="quick-action-icon" style={{ background: 'var(--gold-soft)', color: 'var(--gold)' }}>
            <Coins size={19} />
          </span>
          <span>Zakat</span>
        </button>
      </div>

      {/* Timetable + Daily Inspiration Grid */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Today's Prayer Schedule */}
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="row-between" style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
            <span className="fw-700" style={{ fontSize: 14 }}>Today's Prayer Times</span>
            <span className="text-xs muted">{settings.madhab} Asr</span>
          </div>
          <div>
            {prayers.map((p, idx) => {
              const isNext = p.status === 'next';
              const alertOn = settings.prayerAlerts[p.id] ?? false;
              return (
                <div
                  key={p.id}
                  className="row-between"
                  style={{
                    padding: '12px 18px',
                    background: isNext ? 'var(--primary-soft)' : 'transparent',
                    borderTop: idx > 0 ? '1px solid var(--border-subtle)' : 'none'
                  }}
                >
                  <div className="row" style={{ gap: 10 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: isNext ? 'var(--primary)' : p.status === 'done' ? 'var(--gold)' : 'var(--border)'
                      }}
                    />
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: isNext ? 700 : 500,
                        color: isNext ? 'var(--primary)' : 'var(--text)'
                      }}
                    >
                      {p.name}
                    </span>
                    <span className="font-arabic muted" style={{ fontSize: 16, lineHeight: 1.2 }}>
                      {p.arabic}
                    </span>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="tabular-nums" style={{ fontSize: 14, fontWeight: isNext ? 700 : 500 }}>
                      {p.formatted}
                    </span>
                    <button
                      className="btn-icon"
                      onClick={() => onToggleAlert(p.id)}
                      aria-label={`Toggle ${p.name} reminder`}
                      style={{
                        width: 30,
                        height: 30,
                        color: alertOn ? 'var(--primary)' : 'var(--text-faint)'
                      }}
                    >
                      {alertOn ? <Bell size={15} /> : <BellOff size={15} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Daily Verse & Hadith */}
        <div className="stack-md">
          <section className="card" style={{ padding: 18 }}>
            <div className="row-between" style={{ marginBottom: 10 }}>
              <span className="text-xs fw-700" style={{ color: 'var(--gold)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Verse of the Day
              </span>
              <span className="text-xs muted">{dailyVerse.reference}</span>
            </div>
            <p className="ayah-arabic" style={{ fontSize: 22, margin: '6px 0 12px' }}>
              {dailyVerse.arabic}
            </p>
            {(settings.translationLang === 'en' || settings.translationLang === 'both') && (
              <p className="text-sm muted" style={{ margin: 0, lineHeight: 1.6 }}>
                “{dailyVerse.english}”
              </p>
            )}
            {(settings.translationLang === 'bn' || settings.translationLang === 'both') && (
              <p className="text-sm muted" style={{ margin: settings.translationLang === 'both' ? '8px 0 0' : 0, lineHeight: 1.6 }}>
                “{dailyVerse.bangla}”
              </p>
            )}
            <div style={{ marginTop: 12 }}>
              <button className="btn btn-soft" onClick={() => onNavigate('quran')} style={{ padding: '7px 12px', fontSize: 12 }}>
                <BookOpen size={14} /> Open Al-Quran
              </button>
            </div>
          </section>

          <section className="card" style={{ padding: 18 }}>
            <div className="row-between" style={{ marginBottom: 8 }}>
              <span className="text-xs fw-700" style={{ color: 'var(--primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Hadith of the Day
              </span>
              <span className="text-xs muted">{dailyHadith.source}</span>
            </div>
            <p className="text-sm" style={{ margin: 0, lineHeight: 1.65 }}>
              “{dailyHadith.text}”
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
