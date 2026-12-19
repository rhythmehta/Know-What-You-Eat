import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HEALTH_PROFILE,
  MICRO_KEYS,
  SEED,
  TARGETS,
  canUndo,
  estimate,
  localDay,
  logMeal,
  newState,
  plannedMeal,
  rankRecipes,
  restoreProfile,
  savePlan,
  targetsFor,
  totals,
  undoLog,
} from '../src/model.js';
import { createSession, pendingEdits } from '../src/session.js';
import { profileSummary } from '../src/health.js';

const bowl = { recipeId: 'tofu-bowl', servings: 1, green: 'spinach' };
const half = { ...bowl, servings: 0.5 };
const day = '2026-12-14';
const tomorrow = '2026-12-15';
const greensAndRice = ['rice', 'spinach', 'broccoli'];
const tofuFoods = [...greensAndRice, 'tofu'];

test('adjust, save, log and undo preserve the right snapshot and intake', (t) => {
  mockStorage(t);
  const saved = savePlan({ ...newState(), goal: 'balanced' }, { ...bowl, greens: ['spinach'] });
  localStorage.setItem('kwye.v1', JSON.stringify(saved));
  const { ui, dispatch } = createSession();
  ['today', 'adjust-log', 'serving-1.5'].forEach(dispatch);
  assert.equal(pendingEdits(ui), true);
  assert.deepEqual(createSession().ui.data, saved);
  ['demo-options', 'back', 'back'].forEach(dispatch);
  assert.equal(ui.screen, 'today');
  assert.deepEqual(createSession().ui.data, saved, 'cancel writes nothing');

  ['adjust-log', 'serving-1.5', 'save-changes'].forEach(dispatch);
  const revised = structuredClone(ui.data);
  assert.equal(revised.meals[0].servings, 1.5);
  assert.equal(revised.meals[0].id, saved.meals[0].id);
  assert.deepEqual(totals(revised).consumed, SEED);
  ['adjust-log', 'swap', 'serving-0.5', 'save-changes'].forEach(dispatch);
  assert.equal(ui.screen, 'eating');
  assert.deepEqual(ui.data, revised, 'unavailable greens cannot be saved to the plan');
  ['confirm', 'confirm'].forEach(dispatch);
  assert.equal(ui.data.meals.length, 1);
  assert.equal(totals(ui.data).consumed.kcal, SEED.kcal + 262);
  dispatch('undo-log');
  assert.deepEqual(ui.data, revised);
  assert.deepEqual(createSession().ui.data, revised);
});

test('demo navigation preserves saved data and restart requires confirmation', (t) => {
  mockStorage(t);
  const saved = savePlan({ ...newState(), goal: 'balanced' }, bowl);
  localStorage.setItem('kwye.v1', JSON.stringify(saved));
  const { ui, dispatch } = createSession();
  ['today', 'adjust-log', 'serving-2', 'demo-options', 'reset', 'cancel', 'back'].forEach(dispatch);
  assert.equal(ui.screen, 'eating');
  assert.equal(ui.draft.servings, 2);
  ['demo-options', 'return-kitchen'].forEach(dispatch);
  assert.equal(ui.screen, 'scan');
  assert.equal(ui.kitchenLanding, true);
  assert.equal(ui.draft, null);
  assert.deepEqual(createSession().ui.data, saved);
  ['demo-options', 'reset', 'confirm-reset'].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.equal(localStorage.getItem('kwye.v1'), null);
  dispatch('skip-health');
  assert.equal(ui.screen, 'scan');
});

// Exercise the real save/reload boundary without a browser or disk storage.
function mockStorage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: (key) => values.delete(key),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
}

const importProfile = ['connect-health', 'sync-next', 'sync-next', 'sync-next'];

