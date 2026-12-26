import type { RefObject } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { digits, t } from '../lib/i18n';

interface PagerProps {
  /** Zero-based */
  page: number;
  pageSize: number;
  total: number;
  label: string;
  /** Start of the list, brought back into view when the page changes */
  top: RefObject<HTMLElement | null>;
  onPage: (page: number) => void;
}

/** Page numbers with previous / next. Made for lists of up to about twelve pages: two rows on a phone, so every number is wide enough to tap. */
export function Pager({ page, pageSize, total, label, top, onPage }: PagerProps) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const open = (next: number) => {
    onPage(next);
    top.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <nav className="pager" aria-label={label}>
      <div className="pager-pages" style={{ ['--pages' as string]: pages, ['--half' as string]: pages > 6 ? Math.ceil(pages / 2) : pages }}>
        {Array.from({ length: pages }, (_, i) => (
          <button
            key={i}
            className={`pager-page tabular-nums ${i === page ? 'active' : ''}`}
            aria-label={t('Page {i}', { i: i + 1 })}
            aria-current={i === page ? 'page' : undefined}
            onClick={() => open(i)}
          >
            {digits(i + 1)}
          </button>
        ))}
      </div>
      <div className="row-between">
        <button className="btn btn-outline" disabled={page === 0} onClick={() => open(page - 1)}>
          <ChevronLeft size={16} /> {t('Previous')}
        </button>
        <span className="text-xs muted tabular-nums">
          {t('{from}–{to} of {total}', { from: page * pageSize + 1, to: Math.min(total, (page + 1) * pageSize), total })}
        </span>
        <button className="btn btn-outline" disabled={page === pages - 1} onClick={() => open(page + 1)}>
          {t('Next')} <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
