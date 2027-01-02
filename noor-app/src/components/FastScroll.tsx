import { useEffect, useRef, useState } from 'react';
import { ChevronsUpDown } from 'lucide-react';

/*
 * For long lists, instead of pages: a handle at the side that appears while scrolling. Pulled up or down, it goes through the
 * whole list and says where it is. It works by itself on every page whose items carry data-jump="what to say".
 */

const FEWEST = 18;
const items = () => [...document.querySelectorAll<HTMLElement>('.main-container [data-jump]')];

/** Free space for the handle: below the top, above the menu */
function track() {
  const dock = document.querySelector('.dock')?.getBoundingClientRect();
  return { top: 72, bottom: (dock?.height ? dock.top : window.innerHeight) - 28 };
}

export function FastScroll() {
  const [at, setAt] = useState<{ y: number; text: string } | null>(null);
  const [isHeld, setHeld] = useState(false);
  const held = useRef(false);
  const list = useRef<HTMLElement[]>([]);

  useEffect(() => {
    let hide = 0;
    let frame = 0;
    let lastY = window.scrollY;
    const look = () => {
      frame = 0;
      const moved = Math.abs(window.scrollY - lastY);
      lastY = window.scrollY;
      if (held.current || moved === 0) return;
      const all = items();
      if (all.length < FEWEST || document.documentElement.scrollHeight < window.innerHeight * 2.5) return setAt(null);
      // The first item that is still in view; the items stand in order, so half of them can be left out each time
      let [low, high] = [0, all.length - 1];
      while (low < high) {
        const mid = (low + high) >> 1;
        if (all[mid].getBoundingClientRect().bottom > 90) high = mid;
        else low = mid + 1;
      }
      const { top, bottom } = track();
      setAt({ y: top + (low / (all.length - 1)) * (bottom - top), text: all[low].dataset.jump ?? '' });
      window.clearTimeout(hide);
      hide = window.setTimeout(() => !held.current && setAt(null), 1600);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(look);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(hide);
      cancelAnimationFrame(frame);
    };
  }, []);

  const goTo = (clientY: number) => {
    const all = list.current;
    if (!all.length) return;
    const { top, bottom } = track();
    const y = Math.min(bottom, Math.max(top, clientY));
    const item = all[Math.round(((y - top) / (bottom - top)) * (all.length - 1))];
    setAt({ y, text: item.dataset.jump ?? '' });
    item.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  const letGo = () => {
    if (!held.current) return;
    held.current = false;
    setHeld(false);
    window.setTimeout(() => !held.current && setAt(null), 900);
  };

  if (!at) return null;
  return (
    // The list itself is there for keyboards and screen readers; this is only a faster hand
    <div className={`fast-scroll${isHeld ? ' is-held' : ''}`} style={{ top: at.y }} aria-hidden="true">
      {isHeld && at.text && <span className="fast-scroll-text">{at.text}</span>}
      <span
        className="fast-scroll-grip"
        onPointerDown={e => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          list.current = items();
          held.current = true;
          setHeld(true);
          goTo(e.clientY);
        }}
        onPointerMove={e => held.current && goTo(e.clientY)}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <i><ChevronsUpDown size={18} /></i>
      </span>
    </div>
  );
}
