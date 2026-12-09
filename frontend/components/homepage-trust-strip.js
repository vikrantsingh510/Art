function TrustIcon({ name }) {
  if (name === 'original') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect x="7" y="4" width="18" height="24" />
        <path d="M11 12h10M11 17h7" />
      </svg>
    );
  }
  if (name === 'salon') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M6 14 16 6l10 8v12H6Z" />
        <path d="M13 26v-8h6v8" />
      </svg>
    );
  }
  if (name === 'provenance') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M8 7h16v18H8Z" />
        <path d="M12 13h8M12 18h5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="12" r="5" />
      <path d="M7 26c1.4-5 4.8-8 9-8s7.6 3 9 8" />
    </svg>
  );
}

const TRUST_ITEMS = [
  {
    icon: 'original',
    title: 'One-of-one originals',
    detail: 'Each listed work is unique.',
  },
  {
    icon: 'salon',
    title: 'Atelier-direct',
    detail: 'A single-owner salon, not a marketplace.',
  },
  {
    icon: 'provenance',
    title: 'Provenance with the house',
    detail: 'Certificates stay atelier-controlled.',
  },
  {
    icon: 'enquiry',
    title: 'Talk to the salon',
    detail: 'Enquiries through Contact.',
  },
];

export function HomepageTrustStrip() {
  return (
    <section className="home-trust" aria-label="How the salon works">
      {TRUST_ITEMS.map((item) => (
        <div key={item.title}>
          <TrustIcon name={item.icon} />
          <span>
            <b>{item.title}</b>
            <span className="home-trust-detail">{item.detail}</span>
          </span>
        </div>
      ))}
    </section>
  );
}
