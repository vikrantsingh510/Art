const SOURCES = {
  horizontal: '/brand/art-nzuri-logo-horizontal.svg',
  reverse: '/brand/art-nzuri-logo-horizontal-reverse.svg',
  stacked: '/brand/art-nzuri-logo-stacked.svg',
  emblem: '/brand/art-nzuri-emblem.svg',
};

export function BrandLogo({ variant = 'horizontal', className = '', alt = 'Art Nzuri' }) {
  const emblem = variant === 'emblem';
  return (
    // Brand marks are local SVGs; next/image is not used for vector logos.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={SOURCES[variant] || SOURCES.horizontal}
      alt={alt}
      className={className}
      width={emblem ? 56 : 240}
      height={emblem ? 70 : 62}
      decoding="async"
    />
  );
}
