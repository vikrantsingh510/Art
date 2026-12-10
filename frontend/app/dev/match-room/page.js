import { notFound } from 'next/navigation';
import { MatchRoomStudio } from '@/components/match-room-studio';

export const metadata = { title: 'Match my room colour detection' };

export default function MatchRoomColourDevPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <main className="min-h-screen bg-surface text-on-surface px-6 py-12 md:px-16">
      <p className="label-sm text-patina">Development only · Phase 3 recommendations</p>
      <h1 className="font-display text-4xl mt-4">Match my room</h1>
      <p className="mt-4 text-sm max-w-3xl text-on-surface-variant">
        Client-side palette engine with Harmonise and Statement Contrast from the published collection. Photographs are not uploaded.
      </p>
      <p className="notice mt-6">
        Isolated preview. The customer-facing experience is /match-my-room.
      </p>
      <div className="mt-10">
        <MatchRoomStudio />
      </div>
    </main>
  );
}
