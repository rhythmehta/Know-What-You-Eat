import { createLocalRecognition } from './local-recognition.js';

// Only start() may activate voice. onAnswer returns false to keep listening
// on this turn, or handles an accepted answer by calling ask(), hold() or stop().
export function createSpeech({ onChange, onAnswer, env = window }) {
  const Local = createLocalRecognition(env);
  // The actual browser always decodes locally. Only injected test doubles
  // use the platform-style events without a model or a microphone.
  const Recognition =
    Local ?? (env !== globalThis && (env.SpeechRecognition || env.webkitSpeechRecognition));
  const supported = typeof Recognition === 'function';
  const player = typeof env.Audio === 'function' ? new env.Audio() : null;
  const clipUrl = (clip) => (import.meta.env?.BASE_URL ?? './') + 'voice/prompts/' + clip + '.mp3';
  const timers = env.setTimeout ? env : globalThis;
  const hidden = () => env.document?.hidden || env.document?.visibilityState === 'hidden';
  let active = false;
  let audioUnavailable = false;
  let disposed = false;
  let mic, deadline;
  let turn = 0;

  function cancelTurn() {
    // Invalidate callbacks before releasing either resource.
    turn++;
    timers.clearTimeout(deadline);
    if (player) {
      player.onended = player.onerror = null;
      player.pause();
    }
    if (mic) mic.abort();
    mic = null;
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
        return finish('permission', 'Allow microphone access in browser settings, then retry.');
      case 'audio-capture':
      case 'NotFoundError':
      case 'NotReadableError':
        return finish(
          'permission',
          'Check that your microphone is available and allowed, then retry.',
        );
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

  function ask(question, { optional = false, clip, leadClip } = {}) {
    if (!active || disposed) return;
    if (hidden()) return pause();
    if (!question?.trim()) return stop();
    cancelTurn();
    const id = turn;
    audioUnavailable = !player || !clip;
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

    function receive(text) {
      if (turn !== id) return;
      if (hidden()) return pause();
      // A quiet optional follow-up can end on its own. Once the wearer
      // attempts an answer, leave listening open for their next reply.
      if (!text && optional) return;
      const accepted = onAnswer(text) !== false;
      if (turn !== id) return;
      if (accepted) cancelTurn();
      else timers.clearTimeout(deadline);
    }

    function listen() {
      if (turn !== id) return;
      if (hidden()) return pause();
      timers.clearTimeout(deadline);
      deadline = timers.setTimeout(timeout, 30000);
      try {
        mic = new Recognition();
        mic.lang = 'en-US';
        mic.continuous = true;
        mic.interimResults = false;
        mic.maxAlternatives = 1;
        mic.onstart = () => {
          if (turn !== id) return;
          if (hidden()) return pause();
          timers.clearTimeout(deadline);
          if (optional) deadline = timers.setTimeout(() => silence('timeout'), 15000);
          onChange({ active, phase: 'listening', message: question });
        };
        mic.onresult = ({ results, resultIndex = 0 }) => {
          if (turn !== id) return;
          if (hidden()) return pause();
          for (let i = resultIndex; i < results.length; i++) {
            if (!results[i].isFinal) continue;
            receive(results[i][0]?.transcript?.trim() ?? '');
            if (turn !== id) return;
          }
        };
        mic.onerror = ({ error }) => {
          if (error === 'no-speech') return silence(error);
          if (turn === id) failed(error);
        };
        mic.onnomatch = () => receive('');
        mic.onend = () => silence('no-speech');
        if (Local)
          onChange({
            active,
            phase: 'loading',
            message: 'Allow microphone access if your browser asks.',
          });
        if (turn !== id) return;
        mic.start();
        if (!Local && turn === id) mic.onstart();
      } catch (error) {
        if (turn === id) failed(error.name);
        return;
      }
    }

    function prepareInput() {
      if (turn !== id) return;
      if (hidden()) return pause();
      if (!Local || Local.ready) return listen();
      deadline = timers.setTimeout(timeout, 90000);
      onChange({ active, phase: 'loading', message: 'Loading voice on this device…' });
      if (turn !== id) return;
      Local.prepare().then(listen, () => {
        if (turn === id) failed('network');
      });
    }

    const clips = [leadClip, clip].filter(Boolean);
    function playClip(index) {
      if (turn !== id) return;
      if (hidden()) return pause();
      if (!player || index === clips.length) return prepareInput();
      let finished = false;
      function complete(failed = false) {
        if (finished || turn !== id) return;
        finished = true;
        timers.clearTimeout(deadline);
        player.onended = player.onerror = null;
        if (failed) {
          player.pause();
          audioUnavailable = true;
        }
        playClip(index + 1);
      }
      player.onended = () => complete();
      player.onerror = () => complete(true);
      deadline = timers.setTimeout(() => complete(true), 10000);
      onChange({ active, phase: 'speaking', message: question });
      if (turn !== id) return;
      try {
        player.src = clipUrl(clips[index]);
        player.play()?.catch(() => complete(true));
      } catch {
        complete(true);
      }
    }

    // Start the first clip in the Start voice gesture, before model loading.
    playClip(0);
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
