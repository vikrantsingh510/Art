import { ArtworkGridSkeleton, Skeleton } from '@/components/loading';

export default function WishlistLoading() {
  return (
    <div className="space-y-8">
      <Skeleton className="h-10 w-40" />
      <ArtworkGridSkeleton count={4} className="artwork-listing-grid" />
    </div>
  );
}
