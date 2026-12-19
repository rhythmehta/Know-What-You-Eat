import { painter, ink, muted, lime, amber, tile, edge, H } from './painter.js';
import {
  getRecipe,
  canUndo,
  plannedMeal,
  estimate,
  totals,
  targetsFor,
  MICRO_KEYS,
  localDay,
} from './model.js';
import {
  pendingEdits,
  slots,
  titleCase,
  servingLabel,
  servingsText,
  visibleMeals,
} from './session.js';
import { healthCopy, profileSummary } from './health.js';
import {
  dayCalorieLabel,
  drawProgress,
  mealCalorieLabel,
  nutritionFrame,
} from './nutrition-display.js';

const labels = ['Calories', 'Protein', 'Carbs', 'Fat', 'Iron', 'Calcium'];
const units = ['kcal', 'g', 'g', 'g', 'mg', 'mg'];
const accents = ['#ffc887', '#c2b1ff', '#97d4ff', '#ffb2b1', '#ffc694', '#a8e7c7'];
const microNames = {
  iron: 'Iron',
  calcium: 'Calcium',
  magnesium: 'Magnesium',
  potassium: 'Potassium',
  vitaminC: 'Vitamin C',
  zinc: 'Zinc',
};
const microColors = ['#ffb48b', '#a8e7c7', '#c2b1ff', '#97d4ff', '#ffdb77', '#f7a8be'];
const number = (n) => Number(n.toFixed(2)).toLocaleString('en-US');

