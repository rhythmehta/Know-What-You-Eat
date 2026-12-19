import {
  canUndo,
  estimate,
  getRecipe,
  HEALTH_PROFILE,
  MICRO_KEYS,
  plannedMeal,
  totals,
} from './model.js';
import { slots, titleCase, visibleMeals } from './session.js';

const prompt = (clip, question, hint, comparison = null) => ({
  clip,
  question,
  hint,
  comparison,
  optional: false,
});
const act = (...actions) => ({ actions });
const servings = {
  0.5: 'half a serving',
  1: 'one serving',
  1.5: 'one and a half servings',
  2: 'two servings',
};
const destination = (ui) => (ui.returnTo === 'scan' ? 'kitchen' : ui.returnTo);
const dish = (meal) => getRecipe(meal.recipeId).name;
const portion = (meal) => `${servings[meal.servings]} of ${dish(meal)} with ${meal.green}`;
const hasChoice = (ui) => ui.draft.greens.length > 1;
const vessel = (recipe) => (recipe.id.endsWith('-bowl') ? 'bowl' : 'skillet');
const fields = ['kcal', 'protein', 'carbs', 'fat', ...MICRO_KEYS];
const spokenName = (key) => ({ kcal: 'calories', vitaminC: 'vitamin C' })[key] || key;
const activity =
  HEALTH_PROFILE.activity === 'Cycling' ? 'ride' : HEALTH_PROFILE.activity.toLowerCase();

function profileIntro(data) {
  const { remaining, partial } = totals(data);
  const grams = remaining.protein;
  const progress = partial.includes('protein')
    ? ''
    : grams === 0
      ? 'You’ve reached your protein target. '
      : `You’re ${grams} ${grams === 1 ? 'gram' : 'grams'} from your protein target. `;
  const goal = HEALTH_PROFILE.goalLabel.toLowerCase();
  return `${HEALTH_PROFILE.name}, I found your ${HEALTH_PROFILE.minutes}-minute ${activity} and goal to ${goal}. ${progress}`;
}

function comparePrompt(options, key) {
  const label = spokenName(key);
  const amounts = options.map((recipe) => estimate(recipe.id, 1, recipe.green).nutrients[key]);
  const unit = key === 'kcal' ? 'calories' : MICRO_KEYS.includes(key) ? 'milligrams' : 'grams';
  const short = { calories: 'kcal', milligrams: 'mg', grams: 'g' }[unit];
  const nutrient = key === 'kcal' ? '' : ' of ' + label;
  const [left, right] = options.map(vessel);
  return prompt(
    'compare',
    `The ${left} has ${amounts[0]} ${unit}${nutrient}. The ${right} has ${amounts[1]}. Left or right?`,
    'Left · Right · Compare calories · Edit ingredients',
    amounts.map(
      (n) => label[0].toUpperCase() + label.slice(1) + '  ·  ' + n + ' ' + short + ' per serving',
    ),
  );
}

function plannedPrompt(ui, meal) {
  const saved = ui.note === 'Added to today’s plan' || ui.note === 'Plan updated';
  const restored = ui.note === 'Log undone · Plan restored';
  // The portion was just read back when saving. On a later visit, name
  // the saved quantities so the wearer knows what one reply will log.
  const lead = restored
    ? 'Plan restored.'
    : saved
      ? 'Plan saved.'
      : `You planned ${portion(meal)}.`;
  return ui.screen === 'scan'
    ? prompt(
        'planned-kitchen',
        `${lead} Log as eaten, adjust, or scan again?`,
        'Log as eaten · Adjust meal · Scan again',
      )
    : prompt(
        'planned-today',
        `${lead} Log as eaten, adjust, or come back later?`,
        'Log as eaten · Adjust meal · Later',
      );
}

