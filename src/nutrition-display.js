import { estimate, MICRO_KEYS, targetsFor, totals } from './model.js';

const macros = ['protein', 'carbs', 'fat'];
const fields = ['kcal', ...macros];
const names = {
  kcal: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  calcium: 'Calcium',
  iron: 'Iron',
  magnesium: 'Magnesium',
  potassium: 'Potassium',
  vitaminC: 'Vitamin C',
  zinc: 'Zinc',
};
const hues = { kcal: '#ffdc95', protein: '#cbbaff', carbs: '#87daff', fat: '#ffb197' };
const num = (n) => Number(n.toFixed(2)).toLocaleString('en-US');
const unit = (key) => (key === 'kcal' ? 'kcal' : macros.includes(key) ? 'g' : 'mg');
const amount = (n, k) => (Number.isFinite(n) ? num(n) + ' ' + unit(k) : 'Unavailable');
const scope = {
  day: 'Today · Includes sample intake',
  profile: 'Sample daily targets',
  portion: 'This serving',
};

// While choosing a dish, preview each option against the same day. If either
// would pass the target, extend both tracks equally so the addition stays visible.
function withPreview(row, day, target, alternatives) {
  const { key, n: added } = row;
  const before = day.partial.includes(key) ? null : day.consumed[key];
  const after = before === null || added === null ? null : before + added;
  let scale = target;
  if (before !== null) {
    for (const n of [added, ...alternatives.map((other) => other[key])]) {
      if (Number.isFinite(n)) scale = Math.max(scale, before + n);
    }
  }
  return {
    ...row,
    preview: { before, added, after, target, scale },
    delta: added === null ? row.value : '+' + row.value,
    projection: after === null ? 'Partial' : num(after) + ' / ' + row.reference,
  };
}

function previewCopy(row) {
  const { before, after } = row.preview;
  const eaten = before === null ? 'Partial intake' : amount(before, row.key) + ' eaten';
  const projected = after === null ? '' : amount(after, row.key) + ' after · ';
  return (
    row.label +
    ' ' +
    row.delta +
    ' · ' +
    eaten +
    ' · ' +
    projected +
    row.reference +
    ' daily target'
  );
}

export function nutritionFrame(ui, detail, meal) {
  const { data, screen } = ui;
  const mode = meal ? 'portion' : screen === 'health' ? 'profile' : 'day';
  const goal = targetsFor(screen === 'health' ? { healthConnected: true } : data);
  const day = mode === 'day' ? totals(data) : null;
  const values = meal
    ? estimate(meal.recipeId, meal.servings, meal.green).nutrients
    : (day?.consumed ?? goal);
  const baseline = screen === 'dishes' && meal ? totals(data) : null;
  const alternatives = baseline
    ? (ui.options ?? [])
        .filter((r) => r.id !== meal.recipeId)
        .map((r) => estimate(r.id, 1, r.green).nutrients)
    : [];
  const single = Object.hasOwn(names, detail);
  const keys = single
    ? [detail]
    : detail === 'micros'
      ? MICRO_KEYS
      : detail === 'nutrition'
        ? fields
        : macros;
  function makeRow(key) {
    const n = values[key],
      partial = day?.partial.includes(key);
    const known = Number.isFinite(n) && !partial;
    const value = partial ? 'Partial' : amount(n, key);
    const ratio = known ? n / goal[key] : null;
    const reference =
      mode === 'profile'
        ? ''
        : day
          ? known
            ? amount(day.remaining[key], key)
            : '—'
          : amount(goal[key], key);
    const row = {
      key,
      label: names[key],
      value,
      ratio,
      reference,
      color: hues[key] || '#b9f1ce',
      n: known ? n : null,
    };
    return baseline ? withPreview(row, baseline, goal[key], alternatives) : row;
  }
  const rows = keys.map(makeRow);
  const kind = single
    ? 'single'
    : detail === 'micros' || detail === 'nutrition'
      ? 'numbers'
      : 'glance';
  if (baseline) {
    // Micronutrients are available in the dedicated view.
    const highlights = [];
    return { rows, mode, kind, highlights, copy: [...rows, ...highlights].map(previewCopy) };
  }
  const copy =
    kind === 'glance'
      ? rows.map(
          (r) =>
            r.label +
            ' ' +
            (r.ratio === null ? r.value : Math.round(100 * r.ratio) + '% of daily target'),
        )
      : rows.map(
          (r) =>
            r.label +
            ' ' +
            r.value +
            (r.reference ? ' · ' + r.reference + (day ? ' remaining' : ' daily target') : ''),
        );
  return { rows, mode, kind, copy };
}

