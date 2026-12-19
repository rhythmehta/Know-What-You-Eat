import assert from 'node:assert/strict';
import test from 'node:test';
import { interpret, promptFor } from '../src/dialogue.js';
import { speechGrammar } from '../src/local-recognition.js';
import {
  getRecipe,
  logMeal,
  newState,
  rankRecipes,
  savePlan,
  totals,
  withHealthProfile,
} from '../src/model.js';

const profile = { ...newState(), goal: 'strength' };
const foods = ['tofu', 'rice', 'spinach', 'broccoli'];
const draft = {
  recipeId: 'tofu-bowl',
  servings: 1.5,
  green: 'broccoli',
  greens: ['spinach', 'broccoli'],
};
const plan = savePlan(profile, draft);
const logged = logMeal(plan, plan.meals[0].id, { servings: 0.5, green: 'spinach' });
const options = rankRecipes(foods, profile.goal, totals(profile).remaining);
const ui = (screen, extra = {}) => ({
  screen,
  data: profile,
  foods,
  checked: true,
  mealPage: 0,
  returnTo: 'scan',
  ...extra,
});
const health = ui('health', { data: newState() });
const connected = withHealthProfile(newState(), true);
const ready = ui('scan', { data: connected, note: 'Profile ready' });
const ingredients = ui('ingredients', { foods: ['feta', ...foods.slice(1)], checked: false });
const dishes = ui('dishes', { options });
const review = ui('review', { draft });
const eating = ui('eating', { data: plan, draft: plan.meals[0] });
const actions = (...names) => ({ actions: names });

test('one question per turn and all example replies work in the state displaying them', () => {
  for (const [view, step = 'start'] of [
    [health],
    [ui('health')],
    [ui('health', { data: connected })],
    [ready],
    [ui('scan')],
    [ui('scan', { data: plan })],
    [ingredients],
    [ui('ingredients')],
    [ui('ingredients'), 'edit'],
    [ui('correct', { editing: 0 })],
    [ui('correct', { editing: 2 })],
    [dishes],
    [dishes, 'compare-iron'],
    [ui('dishes', { options: [] })],
    [ui('dishes', { options: [options[0]] })],
    [ui('recipe', { recipe: getRecipe('tofu-bowl') })],
    [review],
    [review, 'green'],
    [review, 'confirm'],
    [eating],
    [eating, 'confirm'],
    [ui('today')],
    [ui('today', { data: plan })],
    [ui('today', { data: logged })],
    [ui('micros')],
    [ui('reset')],
    [ui('demo-options')],
  ]) {
    const { question, hint } = promptFor(view, step);
    assert.match(question, /^[^?]+\?$/);
    for (const answer of hint.split(' · ')) {
      assert.ok(interpret(view, step, answer), `${view.screen}/${step} · ${answer}`);
    }
    assert.deepEqual(interpret(view, step, 'Repeat'), { repeat: true });
    assert.deepEqual(interpret(view, step, 'Stop listening'), { stop: true });
    assert.deepEqual(interpret(view, step, 'Show captions'), { captions: true });
    assert.deepEqual(interpret(view, step, 'Hide captions'), { captions: false });
    assert.equal(interpret(view, step, 'reset demo'), null);
    assert.equal(interpret(view, step, 'confirm reset'), null);
  }
});

test('natural serving and position phrases are in the local grammar and resolve only in context', () => {
  for (const [phrase, serving] of [
    ["I'd like one and a half portions", 1.5],
    ['make it half', 0.5],
    ['I want two servings', 2],
    ['I ate one portion', 1],
  ]) {
    assert.ok(speechGrammar.includes(phrase.toLowerCase()), phrase);
    assert.deepEqual(interpret(review, 'start', phrase), {
      actions: ['serving-' + serving],
      step: 'green',
    });
  }
  for (const [side, index] of [
    ['left', 0],
    ['right', 1],
  ]) {
    const phrase = 'the one on the ' + side;
    assert.ok(speechGrammar.includes(phrase));
    assert.deepEqual(interpret(dishes, 'start', phrase), actions('open-' + options[index].id));
  }
  for (const phrase of [
    'do not save changes',
    "don't confirm and log",
    'confirm and log or cancel',
    'save changes and confirm log',
    'not half',
    'one or two',
    'log as eaten and undo log',
  ]) {
    assert.equal(interpret(eating, 'confirm', phrase), null, phrase);
    assert.equal(interpret(ui('today', { data: plan }), 'start', phrase), null, phrase);
  }
  assert.deepEqual(interpret(eating, 'confirm', 'save changes'), actions('save-changes'));
  assert.deepEqual(interpret(eating, 'confirm', 'Confirm & log'), actions('confirm'));
  const unavailable = { ...eating, draft: { ...eating.draft, greens: ['spinach'] } };
  assert.match(promptFor(unavailable, 'confirm').question, /unavailable in the original plan/);
  assert.doesNotMatch(promptFor(unavailable, 'confirm').hint, /save changes/i);
  assert.equal(interpret(unavailable, 'confirm', 'save changes'), null);
});

