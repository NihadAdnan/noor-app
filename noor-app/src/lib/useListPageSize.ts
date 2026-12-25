import { useSyncExternalStore } from 'react';

/** Same width at which .grid-2 becomes two columns */
const twoColumns = window.matchMedia('(min-width: 680px)');

const subscribe = (onChange: () => void) => {
  twoColumns.addEventListener('change', onChange);
  return () => twoColumns.removeEventListener('change', onChange);
};

/** Items per page for a .grid-2 list: short enough to scroll on a phone, enough to fill a laptop page. */
export function useListPageSize(): number {
  return useSyncExternalStore(subscribe, () => (twoColumns.matches ? 20 : 12));
}
