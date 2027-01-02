import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { t } from '../lib/i18n';

interface AutoFootProps {
  isOn: boolean;
  /** How far this ayah is, 0–1 */
  progress: number;
  /** What happens now, in a few words */
  status: string;
  disabled: boolean;
  onToggle: () => void;
  onBefore?: () => void;
  onAfter?: () => void;
}

/** The foot of the sheets that go on by themselves, ayah after ayah: one big button to pause, and the ayah before and after */
export function AutoFoot({ isOn, progress, status, disabled, onToggle, onBefore, onAfter }: AutoFootProps) {
  return (
    <footer className="auto-foot">
      <i className="auto-bar" aria-hidden="true"><b style={{ transform: `scaleX(${Math.min(1, Math.max(0, progress))})` }} /></i>
      <p>{status}</p>
      <div>
        <button type="button" className="btn-icon" disabled={!onBefore} onClick={onBefore} aria-label={t('Previous ayah')}><SkipBack size={21} /></button>
        <button type="button" className="auto-play" disabled={disabled} onClick={onToggle} aria-label={isOn ? t('Pause') : t('Go on')}>
          {isOn ? <Pause size={24} fill="currentColor" strokeWidth={0} /> : <Play size={24} fill="currentColor" strokeWidth={0} />}
        </button>
        <button type="button" className="btn-icon" disabled={!onAfter} onClick={onAfter} aria-label={t('Next ayah')}><SkipForward size={21} /></button>
      </div>
    </footer>
  );
}