test('caption requests stay separate from speech controls, details and meal confirmations', () => {
  for (const [phrase, captions] of [
    ['Turn on captions', true],
    ['Captions on, please.', true],
    ['Turn off captions', false],
    ['Captions off', false],
  ]) {
    assert.deepEqual(interpret(eating, 'confirm', phrase), { captions });
  }
  assert.deepEqual(interpret(review, 'confirm', 'turn off voice'), { stop: true });
  assert.deepEqual(interpret(review, 'confirm', 'hide details'), { detail: 'none' });
  for (const phrase of [
    'do not show captions',
    'captions on or off',
    'hide captions and save plan',
    'confirm log and turn off captions',
    'stop and show captions',
    'hide details and captions',
    'turn off captions [unk]',
  ]) {
    assert.equal(interpret(review, 'confirm', phrase), null);
    assert.equal(interpret(eating, 'confirm', phrase), null);
  }
});

test('one optional sample connection replaces the goal picker', () => {
  assert.match(promptFor(health).question, /sample goals and activity.*Connect.*or skip\?/);
  for (const phrase of [
    'connect',
    'Connect health',
    'connect health app',
    'connect the demo app',
    'yes, connect please',
    'connect the demo health app',
  ]) {
    assert.deepEqual(interpret(health, 'start', phrase), actions('connect-health'));
  }
  for (const phrase of [
    'skip',
    'skip for now',
    'no',
    'no thanks',
    'not now',
    'don’t connect',
    'do not connect demo app',
  ]) {
    assert.deepEqual(interpret(health, 'start', phrase), actions('skip-health'));
    assert.deepEqual(interpret(ui('health'), 'start', phrase), actions('back'));
  }
  for (const phrase of [
    'yes',
    'continue',
    'strength training',
    'balanced meals',
    'connect my real health app',
    'connect demo app or skip',
    'skip and connect',
    'connect and scan',
    'no connect',
    'go back',
  ]) {
    assert.equal(interpret(health, 'start', phrase), null);
  }
  assert.equal(promptFor(ui('sync')).question, '');
  for (const phrase of ['yes', 'connect', 'scan', 'skip', 'repeat']) {
    assert.equal(interpret(ui('sync'), 'start', phrase), null);
  }
});

test('a completed import introduces the workout and current target once, then offers the fridge', () => {
  assert.match(
    promptFor(ready).question,
    /Maya.*35-minute ride.*build strength.*24 grams.*Scan the fridge\?$/,
  );
  for (const phrase of ['yes please', 'scan', 'scan ingredients', 'let’s scan', 'go ahead']) {
    assert.deepEqual(interpret(ready, 'start', phrase), actions('scan'));
  }
  assert.deepEqual(interpret(ready, 'start', 'no thanks'), actions('today'));
  assert.doesNotMatch(promptFor(ready, 'start', 'micros').question, /Maya|ride/);
  assert.doesNotMatch(promptFor(ui('scan', { data: connected })).question, /Maya|ride/);
  const saved = { ...ready, data: withHealthProfile(plan, true) };
  assert.match(promptFor(saved).question, /planned.*Log as eaten/);
  assert.equal(interpret(saved, 'start', 'yes'), null);
  assert.match(promptFor({ ...ready, data: withHealthProfile(logged, true) }).question, /8 grams/);
  const userDishes = ui('dishes', {
    data: connected,
    options: rankRecipes(foods, connected.goal, totals(connected).remaining, true),
  });
  assert.match(
    promptFor(userDishes).question,
    /skillet.*protein and carb targets.*Skillet or bowl\?$/,
  );
  assert.equal(promptFor(userDishes, 'start', 'nutrition').question, 'Skillet or bowl?');
  assert.match(promptFor(userDishes, 'compare-protein').question, /skillet has 21.*bowl has 32/);
});

