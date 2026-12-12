export const AUTHENTICITY_LEDGER_ROUTE = '/authenticity-ledger';
export const AUTHENTICITY_LEDGER_VERIFY_HREF = '/verify';
export const SAMPLE_LEDGER_GENESIS = '0'.repeat(64);
export const SAMPLE_LEDGER_TAMPER_BY = 'An unknown workshop';

export const AUTHENTICITY_LEDGER_COPY = {
  breadcrumb: 'Authenticity ledger',
  kick: 'Buy with confidence',
  title: 'How the house records a certificate',
  description:
    'Art Nzuri keeps a house authenticity registry for issued works. A certificate number can be checked on this site. Registry verification is not blockchain, not laboratory authentication, and not a record of ownership transfers.',
  registryTitle: 'The Art Nzuri authenticity registry',
  lookupKick: 'Check a certificate',
  lookupTitle: 'Look up an issued Art Nzuri number',
  lookupNote:
    'This lookup uses the house authenticity registry. A valid result confirms the number and the snapshot recorded at issuance. The registry does not publish an ownership chain, blockchain proof, or laboratory authentication.',
  demoKick: 'Illustrative demonstration',
  demoTitle: 'A sample chain, so you can see how a break is flagged',
  demoModelNote:
    'This is a simplified educational hash chain in your browser. It is not the production certificate verification algorithm, and it does not read the house registry.',
  demoDisclosure:
    'Illustrative demonstration — these sample records are not actual artwork history or entries from the Art Nzuri registry.',
  demoVerify: 'Verify the sample chain',
  demoTamper: 'Try to tamper with a sample record',
  demoRestore: 'Restore the original sample',
  demoPass: 'All sample records match their educational fingerprints. Nothing in this illustration has been altered.',
  demoFailPrefix: 'Sample record',
  demoFailSuffix:
    'no longer matches its educational fingerprint, so it and everything after it are flagged in this illustration.',
  demoUnavailable: 'This browser cannot run the educational hash demonstration.',
  capabilitiesKick: 'What the house actually records',
  capabilitiesTitle: 'Persisted registry facts, stated plainly',
  verifyCta: 'Verify a certificate',
  handmadeCta: 'Original or print?',
  signsCta: 'Signs of the hand',
};

export const AUTHENTICITY_LEDGER_EXPLAINERS = [
  {
    title: 'What the registry is',
    body: 'The registry is Art Nzuri’s own record of certificates it has issued. It lives on the house servers. It is not a public blockchain, not a decentralised ledger, and not an independent provenance archive.',
  },
  {
    title: 'How a certificate is issued',
    body: 'An administrator issues a certificate for a published or sold original that has a catalogued primary photograph. Issuance writes a new registry row with a public number. That row is kept even if the certificate is later revoked.',
  },
  {
    title: 'How the snapshot is fingerprinted',
    body: 'At issuance the house stores a frozen snapshot of selected listing details and a hash of the original primary photograph. Those internal fingerprints are not printed on the public certificate page and are not returned by public verification.',
  },
  {
    title: 'How revocation works',
    body: 'Revocation marks that public number as revoked and records when it happened. The previous row is not deleted. A later reissue creates a new certificate with a new public number and keeps the revoked record.',
  },
  {
    title: 'How buyers verify',
    body: 'Enter the grouped number from the certificate, beginning with ANZ, on this page or on the public verify page. The site looks up that number in the house registry and shows the current status: verified, revoked, unknown, or temporarily unavailable.',
  },
  {
    title: 'What verification does not prove',
    body: 'A valid result confirms that the number exists and that the details shown match the snapshot stored at issuance. It does not independently prove the physical history of the object, studio stages, or a change of ownership.',
  },
];