test('a first visit offers the sample profile directly and saves only the finished import', (t) => {
  mockStorage(t);
  const { ui, dispatch } = createSession();
  assert.equal(ui.screen, 'health');
  ['back', 'goal-strength', 'continue', 'disconnect-health', 'sync-next'].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.equal(ui.data.goal, null);
  dispatch('connect-health');
  for (const stage of [0, 1, 2]) {
    [
      'connect-health',
      'skip-health',
      'disconnect-health',
      'today',
      'scan',
      'back',
      'micros',
    ].forEach(dispatch);
    assert.equal(ui.screen, 'sync');
    assert.equal(ui.syncStage, stage);
    assert.deepEqual(ui.data, newState());
    assert.equal(localStorage.getItem('kwye.v1'), null);
    assert.equal(createSession().ui.screen, 'health');
    dispatch('sync-next');
  }
  assert.equal(ui.screen, 'scan');
  assert.match(ui.note, /Maya/);
  assert.equal(ui.syncStage, null);
  assert.equal(ui.data.healthConnected, true);
  assert.equal(ui.data.goal, HEALTH_PROFILE.goal);
  assert.equal(ui.data.goal, 'strength');
  assert.equal(totals(ui.data).remaining.kcal, 600);
  assert.equal(totals(ui.data).remaining.protein, 24);
  const reloaded = createSession();
  assert.equal(reloaded.ui.screen, 'scan');
  assert.equal(reloaded.ui.note, '');
  assert.deepEqual(reloaded.ui.data, ui.data);
  ['sync-next', 'cancel-sync', 'skip-health', 'connect-health', 'disconnect-health'].forEach(
    dispatch,
  );
  assert.equal(ui.screen, 'scan');
  assert.deepEqual(ui.data, reloaded.ui.data);
  ['today', 'health', 'disconnect-health'].forEach(reloaded.dispatch);
  assert.equal(reloaded.ui.screen, 'today');
  assert.deepEqual(reloaded.ui.data, { ...newState(), goal: 'balanced' });
});

test('the profile recap follows actual intake and flags incomplete protein amounts', (t) => {
  mockStorage(t);
  const { ui, dispatch } = createSession();
  importProfile.forEach(dispatch);
  const plan = savePlan(ui.data, bowl);
  const id = plannedMeal(plan).id;
  assert.deepEqual(profileSummary(plan), {
    name: 'Maya',
    activity: '35 min cycling',
    goal: 'Build strength',
    protein: '24 g protein left today',
  });
  const eaten = logMeal(plan, id, half);
  assert.equal(profileSummary(eaten).protein, '8 g protein left today');
  assert.equal(profileSummary(logMeal(plan, id)).protein, 'Protein goal reached');
  eaten.meals[0].nutrients.protein = null;
  assert.equal(profileSummary(eaten).protein, 'Protein total incomplete');
});

test('canceling an import preserves local storage on first and returning visits', (t) => {
  mockStorage(t);
  const { ui, dispatch } = createSession();
  ['connect-health', 'sync-next', 'cancel-sync', 'sync-next', 'sync-next'].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.equal(ui.syncStage, null);
  assert.equal(localStorage.getItem('kwye.v1'), null);
  ['skip-health', 'today', 'health'].forEach(dispatch);
  const before = localStorage.getItem('kwye.v1');
  ['connect-health', 'sync-next', 'sync-next', 'cancel-sync', 'sync-next'].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.equal(localStorage.getItem('kwye.v1'), before);
  dispatch('back');
  assert.equal(ui.screen, 'today');
});

