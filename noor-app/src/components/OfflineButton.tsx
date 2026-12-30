import { Check, Download, RotateCw, Trash2 } from 'lucide-react';
import { ask } from '../lib/ask';
import { digits, t } from '../lib/i18n';
import { removeOffline, saveOffline, useSaveState } from '../lib/library';

async function removeAfterAsking(name: string, files: string[], isAudio = false) {
  const said = await ask({ icon: 'remove', title: t('Remove the download?'), text: isAudio ? t('You can still listen with internet.') : t('You can still read it online.'), yes: t('Remove'), no: t('Keep it'), danger: true });
  if (said === 'yes') await removeOffline(name, files);
}

interface OfflineButtonProps {
  /** The name of the download, see lib/library.ts */
  name: string;
  files: string[];
  /** What is downloaded */
  title: string;
  size: string;
  /** A recitation, not a text */
  isAudio?: boolean;
}

/** Keeps a book, or the tafsir of a surah, on the phone for reading without internet */
export function OfflineButton({ name, files, title, size, isAudio }: OfflineButtonProps) {
  const now = useSaveState(name);
  const percent = now.state === 'saving' ? Math.round((now.done / now.total) * 100) : 0;
  return (
    <div className="offline-row">
      <div className="offline-text" role="status">
        <p className="fw-600">{title}</p>
        <p>
          {now.state === 'saved'
            ? (isAudio ? t('On this phone. Plays without internet.') : t('On this phone. Opens without internet.'))
            : now.state === 'saving'
              ? t('Downloading… {percent}%', { percent: digits(percent) })
              : now.state === 'failed'
                ? t('The download stopped. Check your internet or free space.')
                : isAudio ? t('Listen without internet • {size}', { size }) : t('Read it without internet • {size}', { size })}
        </p>
      </div>
      {now.state === 'saved' ? (
        <>
          <Check size={18} className="offline-done" aria-hidden="true" />
          <button
            type="button"
            className="btn-icon"
            aria-label={t('Remove the download')}
            onClick={() => void removeAfterAsking(name, files, isAudio)}
          >
            <Trash2 size={18} />
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-soft" disabled={now.state === 'saving'} onClick={() => void saveOffline(name, files)}>
          {now.state === 'failed' ? <RotateCw size={16} /> : <Download size={16} />}
          {now.state === 'failed' ? t('Try again') : t('Download')}
        </button>
      )}
      {now.state === 'saving' && <span className="offline-bar" style={{ width: `${percent}%` }} />}
    </div>
  );
}

/** The same as a single button, for places with little room */
export function SaveButton({ name, files, label }: { name: string; files: string[]; label: string }) {
  const now = useSaveState(name);
  if (now.state === 'saved') {
    return (
      <button type="button" className="btn btn-outline" onClick={() => void removeAfterAsking(name, files)}>
        <Check size={16} className="offline-done" /> {t('Saved offline')}
      </button>
    );
  }
  return (
    <button type="button" className="btn btn-outline" disabled={now.state === 'saving'} onClick={() => void saveOffline(name, files)}>
      {now.state === 'failed' ? <RotateCw size={16} /> : <Download size={16} />}
      {now.state === 'saving' ? t('Saving…') : now.state === 'failed' ? t('Not saved. Try again') : label}
    </button>
  );
}
