// Illustrative numbers only. Energy is in kcal, macros in g, all micronutrients in mg.
export const TARGETS = {
  kcal: 2100,
  protein: 120,
  carbs: 255,
  fat: 70,
  iron: 18,
  calcium: 1000,
  magnesium: 360,
  potassium: 3400,
  vitaminC: 90,
  zinc: 12,
};

// The simulated connection uses the same fictional profile on each demo day.
export const HEALTH_PROFILE = {
  name: 'Maya',
  goal: 'strength',
  goalLabel: 'Build strength',
  activity: 'Cycling',
  minutes: 35,
};

// These targets already account for the sample day. Exercise adds no intake.
export const HEALTH_TARGETS = {
  ...TARGETS,
  kcal: 2060,
  protein: 108,
  carbs: 270,
  fat: 62,
  magnesium: 380,
  potassium: 3600,
  vitaminC: 100,
  zinc: 11,
};

export const SEED = {
  kcal: 1460,
  protein: 84,
  carbs: 180,
  fat: 48,
  iron: 10,
  calcium: 610,
  magnesium: 210,
  potassium: 2020,
  vitaminC: 46,
  zinc: 7,
};

// Each ingredient has one reference portion. Recipes use multiples of that portion.
export const FOODS = {
  rice: {
    name: 'Cooked rice',
    grams: 90,
    nutrients: {
      kcal: 115,
      protein: 2,
      carbs: 25,
      fat: 0.5,
      iron: 0.5,
      calcium: 10,
      magnesium: 12,
      potassium: 36,
      vitaminC: 0,
      zinc: 0.5,
    },
  },
  tofu: {
    name: 'Tofu',
    grams: 80,
    nutrients: {
      kcal: 125,
      protein: 13,
      carbs: 1,
      fat: 8,
      iron: 0.5,
      calcium: 55,
      magnesium: 30,
      potassium: 126,
      vitaminC: 0,
      zinc: 1,
    },
  },
  feta: {
    name: 'Feta',
    grams: 40,
    nutrients: {
      kcal: 110,
      protein: 6,
      carbs: 1,
      fat: 9,
      iron: 0.25,
      calcium: 195,
      magnesium: 8,
      potassium: 28,
      vitaminC: 0,
      zinc: 1,
    },
  },
  spinach: {
    name: 'Spinach',
    grams: 100,
    nutrients: {
      kcal: 30,
      protein: 2,
      carbs: 3,
      fat: 1,
      iron: 1,
      calcium: 70,
      magnesium: 76,
      potassium: 520,
      vitaminC: 28,
      zinc: 1,
    },
    step: 'Wilt the spinach in a warm pan.',
  },
  broccoli: {
    name: 'Broccoli',
    grams: 120,
    nutrients: {
      kcal: 44,
      protein: 4,
      carbs: 8,
      fat: 0.5,
      iron: 0.5,
      calcium: 56,
      magnesium: 24,
      potassium: 380,
      vitaminC: 86,
      zinc: 0.5,
    },
    step: 'Steam the broccoli until tender.',
  },
};

const bowl = { riceUnits: 2, proteinUnits: 2, start: 'Spoon warm rice into a bowl.' };
const crispy = { riceUnits: 3, proteinUnits: 1, start: 'Press rice into a hot pan until crisp.' };

export const RECIPES = [
  {
    ...bowl,
    id: 'tofu-bowl',
    name: 'Tofu rice bowl',
    protein: 'tofu',
    finish: 'Sear tofu cubes and add them with the greens.',
  },
  {
    ...crispy,
    id: 'tofu-rice',
    name: 'Crispy tofu rice',
    protein: 'tofu',
    finish: 'Toss in crumbled tofu and the greens.',
  },
  {
    ...bowl,
    id: 'feta-bowl',
    name: 'Feta rice bowl',
    protein: 'feta',
    finish: 'Layer the greens and feta cubes over rice.',
  },
  {
    ...crispy,
    id: 'feta-rice',
    name: 'Crispy feta rice',
    protein: 'feta',
    finish: 'Fold in the greens and crumble feta on top.',
  },
];
