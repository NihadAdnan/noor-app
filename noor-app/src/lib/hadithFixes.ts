import FIXES from '../data/hadithFixes.json';
import type { Hadith } from './hadithApi';

/*
 * Corrections to the hadith library, found by comparing every hadith with a second and a third copy
 * (see "Hadith corrections" in HANDOVER.md). They live in the app because library files never change once
 * published. A text is only ever moved to its own hadith, completed from another copy, or left out; none is written by us.
 *
 * hadithFixes.json: book → first number of the hadith → what replaces its Arabic (a), English (e) or Bangla (b);
 * '' = the text belonged to another hadith and its own is missing. part = the Bangla covers only a part.
 */

type Fix = Partial<Pick<Hadith, 'a' | 'e' | 'b' | 'part'>>;

const inBangla = (n: string) => n.replace(/\d/g, d => String.fromCharCode(0x09e6 + Number(d)));

/** Bukhari's Bangla often begins with the chapter's heading; the hadith starts at its own printed number, "৩৫২২." */
function withoutHeading(h: Hadith): string {
  let start = -1;
  let length = 0;
  for (const n of h.n) {
    const found = new RegExp(`(?<![০-৯/-])${inBangla(n.replace(/[a-z]$/, ''))}(?:-[০-৯]+)?\\s?[.।]\\s*`).exec(h.b);
    if (found && (start < 0 || found.index < start)) [start, length] = [found.index, found[0].length];
  }
  const rest = h.b.slice(start + length);
  return start < 0 || !rest.trim() ? h.b : rest;
}

export function correctHadith(book: string, h: Hadith): Hadith {
  const fix = (FIXES as Record<string, Record<string, Fix>>)[book]?.[h.n[0] ?? `x${h.x}`];
  const now = fix ? { ...h, ...fix } : h;
  if (book !== 'bukhari' || !now.b) return now;
  const b = withoutHeading(now);
  return b === now.b ? now : { ...now, b };
}
