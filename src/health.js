import { HEALTH_PROFILE, totals } from './model.js';

export const IMPORT_STEP_MS = 900;

const { name, goalLabel: goal, minutes, activity: sport } = HEALTH_PROFILE;
const activity = minutes + ' min ' + sport.toLowerCase();

export function healthCopy(data, stage) {
  if (stage != null) {
    const steps = ['Finding your goal', 'Checking today’s activity', 'Setting daily targets'];
    return { title: 'Loading ' + name + '’s sample profile', sub: steps[stage] };
  }
  if (data.healthConnected) {
    return { title: name + '’s health profile', sub: 'Demo connected  ·  ' + goal };
  }
  return {
    title: 'Personalize your meals?',
    sub: 'Try a sample profile with health goals and today’s activity.',
  };
}

export function profileSummary(data) {
  const { remaining, partial } = totals(data);
  const grams = Number(remaining.protein.toFixed(1));
  const protein = partial.includes('protein')
    ? 'Protein total incomplete'
    : grams > 0
      ? grams + ' g protein left today'
      : 'Protein goal reached';
  return { name, goal, activity, protein };
}
