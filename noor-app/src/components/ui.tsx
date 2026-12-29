import type { ReactNode } from 'react';
import { ArrowLeft, ChevronDown, Minus, Plus, Search, Type, X } from 'lucide-react';
import { digits, t } from '../lib/i18n';
import type { AppSettings, TranslationLang } from '../types';

/* Controls that look and work the same on every page. */

export function BackButton({ onClick, label }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="btn btn-outline btn-back" onClick={onClick} aria-label={label ?? t('Go back')}>
      <ArrowLeft size={19} />
    </button>
  );
}

/** The top of every page but Today: its name, one line about it, and a way back if it was opened from another page */
export function PageTitle({ title, sub, onBack, action, level = 1 }: { title: string; sub?: ReactNode; onBack?: () => void; action?: ReactNode; level?: 1 | 2 }) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <div className="page-top">
      {onBack && <BackButton onClick={onBack} />}
      <div className="page-top-text">
        <Heading className={level === 1 ? 'page-title' : 'sub-title'}>{title}</Heading>
        {sub && <div className="page-subtitle">{sub}</div>}
      </div>
      {action}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return (
    <div className="search-field">
      <Search size={18} aria-hidden="true" />
      <input
        className="input-field"
        type="text"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        aria-label={label}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') onChange('');
        }}
      />
      {value && (
        <button
          type="button"
          className="btn-icon"
          aria-label={t('Clear the search')}
          onClick={e => {
            onChange('');
            e.currentTarget.parentElement?.querySelector('input')?.focus();
          }}
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
}

/** Nothing to show: says why, and offers the next step */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="card empty">
      <p>{children}</p>
      {action}
    </div>
  );
}

/** The shape of a list that is still loading */
export function Skeleton({ rows = 4, height = 76, className = 'stack-sm' }: { rows?: number; height?: number; className?: string }) {
  return (
    <div className={className} role="status" aria-label={t('Loading')}>
      {Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" style={{ height }} />)}
    </div>
  );
}

interface ReadingOptionsProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  /** Duas also have the pronunciation */
  pronunciation?: boolean;
  /** Options of this page only */
  children?: ReactNode;
}

const langName = (lang: TranslationLang) => (lang === 'en' ? t('English') : lang === 'bn' ? 'বাংলা' : t('Both'));

/** Translation and text size, the same in the Quran, hadiths and duas. Folded, so the text itself comes first. */
export function ReadingOptions({ settings, onUpdateSettings, pronunciation, children }: ReadingOptionsProps) {
  const size = settings.arabicFontSize;
  return (
    <details className="card read-options">
      <summary>
        <Type size={18} aria-hidden="true" />
        <span className="fw-600">{t('Reading options')}</span>
        <span className="read-options-now">{langName(settings.translationLang)}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="read-options-body">
        <div className="option" role="group" aria-label={t('Translation')}>
          <span>{t('Translation')}</span>
          <div className="segmented">
            {(['en', 'bn', 'both'] as TranslationLang[]).map(lang => (
              <button
                type="button"
                key={lang}
                className={settings.translationLang === lang ? 'active' : ''}
                aria-pressed={settings.translationLang === lang}
                onClick={() => onUpdateSettings({ translationLang: lang })}
              >
                {langName(lang)}
              </button>
            ))}
          </div>
        </div>
        <div className="option" role="group" aria-label={t('Arabic text size')}>
          <span>{t('Arabic text size')}</span>
          <div className="stepper">
            <button type="button" className="btn btn-outline" disabled={size <= 20} onClick={() => onUpdateSettings({ arabicFontSize: Math.max(20, size - 2) })} aria-label={t('Decrease Arabic font size')}>
              <Minus size={17} />
            </button>
            <output className="tabular-nums fw-600">{digits(size)}</output>
            <button type="button" className="btn btn-outline" disabled={size >= 40} onClick={() => onUpdateSettings({ arabicFontSize: Math.min(40, size + 2) })} aria-label={t('Increase Arabic font size')}>
              <Plus size={17} />
            </button>
          </div>
        </div>
        {pronunciation && (
          <div className="option">
            <span>{t('Pronunciation')}</span>
            <button type="button" role="switch" className="switch" aria-checked={settings.showTransliteration} aria-label={t('Pronunciation')} onClick={() => onUpdateSettings({ showTransliteration: !settings.showTransliteration })}>
              <span />
            </button>
          </div>
        )}
        {children}
      </div>
    </details>
  );
}
