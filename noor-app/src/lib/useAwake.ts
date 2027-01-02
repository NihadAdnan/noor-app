import { useEffect } from 'react';

/** Keeps the screen on while something goes on by itself. Phones without it simply follow their own time. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let over = false;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then(got => {
        if (over) void got.release();
        else lock = got;
      }, () => {});
    };
    ask();
    // The phone takes it back when the app is left
    document.addEventListener('visibilitychange', ask);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}
