import { MatchRoomStudio } from '@/components/match-room-studio';
import { SiteBreadcrumbs } from '@/components/site-breadcrumbs';
import { PageIntro } from '@/components/ui';

export const metadata = {
  title: 'Match my room',
  description: 'Upload a photo of your room, or pick its main wall colour.',
};

export default function MatchMyRoomPage() {
  return (
    <div className="match-room-page pb-24" data-testid="match-my-room-page">
      <div className="page-shell pt-6">
        <SiteBreadcrumbs items={[{ href: '/', label: 'Home' }, { label: 'Match my room' }]} />
      </div>
      <PageIntro
        eyebrow="Gallery technology"
        title="Match my room"
        description="Upload a photo of your room, or pick its main wall colour."
      />
      <div className="page-shell">
        <MatchRoomStudio />
      </div>
    </div>
  );
}
