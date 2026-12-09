import Link from 'next/link';

export function SiteUtilityBar({ user }) {
  return (
    <div className="site-util">
      <div className="site-wrap page-shell">
        <label className="site-util-currency">
          <span className="mute">Prices in</span>
          <select aria-label="Currency" disabled defaultValue="INR">
            <option value="INR">INR (₹)</option>
          </select>
        </label>
        <span className="site-util-note mute">Original handmade artworks · atelier-direct</span>
        <nav aria-label="Utility">
          <Link href="/contact">Speak to an art advisor</Link>
          <Link href={user ? '/account' : '/auth/login'}>{user ? 'Account' : 'Sign in'}</Link>
          {user?.isAdmin ? <Link href="/admin">Console</Link> : null}
        </nav>
      </div>
    </div>
  );
}
