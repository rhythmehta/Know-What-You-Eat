// Keep refusals, ambiguous answers and unknown words in the vocabulary. The
// dialogue must receive "do not save plan" intact, never just "save plan".
const phrases = `[unk]|yes|no|no thanks|not|don't|do not|and|or|please|never|not yet
  do not save plan|don't save plan|do not confirm log|don't confirm log|do not log|don't log|do not log it|don't log it|do not undo|don't undo
  cancel|go back|back|repeat|repeat that|say that again|stop|stop listening|stop voice|turn off voice|done|that's all
  show captions|hide captions|turn on captions|turn off captions|captions on|captions off
  help|show help|what can i say|hide help|hide details|hide numbers|hide nutrition|hide recipe
  show details|nutrition|show nutrition|show macros|show numbers|show totals|show targets
  show recipe|show steps|show cooking steps|show micros|compare micros|compare micronutrients|hide micros|hide micronutrients|show me|tell me|view
  how many calories|how much protein|how many carbs|how much fat|how much iron|how much calcium
  how much magnesium|how much potassium|how much vitamin c|how much zinc|carbohydrates
  connect|yes connect|connect health|connect health app|connect the health app|connect my health app
  connect demo app|connect the demo app|connect the demo health app|connect sample profile
  do not connect|don't connect|do not disconnect|don't disconnect|disconnect demo app|disconnect health app|disconnect
  keep it|keep connected|skip|skip it|skip for now|not now|back to today
  scan|scan ingredients|scan the fridge|scan again|yes scan|sure|go ahead|let's scan|today|show today|open today|check today
  tofu|feta|missing|neither|none|not present|remove it|keep it|white cubes|cubes|rice|spinach|broccoli
  see dishes|show me dishes|show recipes|edit ingredients|edit|change|remove|add back|restore
  edit rice|edit spinach|edit broccoli|edit tofu|edit feta|change feta to tofu|they are tofu|it's feta
  left|right|first|second|left one|right one|bowl|skillet|tofu rice bowl|crispy tofu rice|feta rice bowl|crispy feta rice
  which has more|how much|compare protein|compare calories|compare carbs|compare fat
  compare iron|compare calcium|compare magnesium|compare potassium|compare vitamin c|compare zinc
  open recipe|plan this meal|plan this dish|plan it|compare dishes|back to dishes
  half|half a serving|one|one serving|one and a half|one and a half servings|two|two servings
  one point five|i had|i ate|i want|i'd like|with|swap for|edit portion|change servings|change greens
  adjust|adjust first|adjust meal|adjust it|adjust my meal|adjust portion|adjust log|make a change|change portion
  i had half|i ate half|half with spinach|half with broccoli|i had half with spinach|i had half with broccoli
  save plan|save the plan|save changes|log as eaten|log as planned|log it|log it as planned|log my meal|log this meal|confirm log|confirm and log|confirm the log
  view micros|micronutrients|show micronutrients|edit plan|health app|health profile|my profile|profile|later|kitchen
  undo log|earlier meal|newer meal|come back later|demo options|return to kitchen|restart demo`.split(
  /\s*\|\s*|\n\s*/,
);

// Keep the recognizer and the whole-answer parser in sync. Include refusals
// and unknown speech so a negation is never reduced to a valid command.
const amounts = ['half', 'one', 'one and a half', 'two'];
const prefixes = ['', 'i had ', 'i ate ', "i'd like ", 'i want ', 'make it '];
for (const amount of amounts) {
  for (const prefix of prefixes) {
    for (const suffix of ['', ' serving', ' servings', ' portion', ' portions']) {
      phrases.push(prefix + amount + suffix);
    }
  }
}
for (const side of ['left', 'right']) {
  phrases.push('the one on the ' + side, 'the ' + side + ' one', 'the ' + side + ' dish');
}
export const speechGrammar = [...new Set(phrases.map((phrase) => phrase.trim()).filter(Boolean))];
const grammar = JSON.stringify(speechGrammar);

// Batch mono samples into ~100 ms messages. The processor has no speaker
// output, so the wearer's voice is never played back into the headset.
const processor = `
  registerProcessor('meal-input', class extends AudioWorkletProcessor {
    constructor() {
      super();
      this.size = Math.ceil(sampleRate / 1280) * 128;
      this.samples = new Float32Array(this.size);
      this.cursor = 0;
      this.active = true;
      this.port.onmessage = () => { this.active = false; };
    }
    process(inputs) {
      if (!this.active) return false;
      const channel = inputs[0][0];
      if (!channel) return true;
      for (let i = 0; i < channel.length; i++) {
        this.samples[this.cursor++] = channel[i];
        if (this.cursor === this.size) {
          this.port.postMessage(this.samples, [this.samples.buffer]);
          this.samples = new Float32Array(this.size);
          this.cursor = 0;
        }
      }
      return true;
    }
  });
`;

