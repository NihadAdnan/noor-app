import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HADITH_PART, loadHadithPart, loadHadithStart, type Hadith, type HadithBook, type HadithChapter } from './hadithApi';

export interface FeedChapter {
  book: HadithBook;
  chapter: HadithChapter;
}

/** One chapter, or many after each other, as one long list that arrives in parts */
export function useHadithFeed(chapters: FeedChapter[], from: number, to: number) {
  const parts = useMemo(() => {
    let start = 0;
    return chapters.flatMap(c => {
      const own = Array.from({ length: Math.ceil(c.chapter.count / HADITH_PART) }, (_, part) => ({ ...c, part, start: start + part * HADITH_PART }));
      start += c.chapter.count;
      return own;
    });
  }, [chapters]);
  const total = chapters.reduce((n, c) => n + c.chapter.count, 0);
  const [loaded, setLoaded] = useState<Record<number, Hadith[]>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const asked = useRef(new Set<number>());

  const partOf = useCallback((index: number) => {
    let [low, high] = [0, parts.length - 1];
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (parts[mid].start <= index) low = mid;
      else high = mid - 1;
    }
    return low;
  }, [parts]);

  // Also the two parts after the last one, so that they are there when the reader gets to them
  const first = from < 0 ? 0 : partOf(from);
  const last = Math.min(parts.length - 1, partOf(Math.min(total, to) - 1) + 2);
  useEffect(() => {
    if (from < 0) return;
    for (let p = first; p <= last; p++) {
      if (asked.current.has(p)) continue;
      asked.current.add(p);
      const { book, chapter, part } = parts[p];
      if (part === 0) loadHadithStart(book.id, chapter.id).then(items => setLoaded(now => (now[p] ? now : { ...now, [p]: items })), () => {});
      loadHadithPart(book.id, chapter.id, part).then(
        items => setLoaded(now => ({ ...now, [p]: items })),
        () => {
          asked.current.delete(p);
          setFailed(true);
        }
      );
    }
  }, [from, first, last, attempt, parts]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt(n => n + 1);
  }, []);
  /** The hadith at a place in the list, if it has arrived, and the chapter it is in */
  const at = (index: number) => {
    const p = partOf(index);
    const { book, chapter, part, start } = parts[p];
    return { book, chapter, isFirst: part === 0 && index === start, hadith: loaded[p]?.[index - start] };
  };
  return { at, total, failed, retry };
}
