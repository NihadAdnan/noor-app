/**
 * Draws the sample catalogue's product pictures as SVG "studio shots" (original artwork,
 * no third-party photos). Run: node scripts/draw-products.mjs
 * Writes public/products/*.svg. Replace them with real product photos from the admin panel.
 */
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve("public/products");
fs.mkdirSync(OUT, { recursive: true });

// ---------- shared helpers ----------
const S = 800;
let uid = 0;
const id = (p) => `${p}${++uid}`;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function scene(bg, body, { floor = 640, shadowW = 250 } = {}) {
  const g = id("bg");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
<defs>
  <radialGradient id="${g}" cx="50%" cy="38%" r="75%">
    <stop offset="0" stop-color="${shade(bg, 0.06)}"/><stop offset="1" stop-color="${shade(bg, -0.05)}"/>
  </radialGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
  <filter id="drop" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#2b2418" flood-opacity="0.18"/></filter>
</defs>
<rect width="${S}" height="${S}" fill="url(#${g})"/>
<ellipse cx="400" cy="${floor}" rx="${shadowW}" ry="${shadowW * 0.12}" fill="#3a2f1c" opacity="0.16" filter="url(#soft)"/>
${body}
</svg>`;
}

function save(name, svg) {
  fs.writeFileSync(path.join(OUT, name), svg.replace(/\n\s*/g, "\n"));
}

/** Islamic 8-point star */
function star8(cx, cy, r, fill, extra = "") {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.62 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}" ${extra}/>`;
}

// ---------- 1. Velvet prayer mat (one image per colour) ----------
function prayerMat(color, accent = "#E9C46A") {
  const dark = shade(color, -0.12), light = shade(color, 0.1);
  const gr = id("mat");
  const body = `
<defs><linearGradient id="${gr}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
<g transform="translate(400 380) rotate(-8) translate(-190 -270)" filter="url(#drop)">
  <rect x="0" y="0" width="380" height="540" rx="14" fill="url(#${gr})"/>
  <rect x="22" y="22" width="336" height="496" rx="8" fill="none" stroke="${accent}" stroke-width="6"/>
  <rect x="36" y="36" width="308" height="468" rx="6" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="10 8" opacity="0.8"/>
  <path d="M80 470 V210 Q80 110 190 80 Q300 110 300 210 V470 Z" fill="${dark}" stroke="${accent}" stroke-width="5"/>
  <path d="M110 470 V220 Q110 140 190 115 Q270 140 270 220 V470" fill="none" stroke="${accent}" stroke-width="2" opacity="0.7"/>
  ${star8(190, 200, 34, accent)}
  ${star8(190, 200, 16, dark)}
  <path d="M190 260 l10 18 h-20 z M150 330 h80 M140 360 h100 M150 390 h80" stroke="${accent}" stroke-width="3" fill="${accent}" opacity="0.75"/>
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<path d="M${18 + i * 34.4} 540 v26" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`).join("")}
  ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => `<path d="M${18 + i * 34.4} 0 v-26" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`).join("")}
</g>`;
  return scene("#F3EEE3", body, { floor: 690, shadowW: 260 });
}
const matColours = { emerald: "#0E5A43", burgundy: "#7A1F2B", navy: "#1F2F5A", sand: "#B79E6A" };
for (const [n, c] of Object.entries(matColours)) save(`prayer-mat-${n}.svg`, prayerMat(c));

// ---------- 2. Pocket travel mat with compass ----------
save("travel-mat.svg", scene("#EEF2EE", `
<g filter="url(#drop)">
  <rect x="190" y="330" width="330" height="230" rx="26" fill="#1B2420"/>
  <rect x="190" y="330" width="330" height="70" rx="26" fill="#2c3833"/>
  <rect x="215" y="395" width="280" height="8" rx="4" fill="#0E5A43"/>
  <rect x="200" y="260" width="300" height="80" rx="12" fill="#0E5A43" transform="rotate(-4 350 300)"/>
  <rect x="215" y="272" width="270" height="56" rx="8" fill="none" stroke="#E9C46A" stroke-width="4" transform="rotate(-4 350 300)"/>
  <rect x="215" y="215" width="270" height="60" rx="12" fill="#15694f" transform="rotate(3 350 245)"/>