export function drawPanel(ctx, ui, focus, shelfActive, _immersive, voice) {
  const { text, box, button, icon, hit, art, hero, meter, portion, copy, targets } = painter(
    ctx,
    focus,
  );
  const { data, screen, foods, draft } = ui;
  const { consumed, remaining, partial } = totals(data);
  const dailyTargets = targetsFor(data);
  const expanded = voice?.detail === 'nutrition';
  const plan = plannedMeal(data);
  const menuAvailable =
    !!data.goal &&
    [
      'scan',
      'ingredients',
      'correct',
      'dishes',
      'recipe',
      'review',
      'eating',
      'today',
      'health',
    ].includes(screen);
  // Reserve a consistent header for the demo control in the compact layout.
  const inset = data.goal ? 68 : 0;
  const contentScale = (H - inset) / H;
  if (inset) {
    ctx.save();
    ctx.translate(0, inset);
    ctx.scale(1, contentScale);
  }
  let heading;
  const title = (label, y = 137, size = 47) => {
    heading = label;
    text(label, 48, y, size, 760, ink, 'left', 864);
  };
  const sub = (label, y = 196, color = muted) => text(label, 48, y, 26, 500, color, 'left', 864);
  const footer = (action, label, glyph = 'arrow') =>
    button(action, label, 48, 666, 864, 82, 'primary', glyph, 30);
  const back = (label = 'Back') => button('back', label, 48, 666, 300, 82, 'secondary', 'back', 27);
  const primary = (action, label, glyph = 'arrow') =>
    button(action, label, 368, 666, 544, 82, 'primary', glyph, 29);
  const caption = (label, x, y) => text(label, x, y, 25, 720);
  const todayLink = () => button('today', 'Today', 739, 23, 173, 66, 'secondary', 'day', 24);
  function details(x = 458, y = 22, w = 194, sample = false) {
    const label = sample
      ? expanded
        ? 'Hide sample targets'
        : 'Show sample targets'
      : expanded
        ? 'Hide details'
        : 'Details';
    button('details', label, x, y, w, 64, 'secondary', 'bars', 24);
  }
  function macroBars(values, x, y, width, aggregate = false) {
    const column = width / 3;
    ['protein', 'carbs', 'fat'].forEach((key, i) => {
      const cx = x + column * (i + 0.5);
      const color = accents[i + 1];
      text(labels[i + 1], cx, y + 29, 23, 620, ink, 'center');
      if ((aggregate && partial.includes(key)) || !Number.isFinite(values[key])) {
        text(
          Number.isFinite(values[key]) ? 'Partial' : 'Unavailable',
          cx,
          y + 67,
          20,
          600,
          amber,
          'center',
          column - 8,
        );
        return;
      }
      const fraction = values[key] / dailyTargets[key];
      meter(cx - column / 2 + 13, y + 62, column - 26, fraction, color);
      copy.push(Math.round(100 * fraction) + '% of daily target');
    });
  }
  function stats(values, y, { all = false, aggregate = false, progress = false } = {}) {
    const count = all ? 6 : 4,
      width = 864 / count;
    box(48, y, 864, progress ? 128 : 110, 22, '#ffffff0d');
    if (!expanded) {
      macroBars(values, 48, y + (progress ? 15 : 7), 864, aggregate);
      return;
    }
    Object.keys(dailyTargets)
      .slice(0, count)
      .forEach((key, i) => {
        const x = 48 + width * (i + 0.5);
        if (i) box(x - width / 2, y + 24, 1.5, 62, 1, edge);
        const value = values[key];
        const isPartial = aggregate && partial.includes(key);
        const label = Number.isFinite(value) ? number(value) + ' ' + units[i] : 'Unavailable';
        text(labels[i], x, y + 30, 22, 540, muted, 'center');
        text(
          label,
          x,
          y + (isPartial ? 60 : 73),
          all ? 26 : 30,
          730,
          accents[i],
          'center',
          width - 12,
        );
        if (isPartial) text('Partial', x, y + 91, 20, 650, amber, 'center');
        if (progress && !isPartial && Number.isFinite(value))
          meter(x - width / 2 + 17, y + 100, width - 34, value / dailyTargets[key], accents[i]);
      });
  }
  function health() {
    const { title: prompt, sub: hint } = healthCopy(data, ui.syncStage);
    title(prompt);
    if (!data.healthConnected) {
      hero('health', 480, 390, 288);
      if (screen === 'sync') {
        sub(hint, 196, lime);
        meter(264, 586, 432, (ui.syncStage + 1) / 3, lime);
        button('cancel-sync', 'Cancel', 330, 666, 300, 82, 'secondary', null, 27);
      } else {
        sub(hint);
        text('Demo only. No real health data is read.', 480, 591, 27, 540, muted, 'center');
        button('connect-health', 'Connect demo app', 48, 666, 544, 82, 'primary', 'heart', 29);
        if (data.goal) button('back', 'Back', 612, 666, 300, 82, 'secondary', 'back', 27);
        else button('skip-health', 'Skip for now', 612, 666, 300, 82, 'secondary', null, 27);
      }
      return;
    }
    const { activity, protein } = profileSummary(data);
    hero('health', 174, 299, 227);
    text(hint, 330, 235, 29, 710, lime, 'left', 580);
    text(activity, 330, 295, 30, 600);
    text(protein, 330, 350, 30, 600);
    details(48, 432, 355, true);
    button('micros', 'View micros', 671, 432, 241, 66, 'secondary', 'bars', 24);
    if (expanded) stats(dailyTargets, 516);
    else sub('Disconnect to use default targets and keep your meals.', 565);
    back();
    button('disconnect-health', 'Disconnect demo app', 368, 666, 544, 82, 'secondary', null, 27);
  }
  function micros() {
    const source = ui.microSource;
    const daily = source === 'today';
    const preview = source === 'health';
    const target = preview ? targetsFor({ healthConnected: true }) : dailyTargets;
    const portion =
      source === 'recipe' ? { recipeId: ui.recipe.id, servings: 1, green: ui.recipe.green } : draft;
    const amounts = daily
      ? consumed
      : preview
        ? target
        : estimate(portion.recipeId, portion.servings, portion.green).nutrients;
    title('Micronutrients', 133);
    sub(
      daily
        ? 'Today’s intake including the sample meals'
        : preview
          ? 'Daily targets from the simulated health app'
          : getRecipe(portion.recipeId).name +
            '  ·  ' +
            servingsText(portion.servings) +
            '  ·  ' +
            titleCase(portion.green),
      188,
    );
    const goalLabel = preview || data.healthConnected ? 'Demo health app' : 'Demo profile';
    text(goalLabel, 912, 133, 23, 620, lime, 'right');
    if (!preview) {
      text(daily ? 'Consumed' : 'This meal', 515, 244, 23, 620, muted, 'right');
      text('Daily target', 711, 244, 23, 620, muted, 'right');
      text(daily ? 'Remaining' : 'Of target', 896, 244, 23, 620, muted, 'right');
    } else {
      text('Default', 685, 244, 23, 620, muted, 'right');
      text('Health app', 896, 244, 23, 620, muted, 'right');
    }
    MICRO_KEYS.forEach((key, i) => {
      const y = 295 + i * 61;
      const accent = microColors[i];
      const amount = amounts[key];
      const incomplete = daily && partial.includes(key);
      const available = Number.isFinite(amount);
      const fraction = available ? amount / target[key] : 0;
      const amountText = available ? number(amount) + ' mg' : 'Unavailable';
      if (i % 2 === 0) box(48, y - 29, 864, 58, 14, '#ffffff0b');
      box(65, y - 7, 14, 14, 7, accent);
      text(microNames[key], 96, y, 25, 650);
      if (preview) {
        text(number(targetsFor({})[key]) + ' mg', 685, y, 25, 540, muted, 'right');
        text(amountText, 896, y, 26, 690, accent, 'right');
      } else {
        meter(255, y - 5, 112, fraction, accent);
        text(amountText, 515, y, 25, 680, accent, 'right', 138);
        text(number(target[key]) + ' mg', 711, y, 25, 550, ink, 'right');
        const progress = daily ? number(remaining[key]) + ' mg' : Math.round(fraction * 100) + '%';
        text(
          incomplete ? 'Partial' : available ? progress : '—',
          896,
          y,
          25,
          620,
          incomplete ? amber : ink,
          'right',
        );
      }
    });
    const parent = {
      today: 'Today',
      health: 'health app',
      recipe: 'recipe',
      review: 'meal review',
      eating: 'meal log',
    };
    button('back', 'Back to ' + parent[source], 48, 666, 864, 82, 'secondary', 'back', 28);
  }
  function scan() {
    todayLink();
    details();
    if (plan && !ui.kitchenLanding) {
      title('Your meal plan');
      hero(plan.recipeId, 212, 325, 280, plan.green);
      text(
        plan.plannedDate === localDay() ? 'Planned today' : 'Planned earlier',
        398,
        238,
        26,
        650,
        amber,
      );
      text(getRecipe(plan.recipeId).name, 398, 310, 40, 740);
      text(servingsText(plan.servings) + '  ·  ' + titleCase(plan.green), 398, 371, 27, 530, muted);
      button('scan', 'Scan ingredients', 48, 666, 322, 82, 'secondary', 'scan', 26);
      logActions();
    } else {
      title('What’s in your fridge?');
      hero('fridge', 225, 327, 290);
      if (data.healthConnected && ui.note) {
        const { goal, activity, protein } = profileSummary(data);
        text(ui.note, 404, 254, 30, 690, lime, 'left', 508);
        text(goal + '  ·  ' + activity, 404, 316, 27, 540, muted, 'left', 508);
        text(protein, 404, 372, 31, 680, ink, 'left', 508);
      } else {
        text('Find a dish with what you have.', 404, 263, 30, 690, ink, 'left', 510);
        text(
          shelfActive ? 'Select the fridge or scan below.' : 'Scan the ingredients below.',
          404,
          326,
          26,
          530,
          muted,
        );
        text('You can edit the demo scan.', 404, 369, 26, 530, muted);
      }
      footer('scan', 'Scan ingredients', 'scan');
    }
    caption('Remaining today', 48, 493);
    text(
      data.healthConnected ? 'Demo health app connected' : 'Demo estimates',
      912,
      493,
      23,
      530,
      data.healthConnected ? lime : muted,
      'right',
      580,
    );
    stats(remaining, 522, { aggregate: true });
  }
  function ingredients() {
    todayLink();
    title('Check your ingredients');
    if (ui.note) {
      icon('check', 63, 195, 30, lime);
      text(ui.note, 91, 195, 26, 660, lime);
    } else
      sub(
        shelfActive
          ? 'Select an item here or on the shelf to edit it.'
          : 'Select an item to edit or remove it.',
      );
    // Same positions as the fridge, even when an item is removed.
    for (const [pos, i] of [2, 1, 0, 3].entries()) {
      const value = foods[i];
      const uncertain = i === 0 && !ui.checked;
      const name = titleCase(value ?? ui.removed[i]) + (uncertain ? '?' : '');
      const x = 48 + (pos % 2) * 442;
      const y = 239 + Math.floor(pos / 2) * 208;
      hit(
        'edit-' + i,
        value ? 'Edit ' + name : 'Add ' + name,
        x,
        y,
        422,
        190,
        25,
        uncertain ? 'uncertain' : 'card',
      );
      if (value) hero(value, x + 91, y + 95, 137);
      else icon('plus', x + 91, y + 95, 51, muted);
      text(name, x + 178, y + 71, 34, 710, value ? ink : muted, 'left', 227);
      const color = uncertain ? amber : muted;
      icon(uncertain ? 'info' : value ? 'edit' : 'plus', x + 192, y + 124, 26, color);
      text(
        uncertain ? 'Check item' : value ? 'Edit' : 'Add back',
        x + 218,
        y + 125,
        25,
        610,
        color,
      );
    }
    back();
    primary('dishes', 'See dishes');
  }
  function correct() {
    title('What’s on the shelf?');
    sub('Choose an item or leave it out of your dishes.');
    const choices = ui.editing === 0 ? ['tofu', 'feta'] : [slots[ui.editing]];
    const width = choices.length === 2 ? 422 : 864;
    choices.forEach((key, i) => {
      const x = 48 + i * 442;
      const current = foods[ui.editing] === key;
      hit('choose-' + key, titleCase(key), x, 239, width, 302, 26, 'card', current);
      hero(key, x + width / 2, 364, 192);
      text(titleCase(key), x + width / 2, 492, 36, 720, ink, 'center');
      if (current) text('Current', x + width - 18, 272, 22, 590, muted, 'right');
    });
    button('choose-none', 'Not present', 48, 562, 864, 82, 'secondary', null, 27);
    button('cancel', 'Cancel', 48, 666, 864, 82, 'secondary', 'back', 27);
  }

  function remainingLine(y) {
    text('Remaining today', 48, y, 24, 620, muted);
    const summary = Object.keys(dailyTargets)
      .slice(0, 4)
      .map(
        (key, i) =>
          number(remaining[key]) +
          ' ' +
          units[i] +
          (i ? ' ' + labels[i].toLowerCase() : '') +
          (partial.includes(key) ? ' (Partial)' : ''),
      )
      .join('   ·   ');
    text(summary, 912, y, 24, 620, ink, 'right', 650);
  }
  function dishes() {
    if (!ui.options.length) {
      todayLink();
      title('No matching dishes yet');
      sub('Try adding rice, a green, and either tofu or feta.');
      hero('balanced', 480, 424, 270);
      footer('edit-ingredients', 'Edit ingredients', 'edit');
      return;
    }
    const showMicros = voice?.detail === 'micros';
    const detailed = expanded || showMicros;
    title('Dishes for you', 132);
    const toggle = (action, label, x) =>
      button(action, label, x, 23, 148, 66, 'secondary', null, 24);
    toggle('details', expanded ? 'Hide details' : 'Details', 448);
    toggle('micros', showMicros ? 'Hide micros' : 'Micros', 608);
    button('today', 'Today', 768, 23, 144, 66, 'secondary', 'day', 24);
    text(dayCalorieLabel(data), 480, 159, 23, 650, lime, 'center', 864);
    // Use the full spoken equivalent of the bars in the accessible description.
    const { text: rowText } = painter(ctx, focus, false);
    ui.options.forEach((r, i) => {
      const x = 48 + i * 442,
        cx = x + 211;
      const meal = { recipeId: r.id, servings: 1, green: r.green };
      const { rows, highlights, copy: preview } = nutritionFrame(ui, voice?.detail, meal);
      hit(
        'open-' + r.id,
        r.name + '. ' + (expanded ? r.reason : r.highlight) + '. View recipe',
        x,
        180,
        422,
        459,
        28,
      );
      hero(r.id, cx, 258, 145, r.green);
      icon('right', x + 378, 236, 32, lime);
      text(r.name, cx, 339, 32, 740, ink, 'center', 392);
      if (!showMicros) text(mealCalorieLabel(meal, true), cx, 375, 25, 730, lime, 'center', 393);
      copy.push(...preview);
      [...rows, ...highlights].forEach((row, j) => {
        const y = showMicros ? 380 + j * 44 : expanded ? 422 + j * 58 : 417 + j * 48;
        rowText(
          row.label + ' ' + row.delta,
          x + 21,
          y,
          detailed ? 23 : 25,
          680,
          row.color,
          'left',
          209,
        );
        if (detailed) {
          rowText(row.projection, x + 401, y, 22, 560, ink, 'right', 162);
          drawProgress(ctx, row, x + 21, y + 18, 380, 7);
        } else drawProgress(ctx, row, x + 245, y, 156, 13);
      });
    });
    button('edit-ingredients', 'Edit ingredients', 48, 666, 864, 82, 'secondary', 'back', 27);
  }
  function quantities(items, y) {
    items.forEach(({ name, grams }, i) => {
      const x = 48 + i * 292;
      box(x, y, 280, 85, 18, tile);
      art(name === 'Cooked rice' ? 'rice' : name.toLowerCase(), x + 47, y + 42, 75);
      text(name, x + 97, y + 26, 24, 620, ink, 'left', 172);
      text(number(grams) + ' g', x + 97, y + 60, 23, 545, muted);
    });
  }
  function recipe() {
    const r = ui.recipe;
    const { ingredients, steps, nutrients } = estimate(r.id, 1, r.green);
    hero(r.id, 794, 118, 196, r.green);
    title(r.name, 133);
    sub('One serving · ' + mealCalorieLabel({ recipeId: r.id, servings: 1, green: r.green }), 192);
    quantities(ingredients, 228);
    steps.forEach((step, i) => {
      const y = 352 + i * 47;
      box(48, y - 18, 36, 36, 18, '#3b563e');
      text(i + 1, 66, y + 1, 21, 730, lime, 'center');
      text(step, 104, y, 27, 510, ink, 'left', 805);
    });
    text(
      expanded ? 'Demo estimates per serving' : 'Share of daily targets',
      48,
      510,
      24,
      520,
      muted,
    );
    details(458, 472);
    button('micros', 'View micros', 671, 472, 241, 64, 'secondary', 'bars', 24);
    stats(nutrients, 543, { all: true });
    back('Back to dishes');
    primary('plan', 'Plan this meal');
  }
  function review() {
    const eating = screen === 'eating';
    const { recipeId, servings, green } = draft;
    const { ingredients, nutrients } = estimate(recipeId, servings, green);
    const alt = green === 'spinach' ? 'broccoli' : 'spinach';
    title(eating ? 'Adjust your meal' : 'Review your meal', 132);
    details();
    button('micros', 'View micros', 671, 22, 241, 66, 'secondary', 'bars', 24);
    text(getRecipe(recipeId).name, 48, 190, 28, 610, lime);
    const context = eating
      ? 'Planned ' + servingsText(plan.servings) + '  ·  ' + titleCase(plan.green)
      : draft.id
        ? 'Editing your plan'
        : plan
          ? 'Replaces your current plan'
          : 'Save now, log when eaten';
    text(context, 912, 190, 24, 550, muted, 'right', 540);
    const turn = voice?.active ? voice.step : null;
    if (turn === 'green') {
      caption('Greens', 48, 278);
      ['spinach', 'broccoli'].forEach((key, i) => {
        const x = 245 + i * 340;
        hit('green-' + key, titleCase(key), x, 226, 327, 108, 18, 'card');
        art(key, x + 60, 280, 86);
        text(titleCase(key), x + 118, 280, 30, 680);
      });
    } else if (turn === 'confirm') {
      text(servingsText(servings) + '  ·  ' + titleCase(green), 480, 278, 34, 710, lime, 'center');
    } else {
      caption('Servings', 48, 278);
      [0.5, 1, 1.5, 2].forEach((n, i) => {
        const x = 245 + i * 170;
        const selected = servings === n;
        hit(
          'serving-' + n,
          servingsText(n),
          x,
          226,
          157,
          108,
          18,
          selected ? 'chosen' : 'card',
          selected,
        );
        portion(x + 78, 260, n, selected);
        if (selected) icon('check', x + 32, 305, 24, lime);
        text(servingLabel(n), x + 78, 305, 32, 740, selected ? lime : ink, 'center');
      });
    }
    caption('Ingredients', 48, 378);
    if (!turn && (eating || draft.greens.includes(alt))) {
      hit('swap', 'Swap for ' + alt, 548, 345, 364, 68, 20, 'secondary');
      art(alt, 594, 379, 56);
      text('Swap for ' + alt, 641, 380, 24, 680, ink, 'left', 220);
      icon('swap', 879, 379, 27, lime);
    }
    quantities(ingredients, 424);
    text(mealCalorieLabel(draft) + ' · ' + servingsText(servings), 48, 534, 23, 560, muted);
    stats(nutrients, 550, { all: true });
    back();
    if (turn && turn !== 'confirm') return;
    if (eating) {
      button('back', 'Back', 48, 666, 190, 82, 'secondary', 'back', 25);
      if (draft.greens.includes(green))
        button('save-changes', 'Save changes', 250, 666, 300, 82, 'secondary', null, 27);
      else
        text(
          'Unavailable in original plan · Can log as eaten',
          250,
          707,
          22,
          600,
          amber,
          'left',
          305,
        );
      button('confirm', 'Confirm & log', 562, 666, 350, 82, 'primary', 'check', 28);
    } else primary('save', plan ? 'Update plan' : 'Save plan', 'check');
  }
  function logActions() {
    button('adjust-log', 'Adjust meal', 387, 666, 211, 82, 'secondary', null, 25);
    button('log', 'Log as eaten', 614, 666, 298, 82, 'primary', 'check', 27);
  }
  function today() {
    const entries = visibleMeals(data);
    const meal = entries[ui.mealPage],
      planned = meal?.status === 'planned';
    button(
      'health',
      data.healthConnected ? 'Health profile' : 'Health app',
      660,
      21,
      252,
      67,
      'secondary',
      'heart',
      24,
    );
    title('Today', 136);
    if (ui.note || meal) {
      const status = ui.note || (planned ? 'Plan saved' : 'Logged as eaten');
      text('✓  ' + status, 912, 136, 26, 650, lime, 'right', 590);
    }
    caption('Consumed', 48, 207);
    text(dayCalorieLabel(data).replace(/^Today · /, ''), 211, 207, 23, 650, lime, 'left', 235);
    details(458, 164);
    button('micros', 'View micros', 671, 164, 241, 66, 'secondary', 'bars', 24);
    stats(consumed, 240, { all: true, aggregate: true, progress: true });
    if (expanded) remainingLine(405);
    else text('Bars show the share of your daily targets consumed.', 48, 405, 24, 530, muted);
    box(48, 449, 864, 191, 25, tile, edge);
    if (meal) {
      hero(meal.recipeId, 148, 543, 165, meal.green);
      const flag = planned
        ? meal.plannedDate === localDay()
          ? 'Planned'
          : 'Planned earlier'
        : 'Eaten';
      text(flag, 254, 490, 24, 670, planned ? amber : lime);
      const actionX = entries.length === 1 ? 698 : 510;
      if (canUndo(data, meal))
        button('undo-log', 'Undo log', actionX, 459, 194, 64, 'secondary', 'reset', 23);
      text(getRecipe(meal.recipeId).name, 254, 548, 33, 730);
      text(
        servingsText(meal.servings) +
          '  ·  ' +
          titleCase(meal.green) +
          (expanded
            ? '  ·  ' +
              (Number.isFinite(meal.nutrients.kcal)
                ? number(meal.nutrients.kcal) + ' kcal'
                : 'Unavailable')
            : ''),
        254,
        597,
        24,
        540,
        muted,
        'left',
        458,
      );
      if (entries.length > 1) {
        text(ui.mealPage + 1 + ' / ' + entries.length, 812, 492, 23, 580, muted, 'center');
        if (ui.mealPage > 0) {
          hit('newer', 'Newer meal', 731, 526, 74, 78, 17, 'secondary');
          icon('left', 768, 565);
        }
        if (ui.mealPage < entries.length - 1) {
          hit('older', 'Earlier meal', 820, 526, 74, 78, 17, 'secondary');
          icon('right', 857, 565);
        }
      }
    } else {
      hero('balanced', 153, 544, 155);
      text('Ready to plan a meal?', 274, 514, 31, 700);
      text(
        ui.returnTo === 'scan'
          ? 'Scan the fridge to find your first dish.'
          : 'Your ingredients are ready when you are.',
        274,
        566,
        25,
        510,
        muted,
      );
    }
    const label = { scan: 'Kitchen', ingredients: 'Ingredients', dishes: 'Dishes' }[ui.returnTo];
    if (planned) {
      button('kitchen', label, 48, 666, 322, 82, 'secondary', null, 24);
      logActions();
    } else {
      button('kitchen', 'Back to ' + label.toLowerCase(), 310, 665, 602, 82, 'primary', 'back', 28);
    }
  }

  function reset() {
    title('Restart demo?');
    sub('Clears the demo profile, plan and logs in this browser.');
    art('balanced', 480, 419, 253);
    button('cancel', 'Cancel', 48, 666, 405, 82, 'secondary', 'back', 28);
    button('confirm-reset', 'Restart demo', 473, 666, 439, 82, 'danger', 'reset', 28);
  }
  function demoOptions() {
    title('Demo options');
    sub('Return keeps your profile, plan and log.');
    if (pendingEdits(ui, ui.demoSource))
      text('Returning discards your unsaved edits.', 48, 248, 25, 650, amber);
    button('return-kitchen', 'Return to kitchen', 48, 400, 410, 82, 'primary', 'back', 28);
    button('reset', 'Restart demo', 482, 400, 430, 82, 'secondary', 'reset', 28);
    button('back', 'Cancel', 48, 666, 405, 82, 'secondary', 'back', 28);
  }
  const screens = {
    health,
    sync: health,
    micros,
    scan,
    ingredients,
    correct,
    dishes,
    recipe,
    review,
    eating: review,
    today,
    reset,
    'demo-options': demoOptions,
  };
  screens[screen]();
  if (inset) {
    ctx.restore();
    for (const target of targets) {
      const height = target.h * contentScale;
      target.h = Math.max(64, height);
      target.y = inset + target.y * contentScale - (target.h - height) / 2;
    }
  }
  if (menuAvailable) {
    const header = painter(ctx, focus, false);
    header.button('demo-options', 'Demo options', 716, 0, 196, 64, 'secondary', null, 22);
    targets.push(...header.targets);
    copy.push(...header.copy);
  }
  if (ui.warning) {
    box(29, 15, 405, 76, 19, '#583f1c');
    text(ui.warning, 232, 54, 22, 650, amber, 'center', 385);
  }
  return { targets, copy, heading };
}
