// Opens every page of the app in Chrome and lists what looks wrong. `npm run dev` must be running.
//
//   node scripts/qa-crawl.mjs [width] [height] [bn|en] [dark|light] [zoom] [folder for screenshots]
//   node scripts/qa-crawl.mjs 390 844 bn dark
//
// OVERFLOW sideways scrolling, SMALL touch target under 44px, NONAME button without a name, CUT text cut off, TINY small text,
// ENGLISH / BANGLA / DIGIT text of the other language, ARFONT / ARSPACE Arabic without its font or with letter spacing,
// GAP large empty part, H1 / HSKIP headings, ERR / REJ / CON script errors. Each finding is listed once, on the first page that has it.
// Other settings: CHROME (path of the browser), APP_URL (default http://localhost:5173/).
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [W = '390', H = '844', lang = 'bn', theme = 'dark', zoom = '1', shots] = process.argv.slice(2)
const URL_ = process.env.APP_URL ?? 'http://localhost:5173/'
const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p))
if (!chrome) throw new Error('Chrome was not found. Set CHROME to its path.')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'noor-qa-'))
const port = 9400 + Math.floor(Math.random() * 500)
const browser = spawn(
  chrome,
  ['--headless=new', '--disable-gpu', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'],
  { stdio: 'ignore' },
)
async function finish(code) {
  const closed = new Promise((r) => browser.once('exit', r))
  browser.kill()
  await Promise.race([closed, sleep(3000)])
  try {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  } catch {
    // Chrome may still hold a file; the folder is in the temporary folder of the computer.
  }
  process.exit(code)
}
setTimeout(() => {
  console.log('Stopped: it took longer than three minutes.')
  void finish(1)
}, 180_000)

let page
for (let i = 0; i < 40 && !page; i++) {
  await sleep(300)
  try {
    page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((x) => x.type === 'page')
  } catch {
    // Chrome is still starting.
  }
}
if (!page) {
  console.log('Chrome did not start.')
  await finish(1)
}
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0
const waiting = {}
ws.onmessage = (e) => {
  const m = JSON.parse(e.data)
  if (m.id) waiting[m.id]?.(m.result)
}
const send = (method, params = {}) =>
  new Promise((r) => {
    waiting[++id] = r
    ws.send(JSON.stringify({ id, method, params }))
  })
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
  return r?.exceptionDetails ? 'SCRIPT ' + JSON.stringify(r.exceptionDetails).slice(0, 300) : r?.result?.value
}

const settings = {
  look: 2,
  theme,
  translationLang: lang,
  locationMode: 'manual',
  location: { name: 'Dhaka', country: 'Bangladesh', lat: 23.8103, lng: 90.4125, timeZone: 'Asia/Dhaka' },
}
await send('Page.enable')
await send('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Dhaka' })
await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: +W < 700 })
await send('Browser.setPermission', { permission: { name: 'geolocation' }, setting: 'granted', origin: new URL(URL_).origin })
await send('Emulation.setGeolocationOverride', { latitude: 23.8103, longitude: 90.4125, accuracy: 20 })
// The dashed section is the notification test, which is not in public builds.
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `if(!localStorage.noor_lang_v1){for(const k of ['noor_gps_ok_v1','noor_alert_prompt_closed_v1','noor_late_prompt_closed_v1','noor_where_asked_v1'])localStorage.setItem(k,'1');localStorage.setItem('noor_lang_v1','${lang}');localStorage.setItem('noor_settings_v1',${JSON.stringify(JSON.stringify(settings))})}
addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='section[style*="dashed"]{display:none!important}';document.head.append(s)});
window.__e=[];addEventListener('error',e=>__e.push('ERR '+e.message));addEventListener('unhandledrejection',e=>__e.push('REJ '+e.reason));
const ce=console.error;console.error=(...a)=>{__e.push('CON '+a.join(' ').slice(0,200));ce(...a)}`,
})
await send('Page.navigate', { url: URL_ })
await sleep(3500)
if (!(await ev(`!!document.querySelector('.main-container')`))) {
  console.log('The app did not open at ' + URL_ + '. Is `npm run dev` running?')
  await finish(1)
}