</g>
<g filter="url(#drop)" transform="translate(560 470)">
  <circle r="88" fill="#F7F3EA" stroke="#B0893E" stroke-width="10"/>
  <circle r="66" fill="none" stroke="#d8cdb6" stroke-width="2"/>
  <text y="-44" text-anchor="middle" font-family="Arial" font-weight="700" font-size="22" fill="#B3261E">N</text>
  <path d="M0 -50 L12 0 L0 50 L-12 0 Z" fill="#1B2420"/>
  <path d="M0 -50 L12 0 L-12 0 Z" fill="#B3261E"/>
  <circle r="7" fill="#B0893E"/>
</g>`, { floor: 600, shadowW: 270 }));

// ---------- 3. Knitted prayer cap ----------
save("prayer-cap.svg", scene("#EEF0F3", `
<g filter="url(#drop)">
  <path d="M190 470 Q190 250 400 230 Q610 250 610 470 Z" fill="#FBFBF8"/>
  <path d="M190 470 h420 v46 q-210 26 -420 0 z" fill="#F1F1EC"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M${230 + i * 42} 470 Q${236 + i * 40} 330 400 244" fill="none" stroke="#e4e3dc" stroke-width="3"/>`).join("")}
  ${Array.from({ length: 5 }, (_, i) => `<path d="M${205 + i * 4} ${430 - i * 45} Q400 ${380 - i * 52} ${595 - i * 4} ${430 - i * 45}" fill="none" stroke="#e4e3dc" stroke-width="3"/>`).join("")}
  ${Array.from({ length: 20 }, (_, i) => `<circle cx="${205 + i * 20.5}" cy="493" r="4" fill="#dcdbd2"/>`).join("")}
</g>`, { floor: 540, shadowW: 240 }));

// ---------- 4-6. Books ----------
function book({ cover, accent, title, sub, kids = false }) {
  const spine = shade(cover, -0.15);
  const art = kids
    ? `<rect x="40" y="40" width="300" height="260" rx="16" fill="#FDF4DC"/>
       <circle cx="270" cy="110" r="34" fill="#F3D58A"/><circle cx="284" cy="100" r="30" fill="#FDF4DC"/>
       <path d="M40 260 Q120 200 200 250 T340 230 V300 H40 Z" fill="#E7B76A"/>
       <path d="M40 285 Q150 240 340 270 V300 H40 Z" fill="#D9963F"/>
       <path d="M120 255 v-70 M120 185 q-30 -10 -44 8 M120 185 q30 -12 44 6 M120 185 q-20 -24 -40 -20 M120 185 q22 -26 42 -18" stroke="#3E6B3A" stroke-width="7" fill="none" stroke-linecap="round"/>
       <text x="190" y="360" text-anchor="middle" font-family="Georgia,serif" font-size="34" font-weight="700" fill="#fff">${title}</text>
       <text x="190" y="400" text-anchor="middle" font-family="Arial" font-size="20" fill="#fff" opacity="0.9">${sub}</text>`
    : `<rect x="26" y="26" width="328" height="448" rx="10" fill="none" stroke="${accent}" stroke-width="6"/>
       <rect x="44" y="44" width="292" height="412" rx="6" fill="none" stroke="${accent}" stroke-width="2"/>
       ${star8(190, 200, 92, "none", `stroke="${accent}" stroke-width="5"`)}
       ${star8(190, 200, 62, accent, 'opacity="0.95"')}
       ${star8(190, 200, 30, cover)}
       <text x="190" y="350" text-anchor="middle" font-family="'Amiri','Noto Naskh Arabic','Traditional Arabic',serif" font-size="46" fill="${accent}">${title}</text>
       <text x="190" y="400" text-anchor="middle" font-family="Georgia,serif" font-size="20" fill="${accent}" opacity="0.9">${sub}</text>`;
  return scene("#F2ECE1", `
<g transform="translate(220 150)" filter="url(#drop)">
  <rect x="-22" y="8" width="380" height="500" rx="14" fill="#efe7d6"/>
  <rect x="-14" y="14" width="380" height="492" rx="12" fill="#fbf7ee"/>
  <rect x="0" y="0" width="380" height="500" rx="16" fill="${cover}"/>
  <rect x="0" y="0" width="30" height="500" rx="12" fill="${spine}"/>
  <g transform="translate(0 0)">${art}</g>
  <path d="M300 500 v60 l18 -14 18 14 v-60" fill="${accent}"/>
