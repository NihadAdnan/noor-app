import type { TKey } from './i18n';
import type { Letter } from './pronounce';

/*
 * A simplified side view of the mouth, drawn by hand for Noor. The tongue, lips, jaw and soft palate move
 * between poses. Where each letter is made follows the 17 places of Ibn al-Jazari.
 * It is a help for the eye, not a tajweed lesson: the word sheet says so.
 */

type Point = [number, number];
type Spot = [x: number, y: number, r: number];

export interface Pose {
  /** Under the tip, tip, blade, front, middle, back, upper root, lower root */
  tongue: Point[];
  jaw: number;
  lips: number;
  round: number;
  /** 0: the way to the nose is closed */
  velum: number;
  /** The teeth rest on the lower lip */
  biting: number;
}

interface Drawing extends Pose {
  spots: Spot[];
  /** Where the air goes; none in front of a closed place */
  air: 'mouth' | 'nose' | null;
}

export const REST: Drawing = {
  tongue: [[122, 214], [108, 190], [120, 177], [146, 168], [176, 166], [204, 176], [219, 204], [220, 246]],
  jaw: 4, lips: 9, round: 0, velum: 0, biting: 0, spots: [], air: null
};

const draw = (tongue: Record<number, Point>, spots: Spot[], more?: Partial<Drawing>): Drawing => ({
  ...REST, air: 'mouth', ...more, spots, tongue: REST.tongue.map((p, i) => tongue[i] ?? p)
});

const NOSE: Spot = [150, 98, 15];
/** The back of the tongue rises for the heavy letters */
const HEAVY = { 4: [180, 160], 5: [208, 154], 6: [224, 191] } as Record<number, Point>;