test('skipping gives balanced suggestions, then connecting in Today reranks the same scan', (t) => {
  mockStorage(t);
  const { ui, dispatch } = createSession();
  dispatch('skip-health');
  assert.equal(ui.screen, 'scan');
  assert.deepEqual(ui.data, { ...newState(), goal: 'balanced' });
  ['scan', 'edit-0', 'choose-tofu'].forEach(dispatch);
  ['edit-0', 'choose-none'].forEach(dispatch);
  assert.equal(ui.note, 'Tofu removed');
  assert.equal(ui.removed[0], 'tofu');
  ['edit-0', 'choose-tofu', 'today', 'health', 'back', 'kitchen'].forEach(dispatch);
  assert.equal(ui.screen, 'ingredients');
  assert.equal(ui.data.goal, 'balanced');
  assert.equal(ui.foods[0], 'tofu');
  dispatch('dishes');
  assert.equal(ui.options[0].id, 'tofu-bowl');
  ['today', 'health', ...importProfile].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.equal(ui.data.healthConnected, true);
  ['back', 'kitchen'].forEach(dispatch);
  assert.equal(ui.screen, 'dishes');
  assert.equal(ui.options[0].id, 'tofu-rice');
  ['open-tofu-rice', 'plan', 'save', 'kitchen'].forEach(dispatch);
  assert.equal(ui.screen, 'scan');
  ['today', 'demo-options', 'reset', 'confirm-reset', 'sync-next'].forEach(dispatch);
  assert.equal(ui.screen, 'health');
  assert.deepEqual(ui.data, newState());
  assert.equal(localStorage.getItem('kwye.v1'), null);
});

test('existing profiles recover their preference and meals after a disconnect across reloads', (t) => {
  mockStorage(t);
  for (const goal of ['strength', 'balanced']) {
    for (const healthConnected of [false, true]) {
      const saved = savePlan({ ...newState(), goal, healthConnected }, half);
      localStorage.setItem('kwye.v1', JSON.stringify(saved));
      const first = createSession();
      assert.equal(first.ui.screen, 'scan');
      if (!healthConnected) ['today', 'health', ...importProfile].forEach(first.dispatch);
      assert.equal(first.ui.data.goal, 'strength');
      assert.deepEqual(first.ui.data.meals, saved.meals);
      const second = createSession();
      ['today', 'health', 'disconnect-health'].forEach(second.dispatch);
      assert.equal(second.ui.screen, 'today');
      assert.deepEqual(createSession().ui.data, { ...saved, healthConnected: false });
    }
  }
});

test('one action logs the saved meal from the kitchen or Today, even after discarded changes', (t) => {
  mockStorage(t);
  const saved = savePlan(
    { ...newState(), goal: 'balanced' },
    { ...bowl, servings: 1.5, green: 'broccoli' },
    day,
  );
  const plan = plannedMeal(saved);
  // An older estimate can be incomplete. Logging as planned must retain that snapshot.
  plan.nutrients.calcium = null;
  for (const navigation of [[], ['scan', 'dishes', 'today']]) {
    localStorage.setItem('kwye.v1', JSON.stringify(saved));
    const { ui, dispatch } = createSession();
    navigation.forEach(dispatch);
    const source = ui.screen;
    ['adjust-log', 'swap', 'serving-0.5', 'back', 'confirm'].forEach(dispatch);
    assert.equal(ui.screen, source);
    assert.deepEqual(ui.data, saved);
    dispatch('log');
    assert.equal(ui.screen, 'today');
    assert.equal(ui.note, 'Logged as eaten');
    assert.deepEqual(ui.data.meals, [{ ...plan, status: 'eaten', eatenDate: localDay() }]);
    assert.equal(totals(ui.data).consumed.kcal, SEED.kcal + plan.nutrients.kcal);
    const logged = ui.data;
    ['log', 'log', 'confirm', 'save', 'adjust-log', 'edit-plan'].forEach(dispatch);
    assert.equal(ui.screen, 'today');
    assert.equal(ui.data, logged);
    assert.deepEqual(createSession().ui.data, logged);
    dispatch('undo-log');
    assert.equal(ui.screen, 'today');
    assert.equal(ui.note, 'Log undone · Plan restored');
    assert.deepEqual(ui.data, saved);
    ['undo-log', 'confirm', 'kitchen'].forEach(dispatch);
    assert.equal(ui.screen, source === 'today' ? 'dishes' : 'scan');
    assert.deepEqual(createSession().ui.data, saved);
  }
});

