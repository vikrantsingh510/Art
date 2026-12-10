import { Skeleton } from '@/components/loading';

export default function VirtualGalleryLoading() {
  return (
    <div className="page-shell pt-12 md:pt-16 pb-24" role="status" aria-live="polite" aria-label="Loading virtual gallery">
      <Skeleton className="h-3 w-40 mb-4" />
      <Skeleton className="h-10 w-80 mb-3" />
      <Skeleton className="h-4 w-full max-w-xl mb-10" />
      <Skeleton className="w-full min-h-[22rem] md:min-h-[32rem]" />
      <div className="mt-4 flex flex-wrap gap-3">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-10 w-40" />
      </div>
    </div>
  );
}