test('a previously connected profile can be reviewed or explicitly disconnected', () => {
  assert.equal(interpret(ui('today'), 'start', 'edit goal'), null);
  assert.deepEqual(interpret(ui('today'), 'start', 'my profile'), actions('health'));
  const review = ui('health', { data: connected });
  assert.deepEqual(interpret(review, 'start', 'go back'), actions('back'));
  assert.deepEqual(interpret(review, 'start', 'keep connected'), actions('back'));
  assert.deepEqual(
    interpret(review, 'start', 'disconnect health app'),
    actions('disconnect-health'),
  );
  assert.deepEqual(interpret(review, 'start', 'disconnect'), actions('disconnect-health'));
  for (const phrase of ['connect', 'do not disconnect', 'disconnect and connect', 'no', 'yes']) {
    assert.equal(interpret(review, 'start', phrase), null);
  }
});

test('answer the cube question directly, adjust another ingredient and recover from no matches', () => {
  assert.deepEqual(interpret(ui('scan'), 'start', 'scan the fridge'), actions('scan'));
  for (const [reply, food] of [
    ['They’re tofu.', 'tofu'],
    ['feta', 'feta'],
    ['missing', 'none'],
  ]) {
    assert.deepEqual(interpret(ingredients, 'start', reply), actions('edit-0', 'choose-' + food));
  }
  assert.equal(interpret(ingredients, 'start', 'tofu or feta'), null);
  assert.deepEqual(interpret(ui('ingredients'), 'start', 'edit rice'), actions('edit-1'));
  assert.deepEqual(
    interpret(ui('correct', { editing: 1 }), 'start', 'not present'),
    actions('choose-none'),
  );
  assert.deepEqual(interpret(ui('ingredients'), 'start', 'see dishes'), actions('dishes'));
  assert.deepEqual(
    interpret(ui('dishes', { options: [] }), 'start', 'edit ingredients'),
    actions('edit-ingredients'),
  );
  const removed = ui('ingredients', {
    foods: ['tofu', null, 'spinach', 'broccoli'],
    removed: foods,
  });
  assert.deepEqual(interpret(removed, 'start', 'add back rice'), actions('edit-1', 'choose-rice'));
});

test('position follows ranking while names and cooking styles always resolve to the matching dish', () => {
  const reversed = ui('dishes', { options: [...options].reverse() });
  for (const phrase of [
    'left',
    'the first one',
    '1st',
    'number one',
    'skillet',
    'Crispy tofu rice',
  ]) {
    assert.deepEqual(interpret(reversed, 'start', phrase), actions('open-tofu-rice'));
  }
  for (const phrase of ['right', 'second', '2nd', 'the bowl', 'I’ll take the tofu rice bowl']) {
    assert.deepEqual(interpret(reversed, 'start', phrase), actions('open-tofu-bowl'));
  }
  assert.deepEqual(interpret(dishes, 'start', 'left'), actions('open-tofu-bowl'));
  for (const phrase of ['left or right', 'two one', 'tofu', 'not the bowl', 'feta rice bowl']) {
    assert.equal(interpret(dishes, 'start', phrase), null);
  }
  assert.deepEqual(interpret(ui('recipe'), 'start', 'plan this meal'), actions('plan'));
});

test('spoken comparisons read one serving in visible order and keep both choices available', () => {
  assert.equal(promptFor(dishes).question, 'Bowl or skillet?');
  assert.equal(promptFor(dishes, 'start', 'micros').question, 'Bowl or skillet?');
  assert.deepEqual(interpret(dishes, 'start', 'compare micros'), { detail: 'micros' });
  assert.deepEqual(interpret(dishes, 'start', 'hide micros'), { detail: 'none' });
  assert.equal(interpret(dishes, 'start', 'compare micros and pick the right one'), null);
  assert.deepEqual(interpret(dishes, 'start', 'Which has more protein?'), {
    step: 'compare-protein',
  });
  const protein = promptFor(dishes, 'compare-protein');
  assert.match(protein.question, /bowl has 32 grams of protein.*skillet has 21/);
  assert.deepEqual(protein.comparison, [
    'Protein  ·  32 g per serving',
    'Protein  ·  21 g per serving',
  ]);
  const reversed = ui('dishes', { options: [...options].reverse() });
  const compare = interpret(reversed, 'start', 'Compare potassium');
  assert.equal(compare.step, 'compare-potassium');
  const next = promptFor(reversed, compare.step);
  assert.match(next.question, /skillet has .*milligrams of potassium.*bowl has 844/);
  assert.deepEqual(interpret(reversed, compare.step, 'left'), actions('open-tofu-rice'));
  assert.equal(interpret(dishes, 'start', 'do not compare fat'), null);
  assert.equal(interpret(dishes, 'start', 'compare calories and pick the right one'), null);
});