test('logging and undo only apply to the displayed meal', (t) => {
  mockStorage(t);
  const first = savePlan({ ...newState(), goal: 'balanced' }, bowl);
  const eaten = logMeal(first, plannedMeal(first).id);
  const saved = savePlan(eaten, half);
  localStorage.setItem('kwye.v1', JSON.stringify(saved));
  const { ui, dispatch } = createSession();
  ['today', 'older', 'log', 'adjust-log', 'edit-plan', 'undo-log'].forEach(dispatch);
  assert.equal(ui.screen, 'today');
  assert.equal(ui.mealPage, 1);
  assert.deepEqual(ui.data, saved);
  ['newer', 'micros', 'log', 'adjust-log', 'undo-log', 'confirm'].forEach(dispatch);
  assert.equal(ui.screen, 'micros');
  assert.deepEqual(ui.data, saved);
  ['back', 'adjust-log', 'log', 'save', 'swap', 'log'].forEach(dispatch);
  assert.equal(ui.screen, 'eating');
  assert.deepEqual(ui.data, saved);
  dispatch('confirm');
  assert.equal(ui.note, 'Logged as eaten');
  const logged = ui.data;
  assert.equal(logged.meals[1].green, 'broccoli');
  assert.equal(logged.meals[1].servings, half.servings);
  ['confirm', 'older', 'undo-log', 'newer', 'kitchen', 'undo-log'].forEach(dispatch);
  assert.equal(ui.data, logged);
  assert.deepEqual(createSession().ui.data, logged);
});

test('a removed green stays out of plan edits, but intake is editable and reversible after reload', (t) => {
  mockStorage(t);
  const first = createSession();
  [
    'skip-health',
    'scan',
    'edit-2',
    'choose-none',
    'dishes',
    'open-feta-bowl',
    'plan',
    'serving-1.5',
    'save',
  ].forEach(first.dispatch);
  const saved = first.ui.data;
  const plan = plannedMeal(saved);
  assert.deepEqual(plan.greens, ['broccoli']);
  const { ui, dispatch } = createSession();
  ['today', 'edit-plan', 'swap'].forEach(dispatch);
  assert.equal(ui.draft.green, 'spinach');
  dispatch('save-changes');
  assert.deepEqual(ui.data, saved, 'an unavailable green cannot be saved to the plan');
  ['back', 'kitchen', 'adjust-log', 'back'].forEach(dispatch);
  assert.equal(ui.screen, 'scan');
  dispatch('adjust-log');
  assert.deepEqual(ui.draft, plan);
  ['swap', 'serving-0.5', 'confirm'].forEach(dispatch);
  assert.equal(ui.screen, 'today');
  assert.equal(ui.returnTo, 'scan');
  assert.equal(ui.data.meals[0].green, 'spinach');
  const resumed = createSession();
  ['today', 'undo-log'].forEach(resumed.dispatch);
  assert.equal(resumed.ui.screen, 'today');
  assert.equal(resumed.ui.note, 'Log undone · Plan restored');
  assert.deepEqual(plannedMeal(resumed.ui.data), plan);
  assert.deepEqual(createSession().ui.data, saved);
  assert.deepEqual(totals(resumed.ui.data).consumed, SEED);
});

test('only the most recent log today is reversible, with no pending plan', () => {
  const original = savePlan(newState(), bowl, day);
  const first = logMeal(original, plannedMeal(original).id, half, tomorrow);
  const earlier = first.meals[0];
  assert.ok(canUndo(first, earlier, tomorrow));
  assert.equal(undoLog(first, earlier.id, day), first);
  assert.deepEqual(undoLog(first, earlier.id, tomorrow), original);
  const next = savePlan(first, half, tomorrow);
  assert.equal(canUndo(next, earlier, tomorrow), false);
  assert.equal(undoLog(next, earlier.id, tomorrow), next);
  const latest = logMeal(next, plannedMeal(next).id, {}, tomorrow);
  assert.equal(canUndo(latest, earlier, tomorrow), false);
  assert.equal(undoLog(latest, earlier.id, tomorrow), latest);
  assert.deepEqual(undoLog(latest, latest.meals[1].id, tomorrow), next);
});

