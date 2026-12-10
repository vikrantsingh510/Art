import Link from 'next/link';
import Image from 'next/image';
import { publicStorageUrl } from '@/lib/media';
import { ImagePlaceholder } from './loading';

export function JournalCard({ blog, variant = 'listing' }) {
  const coverUrl = publicStorageUrl(blog.coverImagePath);
  const excerpt = typeof blog.excerpt === 'string' ? blog.excerpt.trim() : '';
  const href = `/journal/${blog.slug}`;

  if (variant === 'homepage') {
    return (
      <article className="home-journal-card">
        <Link href={href} className="home-journal-card-link">
          <div className="home-journal-card-media editorial-image-hover">
            {coverUrl ? (
              <Image
                src={coverUrl}
                alt={blog.coverAltText || blog.title}
                fill
                unoptimized
                sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                className="object-cover"
              />
            ) : (
              <span className="home-journal-card-media-empty" aria-hidden="true" />
            )}
          </div>
          <h3 className="home-journal-card-title font-display">{blog.title}</h3>
          {excerpt ? <p className="home-journal-card-excerpt">{excerpt}</p> : null}
        </Link>
      </article>
    );
  }

  const published = blog.publishedAt
    ? new Date(blog.publishedAt).toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    : null;

  return (
    <article className="border-t border-fillet pt-6 space-y-4">
      <Link href={href} className="editorial-card-link block space-y-4">
        {coverUrl ? (
          <div className="editorial-image-hover relative aspect-[16/9] overflow-hidden bg-surface-container-low">
            <Image
              src={coverUrl}
              alt={blog.coverAltText || blog.title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        ) : (
          <ImagePlaceholder className="max-w-md" label="No cover" />
        )}
        {published ? <p className="label-sm text-patina">{published}</p> : null}
        <h2 className="editorial-card-title font-display text-3xl italic leading-tight">{blog.title}</h2>
        {excerpt ? (
          <p className="text-[15px] leading-6 text-on-surface-variant">{excerpt}</p>
        ) : null}
        <p className="editorial-card-cta label-sm text-bronze">Read the entry</p>
      </Link>
    </article>
  );
}
