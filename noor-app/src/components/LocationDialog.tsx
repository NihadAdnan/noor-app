import { useState, type FormEvent } from 'react';
import { Check, ChevronDown, ExternalLink, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { DIVISIONS } from '../data/districts';
import { PRESET_CITIES } from '../data/islamicData';
import { hasLocation } from '../lib/location';
import { formatDistance, searchPlaces } from '../lib/mosqueApi';
import { digits, isBangla, t, tr } from '../lib/i18n';
import { hasWords } from '../lib/searchText';
import type { AppSettings, CityLocation } from '../types';
import { Modal } from './AskDialog';

interface LocationDialogProps {
  settings: AppSettings;
  isLocating: boolean;
  onUseGps: () => void;
  onSelectCity: (city: CityLocation) => void;
  onClose: () => void;
}

type Search = { at: 'none' } | { at: 'busy' } | { at: 'failed' } | { at: 'done'; places: CityLocation[] };

/** Where the user is now, and every way to change it */
export function LocationDialog({ settings, isLocating, onUseGps, onSelectCity, onClose }: LocationDialogProps) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState<Search>({ at: 'none' });
  const { location } = settings;
  const isSet = hasLocation(settings);
  const following = isSet && settings.locationMode === 'gps';
  const isChosen = (c: CityLocation) => settings.locationMode === 'manual' && location.name === c.name && location.country === c.country;

  const typed = text.trim().toLowerCase();
  const byName = (a: CityLocation, b: CityLocation) => tr(a.name).localeCompare(tr(b.name), isBangla() ? 'bn' : 'en');
  const matches = typed ? PRESET_CITIES.filter(c => hasWords(`${c.name} ${tr(c.name)}`, typed)).sort(byName) : [];
  const groups = [
    ...Object.entries(DIVISIONS).map(([name, districts]) => ({
      id: name,
      title: t('{name} division', { name: tr(name) }),
      cities: PRESET_CITIES.filter(c => c.country === 'Bangladesh' && districts.includes(c.name)).sort(byName)
    })),
    { id: 'other', title: t('Other countries'), cities: PRESET_CITIES.filter(c => c.country !== 'Bangladesh').sort(byName) }
  ];

  const find = async (e: FormEvent) => {
    e.preventDefault();
    if (typed.length < 2) return;
    setSearch({ at: 'busy' });
    try {
      setSearch({ at: 'done', places: await searchPlaces(text.trim()) });
    } catch {
      setSearch({ at: 'failed' });
    }
  };
  const row = (c: CityLocation, country: boolean) => (
    <button type="button" key={`${c.name} ${c.lat}`} className={isChosen(c) ? 'is-chosen' : ''} aria-pressed={isChosen(c)} onClick={() => onSelectCity(c)}>
      <span>
        {tr(c.name)}
        {country && <small>{tr(c.country)}</small>}
      </span>
      {isChosen(c) && <Check size={17} aria-hidden="true" />}
    </button>
  );

  return (
    <Modal labelledBy="location-dialog-title" onClose={onClose}>
      <div className="modal-body">
        <div className="row-between">
          <h2 id="location-dialog-title" className="sub-title">{t('Your location')}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Close')}>
            <X size={20} />
          </button>
        </div>
        {isSet && (
          <div className="loc-now">
            <MapPin size={20} aria-hidden="true" />
            <div>
              <strong>{tr(location.name)}</strong>
              <p>
                {!following
                  ? location.isSpot ? t('Chosen by you') : t('Chosen by you, right for the whole district')
                  : location.accuracy
                    ? t('From your phone, right to about {distance}', { distance: formatDistance(location.accuracy / 1000) })
                    : t('From your phone')}
              </p>
              {(following || location.isSpot) && (
                <a href={`https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`} target="_blank" rel="noopener noreferrer">
                  {t('Check it on the map')} <ExternalLink size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}
        <button type="button" className={`btn ${following ? 'btn-soft' : 'btn-primary'}`} onClick={onUseGps} disabled={isLocating}>
          <LocateFixed size={17} /> {isLocating ? t('Finding your location…') : following ? t('Update my location') : t('Use my location')}
        </button>
        <form className="loc-search" onSubmit={e => void find(e)}>
          <label htmlFor="loc-text">{t('Or choose by hand')}</label>
          <div>
            <input
              id="loc-text"
              className="input-field"
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              placeholder={t('District, area or village')}
              value={text}
              onChange={e => {
                setText(e.target.value);
                setSearch({ at: 'none' });
              }}
            />
            <button type="submit" className="btn btn-primary" disabled={typed.length < 2 || search.at === 'busy'} aria-label={t('Search')}><Search size={18} /></button>
          </div>
        </form>
        <div role="status">
          {search.at === 'busy' && <p className="loc-note">{t('Searching…')}</p>}
          {search.at === 'failed' && <p className="loc-note">{t('The search needs internet. Connect and try again.')}</p>}
          {search.at === 'done' && search.places.length === 0 && <p className="loc-note">{t('Not found on the map. Try a larger place near you, or your district.')}</p>}
          {search.at === 'none' && typed.length > 1 && matches.length === 0 && <p className="loc-note">{t('Tap the search button to find it on the map.')}</p>}
        </div>
        {search.at === 'done' && search.places.length > 0 && (
          <section aria-label={t('Found on the map')}>
            <h3 className="settings-heading">{t('Found on the map')}</h3>
            <div className="city-list is-wide">{search.places.map(c => row(c, false))}</div>
          </section>
        )}
        {typed ? matches.length > 0 && <div className="city-list">{matches.map(c => row(c, c.country !== 'Bangladesh'))}</div> : (
          <div className="loc-groups">
            {groups.map(g => (
              <details key={g.id} open={g.cities.some(isChosen)} name="loc-division">
                <summary>
                  {g.title} <small>{digits(g.cities.length)}</small> <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <div className="city-list">{g.cities.map(c => row(c, g.id === 'other'))}</div>
              </details>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