</g>`, { floor: 670, shadowW: 230 });
}
save("quran-bangla.svg", book({ cover: "#0E5A43", accent: "#E9C46A", title: "القرآن الكريم", sub: "with Bangla translation" }));
save("mushaf-madani.svg", book({ cover: "#6B1E2A", accent: "#E9C46A", title: "المصحف الشريف", sub: "Madani · Uthmani script" }));
save("kids-prophets.svg", book({ cover: "#2F7F9E", accent: "#F3D58A", title: "Stories of the", sub: "Prophets · for kids", kids: true }));

// ---------- 7-9. Tasbih ----------
function tasbih({ bead, bead2, glass = false, count = 33 }) {
  const beads = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const x = 400 + 190 * Math.sin(t) * 1.05;
    const y = 330 - 150 * Math.cos(t);
    const g = id("bd");
    beads.push(`<defs><radialGradient id="${g}" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="${glass ? "#ffffff" : shade(bead, 0.25)}"/><stop offset="0.55" stop-color="${bead}"/><stop offset="1" stop-color="${bead2}"/></radialGradient></defs>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="21" fill="url(#${g})" ${glass ? 'opacity="0.92" stroke="#ffffff" stroke-width="1.5"' : ""}/>`);
  }
  const imam = id("im");
  return scene("#F1EDE4", `
<g filter="url(#drop)">
  <path d="M400 480 V560" stroke="${bead2}" stroke-width="6"/>
  ${beads.join("")}
  <defs><linearGradient id="${imam}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${shade(bead, 0.2)}"/><stop offset="1" stop-color="${bead2}"/></linearGradient></defs>
  <path d="M388 470 h24 l10 60 h-44 z" fill="url(#${imam})"/>
  <path d="M378 530 h44 l-6 22 h-32z" fill="#B0893E"/>
  ${Array.from({ length: 9 }, (_, i) => `<path d="M${386 + i * 3.5} 552 q${(i - 4) * 4} 50 ${(i - 4) * 8} 96" stroke="#B0893E" stroke-width="3" fill="none"/>`).join("")}
</g>`, { floor: 670, shadowW: 220 });
}
save("tasbih-olive.svg", tasbih({ bead: "#8A5A2B", bead2: "#4E3015" }));
save("tasbih-crystal.svg", tasbih({ bead: "#9CC9E3", bead2: "#4F86A8", glass: true }));

save("tasbih-digital.svg", scene("#ECEFF2", `
<g filter="url(#drop)">
  <ellipse cx="400" cy="470" rx="150" ry="58" fill="none" stroke="#2A3330" stroke-width="34"/>
  <ellipse cx="400" cy="470" rx="150" ry="58" fill="none" stroke="#3B4743" stroke-width="18"/>
  <rect x="270" y="210" width="260" height="230" rx="70" fill="#2A3330"/>
  <rect x="285" y="222" width="230" height="200" rx="60" fill="#3B4743"/>
  <rect x="318" y="262" width="164" height="78" rx="12" fill="#BFD8B8"/>
  <text x="400" y="320" text-anchor="middle" font-family="'Courier New',monospace" font-weight="700" font-size="54" fill="#22301f">0033</text>
  <circle cx="400" cy="382" r="24" fill="#0E5A43"/><circle cx="400" cy="382" r="16" fill="#167a5c"/>
  <circle cx="460" cy="386" r="9" fill="#5B655F"/>
</g>`, { floor: 560, shadowW: 210 }));

// ---------- 10-11. Attar ----------
function attar({ liquid, cap, label }) {
  const glass = id("gl");
  return scene("#F3EEE6", `
<defs><linearGradient id="${glass}" x1="0" x2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="0.4" stop-color="#ffffff" stop-opacity="0.25"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.6"/></linearGradient></defs>
<g filter="url(#drop)">
  <path d="M300 300 Q300 260 340 250 h120 Q500 260 500 300 V560 Q500 590 470 590 H330 Q300 590 300 560 Z" fill="${liquid}"/>
  <path d="M300 300 Q300 260 340 250 h120 Q500 260 500 300 V330 H300 Z" fill="#ffffff" opacity="0.35"/>
  <path d="M300 300 Q300 260 340 250 h120 Q500 260 500 300 V560 Q500 590 470 590 H330 Q300 590 300 560 Z" fill="url(#${glass})"/>
  <rect x="318" y="390" width="164" height="110" rx="10" fill="#FBF7EE" stroke="#B0893E" stroke-width="3"/>
  <text x="400" y="440" text-anchor="middle" font-family="Georgia,serif" font-size="30" font-weight="700" fill="#4E3015">${label}</text>
  <text x="400" y="475" text-anchor="middle" font-family="Arial" font-size="16" fill="#6b5d45">6 ml · alcohol-free</text>
  <rect x="370" y="218" width="60" height="36" rx="6" fill="${shade(cap, -0.1)}"/>
  <path d="M352 218 Q352 150 400 110 Q448 150 448 218 Z" fill="${cap}"/>
  <path d="M378 190 Q380 150 400 128" stroke="#fff" stroke-width="6" opacity="0.45" fill="none" stroke-linecap="round"/>
  <circle cx="400" cy="104" r="10" fill="${cap}"/>
</g>`, { floor: 610, shadowW: 170 });
}
save("attar-oud.svg", attar({ liquid: "#A8651E", cap: "#C9A24A", label: "OUD" }));
save("attar-musk.svg", attar({ liquid: "#E8E2D6", cap: "#C0C4C8", label: "MUSK" }));