// Runs inside the page and returns the findings.
const AUDIT = `window.AUD=()=>{const o=[],vis=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!e.closest('[inert],[aria-hidden=true]');const nm=e=>(e.className?.baseVal??e.className??'').toString().split(' ').slice(0,2).join('.')||e.tagName;
if(document.documentElement.scrollWidth>innerWidth)o.push('OVERFLOW '+[...document.querySelectorAll('.main-container *')].filter(e=>vis(e)&&e.getBoundingClientRect().right>innerWidth+1).slice(-1).map(nm));
const ids={};document.querySelectorAll('[id]').forEach(e=>{if(ids[e.id])o.push('DUPID '+e.id);ids[e.id]=1});
for(const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button]')){if(!vis(e))continue;const r=e.getBoundingClientRect();if(!r.width)continue;const t=(e.innerText||e.getAttribute('aria-label')||e.title||e.labels?.[0]?.innerText||(e.getAttribute('aria-labelledby')?'x':'')||'').trim();if(!t)o.push('NONAME '+nm(e));
if((r.height<43.5||r.width<43.5)&&!(e.tagName==='A'&&getComputedStyle(e).display==='inline')&&!e.closest('label')&&!e.matches('.skip-link,input[type=range],.hz-word,.snd-words button'))o.push('SMALL '+nm(e)+' '+r.width.toFixed(0)+'x'+r.height.toFixed(0)+' '+t.slice(0,14));}
for(const e of document.querySelectorAll('.app-shell *')){if(!vis(e)||e.closest('svg,.sr-only,.skip-link'))continue;const own=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.data).join('').trim();if(!own)continue;const s=getComputedStyle(e);
if(/[\\u0600-\\u06ff]/.test(own)&&!/^[\\sﷺ]*$/.test(own.replace(/[^\\u0600-\\u06ff\\ufdfa]/g,''))){if(s.letterSpacing!=='normal'&&s.letterSpacing!=='0px')o.push('ARSPACE '+nm(e));if(!/amiri|scheherazade|arab|naskh/i.test(s.fontFamily))o.push('ARFONT '+nm(e)+own.slice(0,12))}
if('${lang}'==='bn'&&/[A-Za-z]{3,}/.test(own)&&!e.closest('[lang=en],[dir=rtl]'))o.push('ENGLISH '+own.slice(0,40));if('${lang}'==='bn'&&/[0-9]/.test(own))o.push('DIGIT '+own.slice(0,40));
if('${lang}'==='en'&&/[\\u0980-\\u09e5\\u09f0-\\u09ff]/.test(own.replace(/৳/g,'')))o.push('BANGLA '+own.slice(0,30));
if(parseFloat(s.fontSize)<11.5)o.push('TINY '+s.fontSize+' '+own.slice(0,20));
if(s.overflow!=='visible'&&e.scrollWidth>e.clientWidth+2&&s.textOverflow!=='clip')o.push('CUT '+nm(e)+' '+own.slice(0,30));if(/undefined|NaN|\\[object|null\\b/.test(own))o.push('BADTEXT '+own.slice(0,40));}
document.querySelectorAll('img').forEach(i=>{if(!i.hasAttribute('alt'))o.push('NOALT '+i.src.slice(-30));if(i.complete&&!i.naturalWidth&&vis(i))o.push('BROKENIMG '+i.src.slice(-40))});
const h=document.querySelectorAll('h1').length;if(h!==1)o.push('H1='+h);let last=0;document.querySelectorAll('h1,h2,h3,h4').forEach(x=>{if(!vis(x))return;const n=+x.tagName[1];if(last&&n>last+1)o.push('HSKIP h'+last+'>h'+n+' '+x.innerText.slice(0,15));last=n});
const u=document.querySelector('.main-container').getBoundingClientRect();if(document.documentElement.scrollHeight<=innerHeight+2){const k=[...document.querySelectorAll('.main-container *')].filter(vis).reduce((m,e)=>Math.max(m,e.getBoundingClientRect().bottom),0);const d=document.querySelector('.dock')?.getBoundingClientRect();const lim=d&&d.height?d.top:innerHeight;if(lim-k>lim*.3)o.push('GAP '+(lim-k).toFixed(0)+' of '+lim.toFixed(0))}
o.push(...(window.__e??[]).splice(0));return [...new Set(o)]};1`

