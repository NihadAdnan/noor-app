/*
 * Draws the pictures shown in prayer notifications: one sky per time of day, each with three
 * different scenes. The Android side (AlertNotification.java) writes the verse or hadith on the left.
 *
 *   node scripts/build-alert-images.mjs        (needs Google Chrome; set CHROME to its path if it is not found)
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const OUT = 'android/app/src/main/res/drawable-nodpi';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9377;

// The lantern hangs indoors, so that scene has no sun or moon.
// [sky top, sky middle, sky at the horizon, far silhouette, near silhouette, stars, sun or moon]
const SKIES = {
  tahajjud: ['#050A1C', '#0C1838', '#1D2E57', '#142347', '#060C1E', 1, 'moon'],
  fajr: ['#0D1B3F', '#2F3D73', '#B9708A', '#3A3E6C', '#121A38', 0.55, 'crescent'],
  sunrise: ['#24406E', '#A35F6B', '#F2A65E', '#7E4E60', '#2B2340', 0, 'low'],
  zawal: ['#2A3F86', '#5570BC', '#C6D0EE', '#5468A8', '#1D2858', 0, 'high'],
  dhuhr: ['#1D4E8F', '#4487C6', '#BBD9EF', '#3F74AC', '#17335F', 0, 'high'],
  asr: ['#3B4A80', '#9A7C70', '#EDB968', '#7A6662', '#2D2839', 0, 'mid'],
  sunset: ['#3A2450', '#A8404E', '#F28A4B', '#74304A', '#26142C', 0, 'low'],
  maghrib: ['#1B1D4A', '#6B3568', '#E0785E', '#4B2C5C', '#17122F', 0.35, 'crescent'],
  isha: ['#07142E', '#123456', '#33508A', '#1B3566', '#071626', 0.8, 'moon']
};

const dome = (x, base, r, h = 0) =>
  `<path d="M${x - r} ${base}V${base - h}C${x - r * 1.18} ${base - h - r * 0.75} ${x - r * 0.35} ${base - h - r * 1.05} ${x} ${base - h - r * 1.55}C${x + r * 0.35} ${base - h - r * 1.05} ${x + r * 1.18} ${base - h - r * 0.75} ${x + r} ${base - h}V${base}Z"/>` +
  `<rect x="${x - 1.5}" y="${base - h - r * 1.55 - r * 0.32}" width="3" height="${r * 0.36}"/>`;
const minaret = (x, base, h, w = 16) =>
  `<rect x="${x - w / 2}" y="${base - h}" width="${w}" height="${h}"/>` +
  `<rect x="${x - w * 0.85}" y="${base - h}" width="${w * 1.7}" height="${w * 0.45}" rx="2"/>` +
  `<rect x="${x - w * 0.8}" y="${base - h * 0.62}" width="${w * 1.6}" height="${w * 0.4}" rx="2"/>` +
  `<rect x="${x - w * 0.36}" y="${base - h - w * 1.1}" width="${w * 0.72}" height="${w * 1.2}"/>` +
  dome(x, base - h - w * 1.05, w * 0.42);
const windows = (xs, y, w, h) =>
  xs.map(x => `<path d="M${x - w / 2} ${y}V${y - h * 0.6}Q${x - w / 2} ${y - h * 0.85} ${x} ${y - h}Q${x + w / 2} ${y - h * 0.85} ${x + w / 2} ${y - h * 0.6}V${y}Z" fill="#FFD98A"/>`).join('');

const SCENES = [
  // Mosque with a large dome
  (far, near) =>
    `<g fill="${far}">${dome(610, 512, 46, 40)}${minaret(545, 512, 150, 11)}${dome(980, 512, 60, 60)}</g>
     <g fill="${near}"><rect x="690" y="392" width="260" height="120"/>${dome(820, 396, 86, 14)}${dome(722, 396, 28, 4)}${dome(918, 396, 28, 4)}
     ${minaret(668, 512, 290, 20)}${minaret(972, 512, 290, 20)}<rect x="0" y="494" width="1024" height="18"/></g>
     ${windows([740, 900], 470, 24, 52)}${windows([820], 494, 46, 82)}`,
  // Lantern hanging in an archway
  (far, near) =>
    `<g fill="${far}">${dome(800, 512, 56, 70)}${minaret(700, 512, 210, 14)}${minaret(900, 512, 170, 12)}</g>
     <path fill="${near}" fill-rule="evenodd" d="M0 0H1024V512H0ZM640 512H974V250C974 160 880 120 807 48C734 120 640 160 640 250Z"/>
     <path d="M640 512V250C640 160 734 120 807 48C880 120 974 160 974 250V512" fill="none" stroke="#E8C97F" stroke-opacity=".55" stroke-width="3"/>
     <circle cx="807" cy="232" r="110" fill="url(#glow)"/>
     <g stroke="#E8C97F" stroke-width="3" fill="none"><path d="M807 48V168"/><circle cx="807" cy="174" r="7"/></g>
     <path d="M780 200Q807 168 834 200Z" fill="#E8C97F"/><path d="M778 200H836L846 256L826 286H788L768 256Z" fill="#FFE2A0" stroke="#E8C97F" stroke-width="4"/>
     <path d="M807 200V286M790 200L784 256L798 286M824 200L830 256L816 286" stroke="#C99A3F" stroke-width="2.5" fill="none"/><path d="M786 286H828L818 300H796Z" fill="#E8C97F"/>`,
  // City of domes
  (far, near) =>
    `<g fill="${far}">${dome(600, 512, 50, 60)}${minaret(690, 512, 240, 13)}${dome(780, 512, 66, 110)}${minaret(880, 512, 270, 13)}${dome(970, 512, 54, 90)}</g>
     <g fill="${near}">${dome(560, 512, 30, 14)}${minaret(630, 512, 160, 13)}${dome(700, 512, 52, 40)}${minaret(780, 512, 235, 17)}${dome(875, 512, 74, 60)}${minaret(975, 512, 200, 15)}<rect x="0" y="490" width="1024" height="22"/></g>
     ${windows([682, 718], 486, 15, 32)}${windows([840, 875, 910], 480, 18, 42)}`
];

function sky([top, mid, low, far, near, stars, light], scene) {
  let seed = 7 + scene * 31;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dots = stars
    ? Array.from({ length: 80 }, () => `<circle cx="${(rnd() * 1024).toFixed(0)}" cy="${(rnd() * 330).toFixed(0)}" r="${(0.7 + rnd() * 1.5).toFixed(1)}" fill="#fff" opacity="${(stars * (0.3 + rnd() * 0.7)).toFixed(2)}"/>`).join('')
    : '';
  const lights = {
    moon: `<circle cx="658" cy="96" r="90" fill="url(#glow)" opacity=".5"/><path d="M672 62a38 38 0 1 0 24 58a32 32 0 1 1 -24 -58Z" fill="#FBEFCB"/>`,
    crescent: `<path d="M668 74a28 28 0 1 0 18 43a24 24 0 1 1 -18 -43Z" fill="#FBEFCB"/>`,
    low: `<circle cx="655" cy="400" r="190" fill="url(#glow)"/><circle cx="655" cy="400" r="50" fill="#FFE9B8"/>`,
    mid: `<circle cx="655" cy="130" r="180" fill="url(#glow)"/><circle cx="655" cy="130" r="40" fill="#FFF1CC"/>`,
    high: `<circle cx="660" cy="84" r="190" fill="url(#glow)"/><circle cx="660" cy="84" r="38" fill="#FFF6DC"/>`
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="512" viewBox="0 0 1024 512"><defs>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".58" stop-color="${mid}"/><stop offset="1" stop-color="${low}"/></linearGradient>
    <radialGradient id="glow"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".75"/><stop offset="1" stop-color="#FFE3A3" stop-opacity="0"/></radialGradient>
    <linearGradient id="shade"><stop offset="0" stop-color="${near}" stop-opacity=".88"/><stop offset=".5" stop-color="${near}" stop-opacity=".62"/><stop offset=".74" stop-color="${near}" stop-opacity="0"/></linearGradient></defs>
    <rect width="1024" height="512" fill="url(#s)"/>${dots}<rect width="1024" height="512" fill="url(#shade)"/>${scene === 1 ? '' : lights[light]}${SCENES[scene](far, near)}</svg>`;
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'noor-alert-images-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
try {
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    await new Promise(r => setTimeout(r, 200));
    page = await fetch(`http://127.0.0.1:${PORT}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page')).catch(() => null);
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => (ws.onopen = r));
  let id = 0;
  const waiting = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); waiting[m.id]?.(m.result); };
  const send = (method, params) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });

  await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 512, deviceScaleFactor: 1, mobile: false });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, colors] of Object.entries(SKIES)) {
    for (let scene = 0; scene < SCENES.length; scene++) {
      const html = `<body style="margin:0;overflow:hidden">${sky(colors, scene)}</body>`;
      await send('Runtime.evaluate', { expression: `document.documentElement.innerHTML=${JSON.stringify(html)}` });
      const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 82 });
      fs.writeFileSync(`${OUT}/alert_${name}_${scene + 1}.webp`, Buffer.from(data, 'base64'));
    }
  }
} finally {
  chrome.kill();
}