export function dayCalorieLabel(data) {
  const { consumed, partial } = totals(data);
  const target = targetsFor(data).kcal;
  return partial.includes('kcal')
    ? 'Today · Partial intake · ' + amount(target, 'kcal') + ' target'
    : 'Today · ' + amount(consumed.kcal, 'kcal') + ' of ' + amount(target, 'kcal');
}

export function mealCalorieLabel(meal, perServing = false) {
  const { kcal } = estimate(meal.recipeId, meal.servings, meal.green).nutrients;
  return amount(kcal, 'kcal') + (perServing ? ' per serving' : ' · This meal');
}

export function mealFor(ui) {
  if (ui.screen === 'recipe')
    return { recipeId: ui.recipe.id, servings: 1, green: ui.recipe.green };
  if (['review', 'eating'].includes(ui.screen)) return ui.draft;
  if (ui.screen === 'dishes' && ui.options.length === 1)
    return { recipeId: ui.options[0].id, servings: 1, green: ui.options[0].green };
}
export function canShowNutrition(ui) {
  return ui.screen === 'dishes'
    ? ui.options.length > 0
    : ['health', 'scan', 'recipe', 'review', 'eating', 'today'].includes(ui.screen);
}

// Keep the active question independent of a read-only request. The numbers
// and their spoken equivalents come from the same portion and profile.
export function spokenDetail(ui, detail, hint) {
  if (ui.screen === 'dishes' && ui.options.length) {
    if (detail === 'help')
      return 'The bright part shows what one serving adds. Say “show micros” or name a nutrient. Say “stop listening” for controls.';
    if (detail === 'micros') return 'Showing micros.';
  }
  if (detail === 'help')
    return (
      'You can say ' +
      hint.split(' · ').join(', or ') +
      '. ' +
      (canShowNutrition(ui) ? 'Ask for a nutrient or say show details. ' : '') +
      'Say stop listening to switch to controls.'
    );
  if (detail === 'none') return '';
  if (detail === 'recipe') return 'Here are the ingredients and cooking steps.';
  if (ui.screen === 'dishes' && ui.options.length > 1) return 'Here are the estimates per serving.';
  const { rows, mode, kind } = nutritionFrame(ui, detail, mealFor(ui));
  const lead = {
    portion: 'This portion',
    day: 'Today, including sample intake',
    profile: 'Sample daily targets',
  }[mode];
  if (kind === 'single') {
    const { key, n, label, value } = rows[0];
    if (n === null) return label + ' data is ' + value.toLowerCase() + '.';
    const u = { g: 'grams', mg: 'milligrams', kcal: 'calories' }[unit(key)];
    return (
      lead + '. ' + num(n) + ' ' + u + (key === 'kcal' ? '' : ' of ' + label.toLowerCase()) + '.'
    );
  }
  return (
    lead + '. ' + (detail === 'micros' ? 'Showing micronutrients.' : 'Showing calories and macros.')
  );
}