test('legacy logs can return to a plan with the last known portion and both greens', () => {
  const plan = savePlan(newState(), half, day);
  const logged = logMeal(plan, plannedMeal(plan).id, {}, day);
  delete logged.meals[0].greens;
  const legacy = restoreProfile(logged);
  assert.deepEqual(undoLog(legacy, legacy.meals[0].id, day), plan);
});

test('a simulated connection changes targets and suggestions while preserving intake', () => {
  const original = newState();
  const connected = { ...original, healthConnected: true };
  assert.equal(targetsFor(original), TARGETS);
  assert.equal(targetsFor({ healthConnected: 'true' }), TARGETS);
  assert.deepEqual(MICRO_KEYS, ['iron', 'calcium', 'magnesium', 'potassium', 'vitaminC', 'zinc']);
  const { remaining, consumed } = totals(connected);
  assert.deepEqual(consumed, SEED);
  assert.deepEqual(remaining, {
    kcal: 600,
    protein: 24,
    carbs: 90,
    fat: 14,
    iron: 8,
    calcium: 390,
    magnesium: 170,
    potassium: 1580,
    vitaminC: 54,
    zinc: 4,
  });
  for (const goal of ['strength', 'balanced']) {
    const before = rankRecipes(tofuFoods, goal, totals(original).remaining);
    const after = rankRecipes(tofuFoods, goal, remaining, true);
    assert.equal(before[0].id, 'tofu-bowl');
    assert.deepEqual(
      after.map((recipe) => recipe.id),
      ['tofu-rice', 'tofu-bowl'],
    );
    assert.match(
      after[0].reason,
      goal === 'strength' ? /21 g protein.*24 g.*synced/ : /synced calories and macros/,
    );
  }
  const saved = savePlan(connected, half, day);
  const logged = logMeal(saved, plannedMeal(saved).id, {}, day);
  const disconnected = { ...logged, healthConnected: false };
  assert.deepEqual(totals(disconnected, day).consumed, totals(logged, day).consumed);
  assert.equal(totals(logged, day).remaining.kcal, 345);
  assert.equal(totals(disconnected, day).remaining.kcal, 385);
});

test('the simulated ride can change dish order with the same goal and targets', () => {
  // Hold all nutrient gaps fixed so only the workout changes the comparison.
  const remaining = { ...totals({ ...newState(), healthConnected: true }).remaining, protein: 29 };
  const ranked = (workout) => rankRecipes(tofuFoods, 'strength', remaining, true, workout);
  assert.equal(ranked(null)[0].id, 'tofu-bowl');
  assert.equal(ranked({ ...HEALTH_PROFILE, minutes: 0 })[0].id, 'tofu-bowl');
  assert.equal(ranked(HEALTH_PROFILE)[0].id, 'tofu-rice');
  assert.match(ranked(HEALTH_PROFILE)[0].highlight, /carb target/);
});

test('restore only adds missing new micronutrients from the saved serving and substitution', () => {
  const saved = savePlan(newState(), { ...half, green: 'broccoli' }, day);
  const legacy = { goal: 'balanced', meals: saved.meals };
  const snapshot = legacy.meals[0].nutrients;
  snapshot.kcal = 260;
  snapshot.iron = null;
  snapshot.zinc = 0;
  snapshot.potassium = null;
  delete snapshot.calcium;
  delete snapshot.magnesium;
  delete snapshot.vitaminC;
  const restored = restoreProfile(legacy);
  assert.equal(restored.healthConnected, false);
  assert.equal(restoreProfile({ ...legacy, healthConnected: 'yes' }).healthConnected, false);
  assert.equal(restoreProfile({ ...legacy, healthConnected: true }).healthConnected, true);
  assert.deepEqual(restored.meals[0].nutrients, { ...snapshot, magnesium: 54, vitaminC: 43 });
  assert.equal(Object.hasOwn(snapshot, 'magnesium'), false);
  assert.deepEqual(restoreProfile(restored), restored);
});

