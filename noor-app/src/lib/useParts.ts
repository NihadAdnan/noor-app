import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * A long list that arrives in parts. Asks for the parts that cover `from`–`to`, and for the one after them,
 * so that it is already there when the reader gets to it.
 */
export function useParts<T>(total: number, size: number, from: number, to: number, load: (part: number) => Promise<T[]>) {
  const [parts, setParts] = useState<Record<number, T[]>>({});
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const asked = useRef(new Set<number>());
  const read = useRef(load);

  const first = Math.floor(from / size);
  const last = Math.min(Math.ceil(total / size) - 1, Math.floor((to - 1) / size) + 1);
  useEffect(() => {
    if (from < 0) return;
    const requests = asked.current;
    for (let p = first; p <= last; p++) {
      if (requests.has(p)) continue;
      requests.add(p);
      read.current(p).then(
        items => setParts(now => ({ ...now, [p]: items })),
        () => {
          requests.delete(p);
          setFailed(true);
        }
      );
    }
  }, [from, first, last, attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setAttempt(n => n + 1);
  }, []);
  const at = useMemo(() => (index: number): T | undefined => parts[Math.floor(index / size)]?.[index % size], [parts, size]);
  return { at, failed, retry };
}
