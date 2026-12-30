import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { AlarmClock, BellRing, CircleHelp, Download, MapPin, Mic, Trash2 } from 'lucide-react';
import { answer, useQuestion, type AskIcon, type Answer } from '../lib/ask';

const ICONS: Record<AskIcon, typeof MapPin> = {
  location: MapPin,
  reminders: BellRing,
  clock: AlarmClock,
  microphone: Mic,
  download: Download,
  remove: Trash2,
  question: CircleHelp
};

/** A real <dialog>: the page behind it cannot be reached, and the focus returns to where it was. */
export function Modal({ labelledBy, className = '', onClose, children }: { labelledBy: string; className?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal-card ${className}`}
      aria-labelledby={labelledBy}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      {children}
    </dialog>
  );
}

/** The one place where questions appear, see lib/ask.ts */
export function AskHost() {
  const asked = useQuestion();
  if (!asked) return null;
  const { id, question: q } = asked;
  const Icon = ICONS[q.icon];
  const say = (value: Answer) => () => answer(id, value);
  return (
    <Modal key={id} labelledBy="ask-title" className="ask" onClose={say('no')}>
      <div className="ask-body">
        <span className={`ask-icon${q.danger ? ' is-danger' : ''}`} aria-hidden="true"><Icon size={26} /></span>
        <h2 id="ask-title">{q.title}</h2>
        <p>{q.text}</p>
        {q.points && <ul>{q.points.map(p => <li key={p}>{p}</li>)}</ul>}
        <div className="ask-actions">
          <button type="button" className={`btn ${q.danger ? 'btn-danger' : 'btn-primary'}`} onClick={say('yes')}>{q.yes}</button>
          {q.other && <button type="button" className="btn btn-soft" onClick={say('other')}>{q.other}</button>}
          <button type="button" className="btn ask-no" onClick={say('no')}>{q.no}</button>
        </div>
      </div>
    </Modal>
  );
}
