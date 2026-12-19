import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dayCalorieLabel,
  drawProgress,
  mealCalorieLabel,
  nutritionFrame,
  spokenDetail,
} from '../src/nutrition-display.js';
import { newState, savePlan, logMeal } from '../src/model.js';

const meal = { recipeId: 'tofu-bowl', servings: 1.5, green: 'spinach' };
const data = { ...newState(), goal: 'strength' };
const ui = { data, draft: meal, screen: 'review' };

test('reviewing a portion still reveals exact quantities only on request', () => {
  const bowl = nutritionFrame(ui, 'none', { ...meal, servings: 1 });
  const skillet = nutritionFrame(ui, 'none', { ...meal, recipeId: 'tofu-rice', servings: 1 });
  assert.equal(bowl.kind, 'glance');
  assert.deepEqual(
    bowl.rows.map((r) => r.key),
    ['protein', 'carbs', 'fat'],
  );
  assert.equal(bowl.rows[0].ratio, 32 / 120);
  assert.equal(skillet.rows[0].ratio, 21 / 120);
  assert.doesNotMatch(bowl.copy.join(' '), /\d\s*(kcal|g\b|mg\b)/);
  assert.equal(
    nutritionFrame({ ...ui, data: { ...data, healthConnected: true } }, 'none', meal).rows[0].ratio,
    48 / 108,
  );
  assert.deepEqual(
    nutritionFrame(ui, 'nutrition', meal).rows.map((r) => r.value),
    ['765 kcal', '48 g', '82.5 g', '27 g'],
  );
  assert.equal(nutritionFrame(ui, 'micros', meal).rows.length, 6);
});

const choices = {
  screen: 'dishes',
  data,
  options: ['tofu-bowl', 'tofu-rice'].map((id) => ({ id, green: 'spinach' })),
};
const bowl = { ...meal, servings: 1 };
const skillet = { ...bowl, recipeId: 'tofu-rice' };

test('calorie labels use the active profile, logged intake and current portion', () => {
  const connected = { ...data, healthConnected: true };
  assert.equal(dayCalorieLabel(data), 'Today · 1,460 kcal of 2,100 kcal');
  assert.equal(dayCalorieLabel(connected), 'Today · 1,460 kcal of 2,060 kcal');
  assert.equal(mealCalorieLabel(bowl, true), '510 kcal per serving');
  assert.equal(
    mealCalorieLabel({ ...bowl, servings: 1.5, green: 'broccoli' }),
    '786 kcal · This meal',
  );
  const planned = savePlan(connected, meal);
  assert.equal(dayCalorieLabel(planned), dayCalorieLabel(connected));
  const eaten = logMeal(planned, planned.meals[0].id);
  assert.equal(dayCalorieLabel(eaten), 'Today · 2,225 kcal of 2,060 kcal');
  eaten.meals[0].nutrients.kcal = null;
  assert.equal(dayCalorieLabel(eaten), 'Today · Partial intake · 2,060 kcal target');
  assert.equal(mealCalorieLabel(bowl, true), '510 kcal per serving');
});

test('each comparison previews a single serving, leaving today and the plan untouched', () => {
  const planned = savePlan(data, meal);
  const saved = structuredClone(planned);
  const view = { ...choices, data: planned };
  const frame = nutritionFrame(view, 'none', bowl);
  assert.match(spokenDetail(view, 'help'), /bright part.*one serving adds.*show micros/);
  assert.equal(spokenDetail(view, 'micros'), 'Showing micros.');
  assert.deepEqual(
    frame.rows.map((r) => r.delta),
    ['+32 g', '+55 g', '+18 g'],
  );
  assert.deepEqual(frame.rows[0].preview, {
    before: 84,
    added: 32,
    after: 116,
    target: 120,
    scale: 120,
  });
  assert.equal(frame.copy[0], 'Protein +32 g · 84 g eaten · 116 g after · 120 g daily target');
  assert.deepEqual(frame.highlights, []);
  const detail = nutritionFrame(view, 'nutrition', bowl);
  assert.equal(detail.rows[0].delta, '+510 kcal');
  assert.deepEqual(detail.rows.slice(1), frame.rows);
  const micros = nutritionFrame(view, 'micros', bowl);
  assert.deepEqual(
    micros.rows.map((r) => r.delta),
    ['+3 mg', '+200 mg', '+160 mg', '+844 mg', '+28 mg', '+4 mg'],
  );
  assert.equal(micros.rows[3].projection, '2,864 / 3,400 mg');
  assert.deepEqual(nutritionFrame(view, 'iron', bowl).rows[0], micros.rows[0]);
  assert.deepEqual(planned, saved);
});

