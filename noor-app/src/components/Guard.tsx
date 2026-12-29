import { Component, type ReactNode } from 'react';
import { t } from '../lib/i18n';
import { Empty } from './ui';

/** If something inside breaks, the rest of the app stays. quiet: the broken part is left out without a word. */
export class Guard extends Component<{ children: ReactNode; quiet?: boolean }, { isBroken: boolean }> {
  state = { isBroken: false };

  static getDerivedStateFromError() {
    return { isBroken: true };
  }

  render() {
    if (!this.state.isBroken) return this.props.children;
    if (this.props.quiet) return null;
    return (
      <main className="guard">
        <Empty action={<button type="button" className="btn btn-primary" onClick={() => location.reload()}>{t('Try again')}</button>}>
          {t('Something went wrong. Please try again.')}
        </Empty>
      </main>
    );
  }
}