test('nutrition requests return read-only detail intents for the current subject', () => {
  for (const view of [health, ui('scan'), ui('today'), dishes, ui('recipe'), review, eating]) {
    for (const reply of ['show details', 'nutrition', 'show me the macros', 'show numbers']) {
      assert.deepEqual(interpret(view, 'start', reply), { detail: 'nutrition' });
    }
  }
  for (const view of [health, ui('scan'), ui('today'), review, eating, ui('recipe')]) {
    assert.deepEqual(interpret(view, 'start', 'how much protein?'), { detail: 'protein' });
    assert.deepEqual(interpret(view, 'start', 'How many calories?'), { detail: 'kcal' });
    assert.deepEqual(interpret(view, 'start', 'Compare iron'), { detail: 'iron' });
    assert.deepEqual(interpret(view, 'start', 'Show vitamin C'), { detail: 'vitaminC' });
  }
  assert.deepEqual(interpret(health, 'start', 'show targets'), { detail: 'nutrition' });
  assert.deepEqual(interpret(ui('today'), 'start', 'show totals'), { detail: 'nutrition' });
  assert.deepEqual(interpret(dishes, 'start', 'how much protein'), { step: 'compare-protein' });
  assert.deepEqual(interpret(dishes, 'compare-protein', 'show vitamin C'), {
    step: 'compare-vitaminC',
  });
  const single = ui('dishes', { options: [options[0]] });
  assert.deepEqual(interpret(single, 'start', 'how much protein'), { detail: 'protein' });
  assert.equal(interpret(single, 'start', 'which has more protein'), null);
});

test('details preserve the pending question, with existing micros navigation where available', () => {
  for (const view of [ui('scan'), dishes]) {
    assert.deepEqual(interpret(view, 'start', 'view micros'), { detail: 'micros' });
    assert.equal(interpret(view, 'start', 'show recipe'), null);
  }
  for (const view of [health, ui('today'), ui('recipe'), review, eating]) {
    assert.deepEqual(interpret(view, 'start', 'view micros'), actions('micros'));
  }
  for (const view of [ui('recipe'), review, eating]) {
    assert.deepEqual(interpret(view, 'start', 'show recipe'), { detail: 'recipe' });
  }
  for (const step of ['start', 'green', 'confirm']) {
    const before = promptFor(review, step);
    for (const [reply, detail] of [
      ['show details', 'nutrition'],
      ['how much fat', 'fat'],
      ['show cooking steps', 'recipe'],
      ['hide numbers', 'none'],
      ['hide details', 'none'],
      ['help', 'help'],
      ['what can I say?', 'help'],
    ]) {
      assert.deepEqual(interpret(review, step, reply), { detail });
    }
    assert.deepEqual(promptFor(review, step), before);
  }
});

test('no details for absent meals, refusals or mixed requests', () => {
  const empty = ui('dishes', { options: [] });
  for (const view of [ingredients, ui('correct'), ui('reset'), empty]) {
    for (const reply of [
      'show recipe',
      'show macros',
      'show details',
      'compare iron',
      'how much protein',
    ]) {
      assert.equal(interpret(view, 'start', reply), null);
    }
    assert.deepEqual(interpret(view, 'start', 'help'), { detail: 'help' });
  }
  for (const phrase of [
    'do not show details',
    'hide numbers and save plan',
    'show protein or iron',
    'no help',
    'confirm log and show recipe',
    'show details [unk]',
  ]) {
    assert.equal(interpret(review, 'confirm', phrase), null);
    assert.equal(interpret(eating, 'confirm', phrase), null);
  }
});

