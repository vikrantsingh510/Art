import Link from 'next/link';

export function SiteBreadcrumbs({ items = [] }) {
  const crumbs = items.filter((item) => item?.label);
  if (crumbs.length === 0) {
    return null;
  }

  return (
    <nav className="site-crumbs" aria-label="Breadcrumb">
      <ol>
        {crumbs.map((item, index) => {
          const last = index === crumbs.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {index > 0 ? <span className="site-crumbs-sep" aria-hidden="true"> / </span> : null}
              {last || !item.href ? (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              ) : (
                <Link href={item.href}>{item.label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
