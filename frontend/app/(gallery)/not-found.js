import { Button } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="site-not-found">
      <p className="kick">404</p>
      <h1 className="font-display">This gallery wall is empty.</h1>
      <p className="mute">The page or artwork could not be found.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Button href="/explore">Return to the collection</Button>
        <Button href="/" variant="secondary">Home</Button>
      </div>
    </div>
  );
}
