import type { RefObject } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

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

/** Page numbers with previous / next. Made for lists of up to about ten pages, so all numbers fit on a phone. */
export function Pager({ page, pageSize, total, label, top, onPage }: PagerProps) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const open = (next: number) => {
    onPage(next);
    top.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <nav className="pager" aria-label={label}>
      <div className="pager-pages" style={{ gridTemplateColumns: `repeat(${pages}, minmax(0, 44px))` }}>
        {Array.from({ length: pages }, (_, i) => (
          <button
            key={i}
            className={`pager-page tabular-nums ${i === page ? 'active' : ''}`}
            aria-label={`Page ${i + 1}`}
            aria-current={i === page ? 'page' : undefined}
            onClick={() => open(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="row-between">
        <button className="btn btn-outline" disabled={page === 0} onClick={() => open(page - 1)}>
          <ChevronLeft size={16} /> Previous
        </button>
        <span className="text-xs muted tabular-nums">
          {page * pageSize + 1}–{Math.min(total, (page + 1) * pageSize)} of {total}
        </span>
        <button className="btn btn-outline" disabled={page === pages - 1} onClick={() => open(page + 1)}>
          Next <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
