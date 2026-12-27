import type { RefObject } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { digits, t } from '../lib/i18n';

interface PagerProps {
  /** Zero-based */
  page: number;
  pageSize: number;
  total: number;
  label: string;
  /** Start of the list, brought back into view when the page changes */
  top: RefObject<HTMLElement | null>;
  /** What is on a page, from its first to its last item */
  describe?: (first: number, last: number) => string;
  onPage: (page: number) => void;
}

/** One bar: back, where you are, on. Touching the middle opens the list of all pages. */
export function Pager({ page, pageSize, total, label, top, describe, onPage }: PagerProps) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const open = (next: number) => {
    onPage(next);
    top.current?.scrollIntoView({ block: 'start' });
  };
  const contents = (i: number) => {
    const first = i * pageSize;
    const last = Math.min(total, first + pageSize) - 1;
    const range = first === last ? digits(first + 1) : digits(`${first + 1}–${last + 1}`);
    return { range, name: describe?.(first, last) };
  };
  const now = contents(page);

  return (
    <nav className="pager" aria-label={label}>
      <button type="button" className="pager-step" disabled={page === 0} aria-label={t('Previous page')} onClick={() => open(page - 1)}>
        <ChevronLeft size={22} />
      </button>
      <div className="pager-now">
        <span className="pager-name" aria-hidden="true">
          {now.name ?? t('{from}–{to} of {total}', { from: page * pageSize + 1, to: Math.min(total, (page + 1) * pageSize), total })}
        </span>
        <span className="pager-page tabular-nums" aria-hidden="true">
          {t('Page {page} of {pages}', { page: page + 1, pages })} <ChevronDown size={14} />
        </span>
        <select value={page} aria-label={t('Go to page')} onChange={e => open(Number(e.target.value))}>
          {Array.from({ length: pages }, (_, i) => {
            const { range, name } = contents(i);
            return <option key={i} value={i}>{name ? `${range}  ${name}` : `${t('Page {i}', { i: i + 1 })}  (${range})`}</option>;
          })}
        </select>
      </div>
      <button type="button" className="pager-step" disabled={page === pages - 1} aria-label={t('Next page')} onClick={() => open(page + 1)}>
        <ChevronRight size={22} />
      </button>
    </nav>
  );
}