// ---------- 12. Bakhoor burner ----------
save("bakhoor-burner.svg", scene("#EFEAE2", `
<g fill="none" stroke="#9aa09c" stroke-width="7" stroke-linecap="round" opacity="0.55">
  <path d="M380 250 q-40 -50 0 -100 q40 -50 0 -110"/><path d="M420 250 q40 -40 5 -90 q-30 -40 10 -90"/>
</g>
<g filter="url(#drop)">
  <path d="M290 300 h220 l-30 90 h-160 z" fill="#B0893E"/>
  <path d="M290 300 h220 v-14 h-220z" fill="#cfa955"/>
  <path d="M320 300 l-14 -30 h188 l-14 30" fill="#3a2a1c"/>
  <circle cx="360" cy="280" r="10" fill="#c0392b"/><circle cx="395" cy="283" r="12" fill="#5c3d22"/><circle cx="432" cy="279" r="9" fill="#c0392b"/>
  <rect x="380" y="390" width="40" height="110" fill="#9c7733"/>
  ${[0, 1, 2].map((i) => `<rect x="${372 - i * 2}" y="${410 + i * 30}" width="${56 + i * 4}" height="10" rx="5" fill="#cfa955"/>`).join("")}
  <path d="M300 560 L340 500 H460 L500 560 Z" fill="#B0893E"/>
  <path d="M300 560 h200 v18 h-200z" fill="#8a6a2d"/>
  ${star8(400, 535, 18, "#E9C46A")}
</g>`, { floor: 590, shadowW: 170 }));

// ---------- 13. Hijab stack ----------
save("hijab-jersey.svg", scene("#F2EDE7", `
<g filter="url(#drop)">
  ${[["#7A5C58", 470], ["#C9B8A6", 395], ["#1F2F5A", 320], ["#E7DCCD", 245]].map(([c, y]) => `
    <path d="M230 ${y} h340 q24 0 24 24 v46 q0 24 -24 24 h-340 q-24 0 -24 -24 v-46 q0 -24 24 -24z" fill="${c}"/>
    <path d="M230 ${y + 6} q170 18 340 0" stroke="${shade(c, 0.12)}" stroke-width="4" fill="none" opacity="0.8"/>
    <path d="M594 ${y + 30} q30 30 -6 70" stroke="${shade(c, -0.1)}" stroke-width="14" fill="none" stroke-linecap="round"/>`).join("")}
</g>`, { floor: 590, shadowW: 230 }));

// ---------- 14. Panjabi ----------
save("panjabi-cotton.svg", scene("#EEF0EC", `
<g filter="url(#drop)">
  <path d="M400 120 q-26 0 -40 10 l-110 40 q-40 16 -56 60 l-62 190 44 22 70 -150 V640 h308 V312 l70 150 44 -22 -62 -190 q-16 -44 -56 -60 l-110 -40 q-14 -10 -40 -10z" fill="#F7F4EC"/>
  <path d="M360 130 q40 30 80 0" stroke="#d9d2c2" stroke-width="6" fill="none"/>
  <rect x="384" y="138" width="32" height="200" rx="6" fill="#efe9dc"/>
  ${[0, 1, 2, 3].map((i) => `<circle cx="400" cy="${170 + i * 42}" r="7" fill="#B0893E"/>`).join("")}
  <path d="M246 640 V312 M554 640 V312" stroke="#e6e0d1" stroke-width="4"/>
  <path d="M300 500 h50 v30 h-50z" fill="#efe9dc"/>
</g>`, { floor: 670, shadowW: 220 }));

