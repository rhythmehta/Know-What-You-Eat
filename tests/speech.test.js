import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeech } from '../src/speech.js';
import { createLocalRecognition } from '../src/local-recognition.js';

// Each speech event is controlled by the test. No browser, audio or network.
function fixture(t, options = {}, accept = () => true) {
  const prompts = [],
    mics = [],
    changes = [],
    answers = [];
  const timers = new Map();
  const env = Object.assign(new EventTarget(), {
    document: new EventTarget(),
    setTimeout: (callback, ms) => {
      timers.set(callback, ms);
      return callback;
    },
    clearTimeout: (callback) => timers.delete(callback),
    Audio: class {
      play() {
        prompts.push({ src: this.src, onend: this.onended, onerror: this.onerror });
      }
      pause() {}
    },
    webkitSpeechRecognition: class {
      start() {
        mics.push(this);
      }
      abort() {
        this.aborted = true;
        this.onerror({ error: 'aborted' });
        this.onend();
      }
      answer(transcript, isFinal = true) {
        this.onresult({ results: [{ isFinal, 0: { transcript } }] });
      }
    },
    ...options,
  });
  const voice = createSpeech({
    env,
    onChange: (event) => changes.push(event),
    onAnswer(text) {
      if (!accept(text)) return false;
      answers.push(text);
      if (answers.length === 1) voice.ask('Second?', { clip: 'second' });
      else voice.stop();
    },
  });
  t.after(() => {
    voice.dispose();
    assert.equal(timers.size, 0);
  });
  return { voice, env, prompts, mics, changes, answers, timers, latest: () => changes.at(-1) };
}

test('only explicit start activates input and each final answer advances exactly one turn', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(t);
  assert.equal(voice.supported, true);
  voice.ask('Not yet', { clip: 'prompt' });
  assert.equal(prompts.length + mics.length, 0);
  voice.start('First?', { clip: 'prompt' });
  voice.start('Duplicate', { clip: 'prompt' });
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].src, './voice/prompts/prompt.mp3');
  assert.equal(latest().phase, 'speaking');
  assert.equal(mics.length, 0);
  prompts[0].onend();
  assert.equal(mics[0].lang, 'en-US');
  assert.equal(mics[0].continuous, true);
  assert.equal(mics[0].interimResults, false);
  mics[0].answer('partial', false);
  assert.deepEqual(answers, []);
  mics[0].answer('  tofu  ');
  assert.ok(mics[0].aborted);
  mics[0].answer('duplicate');
  mics[0].onend();
  assert.deepEqual(answers, ['tofu']);
  assert.equal(prompts[1].src, './voice/prompts/second.mp3');
  prompts[1].onend();
  mics[1].answer('yes');
  assert.deepEqual(answers, ['tofu', 'yes']);
  assert.deepEqual(latest(), { active: false, phase: 'idle', message: '' });
  assert.equal(timers.size, 0);
});

test('missed and empty replies keep the same microphone open without replaying the question', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(
    t,
    {},
    (text) => text === 'tofu',
  );
  voice.start('Tofu or feta?', { clip: 'cubes' });
  prompts[0].onend();
  const mic = mics[0];
  mic.answer('');
  mic.answer('[unk]');
  mic.answer('something else');
  assert.equal(latest().phase, 'listening');
  assert.equal(prompts.length, 1);
  assert.deepEqual(mics, [mic]);
  assert.equal(mic.aborted, undefined);
  assert.equal(timers.size, 0);
  mic.answer('tofu');
  assert.deepEqual(answers, ['tofu']);
  assert.ok(mic.aborted);
  assert.equal(prompts.length, 2);
});

test('a missed optional follow-up keeps listening once the user has replied', (t) => {
  const { voice, mics, latest, timers } = fixture(t, { Audio: null }, (text) => text === 'undo');
  voice.start('Meal logged.', { optional: true });
  const mic = mics[0];
  assert.equal(timers.size, 1);
  mic.answer('');
  assert.equal(timers.size, 1);
  mic.answer('missed');
  assert.equal(timers.size, 0);
  assert.equal(latest().phase, 'listening');
  voice.stop();
  assert.ok(mic.aborted);
});

test('a logged meal accepts a follow-up but silence closes voice without an error', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(t);
  const done = 'Meal logged. Say undo log to restore your plan.';
  for (const reason of ['timeout', 'no-speech', 'ended']) {
    voice.start(done, { optional: true, clip: 'logged' });
    prompts.at(-1).onend();
    const mic = mics.at(-1);
    if (reason === 'timeout') timers.keys().next().value();
    if (reason === 'no-speech') mic.onerror({ error: 'no-speech' });
    if (reason === 'ended') mic.onend();
    assert.ok(mic.aborted);
    mic.answer('undo log');
    assert.deepEqual(answers, []);
    assert.deepEqual(latest(), { active: false, phase: 'idle', message: '' });
    assert.equal(timers.size, 0);
  }
  voice.start('Log as eaten?', { clip: 'prompt' });
  voice.ask(done, { optional: true, clip: 'logged' });
  prompts.at(-1).onend();
  mics.at(-1).answer('undo log');
  assert.deepEqual(answers, ['undo log']);
  prompts.at(-1).onend();
  assert.equal(latest().phase, 'listening');
  assert.equal(timers.size, 0);
});