async function prepareAudio(context) {
  const url = URL.createObjectURL(new Blob([processor], { type: 'text/javascript' }));
  try {
    await Promise.all([context.resume(), context.audioWorklet.addModule(url)]);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A session shares a model worker across turns, but each answer gets a fresh
// recognizer, worklet and microphone stream. No microphone exists at import.
export function createLocalRecognition(env) {
  if (!env.navigator?.mediaDevices?.getUserMedia || !env.AudioContext || !env.AudioWorkletNode)
    return null;
  let context, audioReady, model, loading;
  async function loadModel() {
    const vosk = await import('vosk-browser');
    const url = new URL('voice/english-0.15.tar.gz', env.document.baseURI);
    const Model = vosk.Model ?? vosk.default?.Model ?? env.Vosk?.Model;
    // The package's createModel helper only subscribes to "load". Failed
    // downloads arrive on "error" instead, and must allow a fresh attempt.
    const engine = new Model(url.href, -2);
    return new Promise((resolve, reject) => {
      const deadline = env.setTimeout(fail, 85000);
      function fail() {
        if (engine.ready) return;
        env.clearTimeout(deadline);
        // vosk-browser 0.0.8's terminate() assumes the native model already
        // exists. A load failure only has the underlying worker to release.
        engine.worker?.terminate();
        reject(new Error('Could not load the speech model'));
      }
      engine.on('error', fail);
      engine.on('load', ({ result }) => {
        if (!result) return fail();
        env.clearTimeout(deadline);
        resolve(engine);
      });
    });
  }

  return class LocalRecognition {
    static get ready() {
      return model?.ready && context?.state === 'running';
    }

    static async prepare() {
      // Start the context inside the user's gesture, before awaiting the model.
      if (!context) {
        context = new env.AudioContext();
        audioReady = prepareAudio(context);
      }
      loading ??= loadModel().catch((error) => {
        loading = null;
        throw error;
      });
      [model] = await Promise.all([loading, audioReady]);
    }

    static release() {
      context?.close();
      context = audioReady = null;
    }

    static dispose() {
      this.release();
      loading?.then(
        (worker) => worker.terminate(),
        () => {},
      );
      loading = model = null;
    }

    async start() {
      try {
        this.stream = await env.navigator.mediaDevices.getUserMedia({
          video: false,
          audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
        });
        // A permission prompt can outlive stop(), navigation or backgrounding.
        if (this.aborted) return this.abort();
        this.stream.getAudioTracks()[0].onended = () => this.fail('audio-capture');
        const rate = context.sampleRate;
        this.decoder = new model.KaldiRecognizer(rate, grammar);
        this.decoder.on('result', ({ result }) => {
          const transcript = result?.text?.trim();
          if (!transcript || this.aborted) return;
          this.abort();
          this.onresult({ results: [{ isFinal: true, 0: { transcript } }] });
        });
        this.decoder.on('error', () => this.fail('decoder'));
        this.source = context.createMediaStreamSource(this.stream);
        this.input = new env.AudioWorkletNode(context, 'meal-input', {
          channelCount: 1,
          channelCountMode: 'explicit',
          numberOfOutputs: 0,
        });
        this.input.onprocessorerror = () => this.fail('audio-capture');
        this.input.port.onmessage = ({ data }) => {
          if (!this.aborted) this.decoder.acceptWaveformFloat(data, rate);
        };
        this.source.connect(this.input);
        this.onstart();
      } catch (error) {
        this.fail(error.name);
      }
    }

    fail(error) {
      if (this.aborted) return;
      this.abort();
      this.onerror({ error });
    }

    abort() {
      this.aborted = true;
      this.stream?.getTracks().forEach((track) => track.stop());
      this.stream = null;
      this.source?.disconnect();
      if (this.input) {
        this.input.port.onmessage = null;
        this.input.port.postMessage('stop');
        this.input.disconnect();
        this.input = null;
      }
      this.decoder?.remove();
      this.decoder = null;
    }
  };
}