const seen = new Set()
let count = 0
if (shots) fs.mkdirSync(shots, { recursive: true })
async function check(name) {
  await ev(AUDIT)
  await ev('scrollTo(0,0)')
  await sleep(200)
  const r = await ev('AUD()')
  const fresh = (Array.isArray(r) ? r : [String(r)]).filter((x) => !seen.has(x))
  fresh.forEach((x) => seen.add(x))
  count++
  if (shots) {
    const png = (await send('Page.captureScreenshot')).data
    fs.writeFileSync(path.join(shots, `${W}${lang}${theme}-${String(count).padStart(2, '0')}-${name}.png`), Buffer.from(png, 'base64'))
  }
  console.log(name.padEnd(10), fresh.length ? fresh.join(' | ') : 'ok')
}
async function click(selector, i = 0, wait = 900) {
  const missing = await ev(
    `(()=>{const e=[...document.querySelectorAll(${JSON.stringify(selector)})].filter(x=>x.checkVisibility()&&!x.closest('[inert]')).at(${i});if(!e)return true;e.click();return false})()`,
  )
  if (missing) console.log('NOT FOUND', selector, i)
  await sleep(wait)
}
async function clickText(words, wait) {
  const found = await ev(
    `(()=>{const e=[...document.querySelectorAll('.main-container button')].find(e=>${words}.test(e.innerText));e?.click();return !!e})()`,
  )
  if (!found) console.log('NOT FOUND', String(words))
  await sleep(wait)
}
// The side menu of wide screens has one more entry after Today.
const tab = (i, wait) => (+W >= 900 ? click('.sidebar-nav button', i > 0 ? i + 1 : 0, wait) : click('.bottom-nav-btn', i, wait))

if (zoom !== '1') await ev(`document.documentElement.style.zoom=${zoom}`)
await check('today')
await tab(1)
await check('quran')
await click('.surah-item,[id^=surah-] button,[id^=surah-]', 0, 1500)
await check('reader')
await click('.by-itself-ways button', 1, 1500)
await check('sounds')
await click('dialog .snd-words button', 0, 900)
await check('sound-word')
await click('dialog[open] .tafsir-head .btn-icon')
await click('.by-itself-ways button', 2, 1500)
await check('tafsir')
await click('dialog[open] .tafsir-head .btn-icon')
await tab(2)
await check('hadith')
await click('.topic-chips button', 0, 1800)
await check('topic')
await tab(2, 400)
await click('.segmented button', 1)
await check('books')
await click('.hadith-list-item')
await check('book')
await click('.hadith-list-item:has(.hadith-badge)', 1, 1500)
await check('chapter')
await tab(3, 1200)
await check('qibla')
await tab(4)
await check('duas')
await click('.main-container .card button,.main-container button.card', 1)
await check('dua-topic')
await tab(4, 400)
await click('.segmented button', 1)
await check('tasbih')
await tab(5)
await check('more')
const tools = await ev(`document.querySelectorAll('.tool-tile').length`)
for (let i = 0; i < tools; i++) {
  await tab(5, 400)
  await click('.tool-tile', i, 1500)
  await check('tool-' + (i + 1))
}
await tab(5, 400)
await clickText(/About|সম্পর্কে/, 700)
await check('about')
await tab(0)
await click('.near .today-link', 0, 4000)
await check('mosques')
console.log(`${count} pages, ${seen.size} findings`)
await finish(0)
