import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { t } from '../../lib/i18n';

const canRecord = () => !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window;
const BARS = 24;

/** Records the user's own recitation. It is only kept in memory until the lesson closes, and never sent. */
export function Recorder({ onStart, onRecording, onDone }: { onStart: () => void; onRecording: () => void; onDone: (url: string, file: Blob) => void }) {
  const [state, setState] = useState<'ready' | 'recording' | 'refused'>(canRecord() ? 'ready' : 'refused');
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
    onStart();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState('refused');
      return;
    }
    if (gone.current) return stream.getTracks().forEach(track => track.stop());
    const parts: Blob[] = [];
    const rec = new MediaRecorder(stream);
    recorder.current = rec;
    const context = new AudioContext();
    const meter = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(meter);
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
      stream.getTracks().forEach(track => track.stop());
      void context.close();
      if (gone.current) return;
      const file = new Blob(parts, { type: rec.mimeType });
      onDone(URL.createObjectURL(file), file);
    };
    rec.start();
    setState('recording');
    onRecording();
  };

  if (state === 'refused') return <p className="hz-note">{t('To hear your own recitation, allow the microphone for Noor in your phone settings.')}</p>;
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
