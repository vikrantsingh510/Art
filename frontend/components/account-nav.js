'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ACCOUNT_NAV_LINKS, isAccountNavActive } from '@/lib/account-nav';

export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav className="account-nav" aria-label="Collector dossier">
      {ACCOUNT_NAV_LINKS.map((link) => {
        const active = isAccountNavActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={active
              ? 'account-nav-link block label-md pl-3 -ml-3 border-l border-primary text-primary'
              : 'account-nav-link block label-md pl-3 -ml-3 border-l border-transparent text-on-surface-variant hover:text-primary'}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
