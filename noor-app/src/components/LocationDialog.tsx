import { useLayoutEffect, useRef } from 'react';
import { Check, LocateFixed, X } from 'lucide-react';
import { PRESET_CITIES } from '../data/islamicData';
import { hasLocation } from '../lib/location';
import { t, tr } from '../lib/i18n';
import type { AppSettings, CityLocation } from '../types';

interface LocationDialogProps {
  settings: AppSettings;
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  /** The last try from this dialog did not work */
  failed: boolean;
  onUseGps: () => void;
  onSelectCity: (city: CityLocation) => void;
  onClose: () => void;
}

/** A real <dialog>: the page behind it cannot be reached, and the focus returns to where it was. */
export function LocationDialog({ settings, gpsStatus, failed, onUseGps, onSelectCity, onClose }: LocationDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const following = hasLocation(settings) && settings.locationMode === 'gps';
  const locating = gpsStatus === 'locating';
  const isChosen = (c: CityLocation) => settings.locationMode === 'manual' && settings.location.name === c.name && settings.location.country === c.country;
  const groups = [
    { title: tr('Bangladesh'), cities: PRESET_CITIES.filter(c => c.country === 'Bangladesh'), country: false },
    { title: t('Other countries'), cities: PRESET_CITIES.filter(c => c.country !== 'Bangladesh'), country: true }
  ];

  return (
    <dialog
      ref={ref}
      className="modal-card"
      aria-labelledby="location-dialog-title"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-body">
        <div className="row-between">
          <h2 id="location-dialog-title" className="sub-title">{t('Your location')}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Close')}>
            <X size={20} />
          </button>
        </div>
        <button type="button" className={`btn ${following ? 'btn-soft' : 'btn-primary'}`} onClick={onUseGps} disabled={locating}>
          <LocateFixed size={17} /> {locating ? t('Finding your location…') : following ? t('Update my location') : t('Use my location')}
        </button>
        {failed && !locating && (
          <p className="modal-problem" role="alert">{t('Noor could not get your location. Choose a city below, or allow location for Noor in your phone settings.')}</p>
        )}
        {groups.map(g => (
          <section key={g.title} aria-label={g.title}>
            <h3 className="settings-heading">{g.title}</h3>
            <div className="city-list">
              {g.cities.map(c => (
                <button type="button" key={c.name} className={isChosen(c) ? 'is-chosen' : ''} aria-pressed={isChosen(c)} onClick={() => onSelectCity(c)}>
                  <span>
                    {tr(c.name)}
                    {g.country && <small>{tr(c.country)}</small>}
                  </span>
                  {isChosen(c) && <Check size={17} aria-hidden="true" />}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </dialog>
  );
}
