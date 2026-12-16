import { createLocalRecognition } from './local-recognition.js';

// One prompt and one final answer per turn. Only start() may activate voice.
// The caller handles the answer synchronously, then calls ask() or stop().
export function createSpeech({ onChange, onAnswer, env = window }) {
  const Local = createLocalRecognition(env);
  // The actual browser always decodes locally. Only injected test doubles
  // use the platform-style events without a model or a microphone.
  const Recognition =
    Local ?? (env !== globalThis && (env.SpeechRecognition || env.webkitSpeechRecognition));
  const supported = typeof Recognition === 'function';
  const synth = env.speechSynthesis;
  const timers = env.setTimeout ? env : globalThis;
  const hidden = () => env.document?.hidden || env.document?.visibilityState === 'hidden';
  let active = false;
  let audioUnavailable = false;
  let disposed = false;
  let utterance, mic, deadline, waitForSilence;
  let turn = 0;

  function cancelTurn() {
    // Both cancel() and abort() can emit an error or end event immediately.
    // Invalidate the callbacks before releasing either resource.
    turn++;
    timers.clearTimeout(deadline);
    timers.clearTimeout(waitForSilence);
    if (utterance) synth.cancel();
    if (mic) mic.abort();
    utterance = mic = null;
  }

  function finish(phase, message) {
    active = false;
    cancelTurn();
    Local?.release();
    onChange({ active, phase, message });
  }

  function failed(code) {
    switch (code) {
      case 'not-allowed':
      case 'NotAllowedError':
      case 'SecurityError':
        return finish('error', 'Allow microphone access to use voice.');
      case 'audio-capture':
      case 'NotFoundError':
      case 'NotReadableError':
        return finish('error', 'Microphone unavailable. Check your device.');
      case 'service-not-allowed':
      case 'language-not-supported':
        return finish('error', 'Voice unavailable here. Use the controls.');
      case 'network':
        return finish('paused', 'Voice could not load. Check your connection.');
      case 'no-speech':
        return finish('paused', 'No speech heard. Try voice again.');
      case 'timeout':
        return finish('paused', 'Voice timed out. Try again.');
      default:
        return finish('error', 'Voice unavailable. Use the controls.');
    }
  }

  function ask(question, { optional = false } = {}) {
    if (!active || disposed) return;
    if (hidden()) return pause();
    if (!question?.trim()) return stop();
    cancelTurn();
    const id = turn;
    audioUnavailable = !synth?.speak || !synth.cancel || !env.SpeechSynthesisUtterance;
    const timeout = () => {
      if (turn === id) failed('timeout');
    };
    // A completed log needs no answer. Allow follow-up commands, including
    // undo, but let silence finish the conversation without a retry prompt.
    function silence(code) {
      if (turn !== id) return;
      if (optional) stop();
      else failed(code);
    }

    function listen() {
      if (turn !== id) return;
      if (hidden()) return pause();
      // Some engines still report playback for a moment after onend.
      if (synth?.speaking) {
        waitForSilence = timers.setTimeout(listen, 80);
        return;
      }
      timers.clearTimeout(deadline);
      deadline = timers.setTimeout(timeout, 30000);
      try {
        mic = new Recognition();
        mic.lang = 'en-US';
        mic.continuous = false;
        mic.interimResults = false;
        mic.maxAlternatives = 1;
        mic.onstart = () => {
          if (turn !== id) return;
          if (hidden()) return pause();
          timers.clearTimeout(deadline);
          deadline = timers.setTimeout(() => silence('timeout'), 15000);
          onChange({ active, phase: 'listening', message: question });
        };
        mic.onresult = ({ results, resultIndex = 0 }) => {
          if (turn !== id) return;
          if (hidden()) return pause();
          for (let i = resultIndex; i < results.length; i++) {
            if (!results[i].isFinal) continue;
            const text = results[i][0]?.transcript?.trim();
            if (!text) return silence('no-speech');
            cancelTurn();
            return onAnswer(text);
          }
        };
        mic.onerror = ({ error }) => {
          if (error === 'no-speech') return silence(error);
          if (turn === id) failed(error);
        };
        mic.onnomatch = mic.onend = () => silence('no-speech');
        if (Local) onChange({ active, phase: 'loading', message: 'Opening microphone…' });
        if (turn !== id) return;
        mic.start();
        if (!Local && turn === id) mic.onstart();
      } catch (error) {
        if (turn === id) failed(error.name);
        return;
      }
    }

    function speak() {
      if (turn !== id) return;
      if (hidden()) return pause();
      timers.clearTimeout(deadline);
      // Missing audio output still leaves the caption and microphone usable.
      deadline = timers.setTimeout(timeout, 20000);
      if (audioUnavailable) return listen();
      function spoken(failed = false) {
        if (turn !== id || !utterance) return;
        audioUnavailable = failed;
        utterance = null;
        listen();
      }
      try {
        utterance = new env.SpeechSynthesisUtterance(question);
        utterance.lang = 'en-US';
        utterance.onend = () => spoken();
        utterance.onerror = () => spoken(true);
        synth.speak(utterance);
      } catch {
        if (turn !== id || mic) return;
        audioUnavailable = true;
        utterance = null;
        return listen();
      }
      if (turn === id && utterance) onChange({ active, phase: 'speaking', message: question });
    }

    if (!Local || Local.ready) return speak();
    deadline = timers.setTimeout(timeout, 90000);
    onChange({ active, phase: 'loading', message: 'Loading voice on this device…' });
    if (turn !== id) return;
    Local.prepare().then(speak, () => {
      if (turn === id) failed('network');
    });
  }

  function start(question, options) {
    if (disposed || active) return;
    if (!supported)
      return finish('unsupported', 'This browser has no voice input. Use the controls.');
    active = true;
    ask(question, options);
  }

  function pause() {
    if (active) finish('paused', 'Voice paused. Start again when ready.');
  }
  function visibility() {
    if (hidden()) pause();
  }
  function stop() {
    if (!disposed) finish('idle', '');
  }
  // An import has no question to answer. Keep the session available but
  // release the current turn, including any pending permission callbacks.
  function hold() {
    if (!active || disposed) return;
    cancelTurn();
    onChange({ active, phase: 'syncing', message: '' });
  }
  function dispose() {
    disposed = true;
    active = false;
    cancelTurn();
    Local?.dispose();
    env.document?.removeEventListener('visibilitychange', visibility);
    env.removeEventListener?.('pagehide', pause);
  }

  env.document?.addEventListener('visibilitychange', visibility);
  env.addEventListener?.('pagehide', pause);
  return {
    start,
    ask,
    hold,
    stop,
    dispose,
    supported,
    get needsCaptions() {
      return audioUnavailable;
    },
  };
}