export const AUTHENTICITY_LEDGER_CAPABILITIES = [
  {
    title: 'Issuance is persisted',
    body: 'An issued certificate is a stored registry record with a public number and an issue date. Public verification can confirm that number.',
  },
  {
    title: 'Revocation is persisted',
    body: 'A revoked number stays in the registry as revoked. Public verification reports that status and the revocation date, not the internal reason.',
  },
  {
    title: 'Reissue keeps the previous record',
    body: 'Reissue writes a new certificate. The earlier number remains revoked. The house does not recycle public numbers.',
  },
  {
    title: 'The issuance snapshot stays internal',
    body: 'The frozen snapshot and its fingerprint are stored for the house. Public verification returns status and approved snapshot details only — title, artist, medium and dimensions when the record is valid — not internal fingerprints, identifiers or storage paths.',
  },
];

/**
 * Synthetic demonstration rows only. They must never be loaded from, or
 * written to, the certificate registry.
 */
export const SAMPLE_LEDGER_ENTRIES = [
  {
    event: 'Created by hand',
    by: 'Sample studio (illustration)',
    where: 'Sample region',
    date: 'Sample span',
  },
  {
    event: 'Inspected and recorded',
    by: 'Sample curatorial note (illustration)',
    where: 'Sample studio',
    date: 'Sample date',
  },
  {
    event: 'Certificate issued',
    by: 'Sample house registry (illustration)',
    where: 'Sample certificate number',
    date: 'Sample date',
  },
  {
    event: 'Listed for sale',
    by: 'Sample storefront (illustration)',
    where: 'sample.invalid',
    date: 'Sample date',
  },
];

export function serializeSampleLedgerEntry(entry) {
  return JSON.stringify({
    event: entry?.event ?? '',
    by: entry?.by ?? '',
    where: entry?.where ?? '',
    date: entry?.date ?? '',
  });
}

export function abbreviateSampleFingerprint(hex) {
  const value = String(hex || '');
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    return 'unavailable';
  }
  return `${value.slice(0, 10)}…${value.slice(-6)}`;
}

export async function sha256HexUtf8(text) {
  if (!globalThis.crypto?.subtle) {
    return null;
  }
  const bytes = new TextEncoder().encode(String(text));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((item) => item.toString(16).padStart(2, '0')).join('');
}

export async function buildSampleLedgerChain(entries = SAMPLE_LEDGER_ENTRIES) {
  const rows = Array.isArray(entries) ? entries : [];
  let prev = SAMPLE_LEDGER_GENESIS;
  const chain = [];
  for (const entry of rows) {
    const payload = serializeSampleLedgerEntry(entry);
    const hash = await sha256HexUtf8(prev + payload);
    chain.push({
      event: entry.event,
      by: entry.by,
      where: entry.where,
      date: entry.date,
      prev,
      hash,
    });
    prev = hash || SAMPLE_LEDGER_GENESIS;
  }
  return chain;
}

export async function verifySampleLedgerChain(chain) {
  const rows = Array.isArray(chain) ? chain : [];
  let prev = SAMPLE_LEDGER_GENESIS;
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const expected = await sha256HexUtf8(prev + serializeSampleLedgerEntry(row));
    if (!row?.hash || !expected || row.hash !== expected) {
      return { ok: false, badIndex: index };
    }
    prev = row.hash;
  }
  return { ok: true, badIndex: null };
}

export function tamperSampleLedgerChain(chain) {
  const rows = Array.isArray(chain) ? chain.map((row) => ({ ...row })) : [];
  if (!rows[0]) {
    return rows;
  }
  rows[0] = { ...rows[0], by: SAMPLE_LEDGER_TAMPER_BY };
  return rows;
}

export function sampleLedgerStatusCopy(result) {
  if (!result) {
    return '';
  }
  if (result.ok) {
    return AUTHENTICITY_LEDGER_COPY.demoPass;
  }
  const number = Number(result.badIndex) + 1;
  return `${AUTHENTICITY_LEDGER_COPY.demoFailPrefix} ${number} ${AUTHENTICITY_LEDGER_COPY.demoFailSuffix}`;
}

