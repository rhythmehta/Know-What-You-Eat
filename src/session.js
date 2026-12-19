import {
  GREENS,
  HEALTH_PROFILE,
  getRecipe,
  newState,
  plannedMeal,
  savePlan,
  logMeal,
  undoLog,
  totals,
  rankRecipes,
  restoreProfile,
  withHealthProfile,
  localDay,
} from './model.js';

const key = 'kwye.v1';
export const slots = ['feta', 'rice', 'spinach', 'broccoli'];
export const titleCase = (word) => word[0].toUpperCase() + word.slice(1);
export const servingLabel = (value) => ({ 0.5: '½', 1: '1', 1.5: '1½', 2: '2' })[value];
export const servingsText = (value) =>
  servingLabel(value) + (value <= 1 ? ' serving' : ' servings');

function read() {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved === null) return newState();
  if (
    !['balanced', 'strength'].includes(saved.goal) ||
    !Array.isArray(saved.meals) ||
    !saved.meals.every(
      (m) =>
        getRecipe(m.recipeId) &&
        servingLabel(m.servings) &&
        GREENS.includes(m.green) &&
        m.nutrients &&
        ['eaten', 'planned'].includes(m.status),
    )
  ) {
    throw new Error('Unrecognized demo data');
  }
  return restoreProfile(saved);
}