// ---------- 15. Abaya on hanger ----------
save("abaya-crepe.svg", scene("#F1ECE8", `
<g filter="url(#drop)">
  <path d="M400 70 q-22 0 -22 22 q0 18 22 22 v18" stroke="#8d8d8d" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M400 132 L250 190 h300 z" stroke="#8d8d8d" stroke-width="7" fill="none" stroke-linejoin="round"/>
  <path d="M400 150 q-30 0 -48 8 l-90 30 q-34 12 -44 46 l-44 230 48 10 44 -170 -24 410 h316 l-24 -410 44 170 48 -10 -44 -230 q-10 -34 -44 -46 l-90 -30 q-18 -8 -48 -8z" fill="#1d1d22"/>
  <path d="M360 160 q40 26 80 0 l-12 210 h-56z" fill="#2a2a31"/>
  <path d="M372 170 q28 16 56 0" stroke="#B0893E" stroke-width="4" fill="none"/>
  <path d="M294 470 l-14 280 M506 470 l14 280" stroke="#2c2c33" stroke-width="4"/>
  <path d="M174 462 l48 10 M626 462 l-48 10" stroke="#B0893E" stroke-width="5"/>
</g>`, { floor: 770, shadowW: 210 }));

// ---------- 16. Rehal ----------
save("rehal-wooden.svg", scene("#F2ECE3", `
<g filter="url(#drop)">
  <path d="M220 560 L400 360 L580 560" stroke="#7B4A22" stroke-width="40" fill="none" stroke-linejoin="round"/>
  <path d="M220 560 L400 360 L580 560" stroke="#9A6330" stroke-width="20" fill="none" stroke-linejoin="round"/>
  <path d="M220 240 L400 360 L580 240 V300 L400 420 L220 300 Z" fill="#8a5629"/>
  ${star8(300, 300, 22, "#5b3517")}${star8(500, 300, 22, "#5b3517")}
  <path d="M235 210 Q320 190 398 232 V352 Q320 312 235 330 Z" fill="#FBF7EE" stroke="#d8cfb8" stroke-width="3"/>
  <path d="M565 210 Q480 190 402 232 V352 Q480 312 565 330 Z" fill="#FBF7EE" stroke="#d8cfb8" stroke-width="3"/>
  ${[0, 1, 2, 3, 4].map((i) => `<path d="M260 ${232 + i * 18} q60 -10 120 12" stroke="#4E3015" stroke-width="3" fill="none" opacity="0.55"/><path d="M420 ${242 + i * 18} q60 -22 120 -12" stroke="#4E3015" stroke-width="3" fill="none" opacity="0.55"/>`).join("")}
</g>`, { floor: 590, shadowW: 230 }));

// ---------- 17. Calligraphy frame ----------
save("ayatul-kursi-frame.svg", scene("#EDE9E2", `
<g filter="url(#drop)">
  <rect x="170" y="150" width="460" height="500" rx="8" fill="#6B4423"/>
  <rect x="186" y="166" width="428" height="468" rx="4" fill="#B0893E"/>
  <rect x="200" y="180" width="400" height="440" fill="#0E3B2E"/>
  <circle cx="400" cy="400" r="160" fill="none" stroke="#E9C46A" stroke-width="3"/>
  <circle cx="400" cy="400" r="146" fill="none" stroke="#E9C46A" stroke-width="1.5" stroke-dasharray="4 6"/>
  <text x="400" y="380" text-anchor="middle" font-family="'Amiri','Noto Naskh Arabic','Traditional Arabic',serif" font-size="58" fill="#E9C46A">ٱللَّهُ لَآ إِلَٰهَ</text>
  <text x="400" y="452" text-anchor="middle" font-family="'Amiri','Noto Naskh Arabic','Traditional Arabic',serif" font-size="44" fill="#E9C46A">إِلَّا هُوَ ٱلْحَيُّ ٱلْقَيُّومُ</text>
  ${star8(228, 208, 14, "#E9C46A")}${star8(572, 208, 14, "#E9C46A")}${star8(228, 592, 14, "#E9C46A")}${star8(572, 592, 14, "#E9C46A")}
</g>`, { floor: 680, shadowW: 240 }));

