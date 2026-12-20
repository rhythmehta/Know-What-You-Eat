import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Opt in on macOS with KWYE_VOICE_WAV=1 npx playwright test tests/voice.spec.js.
// The only audio source is local synthetic speech. No clips ship with the app.
// Each row names the next spoken answer, expected screen and conversation
// step, optional screenshot, and any requested details *before* that answer.
const script = [
  ['connect demo app', 'health', 'start', 'health'],
  ['scan ingredients', 'scan', 'start', 'scan'],
  ['tofu', 'ingredients', 'start', 'ingredients'],
  ['see dishes', 'ingredients'],
  ['show micros', 'dishes', 'start', 'dishes'],
  ['compare protein', 'dishes', 'start', 'micros', 'micros'],
  ['the one on the right', 'dishes', 'compare-protein', 'protein'],
  ['plan this meal', 'recipe', 'start', 'recipe'],
  ['no', 'review', 'start'],
  ["I'd like one and a half portions", 'review', 'start', 'portion'],
  ['show details', 'review', 'green', 'greens'],
  ['hide details', 'review', 'green', 'details', 'nutrition'],
  ['broccoli', 'review', 'green'],
  ['do not save plan', 'review', 'confirm', 'confirm'],
  ['save plan', 'review', 'confirm'],
  ['do not log', 'today', 'start', 'planned'],
  ['log as eaten', 'today', 'later'],
  ['undo log', 'today', 'start', 'quick-log'],
  ['adjust meal', 'today'],
  ['make it half', 'eating', 'start', 'eating'],
  ['spinach', 'eating', 'confirm'],
  ['do not confirm log', 'eating', 'confirm', 'log'],
  ['confirm log', 'eating', 'confirm'],
  ['stop listening', 'today', 'start', 'logged'],
];
const answers = script.map(([answer]) => answer);
const missedReplies = new Set(['no', 'do not save plan', 'do not confirm log']);
const macros = ['protein', 'carbs', 'fat'];
const micros = ['iron', 'calcium', 'magnesium', 'potassium', 'vitaminC', 'zinc'];

function synthesize(phrase, info) {
  const file = info.outputPath(phrase.replaceAll(' ', '-'));
  execFileSync('/usr/bin/say', ['-v', 'Samantha', '-o', file + '.aiff', phrase]);
  execFileSync('/usr/bin/afconvert', [
    '-f',
    'WAVE',
    '-d',
    'LEI16@16000',
    '-c',
    '1',
    file + '.aiff',
    file + '.wav',
  ]);
  const bytes = readFileSync(file + '.wav');
  expect(bytes.length, 'Empty speech waveform for ' + phrase).toBeGreaterThan(8192);
  return bytes.toString('base64');
}

test.afterEach(async ({ page }, info) => {
  if (info.status !== 'failed' && info.status !== 'timedOut') return;
  await info.attach('voice-failure', { body: await page.screenshot(), contentType: 'image/png' });
});

