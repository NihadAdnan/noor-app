import { useCallback, useEffect, useRef, type RefObject } from 'react';

/*
 * Moves a text past the reader at the pace of reading. The line that is read stands a third down the page. When the reader
 * scrolls, it waits, and then goes on from the place they scrolled to.
 */

/** Letters a second of somebody who reads calmly. Bangla writes its vowel signs as letters of their own. */
const LETTERS = { en: 15, bn: 15 };
export const PACES = { slow: 0.7, normal: 1, fast: 1.45 };
export type Pace = keyof typeof PACES;

const LINE = 0.34;
/** After the last touch */
const WAIT_MS = 1800;

interface Reading {
  /** The part that scrolls */
  body: RefObject<HTMLElement | null>;
  /** The text inside it */
  text: RefObject<HTMLElement | null>;
  isOn: boolean;
  lang: 'en' | 'bn';
  pace: Pace;
  /** 0–1, a few times a second */
  onProgress: (part: number) => void;
  onEnd: () => void;
}

export function useReadingPace({ body, text, isOn, lang, pace, onProgress, onEnd }: Reading) {
  const calls = useRef({ onProgress, onEnd });
  useEffect(() => {
    calls.current = { onProgress, onEnd };
  });
  /** How much of the text has been read. Kept while it is paused. */
  const part = useRef(0);
  /** Seconds before it begins */
  const lead = useRef(0);
  const speed = useRef(PACES[pace]);
  useEffect(() => {
    speed.current = PACES[pace];
  }, [pace]);

  useEffect(() => {
    const [box, words] = [body.current, text.current];
    if (!isOn || !box || !words) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const seconds = Math.max(4, (words.textContent?.length ?? 0) / LETTERS[lang]);
    let [frame, last, told, heldUntil, moved, isDown] = [0, performance.now(), 0, 0, box.scrollTop, false];
    let isMoved = true;
    const place = () => words.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    /** Where the reading line stands now, as a part of the text */
    const fromScroll = () => {
      // Near the top the reader begins with the first line, not with the one a third down
      const line = box.scrollTop + Math.min(box.scrollTop, box.clientHeight * LINE);
      return Math.min(1, Math.max(0, (line - place()) / words.offsetHeight));
    };
    const hold = (e: Event) => {
      if (e.type === 'pointerdown' || e.type === 'touchstart') isDown = true;
      if (e.type === 'pointerup' || e.type === 'touchend' || e.type === 'touchcancel' || e.type === 'pointercancel') isDown = false;
      isMoved = false;
      heldUntil = performance.now() + WAIT_MS;
    };
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      // After the app was in the background, the time in between was not read
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (isDown || now < heldUntil) return;
      if (!isMoved) {
        isMoved = true;
        // Only if they really scrolled: a touch alone leaves the place as it was
        if (Math.abs(box.scrollTop - moved) > 24) {
          part.current = fromScroll();
          lead.current = 0;
        }
        moved = box.scrollTop;
      }
      if (lead.current > 0) {
        lead.current -= passed * speed.current;
        return;
      }
      part.current = Math.min(1, part.current + (passed * speed.current) / seconds);
      const line = place() + part.current * words.offsetHeight;
      if (calm) {
        if (line > box.scrollTop + box.clientHeight * 0.85) box.scrollTop = line - box.clientHeight * 0.1;
        moved = box.scrollTop;
      } else {
        const goal = Math.max(moved, line - box.clientHeight * LINE);
        // Smaller steps than a pixel are added up
        if (goal > moved) {
          moved += Math.min(goal - moved, Math.max(0.3, (goal - moved) * 0.08));
          box.scrollTop = moved;
        }
      }
      if (now - told > 200) {
        told = now;
        calls.current.onProgress(part.current);
      }
      if (part.current >= 1) {
        cancelAnimationFrame(frame);
        calls.current.onEnd();
      }
    };
    const events = ['wheel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'pointercancel', 'keydown'];
    events.forEach(name => box.addEventListener(name, hold, { passive: true }));
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      events.forEach(name => box.removeEventListener(name, hold));
    };
  }, [isOn, body, text, lang]);

  /** For another text */
  return useCallback((seconds: number) => {
    part.current = 0;
    lead.current = seconds;
  }, []);
}
