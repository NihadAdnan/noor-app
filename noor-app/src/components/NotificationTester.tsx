import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Capacitor } from '@capacitor/core';
import { Bell, ChevronDown, ChevronUp, Moon, X } from 'lucide-react';
import { playAlertSound } from '../lib/feedback';
import { requestAlertPermission, sampleAlert, showAlert, type NativeAlert } from '../lib/prayerAlerts';
import type { AlertId, AppSettings } from '../types';

/*
 * TEST ONLY, remove before the public release (see TodayScreen.tsx).
 * In the Android app the button sends the real notification. A browser can't show those pictures
 * reliably, so there it draws the same notification on the page, like AlertNotification.java does.
 */

const IMAGES = import.meta.glob<string>('../../android/app/src/main/res/drawable-nodpi/alert_*.webp', {
  query: '?url',
  import: 'default',
  eager: true
});
const imageUrl = (name: string) => IMAGES[`../../android/app/src/main/res/drawable-nodpi/${name}.webp`];

const TIMES: Array<[AlertId, string]> = [
  ['fajr', 'Fajr'],
  ['sunrise', 'Sunrise (forbidden)'],
  ['zawal', 'Zawal (forbidden)'],
  ['dhuhr', 'Dhuhr'],
  ['asr', 'Asr'],
  ['sunset', 'Sunset (forbidden)'],
  ['maghrib', 'Maghrib'],
  ['isha', 'Isha'],
  ['tahajjud', 'Tahajjud']
];

/** The picture with the text on it: same sizes and positions as AlertNotification.java. */
async function drawPicture(alert: NativeAlert): Promise<string> {
  const scene = new Image();
  scene.src = imageUrl(alert.image);
  await scene.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(scene, 0, 0);
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 6;
  ctx.textBaseline = 'middle';

  let size = 47;
  let lines: string[];
  let lineHeight: number;
  do {
    size -= 1;
    ctx.font = `500 ${size}px Roboto, "Segoe UI", "Nirmala UI", sans-serif`;
    lineHeight = size * 1.32;
    lines = [''];
    for (const word of alert.quote.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (ctx.measureText(longer).width <= 548) lines[lines.length - 1] = longer;
      else lines.push(word);
    }
  } while (lines.length * lineHeight > 364 && size > 22);

  const top = (512 - lines.length * lineHeight - 56) / 2;
  ctx.fillStyle = '#fff';
  lines.forEach((line, i) => ctx.fillText(line, 48, top + (i + 0.5) * lineHeight));
  ctx.fillStyle = '#F1D592';
  ctx.font = '700 27px Roboto, "Segoe UI", sans-serif';
  ctx.fillText(alert.ref, 48, top + lines.length * lineHeight + 40);
  return canvas.toDataURL('image/webp');
}

const card: CSSProperties = {
  position: 'fixed', zIndex: 80, top: 'calc(12px + env(safe-area-inset-top, 0px))', left: '50%', transform: 'translateX(-50%)',
  width: 'min(400px, calc(100vw - 24px))', maxHeight: 'calc(100vh - 24px)', overflow: 'auto', padding: 14, borderRadius: 24,
  background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', boxShadow: '0 16px 48px rgba(0,0,0,0.35)'
};
const oneLine: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

function Preview({ alert, picture, onClose }: { alert: NativeAlert; picture: string; onClose: () => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div style={card} role="dialog" aria-label="Notification preview">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#414E9E', color: '#fff', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <Moon size={15} fill="currentColor" />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          {open ? (
            <span className="text-xs muted">Noor • now</span>
          ) : (
            <>
              <div className="fw-600" style={{ fontSize: 'calc(14px * var(--type))', ...oneLine }}>{alert.title} <span className="text-xs muted">• now</span></div>
              <div className="text-sm muted" style={oneLine}>{alert.text}</div>
            </>
          )}
        </div>
        {!open && <img src={imageUrl(alert.image)} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover', objectPosition: '92% 50%', flexShrink: 0 }} />}
        <button className="btn-icon" onClick={() => setOpen(v => !v)} aria-label={open ? 'Collapse' : 'Expand'} style={{ background: 'var(--bg-subtle)', width: 28, height: 28, borderRadius: '50%', flexShrink: 0 }}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
        <button className="btn-icon" onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, flexShrink: 0 }}>
          <X size={16} />
        </button>
      </div>
      {open && (
        <div style={{ padding: '6px 0 0 38px' }}>
          <div className="fw-600" style={{ fontSize: 'calc(15px * var(--type))' }}>{alert.title}</div>
          <div className="text-sm muted" style={{ margin: '2px 0 10px' }}>{alert.summary}</div>
          <img src={picture} alt={`${alert.quote} (${alert.ref})`} style={{ width: '100%', display: 'block', borderRadius: 10 }} />
        </div>
      )}
    </div>,
    document.body
  );
}

export default function NotificationTester({ settings }: { settings: AppSettings }) {
  const [time, setTime] = useState<AlertId | 'random'>('random');
  const [note, setNote] = useState('Not in the public app');
  const [shown, setShown] = useState<{ alert: NativeAlert; picture: string } | null>(null);

  const test = async () => {
    const id = time === 'random' ? TIMES[Math.floor(Math.random() * TIMES.length)][0] : time;
    const alert = sampleAlert(settings, id);
    if (!Capacitor.isNativePlatform()) {
      setShown({ alert, picture: await drawPicture(alert) });
      // The browser can't use the phone's own sound, so it only plays Noor's
      if (alert.channelId.endsWith('-noor')) playAlertSound(`alert_${alert.channelId.slice(0, -5)}` as 'alert_prayer');
      return;
    }
    if ((await requestAlertPermission()) !== 'granted') {
      setNote('Notifications are blocked for Noor. Allow them in your phone settings.');
      return;
    }
    await showAlert(alert, settings.alertSound, 3);
    setNote('Coming in 3 seconds. Swipe it down to open it.');
  };

  return (
    <section className="card" style={{ padding: '12px 16px', borderStyle: 'dashed', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
      <div style={{ flex: '1 1 150px' }}>
        <div className="fw-700" style={{ fontSize: 'calc(14px * var(--type))' }}>Test notifications</div>
        <div className="text-xs muted" role="status">{note}</div>
      </div>
      <select className="btn btn-outline" value={time} onChange={e => setTime(e.target.value as AlertId | 'random')} aria-label="Which notification">
        <option value="random">Random</option>
        {TIMES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
      <button className="btn btn-primary" onClick={() => void test()}>
        <Bell size={14} /> Show
      </button>
      {shown && <Preview key={shown.picture} {...shown} onClose={() => setShown(null)} />}
    </section>
  );
}
