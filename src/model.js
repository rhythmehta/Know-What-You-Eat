import { FOODS, HEALTH_PROFILE, HEALTH_TARGETS, RECIPES, SEED, TARGETS } from './fixtures.js';

export { HEALTH_PROFILE, RECIPES, SEED, TARGETS };

const addedMicros = ['magnesium', 'potassium', 'vitaminC', 'zinc'];
export const MICRO_KEYS = ['iron', 'calcium', ...addedMicros];
export const GREENS = ['spinach', 'broccoli'];
const nutrients = Object.keys(TARGETS);
const rankedNutrients = ['kcal', 'protein', 'carbs', 'fat'];

export function newState() {
  return { goal: null, healthConnected: false, meals: [] };
}

export function targetsFor(state) {
  return state?.healthConnected === true ? HEALTH_TARGETS : TARGETS;
}

// Earlier versions let people pick a goal before connecting. Keep that
// preference across reloads so disconnecting restores the original profile.
export function withHealthProfile(state, connected) {
  const { previousGoal, ...data } = state;
  const fallback = (previousGoal ?? data.goal) === 'strength' ? 'strength' : 'balanced';
  return connected
    ? { ...data, healthConnected: true, goal: HEALTH_PROFILE.goal, previousGoal: fallback }
    : { ...data, healthConnected: false, goal: fallback };
}

// Backfill only fields added to the original snapshot format. An explicit
// null still means unavailable and the existing intake history stays intact.
export function restoreProfile(saved) {
  const meals = saved.meals.map((meal) => {
    const missing = addedMicros.filter((key) => !Object.hasOwn(meal.nutrients, key));
    const restored = { ...meal, greens: meal.greens ?? [...GREENS] };
    if (missing.length) {
      restored.nutrients = { ...meal.nutrients };
      const calculated = estimate(meal.recipeId, meal.servings, meal.green).nutrients;
      for (const key of missing) restored.nutrients[key] = calculated[key];
    }
    return restored;
  });
  if (saved.healthConnected === true) return withHealthProfile({ ...saved, meals }, true);
  return { ...saved, meals, healthConnected: false };
}

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function getRecipe(id) {
  return RECIPES.find((recipe) => recipe.id === id);
}

export function estimate(recipeId, servings = 1, green = 'spinach') {
  const recipe = getRecipe(recipeId);
  if (!recipe || ![0.5, 1, 1.5, 2].includes(servings) || !GREENS.includes(green)) {
    throw new RangeError('Unsupported recipe, serving or substitution');
  }
  const portions = [
    [FOODS[recipe.protein], recipe.proteinUnits],
    [FOODS.rice, recipe.riceUnits],
    [FOODS[green], 1],
  ];
  const totals = {};
  for (const key of nutrients) {
    totals[key] = portions.every(([food]) => Number.isFinite(food.nutrients[key]))
      ? portions.reduce((sum, [food, units]) => sum + food.nutrients[key] * units, 0) * servings
      : null;
  }
  return {
    ingredients: portions.map(([food, units]) => ({
      name: food.name,
      grams: food.grams * units * servings,
    })),
    steps: [recipe.start, FOODS[green].step, recipe.finish],
    nutrients: totals,
  };
}

