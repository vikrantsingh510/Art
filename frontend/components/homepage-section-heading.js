import Link from 'next/link';

export function HomepageSectionHeading({
  kick,
  title,
  titleId,
  description,
  href,
  linkLabel,
}) {
  return (
    <div className="home-hd">
      <div>
        {kick ? <p className="home-kick">{kick}</p> : null}
        <h2 id={titleId} className="font-display">
          {title}
        </h2>
        {description ? <p className="home-hd-copy">{description}</p> : null}
      </div>
      {href && linkLabel ? (
        <Link href={href} className="home-hd-link">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}
