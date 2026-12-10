let currentUtterance = null;
let currentDone = null;

export function canSpeakGuidedLook() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopGuidedLookSpeech() {
  currentDone = null;
  currentUtterance = null;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* Some browsers throw if cancel is called before any speak. */
  }
}

export function speakGuidedLookLine(text, done) {
  const line = String(text || '').trim();
  if (!line) {
    done?.(false);
    return false;
  }
  if (!canSpeakGuidedLook()) {
    done?.(false);
    return false;
  }
  stopGuidedLookSpeech();
  try {
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.rate = 0.95;
    utterance.lang = 'en-IN';
    currentUtterance = utterance;
    currentDone = done;
    utterance.onend = () => {
      if (currentUtterance !== utterance) {
        return;
      }
      currentUtterance = null;
      const finish = currentDone;
      currentDone = null;
      finish?.(true);
    };
    utterance.onerror = () => {
      if (currentUtterance !== utterance) {
        return;
      }
      currentUtterance = null;
      const finish = currentDone;
      currentDone = null;
      finish?.(false);
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    done?.(false);
    return false;
  }
}