// The weighting is a demo preference, independent of the nutrition math.
// The strength goal emphasizes protein and the sample ride emphasizes carbs.
// Neither signal excludes meals or changes the day's targets or intake.
export function rankRecipes(
  foods,
  goal,
  remaining,
  healthConnected = false,
  workout = HEALTH_PROFILE,
) {
  const strength = goal === 'strength';
  const cycling =
    healthConnected === true && workout?.activity === 'Cycling' && workout.minutes > 0;
  const weights = { protein: strength ? 3 : 1, carbs: cycling ? 2 : 1 };
  const targets = targetsFor({ healthConnected });
  const green = foods.includes('spinach') ? 'spinach' : 'broccoli';
  if (!foods.includes(green) || !foods.includes('rice')) return [];
  const ranked = RECIPES.filter((recipe) => foods.includes(recipe.protein))
    .map((recipe) => {
      const { nutrients: values } = estimate(recipe.id, 1, green);
      const distance = rankedNutrients.reduce((sum, key) => {
        const weight = weights[key] ?? 1;
        return sum + (weight * Math.abs(remaining[key] - values[key])) / targets[key];
      }, 0);
      return { recipe, values, distance };
    })
    .sort((a, b) => a.distance - b.distance);

  return ranked.slice(0, 3).map(({ recipe, values }, index) => {
    let reason = `Uses your ${recipe.protein}, rice and ${green}`;
    if (strength) {
      reason = healthConnected
        ? `${values.protein} g protein · ${remaining.protein} g left in synced goal`
        : `${values.protein} g protein for your strength goal`;
    } else if (healthConnected && index === 0) {
      reason = 'Closest fit to synced calories and macros';
    } else if (rankedNutrients.every((key) => values[key] <= remaining[key])) {
      reason = 'Fits your remaining calories and macros';
    }
    // Keep the visual comparison short. Name the actual difference between
    // dishes instead of implying that one is universally better.
    let highlight = 'Uses your ' + recipe.protein + ' and ' + green;
    if (ranked.length > 1 && index === 0) {
      const closer = (key) =>
        Math.abs(values[key] - remaining[key]) < Math.abs(ranked[1].values[key] - remaining[key]);
      if (strength && closer('protein'))
        highlight =
          cycling && closer('carbs')
            ? 'Closer to protein and carb targets'
            : 'Closer to your protein goal';
      else if (cycling && closer('carbs')) highlight = 'Closer to your carb target';
      else
        highlight = healthConnected ? 'Closer to demo app targets' : 'Closer to your daily targets';
    } else if (index > 0) {
      const first = ranked[0].recipe;
      if (recipe.riceUnits > first.riceUnits) highlight = 'More rice for a crispy base';
      else if (recipe.proteinUnits > first.proteinUnits)
        highlight = 'More ' + recipe.protein + ' with your greens';
    }
    return { ...recipe, green, reason, highlight };
  });
}

export function plannedMeal(state) {
  return state.meals.find((meal) => meal.status === 'planned') ?? null;
}

export function savePlan(
  state,
  { recipeId, servings = 1, green = 'spinach', greens = GREENS },
  day = localDay(),
) {
  if (!greens.includes(green)) throw new RangeError('Ingredient unavailable for this plan');
  const previous = plannedMeal(state);
  const meal = {
    id: previous?.id ?? crypto.randomUUID(),
    recipeId,
    servings,
    green,
    greens: [...greens],
    status: 'planned',
    plannedDate: day,
    eatenDate: null,
    nutrients: estimate(recipeId, servings, green).nutrients,
  };
  const meals = previous
    ? state.meals.map((entry) => (entry.id === previous.id ? meal : entry))
    : [...state.meals, meal];
  return { ...state, meals };
}

export function logMeal(state, mealId, actual = {}, day = localDay()) {
  const plan = plannedMeal(state);
  if (!plan || plan.id !== mealId) return state;
  const { servings = plan.servings, green = plan.green } = actual;
  const eaten = { ...plan, status: 'eaten', eatenDate: day };
  // Capture the original quantities only when they would otherwise be lost.
  // Actual intake can include greens that were missing at planning time.
  if (servings !== plan.servings || green !== plan.green) {
    eaten.plannedPortion = {
      servings: plan.servings,
      green: plan.green,
      nutrients: plan.nutrients,
    };
    eaten.servings = servings;
    eaten.green = green;
    eaten.nutrients = estimate(plan.recipeId, servings, green).nutrients;
  }
  return { ...state, meals: state.meals.map((meal) => (meal.id === mealId ? eaten : meal)) };
}

export function canUndo(state, meal, day = localDay()) {
  if (meal?.status !== 'eaten' || meal.eatenDate !== day || plannedMeal(state)) return false;
  const latest = state.meals.findLast(
    (entry) => entry.status === 'eaten' && entry.eatenDate === day,
  );
  return latest?.id === meal.id;
}

export function undoLog(state, mealId, day = localDay()) {
  const meal = state.meals.find((entry) => entry.id === mealId);
  if (!canUndo(state, meal, day)) return state;
  // Older logs have only the last recorded portion. Keep that snapshot intact.
  const { plannedPortion, ...entry } = meal;
  const restored = { ...entry, ...plannedPortion, status: 'planned', eatenDate: null };
  return { ...state, meals: state.meals.map((item) => (item.id === mealId ? restored : item)) };
}

export function totals(state, day = localDay()) {
  // The demo starts every local day with the same sample intake.
  const targets = targetsFor(state);
  const consumed = { ...SEED };
  const partial = new Set();
  for (const meal of state.meals) {
    if (meal.status !== 'eaten' || meal.eatenDate !== day) continue;
    for (const key of nutrients) {
      const value = meal.nutrients[key];
      if (Number.isFinite(value)) consumed[key] += value;
      else partial.add(key);
    }
  }
  const remaining = {};
  for (const key of nutrients) remaining[key] = Math.max(0, targets[key] - consumed[key]);
  return { consumed, remaining, partial: [...partial] };
}