function mealPrompt(ui, step) {
  const { draft, data } = ui;
  if (ui.screen === 'eating') {
    return step === 'confirm'
      ? prompt(
          hasSavedGreen(draft) ? 'adjust-review' : 'adjust-unavailable',
          `Selected ${portion(draft)}. ${hasSavedGreen(draft) ? 'Save changes, confirm and log, or adjust?' : 'This green was unavailable in the original plan. Confirm and log or adjust?'}`,
          (hasSavedGreen(draft) ? 'Save changes · ' : '') +
            'Confirm and log · Adjust meal · Cancel',
        )
      : prompt(
          'adjust',
          'How many servings or which greens would you like?',
          'Half · One · One and a half · Two · Spinach · Broccoli · Cancel',
        );
  }
  if (step === 'confirm') {
    const warning = plannedMeal(data) && !draft.id ? 'This replaces your current plan. ' : '';
    return prompt(
      warning ? 'replace-plan' : 'plan-review',
      `${warning}You chose ${portion(draft)}. Save plan or go back?`,
      'Save plan · Go back',
    );
  }
  if (step === 'green') return prompt('greens', 'Spinach or broccoli?', 'Spinach · Broccoli');
  return prompt(
    'servings',
    'How many servings would you like?',
    'Half · One · One and a half · Two',
  );
}
const hasSavedGreen = (draft) => draft.greens.includes(draft.green);

export function promptFor(ui, step = 'start', detail = 'none') {
  const { data } = ui;
  const plan = plannedMeal(data);
  if (step === 'later' && plan && detail === 'none') {
    return {
      ...prompt('later', 'Your meal is saved for later.', 'Log as eaten · Adjust meal · Done'),
      optional: true,
    };
  }
  switch (ui.screen) {
    case 'health':
      if (data.healthConnected)
        return prompt(
          'health',
          `I’m using ${HEALTH_PROFILE.name}’s sample profile. Go back or disconnect?`,
          'Go back · Disconnect · Show targets',
        );
      return prompt(
        detail === 'none' ? 'welcome' : 'connect',
        (detail === 'none' ? 'I can use sample goals and activity to suggest meals. ' : '') +
          'Connect the demo health app or skip?',
        'Connect · Skip · Show targets',
      );
    case 'sync':
      // The import is automatic. No microphone turn or question during setup.
      return prompt(null, '', '');
    case 'scan':
      if (plan && !ui.kitchenLanding) return plannedPrompt(ui, plan);
      if (data.healthConnected && ui.note && detail === 'none')
        return prompt(
          'connected',
          profileIntro(data) + 'Scan the fridge?',
          'Scan ingredients · Today',
        );
      return prompt('fridge', 'Scan the fridge or check today?', 'Scan ingredients · Today');
    case 'ingredients':
      if (step === 'edit')
        return prompt(
          'edit-ingredient',
          'Which item, rice, spinach, broccoli, or cubes?',
          'Rice · Spinach · Broccoli · Cubes',
        );
      if (!ui.checked)
        return prompt(
          'cubes',
          'Are those white cubes tofu, feta, or neither?',
          'Tofu · Feta · Missing',
        );
      return prompt(
        'ingredients',
        `${ui.note ? ui.note + '. ' : ''}See dishes or edit ingredients?`,
        'See dishes · Edit rice',
      );
    case 'correct': {
      if (ui.editing === 0)
        return prompt(
          'correct-cubes',
          'What belongs here, tofu, feta, or neither?',
          'Tofu · Feta · Missing',
        );
      const food = slots[ui.editing];
      return prompt(food, `Do you have ${food}?`, 'Yes · No · Cancel');
    }
    case 'dishes': {
      const [left, right] = ui.options;
      if (!left)
        return prompt(
          'no-matches',
          'No matches yet. Edit ingredients or check today?',
          'Edit ingredients · Today',
        );
      if (!right)
        return prompt(
          'one-dish',
          `${left.name} matches. Open recipe or edit ingredients?`,
          'Open recipe · Edit ingredients',
        );
      if (step.startsWith('compare-')) return comparePrompt(ui.options, step.slice(8));
      // Use the model's actual comparison reason. A different portion already
      // logged today can change which nutrient (and dish) is the closest fit.
      const fit =
        data.healthConnected && left.highlight?.startsWith('Closer')
          ? `The ${vessel(left)} is ${left.highlight.toLowerCase()}. `
          : '';
      return prompt(
        'dishes',
        (detail === 'none' ? fit : '') + `${titleCase(vessel(left))} or ${vessel(right)}?`,
        'Left · Right · Compare protein · Edit ingredients',
      );
    }
    case 'recipe':
      if (detail === 'recipe')
        return prompt(
          'recipe-open',
          'Plan this meal or back to dishes?',
          'Plan this meal · Back to dishes',
        );
      return prompt(
        'recipe',
        `${ui.recipe.name}. Show recipe, plan this meal, or go back?`,
        'Show recipe · Plan this meal · Go back',
      );
    case 'review':
    case 'eating':
      return mealPrompt(ui, step);
    case 'today': {
      const meal = visibleMeals(data)[ui.mealPage];
      if (meal?.status === 'planned') return plannedPrompt(ui, meal);
      if (detail !== 'none' && detail !== 'help')
        return prompt(
          'today-detail',
          'Hide details or go back to the kitchen?',
          'Kitchen · Hide details',
        );
      if (detail === 'none' && ui.note === 'Logged as eaten' && canUndo(data, meal))
        return {
          ...prompt(
            'logged-optional',
            `${dish(meal)} logged. Say “Undo log” to restore your plan.`,
            'Undo log · Show totals · Done',
          ),
          optional: true,
        };
      if (canUndo(data, meal))
        return prompt(
          'logged',
          `${dish(meal)} logged. Show totals, undo log, or go back?`,
          'Show totals · Undo log · Go back',
        );
      return prompt(
        'today',
        'Show totals, view micros, or go back?',
        'Show totals · View micros · Go back',
      );
    }
    case 'micros':
      return prompt('micros', 'Ready to go back or stop listening?', 'Go back · Stop listening');
    case 'demo-options':
      return prompt(
        'demo',
        'Return to the kitchen or restart the demo?',
        'Return to kitchen · Restart demo · Cancel',
      );
    case 'reset':
      return prompt('restart', 'Restart demo using the button, or cancel?', 'Cancel');
  }
}