test('correction changes both dishes, a missing protein permits recovery, and goals change reasons', () => {
  const { remaining } = totals(newState());
  const before = rankRecipes([...greensAndRice, 'feta'], 'strength', remaining);
  const after = rankRecipes(tofuFoods, 'strength', remaining);
  assert.deepEqual(
    before.map((r) => r.protein),
    ['feta', 'feta'],
  );
  assert.deepEqual(
    after.map((r) => r.protein),
    ['tofu', 'tofu'],
  );
  assert.deepEqual(rankRecipes(greensAndRice, 'strength', remaining), []);
  assert.equal(after[0].id, bowl.recipeId);
  assert.match(after[0].reason, /32 g protein/);
  assert.match(after[0].highlight, /protein goal/);
  assert.match(after[1].highlight, /More rice/);
  const balanced = rankRecipes(tofuFoods, 'balanced', remaining);
  assert.match(balanced[0].reason, /calories and macros/);
  assert.match(balanced[0].highlight, /daily targets/);
});

test('remaining macros affect ranking and exhausted targets do not hide cookable dishes', () => {
  const remaining = estimate('tofu-rice').nutrients;
  assert.equal(rankRecipes(tofuFoods, 'balanced', remaining)[0].id, 'tofu-rice');
  const largePlan = savePlan(newState(), { ...bowl, servings: 2 }, day);
  const logged = logMeal(largePlan, plannedMeal(largePlan).id, { ...bowl, servings: 2 }, day);
  const result = totals(logged, day);
  assert.equal(result.consumed.kcal, SEED.kcal + 1020);
  assert.equal(result.remaining.kcal, 0);
  assert.equal(rankRecipes(tofuFoods, 'strength', result.remaining).length, 2);
});

test('use broccoli when spinach is absent and skip recipes missing both greens or rice', () => {
  const { remaining } = totals(newState());
  assert.equal(rankRecipes(tofuFoods, 'strength', remaining)[0].green, 'spinach');
  const options = rankRecipes(['tofu', 'rice', 'broccoli'], 'strength', remaining);
  assert.equal(options.length, 2);
  assert.equal(options[0].green, 'broccoli');
  assert.equal(options[0].id, 'tofu-bowl');
  assert.match(options[0].reason, /34 g protein/);
  assert.deepEqual(rankRecipes(['tofu', 'rice'], 'balanced', remaining), []);
  assert.deepEqual(rankRecipes(['tofu', 'spinach'], 'balanced', remaining), []);
});

test('portions scale both quantities and nutrients and substitutions change the preparation', () => {
  const base = estimate(bowl.recipeId);
  const large = estimate(bowl.recipeId, 1.5);
  assert.deepEqual(
    large.ingredients.map((item) => item.grams),
    [240, 270, 150],
  );
  assert.equal(large.nutrients.kcal, 765);
  const swapped = estimate(bowl.recipeId, 0.5, 'broccoli');
  assert.deepEqual(swapped.ingredients[2], { name: 'Broccoli', grams: 60 });
  assert.match(swapped.steps[1], /broccoli/);
  assert.match(base.steps[1], /spinach/);
  assert.deepEqual(swapped.nutrients, {
    kcal: 262,
    protein: 17,
    carbs: 30,
    fat: 8.75,
    iron: 1.25,
    calcium: 93,
    magnesium: 54,
    potassium: 352,
    vitaminC: 43,
    zinc: 1.75,
  });
  assert.throws(() => estimate(bowl.recipeId, 0), RangeError);
  assert.throws(() => estimate(bowl.recipeId, 1, 'beets'), RangeError);
});

