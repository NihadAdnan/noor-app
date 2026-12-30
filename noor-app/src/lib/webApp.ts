import { Capacitor } from '@capacitor/core';

/*
 * Only for Noor in a browser, or on the home screen of an iPhone.
 */

/** The larger text that somebody chose in the browser or phone. 1 = the usual size. In the Android app the web view does this itself. */
function chosenTextSize(): number {
  const probe = document.createElement('span');
  // iPhones: the size from the phone's settings, 17px when nothing was changed
  const isApple = CSS.supports('font', '-apple-system-body') && 'ontouchend' in document;
  probe.style.font = isApple ? '-apple-system-body' : '';
  probe.style.position = 'absolute';
  if (!isApple) probe.style.fontSize = '1rem';
  probe.textContent = 'a';
  document.documentElement.append(probe);
  const size = parseFloat(getComputedStyle(probe).fontSize) / (isApple ? 17 : 16);
  probe.remove();
  return Number.isFinite(size) ? Math.min(2, Math.max(1, size)) : 1;
}

export function startWebApp() {
  if (Capacitor.isNativePlatform()) return;
  document.documentElement.style.setProperty('--type', String(chosenTextSize()));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(({ active }) => window.setTimeout(() => active?.postMessage('keep-quran'), 5000))
      .catch(() => undefined);
  });
}
