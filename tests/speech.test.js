import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeech } from '../src/speech.js';
import { createLocalRecognition } from '../src/local-recognition.js';

// Each speech event is controlled by the test. No browser, audio or network.
function fixture(t, options = {}) {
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
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    speechSynthesis: {
      speak(prompt) {
        prompts.push(prompt);
      },
      cancel() {
        prompts.at(-1).onerror({ error: 'canceled' });
      },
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
      answers.push(text);
      if (answers.length === 1) voice.ask('Second?');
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
  voice.ask('Not yet');
  assert.equal(prompts.length + mics.length, 0);
  voice.start('First?');
  voice.start('Duplicate');
  assert.equal(prompts.length, 1);
  assert.equal(prompts[0].lang, 'en-US');
  assert.equal(prompts[0].text, 'First?');
  assert.equal(latest().phase, 'speaking');
  assert.equal(mics.length, 0);
  prompts[0].onend();
  assert.equal(mics[0].lang, 'en-US');
  assert.equal(mics[0].continuous, false);
  assert.equal(mics[0].interimResults, false);
  mics[0].answer('partial', false);
  assert.deepEqual(answers, []);
  mics[0].answer('  tofu  ');
  assert.ok(mics[0].aborted);
  mics[0].answer('duplicate');
  mics[0].onend();
  assert.deepEqual(answers, ['tofu']);
  assert.equal(prompts[1].text, 'Second?');
  prompts[1].onend();
  mics[1].answer('yes');
  assert.deepEqual(answers, ['tofu', 'yes']);
  assert.deepEqual(latest(), { active: false, phase: 'idle', message: '' });
  assert.equal(timers.size, 0);
});

test('a logged meal accepts a follow-up but silence closes voice without an error', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(t);
  const done = 'Meal logged. Say undo log to restore your plan.';
  for (const reason of ['timeout', 'no-speech', 'ended']) {
    voice.start(done, { optional: true });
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
  voice.start('Log as eaten?');
  voice.ask(done, { optional: true });
  prompts.at(-1).onend();
  mics.at(-1).answer('undo log');
  assert.deepEqual(answers, ['undo log']);
  prompts.at(-1).onend();
  timers.keys().next().value();
  assert.equal(latest().phase, 'paused');
});

test('import releases the microphone and resumes only with an explicit next question', (t) => {
  const { voice, prompts, mics, answers, latest, timers } = fixture(t);
  voice.start('Connect or skip?');
  prompts[0].onend();
  voice.hold();
  assert.equal(latest().phase, 'syncing');
  assert.ok(mics[0].aborted);
  assert.equal(timers.size, 0);
  mics[0].answer('skip');
  assert.deepEqual(answers, []);
  voice.ask('Scan the fridge?');
  assert.equal(mics.length, 1);
  prompts[1].onend();
  assert.equal(mics.length, 2);
  voice.hold();
  voice.stop();
  voice.ask('Must stay silent');
  assert.equal(latest().phase, 'idle');
  assert.equal(prompts.length, 2);
});

test('manual navigation, stop and disposal invalidate queued callbacks', (t) => {
  const { voice, prompts, mics, answers, changes } = fixture(t);
  voice.start('Old');
  voice.ask('New');
  prompts[0].onend();
  assert.equal(mics.length, 0);
  prompts[1].onend();
  voice.ask('Next');
  assert.ok(mics[0].aborted);
  mics[0].answer('old answer');
  voice.stop();
  const count = changes.length;
  prompts[2].onend();
  voice.ask('Late');
  voice.dispose();
  voice.start('Disposed');
  assert.equal(changes.length, count);
  assert.equal(mics.length, 1);
  assert.deepEqual(answers, []);
});

test('missing synthesis uses captions and recognition failures require a new gesture', (t) => {
  const { voice, mics, latest } = fixture(t, { speechSynthesis: null });
  for (const [error, phase, message] of [
    ['not-allowed', 'error', /microphone access/i],
    ['audio-capture', 'error', /microphone unavailable/i],
    ['no-speech', 'paused', /no speech/i],
    ['network', 'paused', /connection/i],
  ]) {
    voice.start('Question');
    assert.equal(voice.needsCaptions, true);
    assert.deepEqual(latest(), { active: true, phase: 'listening', message: 'Question' });
    mics.at(-1).onerror({ error });
    voice.ask('Unexpected restart');
    assert.equal(latest().active, false);
    assert.equal(latest().phase, phase);
    assert.match(latest().message, message);
  }
});

test('visibility changes, pagehide and timeouts always release the microphone', (t) => {
  const { voice, env, prompts, mics, latest, timers } = fixture(t);
  voice.start('Question');
  prompts[0].onerror({ error: 'voice-unavailable' });
  assert.equal(voice.needsCaptions, true);
  env.document.hidden = true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.ok(mics[0].aborted);
  assert.equal(latest().phase, 'paused');
  voice.start('Again');
  prompts[1].onend();
  assert.equal(voice.needsCaptions, false);
  env.dispatchEvent(new Event('pagehide'));
  assert.ok(mics[1].aborted);
  voice.start('Last');
  prompts[2].onend();
  timers.keys().next().value();
  assert.ok(mics[2].aborted);
  assert.match(latest().message, /timed out/);
  assert.equal(latest().active, false);
});

test('unsupported browsers stay inactive and do not play a prompt', (t) => {
  const { voice, prompts, latest } = fixture(t, { webkitSpeechRecognition: undefined });
  assert.equal(voice.supported, false);
  voice.start('Question');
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

test('no listening while playback remains audible or after a silent prompt times out', (t) => {
  const { voice, env, prompts, mics, timers, latest } = fixture(t);
  voice.start('Still playing');
  env.speechSynthesis.speaking = true;
  prompts[0].onend();
  assert.equal(mics.length, 0);
  const timeout = [...timers.keys()][0];
  voice.stop();
  env.speechSynthesis.speaking = false;
  timeout();
  assert.equal(latest().phase, 'idle');
  voice.start('No end event');
  timers.keys().next().value();
  assert.equal(latest().phase, 'paused');
  assert.equal(mics.length, 0);
});