test('re-saving replaces one plan, logging half once adds ten exact amounts, even after reload', () => {
  const initial = { ...newState(), goal: 'strength' };
  const first = savePlan(initial, { ...bowl, recipeId: 'feta-rice' }, day);
  const id = plannedMeal(first).id;
  const revised = savePlan(first, bowl, day);
  assert.equal(plannedMeal(first).recipeId, 'feta-rice');
  assert.equal(revised.meals.length, 1);
  assert.equal(plannedMeal(revised).id, id);
  assert.equal(plannedMeal(revised).nutrients.kcal, 510);
  assert.deepEqual(totals(revised, day).consumed, SEED);
  const logged = logMeal(revised, id, half, day);
  assert.equal(plannedMeal(logged), null);
  assert.equal(logged.meals[0].status, 'eaten');
  assert.equal(logged.meals[0].servings, 0.5);
  const increment = {
    kcal: 255,
    protein: 16,
    carbs: 27.5,
    fat: 9,
    iron: 1.5,
    calcium: 100,
    magnesium: 80,
    potassium: 422,
    vitaminC: 14,
    zinc: 2,
  };
  assert.deepEqual(logged.meals[0].nutrients, increment);
  const reloaded = JSON.parse(JSON.stringify(logged));
  assert.equal(reloaded.goal, 'strength');
  assert.equal(logMeal(reloaded, id, bowl, day), reloaded);
  const next = savePlan(reloaded, bowl, day);
  assert.notEqual(plannedMeal(next).id, id);
  assert.equal(logMeal(next, id, bowl, day), next);
  const { consumed } = totals(next, day);
  for (const key of Object.keys(increment)) assert.equal(consumed[key], SEED[key] + increment[key]);
  assert.deepEqual(newState(), { goal: null, healthConnected: false, meals: [] });
});

test('the local date of eating determines totals even when a plan crosses midnight', () => {
  assert.equal(localDay(new Date(2026, 11, 14, 23, 59)), day);
  assert.equal(localDay(new Date(2026, 11, 15, 0, 0)), tomorrow);
  assert.equal(localDay(new Date(2027, 0, 1)), '2027-01-01');
  const saved = savePlan(newState(), bowl, day);
  const logged = logMeal(saved, plannedMeal(saved).id, { ...half, green: 'broccoli' }, tomorrow);
  assert.equal(logged.meals[0].plannedDate, day);
  assert.equal(logged.meals[0].eatenDate, tomorrow);
  assert.equal(logged.meals[0].green, 'broccoli');
  assert.deepEqual(totals(logged, day).consumed, SEED);
  assert.equal(totals(logged, tomorrow).consumed.kcal, SEED.kcal + 262);
});

test('one-tap logging preserves a saved substitution and portion', () => {
  const saved = savePlan(newState(), { ...half, green: 'broccoli' }, day);
  const plan = plannedMeal(saved);
  const logged = logMeal(saved, plan.id, {}, day);
  assert.deepEqual(logged.meals[0], { ...plan, status: 'eaten', eatenDate: day });
});

test('missing micronutrients flag only affected aggregates and keep known values', () => {
  const saved = savePlan(newState(), bowl, day);
  const logged = logMeal(saved, plannedMeal(saved).id, bowl, day);
  logged.meals[0].nutrients.iron = null;
  logged.meals[0].nutrients.potassium = null;
  const next = savePlan(logged, bowl, day);
  const full = logMeal(next, plannedMeal(next).id, half, day);
  const { consumed, partial } = totals(full, day);
  assert.deepEqual(partial, ['iron', 'potassium']);
  assert.equal(consumed.iron, SEED.iron + 1.5);
  assert.equal(consumed.potassium, SEED.potassium + 422);
  assert.equal(consumed.calcium, SEED.calcium + 300);
  assert.deepEqual(totals(full, tomorrow).partial, []);
});