test('both sides use the same scale before and after the goal is reached', () => {
  const connected = { ...data, healthConnected: true };
  const planned = savePlan(connected, meal);
  const eaten = logMeal(planned, planned.meals[0].id);
  for (const [state, before] of [
    [connected, 84],
    [eaten, 132],
  ]) {
    const view = { ...choices, data: state };
    const scale = before + 32;
    for (const [dish, added] of [
      [bowl, 32],
      [skillet, 21],
    ]) {
      const { rows } = nutritionFrame(view, 'protein', dish);
      assert.deepEqual(rows[0].preview, {
        before,
        added,
        after: before + added,
        target: 108,
        scale,
      });
    }
  }
});

test('a partial daily value keeps the known meal addition but hides the projection', () => {
  const planned = savePlan(data, meal);
  const eaten = logMeal(planned, planned.meals[0].id);
  eaten.meals[0].nutrients.iron = null;
  const { rows, copy } = nutritionFrame({ ...choices, data: eaten }, 'iron', skillet);
  assert.equal(rows[0].preview.before, null);
  assert.equal(rows[0].preview.after, null);
  assert.equal(rows[0].projection, 'Partial');
  assert.match(copy[0], /Iron \+3 mg · Partial intake/);
  assert.doesNotMatch(copy[0], /mg after/);
});

test('a split bar paints contiguous, proportional amounts in distinct tones', () => {
  const {
    rows: [row],
  } = nutritionFrame(choices, 'protein', bowl);
  const segments = [];
  const ctx = new Proxy(
    {
      fillRect(x, y, width, height) {
        if (this.fillStyle === row.color)
          segments.push({ x, y, width, height, opacity: this.globalAlpha });
      },
    },
    { get: (t, k) => t[k] ?? (() => {}) },
  );
  drawProgress(ctx, row, 12, 20, 120, 10);
  assert.equal(segments.length, 2);
  assert.deepEqual(
    segments.map(({ opacity, ...geometry }) => geometry),
    [
      { x: 12, y: 15, width: 84, height: 10 },
      { x: 96, y: 15, width: 32, height: 10 },
    ],
  );
  assert.ok(segments[0].opacity > 0 && segments[0].opacity < segments[1].opacity);
});

test('one requested nutrient uses the actual draft and excludes the other fields', () => {
  const frame = nutritionFrame(ui, 'iron', meal);
  assert.equal(frame.kind, 'single');
  assert.equal(frame.rows.length, 1);
  assert.equal(frame.rows[0].value, '4.5 mg');
  assert.match(spokenDetail(ui, 'iron'), /4.5 milligrams of iron/);
  assert.match(
    spokenDetail({ ...ui, draft: { ...meal, green: 'broccoli' } }, 'iron'),
    /3.75 milligrams of iron/,
  );
  assert.match(spokenDetail({ ...ui, screen: 'health' }, 'protein'), /108 grams of protein/);
});

test('day dials count only logged amounts. Missing values are never presented as zero', () => {
  const planned = savePlan(data, meal);
  const day = { data: planned, screen: 'today' };
  assert.equal(nutritionFrame(day, 'none').rows[0].ratio, 84 / 120);
  const eaten = logMeal(planned, planned.meals[0].id, { servings: 0.5 });
  const display = nutritionFrame({ ...day, data: eaten }, 'nutrition');
  assert.equal(display.rows[0].value, '1,715 kcal');
  assert.equal(display.rows[0].reference, '385 kcal');
  eaten.meals[0].nutrients.protein = null;
  const partial = nutritionFrame({ ...day, data: eaten }, 'none');
  assert.equal(partial.rows[0].ratio, null);
  assert.equal(partial.rows[0].value, 'Partial');
  assert.match(spokenDetail({ ...day, data: eaten }, 'protein'), /partial/i);
});
