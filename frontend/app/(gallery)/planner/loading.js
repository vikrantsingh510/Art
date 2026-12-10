import { Skeleton } from '@/components/loading';

export default function PlannerLoading() {
  return (
    <div className="page-shell pt-12 md:pt-16 pb-24" role="status" aria-live="polite" aria-label="Loading gallery wall planner">
      <Skeleton className="h-3 w-40 mb-4" />
      <Skeleton className="h-10 w-80 mb-3" />
      <Skeleton className="h-4 w-full max-w-xl mb-10" />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-7">
        <Skeleton className="w-full min-h-[22rem]" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </div>
  );
}
