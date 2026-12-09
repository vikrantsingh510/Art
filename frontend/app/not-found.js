import { Button } from '@/components/ui';

export default function RootNotFound() {
  return (
    <div className="site-not-found">
      <p className="kick">404</p>
      <h1 className="font-display">This page is not in the salon.</h1>
      <p className="mute">The path does not match a published artwork, article or house page.</p>
      <div className="mt-8 flex justify-center">
        <Button href="/">Return home</Button>
      </div>
    </div>
  );
}
