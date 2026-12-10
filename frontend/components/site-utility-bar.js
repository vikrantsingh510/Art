import Link from 'next/link';
import { CurrencySelect } from './currency-select';

export function SiteUtilityBar({ user }) {
  return (
    <div className="site-util">
      <div className="site-wrap page-shell">
        <div className="site-util-currency">
          <span className="mute">Prices in</span>
          <CurrencySelect variant="util" />
        </div>
        <span className="site-util-note mute">Original Indian art · insured worldwide delivery</span>
        <nav aria-label="Utility">
          <Link href="/contact">Speak to an art advisor</Link>
          <Link href={user ? '/account' : '/auth/login'}>{user ? 'Account' : 'Sign in'}</Link>
          {user?.isAdmin ? <Link href="/admin">Console</Link> : null}
        </nav>
      </div>
    </div>
  );
}