export const LETTERS: Record<Letter, { drawing: Drawing; where: TKey; how: TKey }> = {
  ء: { drawing: draw({}, [[236, 268, 13]], { air: null }), where: 'The deepest part of the throat', how: 'The air stops for a moment, then opens.' },
  ه: { drawing: draw({}, [[236, 258, 13]]), where: 'The deepest part of the throat', how: 'A soft breath. Nothing touches.' },
  ع: { drawing: draw({ 6: [226, 208], 7: [231, 238] }, [[240, 224, 13]]), where: 'The middle of the throat', how: 'The throat narrows and the voice passes.' },
  ح: { drawing: draw({ 6: [226, 208], 7: [231, 238] }, [[240, 224, 13]]), where: 'The middle of the throat', how: 'The throat narrows and warm air passes, without a voice.' },
  غ: { drawing: draw({ 4: [182, 162], 5: [211, 156], 6: [227, 186] }, [[230, 176, 13]]), where: 'The top of the throat, nearest the mouth', how: 'Full and heavy, with the voice. Do not roll it.' },
  خ: { drawing: draw({ 4: [182, 162], 5: [211, 156], 6: [227, 186] }, [[230, 176, 13]]), where: 'The top of the throat, nearest the mouth', how: 'Full and heavy. The air rubs, without a voice.' },
  ق: { drawing: draw({ 1: [116, 196], 2: [128, 184], 3: [152, 174], 4: [184, 156], 5: [211, 147], 6: [226, 186] }, [[209, 143, 14]], { air: null }), where: 'The very back of the tongue and the soft palate', how: 'Heavy, and deeper than ك. The back of the tongue closes, then opens.' },
  ك: { drawing: draw({ 1: [114, 194], 2: [126, 178], 3: [152, 155], 4: [184, 132], 5: [207, 158], 6: [220, 196] }, [[185, 129, 14]], { air: null }), where: 'The back of the tongue, a little further forward than ق', how: 'Lighter than ق, with a little breath.' },
  ج: { drawing: draw({ 1: [110, 184], 2: [122, 155], 3: [147, 128], 4: [177, 142], 5: [205, 170] }, [[146, 125, 14]], { air: null }), where: 'The middle of the tongue and the palate above it', how: 'The middle closes against the palate, then opens with the voice.' },
  ش: { drawing: draw({ 1: [108, 180], 2: [121, 157], 3: [147, 141], 4: [178, 151], 5: [205, 173] }, [[146, 132, 14]]), where: 'The middle of the tongue and the palate above it', how: 'The air spreads through the mouth, without a voice.' },
  ي: { drawing: draw({ 1: [110, 188], 2: [122, 160], 3: [148, 137], 4: [178, 148], 5: [205, 172] }, [[148, 130, 14]]), where: 'The middle of the tongue and the palate above it', how: 'The middle rises close to the palate, without closing.' },
  ض: { drawing: draw({ 1: [106, 158], 2: [120, 150], 3: [148, 146], ...HEAVY }, [[158, 140, 24]]), where: 'The side of the tongue and the upper back teeth', how: 'Heavy. The side presses along the teeth and the sound stretches. This side view cannot show it well.' },
  ل: { drawing: draw({ 0: [120, 206], 1: [104, 148], 2: [118, 152], 3: [146, 168] }, [[105, 142, 13]]), where: 'The front edge of the tongue and the gums of the upper teeth', how: 'The edge touches the gums; the air passes at the sides.' },
  ن: { drawing: draw({ 0: [120, 206], 1: [106, 147], 2: [120, 153], 3: [146, 168] }, [[107, 141, 12], NOSE], { velum: 1, air: 'nose' }), where: 'The tip of the tongue and the gums of the upper teeth', how: 'The sound comes through the nose.' },
  ر: { drawing: draw({ 0: [120, 206], 1: [112, 149], 2: [126, 158], 3: [149, 170] }, [[113, 142, 12]]), where: 'The tip of the tongue, a little behind the ن', how: 'One light tap of the tip. Do not let it roll on and on.' },
  ط: { drawing: draw({ 0: [118, 204], 1: [99, 155], 2: [114, 156], 3: [146, 166], ...HEAVY }, [[98, 150, 12]], { air: null }), where: 'The tip of the tongue and the base of the upper front teeth', how: 'A heavy ت: the back of the tongue also rises.' },
  د: { drawing: draw({ 0: [118, 204], 1: [99, 155], 2: [114, 156], 3: [144, 166] }, [[98, 150, 12]], { air: null }), where: 'The tip of the tongue and the base of the upper front teeth', how: 'The tip closes, then opens cleanly.' },
  ت: { drawing: draw({ 0: [118, 204], 1: [99, 155], 2: [114, 156], 3: [144, 166] }, [[98, 150, 12]], { air: null }), where: 'The tip of the tongue and the base of the upper front teeth', how: 'Light. The tip closes, then opens with a little breath.' },
  ص: { drawing: draw({ 0: [116, 204], 1: [101, 180], 2: [118, 164], 3: [148, 170], ...HEAVY }, [[101, 172, 12]], { lips: 7, jaw: 1 }), where: 'The tip of the tongue, just above the lower front teeth', how: 'A full, heavy س: the back of the tongue also rises.' },
  س: { drawing: draw({ 0: [116, 204], 1: [101, 180], 2: [118, 164], 3: [146, 166] }, [[101, 172, 12]], { lips: 7, jaw: 1 }), where: 'The tip of the tongue, just above the lower front teeth', how: 'Light. The air whistles, without a voice.' },
  ز: { drawing: draw({ 0: [116, 204], 1: [101, 180], 2: [118, 164], 3: [146, 166] }, [[101, 172, 12]], { lips: 7, jaw: 1 }), where: 'The tip of the tongue, just above the lower front teeth', how: 'Like س, but with the voice.' },
  ظ: { drawing: draw({ 0: [114, 202], 1: [87, 169], 2: [108, 163], 3: [146, 166], ...HEAVY }, [[91, 162, 12]], { lips: 11 }), where: 'The tip of the tongue and the edges of the upper front teeth', how: 'A heavy ذ: the back of the tongue also rises.' },
  ذ: { drawing: draw({ 0: [114, 202], 1: [87, 169], 2: [108, 167], 3: [146, 169] }, [[91, 162, 12]], { lips: 11 }), where: 'The tip of the tongue and the edges of the upper front teeth', how: 'Light, with the voice. The tip shows a little.' },
  ث: { drawing: draw({ 0: [114, 202], 1: [87, 169], 2: [108, 167], 3: [146, 169] }, [[91, 162, 12]], { lips: 11 }), where: 'The tip of the tongue and the edges of the upper front teeth', how: 'Light. Only air passes, without a voice.' },
  ف: { drawing: draw({}, [[82, 164, 12]], { lips: 2, biting: 1, jaw: 0 }), where: 'The inside of the lower lip and the edges of the upper front teeth', how: 'The teeth rest lightly on the lip and air passes.' },
  ب: { drawing: draw({}, [[72, 160, 13]], { lips: 0, jaw: 0, air: null }), where: 'Between the two lips', how: 'The lips close firmly, then open with the voice.' },
  م: { drawing: draw({}, [[72, 160, 13], NOSE], { lips: 0, jaw: 0, velum: 1, air: 'nose' }), where: 'Between the two lips', how: 'The lips close and the sound comes through the nose.' },
  و: { drawing: draw({ 4: [180, 158], 5: [208, 160], 6: [222, 196] }, [[64, 160, 14]], { lips: 6, round: 1 }), where: 'Between the two lips', how: 'The lips become round, without closing.' },
  ا: { drawing: draw({ 1: [110, 198], 2: [122, 188], 3: [148, 182], 4: [178, 180], 5: [205, 186] }, [[160, 158, 30]], { lips: 17, jaw: 12 }), where: 'The open space of the mouth and throat', how: 'Nothing touches. The sound is simply made longer.' },
  'ـُو': { drawing: draw({ 4: [180, 158], 5: [208, 160], 6: [222, 196] }, [[160, 148, 26]], { lips: 6, round: 1 }), where: 'The open space of the mouth and throat', how: 'Round lips, and the sound is made longer.' },
  'ـِي': { drawing: draw({ 1: [108, 188], 2: [121, 164], 3: [148, 145], 4: [178, 154], 5: [205, 174] }, [[160, 140, 26]], { lips: 8 }), where: 'The open space of the mouth and throat', how: 'The middle of the tongue rises a little, and the sound is made longer.' }
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const mix = (a: Pose, b: Pose, k: number): Pose => ({
  tongue: a.tongue.map((p, i) => [lerp(p[0], b.tongue[i][0], k), lerp(p[1], b.tongue[i][1], k)]),
  jaw: lerp(a.jaw, b.jaw, k), lips: lerp(a.lips, b.lips, k), round: lerp(a.round, b.round, k), velum: lerp(a.velum, b.velum, k), biting: lerp(a.biting, b.biting, k)
});

/** A smooth line through points */
const curve = (p: Point[]) =>
  p.slice(1).reduce((d, _, i) => {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    return d + `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, ...c].map(n => n.toFixed(1)).join(' ')}`;
  }, `M${p[0].join(' ')}`);

/** The outlines of the head from the side */
export function sidePaths({ tongue, jaw: j, lips, round, velum: v, biting }: Pose) {
  const out = round * 9;
  const back = biting * 9;
  // The upper lip stays, the lower one follows the jaw
  const up = 158 - lips * 0.45;
  const low = 162 + lips * 0.75 - biting * 3;
  const t = tongue.map(([x, y], i): Point => [x, y + (i < 3 ? j * 0.5 : 0)]);
  return {
    face: `M150 20C112 26 92 48 90 72C84 92 54 106 50 118C48 127 64 128 76 128C80 131 82 133 86 135L88 160L88 ${191 + j}C74 ${192 + j} 66 ${200 + j} 65 ${212 + j}C64 ${236 + j} 92 ${250 + j} 134 ${254 + j}C158 ${258 + j} 172 272 176 310L320 310L320 20Z`,
    cavity: `M84 157L100 140C112 128 130 124 150 124L186 124L236 160L250 300L222 300L221 244C190 ${236 + j} 130 ${226 + j} 100 ${206 + j}L86 ${174 + lips * 0.5}Z`,
    // The soft palate closes the way to the nose, or hangs down for ن and م
    velum: `M184 121C${lerp(204, 202, v)} 121 ${lerp(226, 214, v)} ${lerp(124, 136, v)} ${lerp(247, 226, v)} ${lerp(134, 160, v)}C${lerp(249, 230, v)} ${lerp(141, 172, v)} ${lerp(240, 222, v)} ${lerp(143, 174, v)} ${lerp(232, 217, v)} ${lerp(141, 164, v)}C${lerp(216, 206, v)} ${lerp(134, 146, v)} 202 131 184 129Z`,
    tongue: `${curve(t)}L221 262C190 ${250 + j} 146 ${246 + j} 124 ${226 + j}Z`,
    shine: curve(t.slice(1, 6).map(([x, y]) => [x + 3, y + 7])),
    lipUp: `M86 134C76 134 ${68 - out} 140 ${62 - out} 149C${59 - out} 156 ${66 - out} ${up + 2} ${74 - out * 0.7} ${up}C82 ${up - 1} 88 152 88 146Z`,
    lipLow: `M88 ${192 + j}C78 ${192 + j} ${70 - out} ${184 + j * 0.6} ${66 - out + back} ${173 + lips * 0.6}C${63 - out + back} ${low + 2} ${70 - out + back} ${low - 2} ${77 - out * 0.6 + back} ${low}C86 ${low + 3} 90 ${176 + j} 90 ${184 + j}Z`
  };
}

export function airPath({ air, jaw }: Drawing): string {
  if (air === 'nose') return 'M236 284L236 150C234 112 214 92 170 90C130 89 96 104 70 118C58 126 46 134 36 142';
  const open = jaw > 6;
  return `M236 284L236 190C234 160 214 ${open ? 158 : 148} 176 ${open ? 156 : 146}C140 ${open ? 156 : 146} 108 158 82 ${open ? 164 : 160}L34 ${open ? 166 : 160}`;
}

/** The lips from the front */
export function frontPaths({ lips, round, biting }: Pose) {
  const w = lerp(34, 17, round);
  const h = lips * lerp(1, 1.15, round);
  const lip = lerp(8, 10, round);
  const teeth = Math.max(0, Math.min(h * 0.7, 5) * (1 - round) + biting * 6);
  return {
    lips: `M${39 - w} 32C${45 - w * 0.6} ${32 - h - lip} 37 ${28 - h - lip} 45 ${32 - h - lip}C53 ${28 - h - lip} ${45 + w * 0.6} ${32 - h - lip} ${51 + w} 32C${45 + w * 0.6} ${36 + h + lip} ${45 - w * 0.6} ${36 + h + lip} ${39 - w} 32Z`,
    inside: `M${45 - w} 32C${45 - w * 0.5} ${31.4 - h} ${45 + w * 0.5} ${31.4 - h} ${45 + w} 32C${45 + w * 0.5} ${32.6 + h} ${45 - w * 0.5} ${32.6 + h} ${45 - w} 32Z`,
    teeth: teeth > 0.6 ? `M${45 - w * 0.55} ${32 - h * 0.62}Q45 ${32 - h * 0.85} ${45 + w * 0.55} ${32 - h * 0.62}L${45 + w * 0.5} ${32 - h * 0.62 + teeth}Q45 ${33 - h * 0.7 + teeth} ${45 - w * 0.5} ${32 - h * 0.62 + teeth}Z` : ''
  };
}