// ---------- 18. Prayer-time clock ----------
save("prayer-clock.svg", scene("#ECEEF0", `
<g filter="url(#drop)">
  <rect x="170" y="170" width="460" height="440" rx="26" fill="#3b2a1c"/>
  <rect x="190" y="190" width="420" height="400" rx="16" fill="#0d1311"/>
  <text x="400" y="290" text-anchor="middle" font-family="'Courier New',monospace" font-weight="700" font-size="84" fill="#E94F37">12:45</text>
  ${[["FAJR", "05:12"], ["DHUHR", "12:04"], ["ASR", "15:42"], ["MAGHRIB", "17:21"], ["ISHA", "18:40"]].map(([n, t], i) => `
    <text x="${i < 3 ? 214 : 420}" y="${360 + (i % 3) * 66}" font-family="Arial" font-weight="700" font-size="20" fill="#9fb4ab">${n}</text>
    <text x="${i < 3 ? 214 : 420}" y="${392 + (i % 3) * 66}" font-family="'Courier New',monospace" font-weight="700" font-size="30" fill="#7CDB9B">${t}</text>`).join("")}
  <text x="560" y="560" text-anchor="end" font-family="Arial" font-size="18" fill="#E9C46A">14 RAMADAN</text>
</g>`, { floor: 640, shadowW: 230 }));

// ---------- 19. Ihram ----------
save("ihram-set.svg", scene("#EEF1F2", `
<g filter="url(#drop)">
  ${[[440, 0], [360, 1]].map(([y, i]) => `
  <rect x="${200 + i * 20}" y="${y}" width="${400 - i * 40}" height="${110 - i * 10}" rx="22" fill="#ffffff"/>
  ${Array.from({ length: 18 }, (_, k) => `<path d="M${220 + i * 20 + k * 20} ${y + 8} v${92 - i * 10}" stroke="#eceeee" stroke-width="3"/>`).join("")}
  <path d="M${200 + i * 20} ${y + 22} h${400 - i * 40}" stroke="#e1e5e6" stroke-width="5"/>`).join("")}
  <rect x="330" y="300" width="140" height="64" rx="10" fill="#0E5A43"/>
  <text x="400" y="342" text-anchor="middle" font-family="Arial" font-weight="700" font-size="22" fill="#fff">IHRAM</text>
</g>`, { floor: 580, shadowW: 230 }));

// ---------- 20. Umrah kit ----------
save("umrah-kit.svg", scene("#F0EEE8", `
<g filter="url(#drop)">
  <rect x="190" y="330" width="420" height="240" rx="30" fill="#0E5A43"/>
  <path d="M190 400 h420" stroke="#0a4634" stroke-width="6"/>
  <path d="M230 365 h340" stroke="#E9C46A" stroke-width="6" stroke-dasharray="14 10"/>
  <rect x="250" y="210" width="70" height="150" rx="16" fill="#9CC9E3"/><rect x="262" y="185" width="46" height="34" rx="8" fill="#ffffff"/>
  <rect x="340" y="250" width="120" height="110" rx="14" fill="#F7F4EC"/><path d="M340 290 h120" stroke="#e0dacb" stroke-width="5"/>
  <rect x="480" y="230" width="62" height="130" rx="10" fill="#C9A24A"/><circle cx="511" cy="220" r="18" fill="#8a6a2d"/>
  ${star8(400, 480, 34, "#E9C46A")}
</g>`, { floor: 600, shadowW: 240 }));

