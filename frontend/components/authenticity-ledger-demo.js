'use client';

import { useEffect, useId, useState } from 'react';
import { Button } from '@/components/ui';
import {
  AUTHENTICITY_LEDGER_COPY,
  abbreviateSampleFingerprint,
  buildSampleLedgerChain,
  sampleLedgerStatusCopy,
  tamperSampleLedgerChain,
  verifySampleLedgerChain,
} from '@/lib/authenticity-ledger';

export function AuthenticityLedgerDemo() {
  const statusId = useId();
  const [chain, setChain] = useState([]);
  const [tampered, setTampered] = useState(false);
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  async function applyChain(next, { tampered: nextTampered }) {
    if (next.some((row) => !row.hash)) {
      setUnavailable(true);
      setChain([]);
      setTampered(false);
      setResult(null);
      return;
    }
    const verified = await verifySampleLedgerChain(next);
    setUnavailable(false);
    setChain(next);
    setTampered(nextTampered);
    setResult(verified);
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next = await buildSampleLedgerChain();
      if (cancelled) {
        return;
      }
      await applyChain(next, { tampered: false });
      if (!cancelled) {
        setPending(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadOriginal() {
    setPending(true);
    try {
      await applyChain(await buildSampleLedgerChain(), { tampered: false });
    } finally {
      setPending(false);
    }
  }

  async function onVerify() {
    if (!chain.length || pending) {
      return;
    }
    setPending(true);
    try {
      setResult(await verifySampleLedgerChain(chain));
    } finally {
      setPending(false);
    }
  }

  async function onTamperOrRestore() {
    if (pending) {
      return;
    }
    if (tampered) {
      await loadOriginal();
      return;
    }
    setPending(true);
    try {
      const next = tamperSampleLedgerChain(chain);
      setChain(next);
      setTampered(true);
      setResult(await verifySampleLedgerChain(next));
    } finally {
      setPending(false);
    }
  }

  const status = unavailable
    ? AUTHENTICITY_LEDGER_COPY.demoUnavailable
    : sampleLedgerStatusCopy(result);
  const failedFrom = result && !result.ok ? result.badIndex : null;

  return (
    <div className="ledger-demo" data-testid="authenticity-ledger-demo">
      <p className="ledger-demo-disclosure" role="note">
        {AUTHENTICITY_LEDGER_COPY.demoDisclosure}
      </p>
      <p className="ledger-demo-model">{AUTHENTICITY_LEDGER_COPY.demoModelNote}</p>

      <ol className="ledger-demo-list" aria-label="Sample educational ledger">
        {chain.map((row, index) => {
          const flagged = failedFrom != null && index >= failedFrom;
          return (
            <li
              key={`${row.event}-${index}`}
              className={flagged ? 'is-bad' : undefined}
              data-sample-index={String(index)}
            >
              <div>
                <b>{row.event}</b>
                <span>
                  {row.by} · {row.where} · {row.date}
                </span>
              </div>
              <code title="Sample educational fingerprint">
                {abbreviateSampleFingerprint(row.hash)}
              </code>
            </li>
          );
        })}
      </ol>

      <div className="ledger-demo-actions">
        <Button
          type="button"
          disabled={pending || unavailable || !chain.length}
          onClick={onVerify}
        >
          {AUTHENTICITY_LEDGER_COPY.demoVerify}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={pending || unavailable || !chain.length}
          onClick={onTamperOrRestore}
        >
          {tampered ? AUTHENTICITY_LEDGER_COPY.demoRestore : AUTHENTICITY_LEDGER_COPY.demoTamper}
        </Button>
      </div>

      <div
        className={`ledger-demo-status${result && !result.ok ? ' is-fail' : ''}${result?.ok ? ' is-pass' : ''}`}
        id={statusId}
        aria-live="polite"
        data-testid="authenticity-ledger-status"
        data-sample-state={result?.ok ? 'pass' : result && !result.ok ? 'fail' : 'idle'}
      >
        {status}
      </div>
    </div>
  );
}