// Match the entire answer. Unrecognized phrases, including mixed or negated
// requests, must never fall through to a choice by keyword or position.
function normalize(input) {
  return String(input ?? '')
    .toLowerCase()
    .trim()
    .replace(/[’']/g, '')
    .replace(/½/g, ' 1/2')
    .replace(/&/g, 'and')
    .replace(/,|(?<=[a-z])-(?=[a-z])/g, ' ')
    .replace(/[.!?]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^please | please$/g, '');
}

function portionAnswer(answer) {
  const amount = answer
    .replace(/^(?:i ate|i had|ill have|id like|i want|make it) /, '')
    .replace(/ (?:servings?|portions?)$/, '');
  if (/^(?:half|half a|one half|0\.5|1\/2|zero point five)$/.test(amount)) return 0.5;
  if (/^(?:1|one|a single|single)$/.test(amount)) return 1;
  if (/^(?:1\.5|1 1\/2|one point five|(?:1|one) and (?:a |one )?half)$/.test(amount)) return 1.5;
  if (/^(?:2|two)$/.test(amount)) return 2;
  return null;
}

const adjustRequest = (answer) =>
  ['adjust', 'adjust it', 'adjust first', 'edit plan', 'make a change'].includes(answer) ||
  /^adjust (?:the |my )?(?:meal|log|portion)$/.test(answer) ||
  /^(?:edit|change) (?:portion|servings|greens?)$/.test(answer);

// Only change the fields the wearer named. A correction always leads to
// a readback, even if it specified both fields in the same breath.
function correction(meal, answer) {
  const actual = answer.replace(/^(?:i had|i ate|make it) /, '');
  const greens = actual.match(/^(?:(.+) with |with |use |swap for )?(spinach|broccoli)$/);
  const quantity = greens ? greens[1] : actual;
  const actions = [];
  if (quantity !== undefined) {
    const amount = portionAnswer(quantity);
    if (amount === null) return null;
    actions.push('serving-' + amount);
  }
  if (greens && greens[2] !== meal.green) actions.push('swap');
  return { actions, step: 'confirm' };
}

function logAnswer(plan, answer) {
  // “Later” ends the decision. Going back to the fridge here would immediately
  // ask the same person to log the same saved meal again.
  if (
    ['later', 'come back later', 'not yet', 'not now', 'no', 'no thanks'].includes(answer) ||
    /^(?:do not|dont) log(?: it| as eaten| as planned)?$/.test(answer)
  )
    return { step: 'later' };
  if (/^log(?: it| (?:my |this )?meal|(?: it)? as (?:eaten|planned))?$/.test(answer))
    return act('log');
  if (adjustRequest(answer)) return act('adjust-log');
  if (!/^(?:i had|i ate|swap for) /.test(answer)) return null;
  const change = correction(plan, answer);
  return change ? { ...change, actions: ['adjust-log', ...change.actions] } : null;
}

function mealAnswer(ui, step, answer) {
  if (answer === 'cancel') return act('back');
  if (ui.screen === 'eating') {
    if (answer === 'back') return act('back');
    if (step === 'confirm' && /^confirm (?:(?:and|the) )?log$/.test(answer)) return act('confirm');
    if (step === 'confirm' && answer === 'save changes' && hasSavedGreen(ui.draft))
      return act('save-changes');
    if (adjustRequest(answer)) return { step: 'start' };
    return correction(ui.draft, answer);
  }
  if (answer === 'back') {
    if (step === 'confirm' && hasChoice(ui)) return { step: 'green' };
    return step === 'start' ? act('back') : { step: 'start' };
  }
  if (step === 'confirm') {
    if (/^save (?:the |my )?plan$/.test(answer)) return act('save');
    if (/^(?:change|edit) (?:portion|servings)$/.test(answer)) return { step: 'start' };
    if (hasChoice(ui) && /^(?:change|edit) greens?$/.test(answer)) return { step: 'green' };
    return null;
  }
  if (step === 'green') {
    const green = answer.replace(/^(?:i had|i ate|ill have|id like|use|swap for|with) /, '');
    if (!['spinach', 'broccoli'].includes(green)) return null;
    return { actions: green === ui.draft.green ? [] : ['swap'], step: 'confirm' };
  }
  const amount = portionAnswer(answer);
  if (amount === null) return null;
  return { actions: ['serving-' + amount], step: hasChoice(ui) ? 'green' : 'confirm' };
}

function ingredientAnswer(ui, step, answer) {
  const correcting = ui.screen === 'correct';
  const slot = correcting ? ui.editing : 0;
  if (!correcting) {
    if (/^(?:see |show |show me |find )?(?:the )?(?:dishes|recipes)$/.test(answer))
      return act('dishes');
    if (/^(?:edit|change)(?: (?:an )?ingredients?)?$/.test(answer)) return { step: 'edit' };
    if (answer === 'change feta to tofu' && ui.foods[0] === 'feta')
      return act('edit-0', 'choose-tofu');
  }
  const edit = answer.match(/^(edit|change|remove|add back|add|restore) (?:the )?(.+)$/);
  if (!correcting && (step === 'edit' || edit)) {
    const [, verb, food] = edit ?? [null, 'edit', answer];
    const index = /^(?:white )?cubes$/.test(food)
      ? 0
      : ui.foods.findIndex((current, i) => (current ?? ui.removed[i]) === food);
    if (index >= 0) {
      const open = 'edit-' + index;
      if (verb === 'remove' && ui.foods[index]) return act(open, 'choose-none');
      if (['add', 'add back', 'restore'].includes(verb) && !ui.foods[index])
        return act(open, 'choose-' + ui.removed[index]);
      if (verb === 'edit' || verb === 'change') return act(open);
    }
    return null;
  }
  const choose = (food) => (correcting ? act('choose-' + food) : act('edit-0', 'choose-' + food));
  if (/^(?:missing|not present|neither|none|remove it)$/.test(answer)) return choose('none');
  if (slot !== 0) {
    if (answer === 'no') return choose('none');
    return ['yes', slots[slot], 'keep it', 'add it'].includes(answer) ? choose(slots[slot]) : null;
  }
  const cubes = answer.match(/^(?:its |theyre |they are |the cubes are )?(tofu|feta)(?: cubes)?$/);
  return cubes ? choose(cubes[1]) : null;
}

function selectDish(options, answer) {
  if (answer === 'edit ingredients') return act('edit-ingredients');
  if (!options.length) return null;
  const choice = answer
    .replace(/^(?:i want |id like |ill take |show me |open |choose )?(?:the )?/, '')
    .replace(/^one on the (left|right)$/, '$1');
  if (options.length === 1 && ['recipe', 'only one'].includes(choice))
    return act('open-' + options[0].id);
  const side = choice.replace(/^(?:option|number|dish) /, '');
  if (/^(?:(?:left|first|1st)(?: one| dish| side)?|one|1)$/.test(side))
    return act('open-' + options[0].id);
  if (/^(?:(?:right|second|2nd)(?: one| dish| side)?|two|2)$/.test(side) && options[1])
    return act('open-' + options[1].id);
  const matches = options.filter((option) => {
    if (choice === option.name.toLowerCase()) return true;
    return option.id.endsWith('-bowl')
      ? ['bowl', 'rice bowl'].includes(choice)
      : ['skillet', 'crispy rice', 'pan'].includes(choice);
  });
  return matches.length === 1 ? act('open-' + matches[0].id) : null;
}

function todayAnswer(ui, answer) {
  const meals = visibleMeals(ui.data);
  const meal = meals[ui.mealPage];
  if (['back', 'kitchen', destination(ui)].includes(answer)) return act('kitchen');
  if (['health app', 'health profile', 'my profile', 'profile'].includes(answer))
    return act('health');
  if (answer === 'edit plan' && meal?.status === 'planned') return act('adjust-log');
  if (answer === 'undo log' && canUndo(ui.data, meal)) return act('undo-log');
  if (answer === 'earlier meal' && ui.mealPage + 1 < meals.length) return act('older');
  if (answer === 'newer meal' && ui.mealPage > 0) return act('newer');
  return null;
}

// Looking something up never answers the pending question. Only an existing
// micros screen changes navigation, with Back returning to the same turn.
function detailAnswer(ui, answer) {
  if (['help', 'show help', 'what can i say'].includes(answer)) return { detail: 'help' };
  if (
    /^(?:hide|close) (?:the )?(?:details|numbers|nutrition|recipe|help|micros|micronutrients)$/.test(
      answer,
    )
  )
    return { detail: 'none' };

  const { screen } = ui;
  const dishCount = screen === 'dishes' ? ui.options.length : 0;
  const meal = ['recipe', 'review', 'eating'].includes(screen);
  const daily = ['scan', 'today'].includes(screen);
  const profile = screen === 'health';
  if (!dishCount && !meal && !daily && !profile) return null;
  const request = answer.replace(/^(?:show me|show|view|tell me) (?:the |my )?/, '');
  if (meal && ['recipe', 'steps', 'cooking steps'].includes(request)) return { detail: 'recipe' };
  if (dishCount && /^compare (?:micros|micronutrients|micro nutrients)$/.test(request))
    return { detail: 'micros' };
  if (['micros', 'micronutrients', 'micro nutrients'].includes(request)) {
    if (meal || screen === 'health' || screen === 'today') return act('micros');
    return { detail: 'micros' };
  }
  if (
    ['details', 'nutrition', 'nutrition details', 'macros', 'numbers'].includes(request) ||
    (daily && request === 'totals') ||
    (profile && request === 'targets')
  )
    return { detail: 'nutrition' };

  if (dishCount !== 2 && answer.startsWith('which has more ')) return null;
  const name = request
    .replace(/^(?:compare|which has more|how much|how many) /, '')
    .replace(/^carbohydrates$/, 'carbs')
    .replace(/^kcal$/, 'calories');
  const field = fields.find((key) => spokenName(key).toLowerCase() === name);
  if (!field) return null;
  return dishCount === 2 ? { step: 'compare-' + field } : { detail: field };
}

export function interpret(ui, step = 'start', transcript) {
  let answer = normalize(transcript);
  if (!answer || ui.screen === 'sync') return null;
  if (/^(?:repeat|repeat that|say that again|say it again)$/.test(answer)) return { repeat: true };
  if (/^(?:stop|stop listening|stop voice|turn off voice|done|thats all)$/.test(answer))
    return { stop: true };
  if (['show captions', 'turn on captions', 'captions on'].includes(answer))
    return { captions: true };
  if (['hide captions', 'turn off captions', 'captions off'].includes(answer))
    return { captions: false };
  if (answer === 'go back') answer = 'back';
  const { screen, data } = ui;
  if (
    answer === 'demo options' &&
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
    ].includes(screen)
  )
    return act('demo-options');
  if (screen === 'demo-options') {
    if (answer === 'return to kitchen') return act('return-kitchen');
    if (answer === 'restart demo') return act('reset');
    if (['cancel', 'back'].includes(answer)) return act('back');
    return null;
  }
  const detail = detailAnswer(ui, answer);
  if (detail) return detail;
  if (
    ['today', 'show today', 'open today', 'check today'].includes(answer) &&
    ['scan', 'ingredients', 'dishes'].includes(screen)
  )
    return act('today');
  if ((screen === 'scan' && !ui.kitchenLanding) || (screen === 'today' && ui.mealPage === 0)) {
    const plan = plannedMeal(data);
    const intent = plan && logAnswer(plan, answer);
    if (intent) return intent;
  }
  if (answer === 'back' || answer === 'cancel') {
    if (['correct', 'reset'].includes(screen)) return act('cancel');
    if (screen === 'dishes') return act('edit-ingredients');
    if (screen === 'ingredients' && step === 'edit') return { step: 'start' };
    if (['micros', 'ingredients', 'recipe'].includes(screen) || (screen === 'health' && data.goal))
      return act('back');
  }
  switch (screen) {
    case 'health': {
      const command = answer.replace(
        / (?:the |my )?(?:demo health app|demo app|health app|health|sample profile)$/,
        '',
      );
      if (data.healthConnected) {
        if (command === 'disconnect') return act('disconnect-health');
        if (
          ['keep it', 'keep connected', 'keep it connected', 'back to today', 'today'].includes(
            answer,
          )
        )
          return act('back');
      } else {
        if (command === 'connect' || command === 'yes connect') return act('connect-health');
        if (
          ['skip', 'skip it', 'skip for now', 'no', 'no thanks', 'not now'].includes(answer) ||
          ['dont connect', 'do not connect'].includes(command)
        )
          return act(data.goal ? 'back' : 'skip-health');
      }
      return null;
    }
    case 'scan':
      if (
        (!plannedMeal(data) || ui.kitchenLanding) &&
        ['yes', 'sure', 'go ahead', 'yes scan', 'lets scan'].includes(answer)
      )
        return act('scan');
      if (
        (!plannedMeal(data) || ui.kitchenLanding) &&
        ['no', 'no thanks', 'not now'].includes(answer)
      )
        return act('today');
      return /^scan(?: again| (?:the |my )?(?:fridge|ingredients))?$/.test(answer)
        ? act('scan')
        : null;
    case 'ingredients':
    case 'correct':
      return ingredientAnswer(ui, step, answer);
    case 'dishes':
      return selectDish(ui.options, answer);
    case 'recipe':
      if (['back to dishes', 'compare dishes', 'compare again'].includes(answer))
        return act('back');
      return /^plan(?: it| this| this meal| this dish)?$/.test(answer) ? act('plan') : null;
    case 'review':
    case 'eating':
      return mealAnswer(ui, step, answer);
    case 'today':
      return todayAnswer(ui, answer);
    default:
      return null;
  }
}