// ---------- 21-23. Gift boxes ----------
function giftBox({ box, lid, ribbon, items }) {
  return scene("#F3EDE4", `
<g filter="url(#drop)">
  <path d="M190 340 h420 v230 q0 20 -20 20 h-380 q-20 0 -20 -20z" fill="${box}"/>
  <path d="M170 300 h460 v60 h-460z" fill="${lid}"/>
  <rect x="380" y="300" width="40" height="290" fill="${ribbon}"/>
  ${items}
  <path d="M400 300 q-80 -90 -120 -40 q-20 40 120 40 q140 0 120 -40 q-40 -50 -120 40" fill="${ribbon}"/>
  <circle cx="400" cy="296" r="18" fill="${shade(ribbon, -0.15)}"/>
</g>`, { floor: 620, shadowW: 250 });
}
save("ramadan-box.svg", giftBox({
  box: "#0E5A43", lid: "#0a4634", ribbon: "#E9C46A",
  items: `<g transform="translate(470 440)"><path d="M20 -40 a46 46 0 1 0 30 80 a36 36 0 1 1 -30 -80z" fill="#E9C46A"/>${star8(70, -18, 12, "#E9C46A")}</g>
  <g>${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="${230 + i * 30}" cy="${470 + (i % 2) * 18}" rx="16" ry="26" fill="#5c2f18" transform="rotate(${-20 + i * 10} ${230 + i * 30} ${470 + (i % 2) * 18})"/>`).join("")}</g>`,
}));
save("eid-gift-him.svg", giftBox({
  box: "#1F2F5A", lid: "#18264a", ribbon: "#C9A24A",
  items: `<text x="280" y="500" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="40" fill="#E9C46A">EID</text><text x="280" y="540" text-anchor="middle" font-family="Georgia,serif" font-size="26" fill="#E9C46A">MUBARAK</text>
  ${star8(520, 480, 40, "#C9A24A")}${star8(520, 480, 18, "#1F2F5A")}`,
}));
save("baby-gift.svg", giftBox({
  box: "#F2C6C2", lid: "#E9B0AA", ribbon: "#8FC1D4",
  items: `<g transform="translate(270 470)"><circle r="40" fill="#FFF7EA"/><circle cx="-14" cy="-6" r="5" fill="#5B655F"/><circle cx="14" cy="-6" r="5" fill="#5B655F"/><path d="M-14 14 q14 12 28 0" stroke="#5B655F" stroke-width="4" fill="none" stroke-linecap="round"/></g>
  <g transform="translate(530 470)"><path d="M-20 -44 a46 46 0 1 0 30 80 a36 36 0 1 1 -30 -80z" fill="#FFF7EA"/></g>`,
}));

// ---------- Hero: Ramadan lanterns (wide) ----------
function lantern(x, y, scale, glow) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
  <path d="M0 -260 v120" stroke="#C9A24A" stroke-width="4"/>
  <path d="M-24 -150 h48 l-10 -16 h-28z" fill="#B0893E"/>
  <path d="M-46 -150 h92 l14 40 h-120z" fill="#C9A24A"/>
  <path d="M-50 -110 h100 l-14 150 h-72z" fill="${glow}" opacity="0.95"/>
  <path d="M-50 -110 h100 l-14 150 h-72z" fill="none" stroke="#B0893E" stroke-width="6"/>
  <path d="M0 -110 v150 M-26 -110 l8 150 M26 -110 l-8 150" stroke="#B0893E" stroke-width="4"/>
  <path d="M-36 40 h72 l-10 26 h-52z" fill="#C9A24A"/>
  <path d="M-8 66 h16 l-8 22z" fill="#B0893E"/>
  </g>`;
}
const hero = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 700" width="1600" height="700">
<defs>
  <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#062a20"/><stop offset="1" stop-color="#0E5A43"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFD98A" stop-opacity="0.75"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="700" fill="url(#sky)"/>
${Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 263) % 1600}" cy="${(i * 97) % 420}" r="${1 + (i % 3)}" fill="#fff" opacity="${0.3 + (i % 5) * 0.12}"/>`).join("")}
<g transform="translate(1270 150)"><path d="M0 -70 a80 80 0 1 0 55 140 a64 64 0 1 1 -55 -140z" fill="#F3D58A"/></g>
<path d="M0 620 Q200 560 380 600 T760 590 T1160 600 T1600 580 V700 H0z" fill="#052219"/>
<g fill="#041a13">
  <rect x="560" y="430" width="480" height="200"/><path d="M640 430 Q800 250 960 430z"/><rect x="796" y="230" width="8" height="40"/>
  <rect x="470" y="300" width="36" height="330"/><path d="M462 300 h52 l-26 -60z"/>
  <rect x="1094" y="300" width="36" height="330"/><path d="M1086 300 h52 l-26 -60z"/>
</g>
<circle cx="260" cy="330" r="140" fill="url(#glow)"/>
<circle cx="1420" cy="420" r="120" fill="url(#glow)"/>
${lantern(260, 330, 1.25, "#FFCF6B")}
${lantern(1420, 420, 1.0, "#FFB54D")}
${lantern(140, 420, 0.7, "#FFE19A")}
</svg>`;
fs.writeFileSync(path.join(OUT, "hero-ramadan.svg"), hero);

console.log("Drew", fs.readdirSync(OUT).length, "pictures into", OUT);
