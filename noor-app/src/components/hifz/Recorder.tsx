import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { ask } from '../../lib/ask';
import { hasPhoneSettings, openPhoneSettings } from '../../lib/gps';
import { t } from '../../lib/i18n';
import { silence } from '../../lib/voice';

const canRecord = () => !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;
const BARS = 24;
/** Set once the microphone worked: from then on Noor need not explain it */
const MIC_OK_KEY = 'noor_mic_ok_v1';

/** Says why, before the phone asks */
async function mayAsk(): Promise<boolean> {
  if (localStorage.getItem(MIC_OK_KEY)) return true;
  const said = await ask({
    icon: 'microphone',
    title: t('Record your recitation'),
    text: t('Noor needs the microphone to hear you. Your phone will ask you too.'),
    points: [t('It listens only while you record.'), t('The recording stays on this phone and is gone when you leave the lesson.')],
    yes: t('Use the microphone'),
    no: t('Not now')
  });
  return said === 'yes';
}

/** Returns whether to try once more */
async function explainRefusal(isBlocked: boolean): Promise<boolean> {
  const inPhone = hasPhoneSettings();
  const said = await ask({
    icon: 'microphone',
    title: isBlocked ? t('The microphone is not allowed') : t('The microphone did not start'),
    text: !isBlocked
      ? t('Another app may be using it. Close that one, then try again.')
      : inPhone
        ? t('Open the settings of Noor, tap Permissions, then Microphone, and allow it.')
        : t('Your browser blocks the microphone for this page. Allow it with the icon beside the address, then try again.'),
    yes: isBlocked && inPhone ? t('Open settings') : t('Try again'),
    no: t('Not now')
  });
  if (said !== 'yes') return false;
  if (!isBlocked || !inPhone) return true;
  await openPhoneSettings('app').catch(() => undefined);
  return false;
}

/** Records the user's own recitation. It is only kept in memory until the lesson closes, and never sent. */
export function Recorder({ onStart, onRecording, onDone }: { onStart: () => void; onRecording: () => void; onDone: (url: string, file: Blob) => void }) {
  const [state, setState] = useState<'ready' | 'recording'>('ready');
  const recorder = useRef<MediaRecorder | null>(null);
  const wave = useRef<HTMLSpanElement>(null);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current?.state === 'recording') recorder.current.stop();
    };
  }, []);

  const start = async () => {
    // The microphone must not hear the recitation of the app
    silence();
    onStart();
    if (!(await mayAsk())) return;
    let stream: MediaStream | undefined;
    while (!stream) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        try { localStorage.setItem(MIC_OK_KEY, '1'); } catch { /* ignore */ }
      } catch (e) {
        if (gone.current || !(await explainRefusal((e as Error).name === 'NotAllowedError'))) return;
      }
    }
    const mic = stream;
    if (gone.current) return mic.getTracks().forEach(track => track.stop());
    const parts: Blob[] = [];
    const rec = new MediaRecorder(mic);
    recorder.current = rec;
    const context = new AudioContext();
    const meter = context.createAnalyser();
    context.createMediaStreamSource(mic).connect(meter);
    const data = new Uint8Array(meter.fftSize);
    const levels = Array<number>(BARS).fill(0);
    const timer = window.setInterval(() => {
      meter.getByteTimeDomainData(data);
      levels.shift();
      levels.push(data.reduce((most, x) => Math.max(most, Math.abs(x - 128)), 0));
      [...(wave.current?.children ?? [])].forEach((bar, i) => ((bar as HTMLElement).style.height = `${4 + Math.min(24, levels[i] * 0.6)}px`));
    }, 70);
    rec.ondataavailable = e => parts.push(e.data);
    rec.onstop = () => {
      clearInterval(timer);
      mic.getTracks().forEach(track => track.stop());
      void context.close();
      if (gone.current) return;
      const file = new Blob(parts, { type: rec.mimeType });
      onDone(URL.createObjectURL(file), file);
    };
    rec.start();
    setState('recording');
    onRecording();
  };

  if (!canRecord()) return null;
  return (
    <button type="button" className={`btn ${state === 'recording' ? 'btn-primary' : 'btn-soft'}`} onClick={() => (state === 'recording' ? recorder.current?.stop() : void start())}>
      {state === 'recording' ? (
        <>
          <Square size={16} fill="currentColor" aria-hidden="true" /> {t('Stop recording')}
          <span className="hz-wave" ref={wave} aria-hidden="true">{Array.from({ length: BARS }, (_, i) => <i key={i} />)}</span>
        </>
      ) : (
        <><Mic size={18} aria-hidden="true" /> {t('Record and check')}</>
      )}
    </button>
  );
}