test('planning separates serving, greens and confirmation with a full spoken readback', () => {
  for (const [phrase, serving] of [
    ['½ serving', 0.5],
    ['one', 1],
    ['one and a half', 1.5],
    ['1.5 servings', 1.5],
    ['I ate two portions', 2],
  ]) {
    assert.deepEqual(interpret(review, 'start', phrase), {
      actions: ['serving-' + serving],
      step: 'green',
    });
  }
  assert.deepEqual(interpret(review, 'green', 'broccoli'), { actions: [], step: 'confirm' });
  assert.deepEqual(interpret(review, 'confirm', 'go back'), { step: 'green' });
  assert.deepEqual(interpret(review, 'green', 'go back'), { step: 'start' });
  const fixed = ui('review', { draft: { ...draft, greens: ['broccoli'] } });
  assert.deepEqual(interpret(fixed, 'start', 'two'), { actions: ['serving-2'], step: 'confirm' });
  assert.deepEqual(interpret(fixed, 'confirm', 'back'), { step: 'start' });
  const replacing = ui('review', { draft, data: plan });
  assert.match(
    promptFor(replacing, 'confirm').question,
    /replaces.*one and a half servings of Tofu rice bowl with broccoli/,
  );
  assert.deepEqual(interpret(review, 'confirm', 'save plan'), actions('save'));
});

test('one explicit reply logs a visible plan directly and corrections open a draft instead', () => {
  for (const screen of ['scan', 'today']) {
    const saved = ui(screen, { data: plan });
    const prompt = promptFor(saved);
    assert.match(
      prompt.question,
      /one and a half servings of Tofu rice bowl with broccoli.*Log as eaten, adjust/,
    );
    assert.equal(prompt.optional, false);
    for (const answer of [
      'Log as eaten',
      'log it',
      'log as planned',
      'log it as planned',
      'log my meal please',
    ]) {
      assert.deepEqual(interpret(saved, 'start', answer), actions('log'));
    }
    assert.deepEqual(interpret(saved, 'start', 'adjust meal'), actions('adjust-log'));
    assert.deepEqual(interpret(saved, 'start', 'adjust first'), actions('adjust-log'));
    assert.deepEqual(interpret(saved, 'start', 'I had half'), {
      actions: ['adjust-log', 'serving-0.5'],
      step: 'confirm',
    });
    assert.deepEqual(interpret(saved, 'start', 'I ate spinach'), {
      actions: ['adjust-log', 'swap'],
      step: 'confirm',
    });
    assert.deepEqual(interpret(saved, 'start', 'I had half with spinach'), {
      actions: ['adjust-log', 'serving-0.5', 'swap'],
      step: 'confirm',
    });
    for (const phrase of [
      'yes',
      'never log',
      'log it and undo log',
      'log as eaten or later',
      'log as eaten [unk]',
      'confirm log',
      'I had two or one',
      'I had three',
      'I ate half and log it',
      'I had half with broccoli or spinach',
    ]) {
      assert.equal(interpret(saved, 'start', phrase), null, phrase);
    }
  }
  const justSaved = ui('today', { data: plan, note: 'Added to today’s plan' });
  assert.match(promptFor(justSaved).question, /^Plan saved\. Log as eaten/);
  assert.deepEqual(interpret(justSaved, 'start', 'edit plan'), actions('adjust-log'));
  const older = ui('today', { data: savePlan(logged, draft), mealPage: 1 });
  for (const phrase of ['log as eaten', 'adjust meal', 'I had half', 'undo log']) {
    assert.equal(interpret(older, 'start', phrase), null);
    assert.equal(interpret(ui('scan'), 'start', phrase), null);
  }
});

test('putting off a log acknowledges the plan without immediately asking again', () => {
  for (const screen of ['today', 'scan']) {
    const saved = ui(screen, { data: plan });
    for (const answer of [
      'later',
      'come back later',
      'no thanks',
      'not yet',
      'not now',
      'do not log',
      'do not log it',
      'don’t log as planned',
    ]) {
      assert.deepEqual(interpret(saved, 'start', answer), { step: 'later' });
    }
    const later = promptFor(saved, 'later');
    assert.equal(later.optional, true);
    assert.equal(later.question, 'Your meal is saved for later.');
    assert.deepEqual(interpret(saved, 'later', 'done'), { stop: true });
    assert.deepEqual(interpret(saved, 'later', 'log as eaten'), actions('log'));
    assert.deepEqual(interpret(saved, 'later', 'adjust meal'), actions('adjust-log'));
    assert.equal(promptFor(saved).optional, false);
  }
});

