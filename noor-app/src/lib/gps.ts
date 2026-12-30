import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { GpsPosition } from '../types';

/*
 * Where the phone is, as exactly as it can tell.
 *
 * One quick answer is not enough: phones first offer an old position, or one guessed from the mobile
 * network that can be kilometres away. So Noor listens for some seconds, keeps the most exact position,
 * and always knows how exact it is. In the Android app the phone is asked directly (NoorLocationPlugin.java);
 * the web view's own location hides whether the user allowed only the "approximate" one.
 */

export type GpsProblem =
  /** Not allowed */
  | 'blocked'
  /** Only the approximate position is allowed (Android 12 and later) */
  | 'approximate'
  /** Location is switched off on the phone */
  | 'off'
  /** Found, but it could be far from the true place */
  | 'rough'
  /** Nothing was found in time */
  | 'none'
  | 'unsupported';

export interface Located {
  position: GpsPosition | null;
  problem: GpsProblem | null;
}

interface Access {
  access: 'precise' | 'approximate' | 'prompt' | 'denied';
  enabled: boolean;
}

const NoorLocation = registerPlugin<{
  check(): Promise<Access>;
  ask(): Promise<Access>;
  start(): Promise<{ sources: number }>;
  stop(): Promise<void>;
  openSettings(options: { page: 'app' | 'location' }): Promise<void>;
  addListener(event: 'fix', tell: (fix: GpsPosition) => void): Promise<PluginListenerHandle>;
}>('NoorLocation');

export const hasPhoneSettings = () => Capacitor.getPlatform() === 'android';
/** Noor's own page in the phone's settings, or the switch for location */
export const openPhoneSettings = (page: 'app' | 'location') => NoorLocation.openSettings({ page });

/** Good enough to say which mosque is nearer, in metres */
export const EXACT = 150;
/** [seconds passed, metres]: the longer it takes, the less exact an answer may be to stop there */
const ENOUGH = [[0, 20], [4, 40], [10, 80], [18, EXACT]] as const;
const LONGEST_S = 25;

/** Listens until the position is exact enough or the time is over, and gives the best one. onFix gets each better one before that. */
function listen(begin: (tell: (fix: GpsPosition) => void, fail: (why: GpsProblem) => void) => () => void, onFix: (fix: GpsPosition) => void): Promise<Located> {
  return new Promise(resolve => {
    let best: GpsPosition | null = null;
    const started = Date.now();
    const finish = (problem: GpsProblem | null) => {
      window.clearInterval(clock);
      stop();
      resolve({ position: best, problem });
    };
    const look = () => {
      const passed = (Date.now() - started) / 1000;
      const at = best;
      if (at && ENOUGH.some(([seconds, metres]) => passed >= seconds && at.accuracy <= metres)) finish(null);
      else if (passed >= LONGEST_S) finish(at ? 'rough' : 'none');
    };
    const clock = window.setInterval(look, 500);
    const stop = begin(
      ({ lat, lng, accuracy }) => {
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || (best && accuracy >= best.accuracy)) return;
        // Five decimals are one metre
        best = { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), accuracy: Math.max(1, Math.round(accuracy)) };
        onFix(best);
      },
      why => {
        if (!best) finish(why);
      }
    );
  });
}

let running: Promise<Located> | null = null;

/** Finds the phone. ask: also shows the phone's own question if it has not been answered yet, so only after a tap. */
export function locate(ask: boolean, onFix: (fix: GpsPosition) => void): Promise<Located> {
  // Two at once would stop each other
  const next = (running ?? Promise.resolve()).then(() => (hasPhoneSettings() ? locateNative(ask, onFix) : locateWeb(onFix)));
  const mine: Promise<Located> = next.catch((): Located => ({ position: null, problem: 'none' }));
  running = mine;
  void mine.then(() => {
    if (running === mine) running = null;
  });
  return mine;
}

async function locateNative(ask: boolean, onFix: (fix: GpsPosition) => void): Promise<Located> {
  let state = await NoorLocation.check();
  if (ask && state.access !== 'precise') state = await NoorLocation.ask();
  if (state.access === 'denied' || state.access === 'prompt') return { position: null, problem: 'blocked' };
  if (!state.enabled) return { position: null, problem: 'off' };
  const found = await listen((tell, fail) => {
    const listener = NoorLocation.addListener('fix', tell);
    void listener.then(() => NoorLocation.start()).then(({ sources }) => sources === 0 && fail('off')).catch(() => fail('none'));
    return () => {
      void listener.then(l => l.remove());
      void NoorLocation.stop();
    };
  }, onFix);
  return state.access === 'approximate' && found.position ? { ...found, problem: 'approximate' } : found;
}

function locateWeb(onFix: (fix: GpsPosition) => void): Promise<Located> {
  if (!('geolocation' in navigator)) return Promise.resolve({ position: null, problem: 'unsupported' });
  return listen((tell, fail) => {
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => tell({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy }),
      // Only a refusal ends it: after the others the browser goes on trying
      ({ code }) => code === 1 && fail('blocked'),
      { enableHighAccuracy: true, maximumAge: 0, timeout: LONGEST_S * 1000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, onFix);
}

/** Metres between two places, in a straight line */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(x));
}