// Only confirmed changes reach storage. The scan, navigation and both review
// drafts can always be discarded without changing a saved meal.
export function createSession() {
  const ui = {
    foods: [...slots],
    removed: [...slots],
    checked: false,
    note: '',
    warning: '',
    syncStage: null,
    mealPage: 0,
    returnTo: 'scan',
    kitchenLanding: false,
  };
  try {
    ui.data = read();
  } catch {
    ui.data = newState();
    ui.warning = 'Saved demo unavailable. Starting fresh.';
  }
  ui.screen = ui.data.goal ? 'scan' : 'health';

  function write(data) {
    ui.data = data;
    try {
      if (data.goal) localStorage.setItem(key, JSON.stringify(data));
      else localStorage.removeItem(key);
      ui.warning = '';
    } catch {
      ui.warning = 'Storage unavailable. Changes last in this tab only.';
    }
  }
  function show(screen, note = '') {
    ui.screen = screen;
    ui.note = note;
    if (screen === 'today') ui.mealPage = 0;
  }
  function clearScan() {
    ui.foods = [...slots];
    ui.removed = [...slots];
    ui.checked = false;
    ui.options = null;
    ui.recipe = null;
  }
  function changeItem(food) {
    const i = ui.editing;
    if (i === 0) ui.checked = true;
    if (food === 'none') {
      ui.removed[i] = ui.foods[i] ?? ui.removed[i];
      ui.foods[i] = null;
      show('ingredients', titleCase(ui.removed[i]) + ' removed');
    } else {
      ui.foods[i] = food;
      show('ingredients', 'Updated to ' + food);
    }
  }
  function recordMeal(id, actual) {
    const next = logMeal(ui.data, id, actual);
    if (next === ui.data) return;
    write(next);
    show('today', 'Logged as eaten');
  }
  function back() {
    if (ui.screen === 'demo-options') {
      ui.screen = ui.demoSource;
    } else if (ui.screen === 'reset') {
      ui.screen = ui.resetSource ?? 'demo-options';
    } else if (ui.screen === 'micros') {
      // The detail panel is read-only. Keep the portion, confirmation and page.
      ui.screen = ui.microSource;
    } else if (ui.screen === 'health' && ui.data.goal) show('today');
    else if (ui.screen === 'recipe') show('dishes');
    else if (ui.screen === 'review') show(ui.draft.id ? 'today' : 'recipe');
    else if (ui.screen === 'ingredients') show('scan');
    else if (ui.screen === 'eating') show(ui.logSource);
  }
  function recommendations() {
    return rankRecipes(ui.foods, ui.data.goal, totals(ui.data).remaining, ui.data.healthConnected);
  }

  // Progress is local to the current import. Cancel, reload and repeated
  // connect presses leave the original profile untouched until the last step.
  function sync(action) {
    if (action === 'cancel-sync') {
      ui.syncStage = null;
      show('health');
    } else if (action === 'sync-next') {
      if (ui.syncStage < 2) {
        ui.syncStage++;
        return;
      }
      const firstRun = !ui.data.goal;
      ui.syncStage = null;
      write(withHealthProfile(ui.data, true));
      show(firstRun ? 'scan' : 'health', HEALTH_PROFILE.name + '’s sample profile is ready');
    }
  }

  function dispatch(action) {
    if (ui.screen === 'sync') return sync(action);
    if (!ui.data.goal && !['connect-health', 'skip-health', 'micros', 'back'].includes(action))
      return;
    const split = action.indexOf('-');
    const value = action.slice(split + 1);
    if (action.startsWith('edit-') && !isNaN(Number(value))) {
      ui.editing = Number(value);
      show('correct');
    } else if (action.startsWith('choose-')) changeItem(value);
    else if (action.startsWith('open-')) {
      ui.recipe = ui.options.find((r) => r.id === value);
      show('recipe');
    } else if (action.startsWith('serving-')) {
      if (ui.screen === 'review' || ui.screen === 'eating') ui.draft.servings = Number(value);
    } else
      switch (action) {
        case 'health':
          if (ui.screen === 'today') show('health');
          break;
        case 'connect-health':
          if (ui.screen !== 'health' || ui.data.healthConnected) break;
          ui.syncStage = 0;
          show('sync');
          break;
        case 'disconnect-health':
          if (ui.screen !== 'health' || !ui.data.healthConnected) break;
          write(withHealthProfile(ui.data, false));
          show('today', 'Demo health app disconnected');
          break;
        case 'skip-health':
          if (ui.screen !== 'health' || ui.data.goal) break;
          write(withHealthProfile(ui.data, false));
          show('scan', 'Using sample targets');
          break;
        case 'micros':
          if (ui.screen === 'micros') break;
          ui.microSource = ui.screen;
          ui.screen = 'micros';
          break;
        case 'scan':
          ui.kitchenLanding = false;
          clearScan();
          show('ingredients');
          break;
        case 'kitchen':
          if (ui.returnTo === 'dishes') ui.options = recommendations();
          show(ui.returnTo);
          ui.returnTo = 'scan';
          break;
        case 'today':
          ui.returnTo = ['ingredients', 'dishes'].includes(ui.screen) ? ui.screen : 'scan';
          show('today');
          break;
        case 'edit-ingredients':
          show('ingredients');
          break;
        case 'cancel':
          if (['demo-options', 'reset'].includes(ui.screen)) back();
          else show(ui.screen === 'correct' ? 'ingredients' : 'today');
          break;
        case 'back':
          back();
          break;
        case 'dishes':
          ui.options = recommendations();
          show('dishes');
          break;
        case 'plan':
          ui.draft = {
            recipeId: ui.recipe.id,
            servings: 1,
            green: ui.recipe.green,
            greens: GREENS.filter((green) => ui.foods.includes(green)),
          };
          show('review');
          break;
        case 'swap': {
          if (ui.screen !== 'review' && ui.screen !== 'eating') break;
          const other = ui.draft.green === 'spinach' ? 'broccoli' : 'spinach';
          if (ui.screen === 'eating' || ui.draft.greens.includes(other)) ui.draft.green = other;
          break;
        }
        case 'save': {
          if (ui.screen !== 'review') break;
          const replacing = plannedMeal(ui.data);
          if (!ui.draft.id) ui.returnTo = 'scan';
          write(savePlan(ui.data, ui.draft, ui.draft.id ? ui.draft.plannedDate : localDay()));
          show('today', replacing ? 'Plan updated' : 'Added to today’s plan');
          break;
        }
        case 'edit-plan':
        case 'adjust-log':
        case 'log': {
          const inKitchen = ui.screen === 'scan';
          if (!inKitchen && (ui.screen !== 'today' || ui.mealPage !== 0)) break;
          const plan = plannedMeal(ui.data);
          if (!plan) break;
          if (inKitchen) ui.returnTo = 'scan';
          // A quick log always uses the saved snapshot, even after a discarded edit.
          if (action === 'log') return recordMeal(plan.id);
          if (action !== 'log') ui.logSource = ui.screen;
          ui.draft = { ...plan };
          show('eating');
          break;
        }
        case 'save-changes':
          if (ui.screen !== 'eating' || !ui.draft.greens.includes(ui.draft.green)) break;
          write(savePlan(ui.data, ui.draft, ui.draft.plannedDate));
          show('today', 'Plan updated');
          break;
        case 'confirm':
          if (ui.screen === 'eating') recordMeal(ui.draft.id, ui.draft);
          break;
        case 'undo-log': {
          if (ui.screen !== 'today') break;
          const meal = visibleMeals(ui.data)[ui.mealPage];
          if (!meal) break;
          const restored = undoLog(ui.data, meal.id);
          if (restored === ui.data) break;
          write(restored);
          show('today', 'Log undone · Plan restored');
          break;
        }
        case 'older':
          ui.note = '';
          ui.mealPage++;
          break;
        case 'newer':
          ui.note = '';
          ui.mealPage--;
          break;
        case 'demo-options':
          if (
            ![
              'scan',
              'ingredients',
              'correct',
              'dishes',
              'recipe',
              'review',
              'eating',
              'today',
              'health',
            ].includes(ui.screen)
          )
            break;
          ui.demoSource = ui.screen;
          ui.screen = 'demo-options';
          break;
        case 'return-kitchen':
          if (ui.screen !== 'demo-options') break;
          ui.draft = null;
          ui.returnTo = 'scan';
          clearScan();
          ui.kitchenLanding = true;
          show('scan');
          break;
        case 'reset':
          if (ui.screen !== 'demo-options') break;
          ui.resetSource = ui.screen;
          show('reset');
          break;
        case 'cancel-reset':
          if (ui.screen === 'reset') back();
          break;
        case 'confirm-reset':
          if (ui.screen !== 'reset') break;
          write(newState());
          clearScan();
          ui.returnTo = 'scan';
          ui.kitchenLanding = false;
          ui.draft = null;
          ui.demoSource = ui.resetSource = null;
          show('health');
          break;
      }
  }
  function rollover() {
    if (ui.screen === 'today') show('today');
    if (ui.screen === 'micros' && ui.microSource === 'today') {
      ui.mealPage = 0;
      ui.note = '';
    }
    if (ui.options) ui.options = recommendations();
  }
  return { ui, dispatch, rollover };
}

export function visibleMeals(data) {
  const day = localDay();
  const plan = plannedMeal(data);
  const eaten = data.meals.filter((m) => m.status === 'eaten' && m.eatenDate === day).reverse();
  return plan ? [plan, ...eaten] : eaten;
}

export function pendingEdits(ui, screen = ui.screen) {
  if (screen === 'review') return true;
  if (screen !== 'eating') return false;
  const plan = plannedMeal(ui.data);
  return !!plan && (ui.draft.servings !== plan.servings || ui.draft.green !== plan.green);
}