// The step between eaten and added stays visible without color. A small
// white tick marks the daily target when the shared scale extends past it.
export function drawProgress(ctx, row, x, y, width, thickness) {
  const { before, after, target, scale } = row.preview;
  const top = y - thickness / 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, top, width, thickness, thickness / 2);
  ctx.strokeStyle = '#081e1a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#354c48';
  ctx.fill();
  if (after === null) {
    // Unknown intake has no reliable starting point. Leave a dashed track
    // and keep the dish's known contribution available as a number.
    ctx.clip();
    ctx.setLineDash([2, 5]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.strokeStyle = '#bbcac2';
    ctx.stroke();
    ctx.restore();
    return;
  }
  const eaten = (width * before) / scale;
  const added = (width * row.preview.added) / scale;
  ctx.save();
  ctx.clip();
  ctx.fillStyle = row.color;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(x, top, eaten, thickness);
  ctx.globalAlpha = 1;
  ctx.fillRect(x + eaten, top, added, thickness);
  if (eaten > 0 && added > 0) {
    ctx.fillStyle = '#0c2521';
    ctx.fillRect(x + eaten - 2, top, 2, thickness);
  }
  ctx.restore();
  if (target < scale) {
    const goal = x + (width * target) / scale;
    ctx.fillStyle = '#102d29';
    ctx.fillRect(goal - 2, top - 2, 4, thickness + 4);
    ctx.fillStyle = '#fffdf0';
    ctx.fillRect(goal - 1, top - 2, 2, thickness + 4);
  }
  ctx.restore();
}

function drawPreviewRows({ box, text }, ctx, rows, w, h) {
  const inset = 18,
    right = w - inset;
  box(2, 39, w - 4, h - 44, 6, '#15352f');
  text('Demo estimate', inset, 54, 16, 620, '#c6ded4');
  text('Adds', 202, 54, 16, 620, '#c6ded4', 'right');
  text('After / target', right, 54, 16, 620, '#c6ded4', 'right');
  rows.forEach((row, i) => {
    const cy = 80 + 38 * i;
    text(row.label, inset, cy, 18, 650, '#fffdf0', 'left', 107);
    text(row.delta, 202, cy, 18, 780, row.color, 'right', 77);
    text(row.projection, right, cy, 17, 580, '#fffdf0', 'right', 137);
    drawProgress(ctx, row, inset, cy + 15, w - inset * 2, 8);
  });
}

// Requested numbers go on a small counter slip. All other comparisons
// live on the plate and have no separate label or screen-space overlay.
export function drawNutrition({ label, copy, key, x, y, d, title, subtitle, frame }) {
  const { rows, mode, kind } = frame;
  const daily = mode === 'day',
    profile = mode === 'profile';
  const w = 366;
  const h = kind === 'single' ? 153 : rows.length === 6 ? 257 : 227;
  const second = subtitle ?? scope[mode];
  const ink = '#18392b',
    muted = '#465f53';
  const comparison = !!rows[0].preview;
  label(key, x, y - h / 2, w, h, d, ({ box, text }, _, ctx) => {
    box(1, 4, w - 2, h - 4, 9, '#87633c');
    box(1, 1, w - 2, h - 5, 9, '#fff9e9', '#d1b988', 1.5);
    for (const cx of [18, w - 18]) {
      box(cx - 5, 14, 10, 10, 5, '#8e5b29');
      box(cx - 4, 14, 8, 7, 4, '#e5af60');
      box(cx - 2, 15, 4, 2, 1, '#ffecbe');
    }
    text(title, w / 2, comparison ? 21 : 27, 22, 755, ink, 'center', w - 56);
    if (comparison) return drawPreviewRows({ box, text }, ctx, rows, w, h);
    text(second, w / 2, 52, 16, 600, muted, 'center', w - 22);
    const header = rows.length === 6 ? 77 : 80;
    const valueX = profile ? w - 18 : 222;
    text('Estimate', 18, header, 16, 670, muted);
    text(
      profile ? 'Target' : daily ? 'Consumed' : 'Amount',
      valueX,
      header,
      16,
      670,
      muted,
      'right',
    );
    if (!profile)
      text(daily ? 'Remaining' : 'Daily target', w - 18, header, 16, 670, muted, 'right');
    box(18, header + 11, w - 36, 1.3, 1, '#beae8e');
    rows.forEach((row, i) => {
      const cy = header + (kind === 'single' ? 37 : rows.length === 6 ? 28 + 25 * i : 30 + 30 * i);
      text(row.label, 18, cy, 18, 650, ink, 'left', 112);
      text(row.value, valueX, cy, 18, 780, ink, 'right', 100);
      if (!profile) text(row.reference, w - 18, cy, 17, 580, muted, 'right', 114);
    });
  });
  copy.push(title, second, ...frame.copy);
}
