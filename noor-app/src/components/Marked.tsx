import { findWords, markWords, type Piece } from '../lib/searchQuery';

const show = (pieces: Piece[]) => pieces.map((p, i) => (p.isHit ? <mark key={i}>{p.text}</mark> : p.text));

/** A text with the searched words marked. short: it begins a little before the first of them */
export function Marked({ text, words, short }: { text: string; words: string[]; short?: boolean }) {
  const at = short ? findWords(text, words).at : 0;
  const from = at > 70 ? text.indexOf(' ', at - 60) + 1 : 0;
  return <>{from > 0 && '…'}{show(markWords(text.slice(from), words))}</>;
}