test('an optional adjustment only asks what changed, then reads the revised meal back once', () => {
  assert.match(promptFor(eating).question, /servings.*greens/);
  for (const step of ['start', 'confirm']) {
    assert.deepEqual(interpret(eating, step, 'half a serving'), {
      actions: ['serving-0.5'],
      step: 'confirm',
    });
    assert.deepEqual(interpret(eating, step, 'spinach'), { actions: ['swap'], step: 'confirm' });
    assert.deepEqual(interpret(eating, step, 'broccoli'), { actions: [], step: 'confirm' });
    assert.deepEqual(interpret(eating, step, 'one and a half with spinach'), {
      actions: ['serving-1.5', 'swap'],
      step: 'confirm',
    });
    assert.deepEqual(interpret(eating, step, 'cancel'), actions('back'));
    assert.deepEqual(interpret(eating, step, 'go back'), actions('back'));
  }
  const adjusted = { ...eating, draft: { ...draft, servings: 0.5 } };
  assert.match(
    promptFor(adjusted, 'confirm').question,
    /half a serving of Tofu rice bowl with broccoli.*confirm and log/i,
  );
  assert.deepEqual(interpret(adjusted, 'confirm', 'confirm and log'), actions('confirm'));
  assert.deepEqual(interpret(adjusted, 'confirm', 'make a change'), { step: 'start' });
  assert.equal(interpret(adjusted, 'confirm', 'log as planned'), null);
});

test('logging ends with an acknowledgment and optional undo instead of another question', () => {
  const success = ui('today', { data: logged, note: 'Logged as eaten' });
  const response = promptFor(success);
  assert.equal(response.optional, true);
  assert.match(response.question, /Tofu rice bowl logged.*Undo log/);
  assert.doesNotMatch(response.question, /\?|servings|broccoli|spinach/);
  for (const answer of response.hint.split(' · ')) assert.ok(interpret(success, 'start', answer));
  assert.deepEqual(interpret(success, 'start', 'Done'), { stop: true });
  assert.deepEqual(interpret(success, 'start', 'undo log'), actions('undo-log'));
  assert.equal(interpret(success, 'start', 'do not undo log'), null);
  assert.equal(interpret(success, 'start', 'log it'), null);
  assert.equal(promptFor(success, 'start', 'nutrition').optional, false);
  assert.equal(promptFor(ui('today', { data: logged })).optional, false);
  const restored = ui('today', { data: plan, note: 'Log undone · Plan restored' });
  assert.match(promptFor(restored).question, /Plan restored/);
  assert.equal(promptFor(restored).optional, false);
});

test('unsupported portions, negations, mixed commands and out-of-turn commits have no action', () => {
  for (const view of [review, eating]) {
    for (const step of ['start', 'green', 'confirm']) {
      for (const phrase of [
        'yes',
        'ok',
        'one or two',
        'three',
        '-1',
        'spinach and save plan',
        'one and confirm log',
        'do not save plan',
        'don’t confirm log',
        'confirm log or save plan',
        'save plan [unk]',
      ]) {
        assert.equal(interpret(view, step, phrase), null, phrase);
      }
      if (step !== 'confirm') {
        assert.equal(interpret(view, step, 'save plan'), null);
        assert.equal(interpret(view, step, 'confirm log'), null);
      }
    }
  }
  assert.equal(interpret(review, 'confirm', 'confirm log'), null);
  assert.equal(interpret(eating, 'confirm', 'save plan'), null);
  assert.deepEqual(interpret(ui('reset'), 'start', 'cancel'), actions('cancel'));
});

test('navigation and logging follow the available controls', () => {
  assert.deepEqual(interpret(dishes, 'start', 'today'), actions('today'));
  assert.deepEqual(interpret(eating, 'confirm', 'micros'), actions('micros'));
  assert.deepEqual(interpret(ui('micros'), 'start', 'back'), actions('back'));
  assert.equal(interpret(ui('scan'), 'start', 'log as eaten'), null);
  for (const screen of ['scan', 'today']) {
    assert.deepEqual(
      interpret(ui(screen, { data: plan }), 'start', 'log as eaten'),
      actions('log'),
    );
  }
  assert.deepEqual(
    interpret(ui('today', { data: logged }), 'start', 'undo log'),
    actions('undo-log'),
  );
  assert.equal(interpret(ui('today', { data: plan }), 'start', 'undo log'), null);
  assert.deepEqual(
    interpret(ui('today', { returnTo: 'ingredients' }), 'start', 'ingredients'),
    actions('kitchen'),
  );
});
