'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ApiClientError } from '@/lib/api';
import { ARTWORK_COLOUR_SWATCHES } from '@/lib/artwork-classification';
import {
  ART_DNA_ACCOUNT_ROUTE,
  ART_DNA_COPY,
  ART_DNA_ROUTE,
  ART_DNA_SWIPE_PX,
  clearArtDnaState,
  emptyArtDnaState,
  isEmptyArtDnaGuest,
  parseArtDnaState,
  readArtDnaState,
  uniqueArtworkIds,
  votesFromMap,
  writeArtDnaState,
} from '@/lib/art-dna';
import { createBrowserArtApi, getBrowserAccessToken } from '@/lib/browser-api';
import { artworkStorefrontImageUrl, primaryArtworkImage } from '@/lib/media';

function persist(state) {
  writeArtDnaState(window.localStorage, state);
}

function colourSwatch(id) {
  return ARTWORK_COLOUR_SWATCHES[id] || null;
}

export function ArtDnaQuiz({ deckPayload, signedIn = false }) {
  const serverDeck = Array.isArray(deckPayload?.items) ? deckPayload.items : [];
  const [state, setState] = useState(() => emptyArtDnaState(serverDeck));
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [busy, setBusy] = useState(false);
  const votingRef = useRef(false);
  const pointerRef = useRef(null);
  const cardRef = useRef(null);

  const current = state.deck[state.index] || null;
  const image = current ? primaryArtworkImage(current) : null;
  const imageUrl = current ? artworkStorefrontImageUrl(current, image) : null;
  const artformName = current?.artforms?.[0]?.name;
  const reducedMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const showResult = async (votes, options = {}) => {
    const payload = votesFromMap(votes);
    setBusy(true);
    setError('');
    try {
      const client = await createBrowserArtApi();
      const token = await getBrowserAccessToken();
      let data;
      if (token) {
        if (!isEmptyArtDnaGuest(payload) || options.forceSave) {
          data = await client.saveArtDna(payload);
          clearArtDnaState(window.localStorage);
        } else {
          data = await client.getMyArtDna();
        }
      } else {
        data = await client.previewArtDna(payload);
      }
      setResult(data);
      setState((currentState) => {
        const next = { ...currentState, completed: true, index: currentState.deck.length };
        if (!token) {
          persist(next);
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'The reading could not be prepared.');
    } finally {
      setBusy(false);
    }
  };

  const mergeGuest = useCallback(async () => {
    const stored = readArtDnaState(window.localStorage);
    if (!stored) {
      return false;
    }
    const guest = votesFromMap(stored.votes);
    if (isEmptyArtDnaGuest(guest)) {
      return false;
    }
    try {
      const client = await createBrowserArtApi();
      const data = await client.mergeArtDna(guest);
      clearArtDnaState(window.localStorage);
      setResult(data);
      setSyncError('');
      return true;
    } catch (err) {
      setSyncError(err instanceof ApiClientError ? err.message : 'Your guest reading could not be saved yet. It is still on this device.');
      return false;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      const stored = parseArtDnaState(readArtDnaState(window.localStorage));
      const token = await getBrowserAccessToken();
      if (token) {
        const merged = await mergeGuest();
        if (cancelled) {
          return;
        }
        if (merged) {
          setReady(true);
          return;
        }
        try {
          const client = await createBrowserArtApi();
          const mine = await client.getMyArtDna();
          if (cancelled) {
            return;
          }
          if (uniqueArtworkIds(mine.likedIds).length > 0 && !stored) {
            setResult(mine);
            setReady(true);
            return;
          }
        } catch {
          // Fall through to the local or server deck.
        }
      }
      if (stored?.deck?.length) {
        setState(stored);
        if (stored.completed) {
          await showResult(stored.votes);
        }
      } else {
        setState(emptyArtDnaState(serverDeck));
      }
      if (!cancelled) {
        setReady(true);
      }
    }
    boot();
    return () => {
      cancelled = true;
    };
    // Server deck is the fallback when localStorage is empty.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mergeGuest, signedIn]);

  function finishVote(vote) {
    if (votingRef.current || !current) {
      return;
    }
    votingRef.current = true;
    const nextVotes = { ...state.votes, [current.id]: vote };
    const nextIndex = state.index + 1;
    const completed = nextIndex >= state.deck.length;
    const next = {
      ...state,
      votes: nextVotes,
      index: nextIndex,
      completed,
    };
    persist(next);
    setState(next);
    const card = cardRef.current;
    if (card && !reducedMotion) {
      card.style.transition = '';
      card.style.transform = `translateX(${vote === 'love' ? 130 : -130}%) rotate(${vote === 'love' ? 16 : -16}deg)`;
      card.style.opacity = '0';
    }
    window.setTimeout(() => {
      votingRef.current = false;
      if (card) {
        card.style.transform = '';
        card.style.opacity = '';
      }
      if (completed) {
        showResult(nextVotes, { forceSave: true });
      }
    }, reducedMotion ? 0 : 280);
  }

  function onPointerDown(event) {
    if (!current || event.target.closest('a,button') || votingRef.current) {
      return;
    }
    pointerRef.current = { x: event.clientX, id: event.pointerId };
    if (cardRef.current && !reducedMotion) {
      cardRef.current.style.transition = 'none';
    }
  }

  function onPointerMove(event) {
    const start = pointerRef.current;
    if (!start || event.pointerId !== start.id || !cardRef.current || reducedMotion) {
      return;
    }
    const dx = event.clientX - start.x;
    cardRef.current.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
  }

  function onPointerEnd(event) {
    const start = pointerRef.current;
    if (!start || event.pointerId !== start.id) {
      return;
    }
    const dx = event.clientX - start.x;
    pointerRef.current = null;
    if (!cardRef.current) {
      return;
    }
    cardRef.current.style.transition = '';
    if (Math.abs(dx) > ART_DNA_SWIPE_PX) {
      finishVote(dx > 0 ? 'love' : 'pass');
    } else {
      cardRef.current.style.transform = '';
    }
  }

  function onPointerCancel(event) {
    const start = pointerRef.current;
    if (!start || event.pointerId !== start.id) {
      return;
    }
    pointerRef.current = null;
    if (cardRef.current) {
      cardRef.current.style.transition = '';
      cardRef.current.style.transform = '';
    }
  }

  useEffect(() => {
    function onKey(event) {
      if (!current || event.target.closest('input,textarea,select')) {
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        finishVote('love');
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        finishVote('pass');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  async function retake() {
    votingRef.current = false;
    setResult(null);
    setError('');
    setSyncError('');
    clearArtDnaState(window.localStorage);
    try {
      const client = await createBrowserArtApi();
      const fresh = await client.getArtDnaDeck();
      const next = emptyArtDnaState(fresh.items || serverDeck);
      persist(next);
      setState(next);
    } catch {
      const next = emptyArtDnaState(serverDeck);
      persist(next);
      setState(next);
    }
  }

  async function retryMerge() {
    setBusy(true);
    await mergeGuest();
    setBusy(false);
  }

  if (!ready) {
    return <p className="mute">Loading your deck…</p>;
  }

  if (result) {
    const traits = Array.isArray(result.profile?.traits) ? result.profile.traits : [];
    const recs = Array.isArray(result.recommendations) ? result.recommendations : [];
    const traditions = Array.isArray(result.profile?.traditions) ? result.profile.traditions : [];
    const colours = Array.isArray(result.profile?.colours) ? result.profile.colours : [];
    const likedCount = result.profile?.likedCount || 0;
    return (
      <section className="dna-result" data-testid="art-dna-result">
        {syncError ? (
          <p className="notice notice-error" role="alert">
            {syncError}
            <button className="btn-secondary mt-3" type="button" onClick={retryMerge} disabled={busy}>Retry save</button>
          </p>
        ) : null}
        {likedCount === 0 ? (
          <>
            <h2 className="font-display text-3xl mt-6">Nothing caught your eye this time</h2>
            <p className="mute mt-3">{ART_DNA_COPY.emptyLikes}</p>
          </>
        ) : (
          <>
            <p className="label-sm text-patina">Your collector archetype</p>
            <h2 className="font-display text-4xl mt-2">{result.profile?.archetype?.label || 'A developing taste'}</h2>
            <p className="mute mt-3">Read from the {likedCount} published work{likedCount === 1 ? '' : 's'} you loved.</p>
            <div className="dna-traits mt-6">
              {traits.map((trait) => (
                <div className="dna-trait" key={trait.id}>
                  <span>{trait.label}</span>
                  {trait.available ? (
                    <>
                      <i aria-hidden="true"><b style={{ width: `${trait.percent || 0}%` }} /></i>
                      <span>{trait.percent}%</span>
                    </>
                  ) : (
                    <span className="mute dna-trait-na">Not scored — this catalogue does not yet carry the structured signals for this trait</span>
                  )}
                </div>
              ))}
            </div>
            <p className="note mt-4">{result.profile?.disclaimer || ART_DNA_COPY.disclaimer}</p>
            <p className="label-sm mt-8">Traditions you respond to</p>
            <div className="dna-pills">
              {traditions.length === 0 ? <span className="mute">No tagged traditions on the works you loved.</span> : traditions.map((item) => (
                <Link key={item.slug} className="dna-pill" href={`/explore?artform=${encodeURIComponent(item.slug)}`}>
                  {item.name}
                </Link>
              ))}
            </div>
            <p className="label-sm mt-6">Your palette</p>
            <div className="dna-palette" aria-label="Preferred colours">
              {colours.length === 0 ? <span className="mute">No colour tags on the works you loved.</span> : colours.map((item) => (
                <i
                  key={item.id}
                  title={item.label}
                  style={{ background: colourSwatch(item.id) || undefined }}
                />
              ))}
            </div>
            <h2 className="font-display text-3xl mt-12">Chosen for your DNA</h2>
            {recs.length === 0 ? (
              <p className="notice mt-4" data-testid="art-dna-empty-recs">
                No further published matches yet. As the catalogue grows, recommendations will appear here.
              </p>
            ) : (
              <div className="dna-recs">
                {recs.map((artwork) => {
                  const recImage = primaryArtworkImage(artwork);
                  const recUrl = artworkStorefrontImageUrl(artwork, recImage);
                  return (
                    <Link key={artwork.id} href={`/artwork/${artwork.id}`} className="dna-rec">
                      <span className="dna-rec-art">
                        {recUrl ? (
                          <Image src={recUrl} alt={recImage?.altText || artwork.title} fill unoptimized className="object-contain" />
                        ) : null}
                      </span>
                      <b>{artwork.title}</b>
                      <span className="sm mute">{artwork.artistName}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <button className="btn-primary" type="button" onClick={retake}>Retake</button>
          {signedIn ? (
            <Link className="btn-secondary" href={ART_DNA_ACCOUNT_ROUTE}>View in your account</Link>
          ) : (
            <Link className="btn-secondary" href={`/auth/login?next=${encodeURIComponent(ART_DNA_ROUTE)}`}>
              Save to your account
            </Link>
          )}
        </div>
      </section>
    );
  }

  if (state.deck.length === 0) {
    return <p className="notice" data-testid="art-dna-empty-deck">{ART_DNA_COPY.empty}</p>;
  }

  return (
    <div className="dna-quiz" data-testid="art-dna-quiz">
      {error ? <p className="commission-error" role="alert">{error}</p> : null}
      {syncError ? (
        <p className="notice notice-error" role="alert">
          {syncError}
          <button className="btn-secondary mt-3" type="button" onClick={retryMerge} disabled={busy}>Retry save</button>
        </p>
      ) : null}
      {current ? (
        <>
          <div className="dna-deck">
            <div
              className="dna-card"
              id="dnacard"
              ref={cardRef}
              data-testid="art-dna-card"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerCancel}
            >
              <span className="dna-card-art">
                {imageUrl ? (
                  <Image src={imageUrl} alt={image?.altText || current.title} fill unoptimized className="object-cover" />
                ) : null}
              </span>
              <span className="dna-card-cap">
                <b>{current.title}</b>
                <span className="sm mute block">
                  {[artformName, current.artist?.name || current.artistName].filter(Boolean).join(' · ')}
                </span>
              </span>
            </div>
          </div>
          <div className="dna-actions">
            <button type="button" aria-label="Pass" disabled={busy} onClick={() => finishVote('pass')}>✕</button>
            <button type="button" className="is-love" aria-label="Love it" disabled={busy} onClick={() => finishVote('love')}>♥</button>
          </div>
          <p className="sm mute mt-3">
            {state.index + 1} of {state.deck.length} · {ART_DNA_COPY.progress}
          </p>
        </>
      ) : (
        <p className="mute">{busy ? 'Preparing your reading…' : 'Loading…'}</p>
      )}
    </div>
  );
}