test('import releases the microphone and resumes only with an explicit next question', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(t);
  voice.start('Connect or skip?', { clip: 'prompt' });
  prompts[0].onend();
  voice.hold();
  assert.equal(latest().phase, 'syncing');
  assert.ok(mics[0].aborted);
  assert.equal(timers.size, 0);
  mics[0].answer('skip');
  assert.deepEqual(answers, []);
  voice.ask('Scan the fridge?', { clip: 'prompt' });
  assert.equal(mics.length, 1);
  prompts[1].onend();
  assert.equal(mics.length, 2);
  voice.hold();
  voice.stop();
  voice.ask('Must stay silent', { clip: 'prompt' });
  assert.equal(latest().phase, 'idle');
  assert.equal(prompts.length, 2);
});

test('manual navigation, stop and disposal invalidate queued callbacks', (t) => {
  const { voice, prompts, mics, answers, changes } = fixture(t);
  voice.start('Old', { clip: 'prompt' });
  voice.ask('New', { clip: 'prompt' });
  prompts[0].onend();
  assert.equal(mics.length, 0);
  prompts[1].onend();
  voice.ask('Next', { clip: 'prompt' });
  assert.ok(mics[0].aborted);
  mics[0].answer('old answer');
  voice.stop();
  const count = changes.length;
  prompts[2].onend();
  voice.ask('Late', { clip: 'prompt' });
  voice.dispose();
  voice.start('Disposed', { clip: 'prompt' });
  assert.equal(changes.length, count);
  assert.equal(mics.length, 1);
  assert.deepEqual(answers, []);
});

test('missing audio uses captions and recognition failures require a new gesture', (t) => {
  const { voice, mics, latest } = fixture(t, { Audio: null });
  for (const [error, phase, message] of [
    ['not-allowed', 'permission', /microphone access/i],
    ['audio-capture', 'permission', /microphone is available/i],
    ['no-speech', 'paused', /no speech/i],
    ['network', 'paused', /connection/i],
  ]) {
    voice.start('Question', { clip: 'prompt' });
    assert.equal(voice.needsCaptions, true);
    assert.deepEqual(latest(), { active: true, phase: 'listening', message: 'Question' });
    mics.at(-1).onerror({ error });
    voice.ask('Unexpected restart', { clip: 'prompt' });
    assert.equal(latest().active, false);
    assert.equal(latest().phase, phase);
    assert.match(latest().message, message);
  }
});

test('visibility changes, pagehide and explicit stop release the microphone', (t) => {
  const { voice, env, prompts, mics, latest, timers } = fixture(t);
  voice.start('Question', { clip: 'prompt' });
  prompts[0].onerror({ error: 'voice-unavailable' });
  assert.equal(voice.needsCaptions, true);
  env.document.hidden = true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(mics[0].aborted);
  assert.equal(latest().phase, 'paused');
  voice.start('Again', { clip: 'prompt' });
  prompts[1].onend();
  assert.equal(voice.needsCaptions, false);
  env.dispatchEvent(new Event('pagehide'));
  assert.ok(mics[1].aborted);
  voice.start('Last', { clip: 'prompt' });
  prompts[2].onend();
  assert.equal(timers.size, 0);
  voice.stop();
  assert.ok(mics[2].aborted);
  assert.equal(latest().active, false);
});

test('unsupported browsers stay inactive and do not play a prompt', (t) => {
  const { voice, prompts, latest } = fixture(t, { webkitSpeechRecognition: undefined });
  assert.equal(voice.supported, false);
  voice.start('Question', { clip: 'prompt' });
  assert.equal(latest().phase, 'unsupported');
  assert.equal(latest().active, false);
  assert.equal(prompts.length, 0);
});

test('a late permission grant after stop releases every audio track without starting recognition', async () => {
  let grant;
  const mediaDevices = {
    getUserMedia: () => new Promise((resolve) => (grant = resolve)),
  };
  const Local = createLocalRecognition({
    navigator: { mediaDevices },
    AudioContext: class {},
    AudioWorkletNode: class {},
  });
  const input = new Local();
  const pending = input.start();
  input.abort();
  let stopped = 0;
  grant({ getTracks: () => [{ stop: () => stopped++ }, { stop: () => stopped++ }] });
  await pending;
  assert.equal(stopped, 2);
});

test('a lead and question play before listening, and a stalled clip falls back to captions', (t) => {
  const { voice, prompts, mics, timers, latest } = fixture(t);
  voice.start('Captions on. Which dish?', { leadClip: 'captions-on', clip: 'dishes' });
  assert.match(prompts[0].src, /captions-on\.mp3$/);
  assert.equal(mics.length, 0);
  prompts[0].onend();
  assert.match(prompts[1].src, /dishes\.mp3$/);
  assert.equal(mics.length, 0);
  timers.keys().next().value();
  assert.equal(voice.needsCaptions, true);
  assert.equal(latest().phase, 'listening');
  prompts[1].onend();
  assert.equal(mics.length, 1);
});
