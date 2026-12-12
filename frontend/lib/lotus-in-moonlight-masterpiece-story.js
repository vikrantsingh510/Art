/**
 * Canonical Inside a Masterpiece story for the published work
 * "Lotus in Moonlight" (Rahul Subramaniam).
 *
 * Copy is drawn from the artwork’s own listing (title, medium, technique,
 * dimensions, year, description and story) plus visual observation of the
 * primary catalogue photograph. It does not import prototype Tanjore claims.
 */
export const LOTUS_IN_MOONLIGHT_ARTWORK_ID = '8f3171f4-acbf-4024-a8d8-c7471b3644d5';

export const MASTERPIECE_FULL_FRAME = Object.freeze({
  x: 0,
  y: 0,
  width: 1,
  height: 1,
});

export const LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY = {
  introLabel: 'Inside a masterpiece',
  introHeading: 'Step inside Lotus in Moonlight',
  introDescription:
    'A scroll-driven journey into one oil painting. Rahul Subramaniam painted Lotus in Moonlight in 2020 — 90 × 120 cm, oil colours on canvas — with impasto, palette knife and layered brushwork. Scroll slowly and the view travels through the moon, the open flower and the foliage that hold the work together.',
  steps: [
    {
      heading: 'Lotus in Moonlight',
      description:
        'A magnificent white lotus stands against a deep teal ground, lit by a radiant golden moon. The listing describes a botanical composition of light, texture and colour. Keep scrolling to step inside.',
      region: { ...MASTERPIECE_FULL_FRAME },
    },
    {
      heading: 'The golden moon',
      description:
        'The listing names this disc a luminous golden moon: enlightenment, wisdom and the passage of time. Warm gold is laid in thick, broken strokes so the disc reads as light rather than a flat circle.',
      region: { x: 0.46, y: 0.02, width: 0.52, height: 0.42 },
    },
    {
      heading: 'The heart of the bloom',
      description:
        'At the centre of the open flower, a gold-tipped seed pod holds the eye. The listing calls this a magnificent white lotus; the inner rings of petal and pod are where the composition comes to rest.',
      region: { x: 0.36, y: 0.28, width: 0.32, height: 0.26 },
    },
    {
      heading: 'Creamy petals',
      description:
        'Creamy white petals are built up in layers, with gold catching along some edges. The recorded technique is impasto, palette knife and layered brushwork — the surface is meant to be read as paint, not as a printed petal.',
      region: { x: 0.1, y: 0.16, width: 0.64, height: 0.52 },
    },
    {
      heading: 'Emerald foliage',
      description:
        'Broad leaves in rich emerald fill the lower left, with shimmering gold accents on the turned edges. The listing sets this foliage against the teal night so the flower has a place to rise from.',
      region: { x: 0, y: 0.5, width: 0.56, height: 0.5 },
    },
    {
      heading: 'Unopened buds',
      description:
        'Two closed buds stand on slender stems, one at the upper left and one at the lower right, still tight while the central flower is fully open. This stop looks at the lower bud in the same gold light.',
      region: { x: 0.58, y: 0.52, width: 0.4, height: 0.46 },
    },
    {
      heading: 'Step back',
      description:
        'Seen whole, moon, flower, leaves and buds hold together. The listing’s own close is resilience, purity, and the beauty that emerges from stillness — a work to look at slowly, then to live with.',
      region: { ...MASTERPIECE_FULL_FRAME },
    },
  ],
};

export function lotusInMoonlightStoryPutBody({ enabled = false } = {}) {
  return {
    enabled,
    introLabel: LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.introLabel,
    introHeading: LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.introHeading,
    introDescription: LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.introDescription,
    steps: LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.steps.map((step) => ({
      heading: step.heading,
      description: step.description,
      region: { ...step.region },
    })),
  };
}
