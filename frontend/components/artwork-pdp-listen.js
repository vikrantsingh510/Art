'use client';

import { useEffect, useState } from 'react';
import {
  canSpeakGuidedLook,
  speakGuidedLookLine,
  stopGuidedLookSpeech,
} from '@/lib/guided-look-speech';
import { showToast } from '@/lib/toast';

export function ArtworkPdpListen({ text, className = 'pdp-action' }) {
  const line = String(text || '').trim();
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => {
    stopGuidedLookSpeech();
  }, []);

  if (!line) {
    return null;
  }

  function stop() {
    stopGuidedLookSpeech();
    setPlaying(false);
  }

  function toggle() {
    if (playing) {
      stop();
      return;
    }
    if (!canSpeakGuidedLook()) {
      showToast({
        type: 'warning',
        message: 'Spoken audio is not available in this browser.',
      });
      return;
    }
    const started = speakGuidedLookLine(line, () => {
      setPlaying(false);
    });
    if (started) {
      setPlaying(true);
    } else {
      showToast({
        type: 'warning',
        message: 'Spoken audio is not available in this browser.',
      });
    }
  }

  return (
    <button
      type="button"
      className={className}
      data-testid="pdp-listen"
      aria-pressed={playing}
      onClick={toggle}
    >
      {playing ? 'Stop audio guide' : 'Listen to its story'}
    </button>
  );
}