test('real local speech decoder logs in one turn, undoes and adjusts without a microphone', async ({
  page,
}, info) => {
  test.skip(
    process.platform !== 'darwin' || !process.env.KWYE_VOICE_WAV,
    'Opt-in local macOS speech test',
  );
  test.setTimeout(360_000);
  const clips = answers.map((phrase) => synthesize(phrase, info));
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.addInitScript((clips) => {
    const turns = [];
    window.turns = turns;
    // Play the real bundled audio quickly and silently during automation.
    const NativeAudio = window.Audio;
    window.promptClips = [];
    let promptAudio;
    window.Audio = class extends NativeAudio {
      play() {
        this.muted = true;
        this.playbackRate = 4;
        promptAudio = this;
        this.addEventListener(
          'ended',
          () => {
            window.promptClips.push(this.currentSrc);
          },
          { capture: true, once: true },
        );
        return super.play();
      }
    };
    let audio, feed;
    window.micStarts = 0;
    window.playAnswer = async (index) => {
      const clip = clips[index];
      const samples = Uint8Array.from(atob(clip), (c) => c.charCodeAt(0));
      const wave = audio.createBufferSource();
      wave.buffer = await audio.decodeAudioData(samples.buffer);
      wave.connect(feed);
      const meal = JSON.parse(localStorage.getItem('kwye.v1'))?.meals[0];
      turns.push({ meal, track: feed.stream.getAudioTracks()[0] });
      wave.start(audio.currentTime + 0.4);
    };
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        if (promptAudio && !promptAudio.ended && !promptAudio.paused)
          throw new Error('Listening during prompt');
        if (document.querySelector('a-scene').dataset.screen === 'sync')
          throw new Error('Listening during profile import');
        audio ??= new AudioContext();
        await audio.resume();
        feed = audio.createMediaStreamDestination();
        window.micStarts++;
        return feed.stream;
      },
    });
  }, clips);
  await page.goto('/');
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', 'health');
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'ready');
  await expect(page.locator('#actions [data-action="voice"]')).toHaveText('Enable voice');
  expect(await page.evaluate(() => window.turns.length)).toBe(0);
  await page.locator('#actions [data-action="voice"]').press('Enter');
  let misses = 0;
  for (const [
    index,
    [answer, screen, step = 'start', capture, detail = 'none'],
  ] of script.entries()) {
    const micStarts = index + 1 - misses;
    await test.step(`Hear ${screen} / ${step} and answer “${answer}”`, async () => {
      await page.waitForFunction(
        (expectedMicStarts) => {
          const { voice } = document.querySelector('a-scene').dataset;
          return (
            (voice === 'listening' && window.micStarts === expectedMicStarts) ||
            ['error', 'permission', 'unsupported', 'paused'].includes(voice) ||
            (voice === 'idle' && window.turns.length)
          );
        },
        micStarts,
        { timeout: 110000 },
      );
      const state = await page.locator('a-scene').evaluate((scene) => {
        const actions = (selector) =>
          Array.from(document.querySelectorAll(selector), (el) => el.dataset.action);
        // Hidden ancestors also hide their labels and plates. Check the
        // visible scene and bind each set of rings to its own place setting.
        const meshes = [];
        const settings = [];
        let orbPhase;
        scene.object3D.traverseVisible((object) => {
          if (object.isMesh && object.name) meshes.push(object.name);
          if (object.isGroup && object.name === 'voice-orb') orbPhase = object.userData.phase;
          if (object.name !== 'left-setting' && object.name !== 'right-setting') return;
          const rings = object.children.find(
            (child) => child.visible && child.isGroup && child.name === 'plate-rings',
          );
          settings.push({
            ...object.userData,
            name: object.name,
            rings: rings && { keys: rings.userData.keys, servings: rings.userData.servings },
          });
        });
        return {
          ...scene.dataset,
          orbPhase,
          meshes,
          settings,
          status: document.querySelector('#status').textContent,
          description: document.querySelector('#description').textContent,
          targets: actions('#panel .interactive'),
          buttons: actions('#actions button'),
        };
      });
      expect(errors).toEqual([]);
      expect(state, state.status).toMatchObject({ screen, step, detail, voice: 'listening' });
      expect(state.orbPhase).toBe('listening');
      if (state.layout === 'spatial') {
        for (const name of ['question', 'pin-0', 'pin-1']) expect(state.meshes).not.toContain(name);
      }
      if (screen === 'health') {
        expect(state.question).toMatch(/sample|demo|simulated/i);
        expect(state.question).toMatch(/connect.*skip/i);
        expect(state.targets.some((action) => action.startsWith('goal-'))).toBe(false);
      }
      if (screen === 'scan') {
        expect(state.question).toMatch(/scan/i);
        expect(state.description).toMatch(/Maya/i);
        expect(state.description).toMatch(/24\s*(?:g|grams)\b/i);
      }
      if (step === 'later') {
        expect(state.question).toBe('Your meal is saved for later.');
        expect(state.question).not.toContain('?');
      }
      if (answer === 'undo log' || answer === 'stop listening') {
        // A completed log needs no answer. The wearer may still correct it.
        expect(state.question).toMatch(/undo log/i);
        expect(state.question).not.toContain('?');
        expect(state.buttons).not.toContain('confirm');
      }
      if (screen === 'dishes') {
        const comparing = step === 'compare-protein';
        expect(state.settings).toHaveLength(2);
        expect(state.settings.find((dish) => dish.name === 'left-setting')?.recipeId).toBe(
          'tofu-rice',
        );
        expect(state.settings.find((dish) => dish.name === 'right-setting')?.recipeId).toBe(
          'tofu-bowl',
        );
        const keys = comparing ? ['protein'] : detail === 'micros' ? micros : macros;
        for (const dish of state.settings)
          expect(dish.rings, dish.name).toEqual({ keys, servings: 1 });
        for (const name of [
          'requested-0',
          'requested-1',
          'receipt-post',
          'progress-key',
          'eaten-label',
          'added-label',
        ])
          expect(state.meshes).not.toContain(name);
        expect(state.description).not.toMatch(/Eaten today|\+ This serving/i);
        if (detail === 'micros') {
          expect(state.description).not.toMatch(/(?:Protein|Carbs|Fat) \+/);
          expect(state.description).toContain('Potassium +754 mg');
          expect(state.description).toContain('Potassium +844 mg');
        } else {
          expect(state.description).not.toContain('Potassium');
          expect(state.description).toContain('Protein +21 g');
          expect(state.description).toContain('Protein +32 g');
        }
        if (comparing) {
          expect(state.question).toMatch(/skillet has 21 grams of protein.*bowl has 32/i);
          expect(state.description).not.toMatch(/Carbs \+|Fat \+|Calcium \+/);
        } else {
          if (detail !== 'micros') expect(state.description).toContain('Fat +10.5 g');
          if (detail === 'micros') {
            expect(state.description).toContain('Iron +3 mg');
            expect(state.description).toContain('Calcium +200 mg');
          } else expect(state.description).toContain('kcal per serving');
        }
      }
      if (screen === 'review' || screen === 'eating') {
        expect([...state.targets].sort()).toEqual(['demo-options', 'voice']);
        expect([...state.buttons].sort()).toEqual(['demo-options', 'voice']);
        await expect(page.locator('#actions button')).toHaveText(['Demo options', 'Stop voice']);
        if (detail === 'nutrition') {
          expect(state.description).toMatch(/765\s*kcal/i);
          expect(state.description).toMatch(/48\s*g\b/i);
        } else {
          expect(state.description).toMatch(/\d\s*kcal/i);
          expect(state.description).not.toMatch(/\d\s*(mg|g|grams)\b/i);
          expect(state.settings).toHaveLength(1);
          const [dish] = state.settings;
          expect(dish.servings).toBeGreaterThan(0);
          expect(dish.rings).toEqual({ keys: macros, servings: dish.servings });
        }
        if (screen === 'review' && step === 'green') {
          expect(state.settings).toEqual([
            expect.objectContaining({ recipeId: 'tofu-bowl', servings: 1.5, green: 'spinach' }),
          ]);
        }
        if (screen === 'eating') {
          // Changing the portion keeps the saved greens. A second correction
          // is optional, and each change goes directly to the new readback.
          const servings = answer === 'make it half' ? 1.5 : 0.5;
          const green = answer === 'make it half' || answer === 'spinach' ? 'broccoli' : 'spinach';
          expect(state.settings).toEqual([
            expect.objectContaining({ recipeId: 'tofu-bowl', servings, green }),
          ]);
          if (step === 'confirm') {
            expect(state.question.toLowerCase()).toContain(green);
            expect(state.question).toMatch(/half/i);
          }
        }
      }
      if (capture) {
        // A-Frame submits its WebGL frame after the DOM attributes change.
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
            ),
        );
        await page.screenshot({ path: 'test-results/voice-' + capture + '.png' });
      }
      const promptCount = await page.evaluate(() => window.promptClips.length);
      await page.evaluate((index) => window.playAnswer(index), index);
      if (missedReplies.has(answer)) {
        misses++;
        await expect(page.locator('#status')).toContainText('Try again', { timeout: 15_000 });
        await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'listening');
        expect(await page.evaluate(() => [window.micStarts, window.promptClips.length])).toEqual([
          micStarts,
          promptCount,
        ]);
      }
    });
  }
  await page.waitForFunction(
    () => {
      const { voice } = document.querySelector('a-scene').dataset;
      return (
        ['error', 'permission', 'unsupported', 'paused'].includes(voice) ||
        (voice === 'idle' && window.turns.length)
      );
    },
    undefined,
    { timeout: 110000 },
  );
  const result = await page.evaluate(() => ({
    status: document.querySelector('#status').textContent,
    scene: { ...document.querySelector('a-scene').dataset },
    turns: window.turns.map(({ track, ...turn }) => ({ ...turn, state: track.readyState })),
    saved: JSON.parse(localStorage.getItem('kwye.v1')),
  }));
  expect(errors).toEqual([]);
  const clipsPlayed = await page.evaluate(() => window.promptClips);
  expect(clipsPlayed[0]).toMatch(/welcome\.mp3$/);
  expect(clipsPlayed).toEqual(
    expect.arrayContaining([expect.stringMatching(/adjust-(?:review|unavailable)\.mp3$/)]),
  );
  expect(result.scene, result.status).toMatchObject({
    voice: 'idle',
    detail: 'none',
    screen: 'today',
  });
  expect(result.turns.map((t) => t.state)).toEqual(answers.map(() => 'ended'));
  expect(await page.evaluate(() => window.micStarts)).toBe(answers.length - misses);
  expect(result.saved).toMatchObject({ goal: 'strength', healthConnected: true });
  expect(result.turns[answers.indexOf('save plan')].meal).toBeUndefined();
  const before = (phrase) => result.turns[answers.indexOf(phrase)].meal;
  const plan = before('do not log');
  expect(plan).toMatchObject({
    status: 'planned',
    recipeId: 'tofu-bowl',
    servings: 1.5,
    green: 'broccoli',
  });
  expect(before('log as eaten')).toEqual(plan);
  expect(before('undo log')).toEqual({ ...plan, status: 'eaten', eatenDate: expect.any(String) });
  expect(before('adjust meal')).toEqual(plan);
  expect(before('confirm log')).toEqual(plan);
  expect(result.saved.meals).toEqual([
    expect.objectContaining({
      id: plan.id,
      status: 'eaten',
      servings: 0.5,
      green: 'spinach',
      nutrients: expect.objectContaining({ kcal: 255, protein: 16 }),
    }),
  ]);
});
