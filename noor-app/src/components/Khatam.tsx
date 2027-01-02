import { star } from '../lib/khatam';

/** A small khatam between two passages, like the marks that part verses in a mushaf. */
export function KhatamRule() {
  return (
    <div className="khatam-rule" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 22 22">
        <polygon points={star(11, 10)} />
        <circle cx="11" cy="11" r="3" />
      </svg>
    </div>
  );
}
