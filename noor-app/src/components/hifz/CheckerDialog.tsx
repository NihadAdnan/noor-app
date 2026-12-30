import { AudioLines, Check, Download, RotateCw, Trash2 } from 'lucide-react';
import { ask } from '../../lib/ask';
import { t } from '../../lib/i18n';
import { CHECKER_MB, getChecker, removeChecker, useChecker } from '../../lib/reciteCheck';
import { Modal } from '../AskDialog';

/** Everything about the download of the recitation checker: the question, how far it is, and removing it */
export function CheckerDialog({ onClose }: { onClose: () => void }) {
  const checker = useChecker();
  const percent = checker.state === 'loading' ? Math.floor(checker.part * 100) : 0;
  const remove = async () => {
    const said = await ask({ icon: 'remove', title: t('Remove the checker?'), text: t('It frees {mb} MB. You can download it again at any time.', { mb: CHECKER_MB }), yes: t('Remove'), no: t('Keep it'), danger: true });
    if (said !== 'yes') return;
    await removeChecker();
    onClose();
  };
  return (
    <Modal labelledBy="checker-title" className="ask" onClose={onClose}>
      <div className="ask-body">
        <span className="ask-icon" aria-hidden="true">{checker.state === 'ready' ? <Check size={26} /> : <AudioLines size={26} />}</span>
        <h2 id="checker-title">{checker.state === 'ready' ? t('The checker is on your phone') : checker.state === 'loading' ? t('Downloading the checker') : t('Recitation checker')}</h2>
        {checker.state === 'loading' ? (
          <>
            <p>{t('You can go on using Noor. If it stops, it continues from the same place.')}</p>
            <div className="ask-bar" role="progressbar" aria-label={t('Downloading the checker')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ width: `${percent}%` }} /></div>
            <p className="tabular-nums">{t('{done} of {total} MB', { done: Math.round(checker.part * CHECKER_MB), total: CHECKER_MB })}</p>
          </>
        ) : (
          <p role={checker.state === 'failed' ? 'alert' : undefined}>
            {checker.state === 'failed'
              ? checker.why === 'space'
                ? t('There is not enough free space. Free about {mb} MB, then try again.', { mb: CHECKER_MB * 2 })
                : t('The download stopped. Check your internet; it goes on from the same place.')
              : checker.state === 'ready'
                ? t('Record yourself in a lesson, and Noor shows what was different.')
                : t('Recite, and Noor shows every word, letter and vowel that was different.')}
          </p>
        )}
        {(checker.state === 'none' || checker.state === 'ready') && (
          <ul>
            {checker.state === 'none' && <li>{t('Downloaded once: {mb} MB. Wi-Fi is best.', { mb: CHECKER_MB })}</li>}
            <li>{t('It works on this phone, also without internet. Your recording is never sent.')}</li>
          </ul>
        )}
        <div className="ask-actions">
          {checker.state === 'none' && <button type="button" className="btn btn-primary" onClick={() => void getChecker()}><Download size={18} aria-hidden="true" /> {t('Download')}</button>}
          {checker.state === 'failed' && <button type="button" className="btn btn-primary" onClick={() => void getChecker()}><RotateCw size={18} aria-hidden="true" /> {t('Try again')}</button>}
          {checker.state === 'ready' && <button type="button" className="btn btn-outline" onClick={() => void remove()}><Trash2 size={18} aria-hidden="true" /> {t('Remove')}</button>}
          <button type="button" className={`btn ${checker.state === 'loading' ? 'btn-soft' : 'ask-no'}`} onClick={onClose}>
            {checker.state === 'loading' ? t('Go on in the background') : checker.state === 'ready' ? t('Close') : t('Not now')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
