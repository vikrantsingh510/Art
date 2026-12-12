import { SignsOfTheHandStage } from '@/components/signs-of-the-hand-stage';
import {
  SIGNS_OF_THE_HAND_COPY,
  SIGNS_OF_THE_HAND_FRAGMENT,
  isSignsOfTheHandAvailable,
} from '@/lib/signs-of-the-hand';

export function ArtworkHandSigns({ artwork }) {
  const available = isSignsOfTheHandAvailable(artwork);

  return (
    <section
      className="artwork-hand-signs"
      id={SIGNS_OF_THE_HAND_FRAGMENT}
      data-testid="artwork-hand-signs"
      aria-labelledby="artwork-hand-signs-heading"
    >
      <p className="label-sm text-patina">Buy with confidence</p>
      <h2 id="artwork-hand-signs-heading" className="font-display text-2xl italic">
        {SIGNS_OF_THE_HAND_COPY.listLabel}
      </h2>
      {available ? (
        <SignsOfTheHandStage artwork={artwork} />
      ) : (
        <p className="signs-empty-note" data-testid="signs-of-the-hand-empty">
          {SIGNS_OF_THE_HAND_COPY.missingArtworkDescription}
        </p>
      )}
    </section>
  );
}

export default ArtworkHandSigns;
