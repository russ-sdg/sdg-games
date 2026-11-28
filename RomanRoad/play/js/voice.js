// Reading the words aloud, with the browser's own speech (no files, nothing sent anywhere). Modes: 'off', 'mine' (the words
// you play, plus every finished verse) and 'all' (every word anyone plays, as far as it can keep up).
export function createVoice() {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
  let mode = 'mine', voice = null, pending = 0;
  const pick = () => {
    if (!synth) return;
    const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang));
    voice = vs.find((v) => /en[-_]US/i.test(v.lang) && v.localService) || vs.find((v) => v.localService) || vs[0] || null;
  };
  if (synth) { pick(); synth.addEventListener && synth.addEventListener('voiceschanged', pick); }
  function say(text, { rate = 0.95 } = {}) {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = (voice && voice.lang) || 'en-US'; u.rate = rate;
    pending++;
    const done = () => { pending = Math.max(0, pending - 1); };
    u.onend = done; u.onerror = done;
    synth.speak(u);
  }
  return {
    supported: !!synth,
    set mode(m) { mode = m; if (m === 'off' && synth) { synth.cancel(); pending = 0; } },
    get mode() { return mode; },
    // A word played to the middle. `mine`: it was the person at the screen.
    word(text, mine) {
      if (!synth || mode === 'off' || (mode === 'mine' && !mine)) return;
      if (mine) { if (pending > 2) { synth.cancel(); pending = 0; } } else if (pending > 0) return;   // other players' words only if the voice is free
      say(text);
    },
    // A finished verse, read in full (and the reference).
    verse(text, ref) {
      if (!synth || mode === 'off') return;
      synth.cancel(); pending = 0;
      say(`${text} ${ref.replace(':', ' verse ')}.`, { rate: 0.9 });
    },
    amen() { if (synth && mode !== 'off') say('Amen!', { rate: 0.8 }); },
    stop() { if (synth) { synth.cancel(); pending = 0; } },
  };
}
