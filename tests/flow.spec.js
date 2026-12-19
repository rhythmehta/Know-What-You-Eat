import { test as base, expect } from '@playwright/test';

const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await use(page);
    expect(errors).toEqual([]);
  },
});

const panel = (page) => page.locator('#accessible');
const state = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('kwye.v1')));
const control = (action) => `#panel .interactive[data-action="${action}"]`;

async function openManual(page) {
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#actions [data-action="stop-voice"]').press('Enter');
}

async function reloadManual(page) {
  await page.reload();
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#actions [data-action="stop-voice"]').press('Enter');
}

async function screen(page, name) {
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', name);
  await expect(page.locator('#loading')).toBeHidden();
  // Compare angular footprints from the entry position. Two objects at
  // different depths can share an x,y position while remaining separate.
  const problems = await page.locator('#panel .interactive').evaluateAll((buttons) => {
    const sizes = buttons.flatMap((el) =>
      [el.getObject3D('mesh'), el.getObject3D('label')].filter(Boolean).map((mesh) => {
        const { x, y, z } = mesh.getWorldPosition(new AFRAME.THREE.Vector3());
        const s = mesh.getWorldScale(new AFRAME.THREE.Vector3());
        return {
          x: x / -z,
          y: (y - 1.6) / -z,
          w: s.x / -z,
          h: s.y / -z,
          size: Math.min(mesh.scale.x, mesh.scale.y),
          action: el.dataset.action,
        };
      }),
    );
    return sizes.filter(
      (a, i) =>
        a.size < 0.1 ||
        sizes
          .slice(i + 1)
          .some(
            (b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2,
          ),
    );
  });
  expect(problems, name + ' has small or overlapping controls').toEqual([]);
}

// Project the real 3D hit target into canvas coordinates. A direct click event
// on an entity would bypass overlapping geometry, hidden controls and cursor bugs.
async function point(page, action, shelf = false, rim = false) {
  const selector = shelf ? `.interactive[data-shelf="${action}"]` : control(action);
  const target = page.locator(selector);
  await expect(target).toHaveCount(1);
  const { x, y } = await target.evaluate((el, rim) => {
    const scene = el.sceneEl;
    const position = new AFRAME.THREE.Vector3();
    if (rim) {
      const setting = ['left-setting', 'right-setting']
        .map((name) => scene.object3D.getObjectByName(name))
        .find((item) => 'open-' + item.userData.recipeId === el.dataset.action);
      // Aim at the actual curved serving plate, well below the dish center.
      setting.getObjectByName('glazed-rim').localToWorld(position.set(0, 0.067, 0.322));
    } else el.object3D.getWorldPosition(position);
    const center = position.project(scene.camera);
    const rect = scene.canvas.getBoundingClientRect();
    return {
      x: rect.left + ((1 + center.x) * rect.width) / 2,
      y: rect.top + ((1 - center.y) * rect.height) / 2,
    };
  }, rim);
  await page.mouse.move(x, y);
  // Check the real ray hit independently of frame presentation. Software
  // WebGL can stall requestAnimationFrame while the first dishes are drawn.
  await page.waitForFunction(
    (selector) => {
      const el = document.querySelector(selector);
      return el && el.sceneEl.components.cursor.intersectedEl === el;
    },
    selector,
    { polling: 50, timeout: 12000 },
  );
  return { x, y };
}

async function select(page, action, nextScreen, { shelf = false, double = false } = {}) {
  await test.step(`Select ${action}${shelf ? ' on the shelf' : ''}`, async () => {
    const { x, y } = await point(page, action, shelf);
    if (double) await page.mouse.dblclick(x, y);
    else await page.mouse.click(x, y);
    await screen(page, nextScreen);
  });
}

// Only dish selection previews nutrient additions before opening Details.
async function nutritionDetails(page, expected) {
  const scene = page.locator('a-scene');
  const name = await scene.getAttribute('data-screen');
  const collapsed = async () => {
    await expect(scene).toHaveAttribute('data-detail', 'none');
    const description = page.locator('#description');
    if (name === 'dishes') {
      await expect(description).toContainText(/Protein \+\d+(?:\.\d+)? g/);
      await expect(description).toContainText('510 kcal per serving');
      await expect(description).not.toContainText(/Potassium/i);
    } else await expect(description).not.toContainText(/\d\s*(g\b|mg\b)/i);
  };
  await collapsed();
  const initial = await state(page);
  await select(page, 'details', name);
  await expect(scene).toHaveAttribute('data-detail', 'nutrition');
  await expect(panel(page)).toContainText(expected);
  await select(page, 'details', name);
  await collapsed();
  expect(await state(page)).toEqual(initial);
}

async function capture(page, name) {
  await page.mouse.move(0, 0);
  await page.waitForFunction(
    () => !document.querySelector('a-scene').components.cursor.intersectedEl,
  );
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await page.screenshot({ path: `test-results/${name}.png` });
}

async function start(page) {
  await openManual(page);
  await screen(page, 'health');
  await expect(page.locator('#mode-label')).toContainText(/desktop/i);
  await select(page, 'skip-health', 'scan');
  expect(await state(page)).toMatchObject({ goal: 'balanced', healthConnected: false, meals: [] });
}

async function connectProfile(page, destination) {
  const { x, y } = await point(page, 'connect-health');
  await page.mouse.click(x, y);
  // Connecting from Today returns to the same health screen. Wait for the
  // imported state so the old screen cannot satisfy the navigation assertion.
  await expect
    .poll(async () => (await state(page))?.healthConnected, { timeout: 12_000 })
    .toBe(true);
  await screen(page, destination);
  expect((await state(page)).goal).toBe('strength');
}

test('the ceramic nutrition rim opens the right dish without moving its place setting', async ({
  page,
}) => {
  await start(page);
  await select(page, 'scan', 'ingredients');
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-tofu', 'ingredients');
  await select(page, 'dishes', 'dishes');
  const anchors = () =>
    page.locator('a-scene').evaluate((scene) =>
      ['left', 'right'].map((side, i) => {
        const group = scene.object3D.getObjectByName(side + '-setting');
        const rings = group.getObjectByName('plate-rings');
        return {
          visible: group.visible,
          position: group.getWorldPosition(new AFRAME.THREE.Vector3()).toArray(),
          pinned:
            rings?.parent === group &&
            rings.visible &&
            rings.getObjectByName('glazed-rim').geometry.type === 'LatheGeometry',
          ...group.userData,
        };
      }),
    );
  const [left, right] = await anchors();
  expect(left).toMatchObject({ visible: true, pinned: true, recipeId: 'tofu-bowl' });
  expect(right).toMatchObject({ visible: true, pinned: true, recipeId: 'tofu-rice' });
  expect(left.position[0]).toBeLessThan(0);
  expect(right.position[0]).toBeGreaterThan(0);
  const before = await state(page);
  const scene = page.locator('a-scene');
  // The actual vessels must stay put while their inlays change. Moving a
  // child of the setting wouldn't show up in the group positions above.
  const plateView = async (keys) => {
    const { dishes, overlays } = await scene.evaluate(({ object3D }) => {
      const overlays = [];
      const dishes = [];
      object3D.traverseVisible((object) => {
        if (
          /^(requested-[01]|receipt-post|progress-key|eaten-label|added-label)$/.test(object.name)
        )
          overlays.push(object.name);
        if (object.name === 'plated-dish')
          dishes.push({
            position: object.getWorldPosition(new AFRAME.THREE.Vector3()).toArray(),
            keys: object.parent.getObjectByName('plate-rings').userData.keys,
          });
      });
      return { dishes, overlays };
    });
    expect(overlays).toEqual([]);
    expect(dishes.map((dish) => dish.keys)).toEqual([keys, keys]);
    await expect(panel(page)).not.toContainText(/Eaten today|\+ This serving/i);
    return dishes.map((dish) => dish.position);
  };
  const overview = ['protein', 'carbs', 'fat'];
  const positions = await plateView(overview);
  await capture(page, 'dishes');
  // Both portions begin at today's 84 g. Neither preview counts the other.
  await expect(panel(page)).toContainText(
    /Protein \+32 g.*84 g eaten.*116 g after.*120 g daily target/,
  );
  await expect(panel(page)).toContainText(
    /Protein \+21 g.*84 g eaten.*105 g after.*120 g daily target/,
  );
  for (const addition of ['Carbs +55 g', 'Fat +18 g', 'Carbs +79 g', 'Fat +10.5 g']) {
    await expect(panel(page)).toContainText(addition);
  }
  await select(page, 'micros', 'dishes');
  await expect(scene).toHaveAttribute('data-detail', 'micros');
  const micros = ['iron', 'calcium', 'magnesium', 'potassium', 'vitaminC', 'zinc'];
  expect(await plateView(micros)).toEqual(positions);
  await expect(panel(page)).not.toContainText(/(?:Protein|Carbs|Fat) \+/);
  for (const addition of [
    'Iron +3 mg',
    'Calcium +200 mg',
    'Calcium +155 mg',
    'Magnesium +160 mg',
    'Potassium +844 mg',
    'Vitamin C +28 mg',
    'Zinc +4 mg',
    'Potassium +754 mg',
    'Zinc +3.5 mg',
  ]) {
    await expect(panel(page)).toContainText(addition);
  }
  await capture(page, 'dish-micros');
  await select(page, 'micros', 'dishes');
  await expect(scene).toHaveAttribute('data-detail', 'none');
  await expect(panel(page)).not.toContainText('Potassium');
  expect(await plateView(overview)).toEqual(positions);
  expect(await anchors()).toEqual([left, right]);
  expect(await state(page)).toEqual(before);
  const target = await point(page, 'open-tofu-rice', false, true);
  await page.mouse.click(target.x, target.y);
  await screen(page, 'recipe');
  await expect(panel(page)).toContainText('Crispy tofu rice');
  await capture(page, 'right-recipe');
  await select(page, 'plan', 'review');
  await select(page, 'serving-2', 'review');
  const [empty, selected] = await anchors();
  expect(empty.visible).toBe(false);
  expect(selected).toMatchObject({ ...right, servings: 2 });
});

test('voice starts with a choice and permission denial allows retry or controls', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.microphoneRequests = 0;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        window.microphoneRequests++;
        throw new DOMException('Permission denied', 'NotAllowedError');
      },
    });
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error('Audio unavailable'));
  });
  await page.goto('/');
  await screen(page, 'health');
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'ready');
  await expect(panel(page)).toContainText('Allow microphone input');
  expect(await page.evaluate(() => window.microphoneRequests)).toBe(0);
  await select(page, 'voice', 'health');
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'permission', {
    timeout: 30_000,
  });
  await expect(panel(page)).toContainText('Allow microphone access in browser settings');
  await expect(page.locator('#actions [data-action="voice"]')).toHaveText('Retry microphone');
  await page.locator('#actions [data-action="voice"]').press('Enter');
  await expect.poll(() => page.evaluate(() => window.microphoneRequests)).toBe(2);
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'permission');
  await select(page, 'stop-voice', 'health');
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'idle');
  expect(await state(page)).toBeNull();
  await select(page, 'skip-health', 'scan');
});

test('voice unavailable leaves the profile opt-in and skip controls intact', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined }),
  );
  await page.goto('/');
  await screen(page, 'health');
  await select(page, 'voice', 'health');
  await expect(page.locator('a-scene')).toHaveAttribute('data-voice', 'unsupported');
  await expect(panel(page)).toContainText('Use the controls');
  expect(await state(page)).toBeNull();
  await expect(page.locator(control('connect-health'))).toHaveCount(1);
  await select(page, 'skip-health', 'scan');
  expect((await state(page)).healthConnected).toBe(false);
});

test('log the saved meal in one action, undo, then adjust only what changed', async ({ page }) => {
  // Several reloads and real ray hits on a software-rendered kitchen.
  test.setTimeout(240_000);
  await start(page);
  await capture(page, 'scan');
  await select(page, 'scan', 'ingredients');
  await expect(panel(page)).toContainText(/feta\s*\?/i);
  await capture(page, 'ingredients');
  await select(page, 'dishes', 'dishes');
  await expect(panel(page)).toContainText(/feta rice bowl/i);
  await expect(panel(page)).toContainText(/crispy feta rice/i);
  await expect(page.locator(control('open-tofu-bowl'))).toHaveCount(0);
  await select(page, 'edit-ingredients', 'ingredients');
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-tofu', 'ingredients');
  await expect(panel(page)).toContainText(/tofu/i);
  await select(page, 'dishes', 'dishes');
  await expect(panel(page)).toContainText(/tofu rice bowl/i);
  await expect(panel(page)).toContainText(/crispy tofu rice/i);
  await expect(panel(page)).not.toContainText(/feta/i);
  await expect(page.locator(control('open-feta-bowl'))).toHaveCount(0);
  await nutritionDetails(page, '+510 kcal');
  await select(page, 'open-tofu-bowl', 'recipe');
  await capture(page, 'recipe');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('844 mg');
  await capture(page, 'recipe-micros');
  await select(page, 'back', 'recipe');
  await select(page, 'back', 'dishes');
  await select(page, 'open-tofu-bowl', 'recipe');
  await select(page, 'plan', 'review');
  await nutritionDetails(page, '510');
  await select(page, 'swap', 'review');
  await select(page, 'serving-1.5', 'review');
  await nutritionDetails(page, '786');
  await capture(page, 'review');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('129 mg');
  await select(page, 'back', 'review');
  const save = await point(page, 'save');
  expect((await state(page)).meals).toEqual([]);
  await page.mouse.click(save.x, save.y);
  await screen(page, 'today');
  const saved = await state(page);
  expect(saved.meals).toHaveLength(1);
  expect(saved.meals[0]).toMatchObject({
    status: 'planned',
    recipeId: 'tofu-bowl',
    green: 'broccoli',
    servings: 1.5,
    nutrients: { kcal: 786 },
  });
  await nutritionDetails(page, /1[,\s]?460/);
  await capture(page, 'planned');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('2,020 mg');
  await select(page, 'back', 'today');

  await reloadManual(page);
  await screen(page, 'scan');
  await capture(page, 'resume');
  await select(page, 'log', 'today', { double: true });
  await expect(panel(page)).toContainText('Logged as eaten');
  await expect(page.locator(control('confirm'))).toHaveCount(0);
  await expect(page.locator(control('log'))).toHaveCount(0);
  const direct = await state(page);
  expect(direct.meals).toEqual([
    { ...saved.meals[0], status: 'eaten', eatenDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
  ]);
  await capture(page, 'quick-log');
  await reloadManual(page);
  await screen(page, 'scan');
  await expect(page.locator(control('log'))).toHaveCount(0);
  await select(page, 'today', 'today');
  expect(await state(page)).toEqual(direct);
  await nutritionDetails(page, '2,246 kcal');
  await select(page, 'undo-log', 'today', { double: true });
  await expect(page.locator(control('log'))).toHaveCount(1);
  expect(await state(page)).toEqual(saved);

  await select(page, 'kitchen', 'scan');
  await select(page, 'adjust-log', 'eating', { double: true });
  await nutritionDetails(page, '786');
  expect(await state(page)).toEqual(saved);
  await select(page, 'back', 'scan');
  await select(page, 'today', 'today');
  await select(page, 'adjust-log', 'eating', { double: true });
  await nutritionDetails(page, '786');
  await select(page, 'serving-2', 'eating');
  await select(page, 'back', 'today');
  expect(await state(page)).toEqual(saved);
  await select(page, 'adjust-log', 'eating');
  await select(page, 'swap', 'eating');
  await select(page, 'serving-0.5', 'eating');
  await nutritionDetails(page, '255');
  await capture(page, 'eating');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('422 mg');
  await select(page, 'back', 'eating');
  const confirm = await point(page, 'confirm');
  expect(await state(page)).toEqual(saved);
  await page.mouse.dblclick(confirm.x, confirm.y);
  await screen(page, 'today');
  const logged = await state(page);
  expect(logged.meals).toHaveLength(1);
  expect(logged.meals[0]).toMatchObject({
    id: saved.meals[0].id,
    status: 'eaten',
    green: 'spinach',
    servings: 0.5,
    nutrients: { kcal: 255, protein: 16, carbs: 27.5, fat: 9, iron: 1.5, calcium: 100 },
  });
  await nutritionDetails(page, /1[,\s]?715/);
  await capture(page, 'logged');
  await reloadManual(page);
  await screen(page, 'scan');
  await select(page, 'today', 'today');
  await expect(page.locator(control('log'))).toHaveCount(0);
  await nutritionDetails(page, /1[,\s]?715/);
  await select(page, 'micros', 'micros');
  for (const amount of ['11.5 mg', '710 mg', '290 mg', '2,442 mg', '60 mg', '9 mg', '958 mg']) {
    await expect(panel(page)).toContainText(amount);
  }
  await capture(page, 'micros');
  await select(page, 'back', 'today');
  expect(await state(page)).toEqual(logged);
  await select(page, 'undo-log', 'today');
  await expect(page.locator(control('log'))).toHaveCount(1);
  await capture(page, 'undo');
  expect(await state(page)).toEqual(saved);
  await nutritionDetails(page, /1[,\s]?460/);
  await expect(page.locator(control('undo-log'))).toHaveCount(0);
  await expect(page.locator(control('log'))).toHaveCount(1);
});

test('pick food on the shelf and return from Today with the same scan and updated dishes', async ({
  page,
}) => {
  await start(page);
  await select(page, 'scan', 'ingredients', { shelf: true });
  for (const [slot, food] of [
    [2, 'spinach'],
    [1, 'rice'],
    [3, 'broccoli'],
  ]) {
    await select(page, 'edit-' + slot, 'correct', { shelf: true });
    await expect(page.locator(control('choose-' + food))).toHaveCount(1);
    await select(page, 'cancel', 'ingredients');
  }
  await select(page, 'edit-0', 'correct', { shelf: true });
  await expect(page.locator('.interactive[data-shelf]')).toHaveCount(0);
  await capture(page, 'correct');
  await select(page, 'choose-tofu', 'ingredients');
  await select(page, 'today', 'today');
  await select(page, 'kitchen', 'ingredients');
  await expect(panel(page)).toContainText(/tofu/i);
  await expect(panel(page)).not.toContainText(/feta/i);
  await select(page, 'dishes', 'dishes');
  const topDish = page.locator('#panel .interactive[data-action^="open-"]').first();
  await expect(topDish).toHaveAttribute('data-action', 'open-tofu-bowl');
  await select(page, 'today', 'today');
  await select(page, 'health', 'health');
  await connectProfile(page, 'health');
  await select(page, 'back', 'today');
  await select(page, 'kitchen', 'dishes');
  await expect(topDish).toHaveAttribute('data-action', 'open-tofu-rice');
  await expect(page.locator(control('open-feta-bowl'))).toHaveCount(0);
});

test('cancel correction, recover from no matches and discard a recipe draft', async ({ page }) => {
  await start(page);
  await select(page, 'scan', 'ingredients');
  await select(page, 'edit-0', 'correct');
  await select(page, 'cancel', 'ingredients');
  await expect(panel(page)).toContainText(/feta\s*\?/i);
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-tofu', 'ingredients');
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-none', 'ingredients');
  await expect(panel(page)).toContainText(/tofu removed/i);
  await expect(panel(page)).not.toContainText(/feta removed/i);
  await select(page, 'dishes', 'dishes');
  await expect(page.locator('a-scene .interactive[data-action^="open-"]')).toHaveCount(0);
  await select(page, 'edit-ingredients', 'ingredients');
  await expect(panel(page)).toContainText(/tofu/i);
  await expect(panel(page)).not.toContainText(/feta removed/i);
  for (const food of [/rice/i, /spinach/i, /broccoli/i]) {
    await expect(panel(page)).toContainText(food);
  }
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-feta', 'ingredients');
  await select(page, 'dishes', 'dishes');
  await select(page, 'open-feta-bowl', 'recipe');
  await select(page, 'plan', 'review');
  await select(page, 'serving-2', 'review');
  await select(page, 'back', 'recipe');
  await select(page, 'plan', 'review');
  await nutritionDetails(page, '480');
  expect((await state(page)).meals).toEqual([]);
});

test('cancel profile import and only reset saved data after confirmation', async ({ page }) => {
  await openManual(page);
  await screen(page, 'health');
  await page.locator('#actions [data-action="connect-health"]').press('Enter');
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', 'sync');
  expect(await state(page)).toBeNull();
  await page.locator('#actions [data-action="cancel-sync"]').press('Enter');
  await screen(page, 'health');
  expect(await state(page)).toBeNull();
  await select(page, 'skip-health', 'scan');
  await select(page, 'today', 'today');
  await expect(page.locator(control('edit-goal'))).toHaveCount(0);
  await select(page, 'demo-options', 'demo-options');
  await select(page, 'reset', 'reset');
  await select(page, 'cancel', 'demo-options');
  await select(page, 'back', 'today');
  expect(await state(page)).toMatchObject({ goal: 'balanced', healthConnected: false, meals: [] });
  await select(page, 'demo-options', 'demo-options');
  await select(page, 'reset', 'reset');
  await select(page, 'confirm-reset', 'health');
  await reloadManual(page);
  await screen(page, 'health');
  expect(await state(page)).toBeNull();
  await capture(page, 'setup');
});

test('reopen a plan, edit it in place and log the saved quantities unchanged', async ({ page }) => {
  await start(page);
  await select(page, 'scan', 'ingredients');
  await select(page, 'dishes', 'dishes');
  await select(page, 'open-feta-rice', 'recipe');
  await select(page, 'plan', 'review');
  await select(page, 'save', 'today');
  const [before] = (await state(page)).meals;
  await select(page, 'adjust-log', 'eating');
  await select(page, 'swap', 'eating');
  await select(page, 'serving-0.5', 'eating');
  await select(page, 'demo-options', 'demo-options');
  await expect(panel(page)).toContainText(/discard.*unsaved edits/i);
  await select(page, 'back', 'eating');
  expect((await state(page)).meals).toEqual([before]);
  await select(page, 'save-changes', 'today');
  const revised = await state(page);
  expect(revised.meals).toMatchObject([
    { id: before.id, status: 'planned', green: 'broccoli', servings: 0.5 },
  ]);
  await nutritionDetails(page, '1,460 kcal');
  await select(page, 'log', 'today', { double: true });
  await expect(panel(page)).toContainText('Logged as eaten');
  await expect(page.locator(control('adjust-log'))).toHaveCount(0);
  await expect(page.locator(control('confirm'))).toHaveCount(0);
  const first = await state(page);
  expect(first.meals).toEqual([
    { ...revised.meals[0], status: 'eaten', eatenDate: expect.any(String) },
  ]);
  await select(page, 'undo-log', 'today');
  await expect(page.locator(control('log'))).toHaveCount(1);
  expect(await state(page)).toEqual(revised);
  await select(page, 'log', 'today');
  await expect(panel(page)).toContainText('Logged as eaten');
  expect(await state(page)).toEqual(first);
});

test('return to kitchen preserves a plan and restart reconnects or skips', async ({ page }) => {
  await start(page);
  await select(page, 'scan', 'ingredients');
  await select(page, 'dishes', 'dishes');
  await select(page, 'open-feta-bowl', 'recipe');
  await select(page, 'plan', 'review');
  await select(page, 'save', 'today');
  const saved = await state(page);
  await select(page, 'adjust-log', 'eating');
  await select(page, 'serving-2', 'eating');
  await select(page, 'demo-options', 'demo-options');
  await capture(page, 'demo-options');
  await select(page, 'return-kitchen', 'scan');
  await expect(page.locator(control('scan'))).toHaveCount(1);
  expect(await state(page)).toEqual(saved);
  await select(page, 'today', 'today');
  await select(page, 'demo-options', 'demo-options');
  await select(page, 'reset', 'reset');
  await capture(page, 'restart-confirm');
  await expect(panel(page)).toContainText(/profile, plan and logs/i);
  await select(page, 'confirm-reset', 'health');
  expect(await state(page)).toBeNull();
  await select(page, 'skip-health', 'scan');
  expect((await state(page)).meals).toEqual([]);
});

test('one fullscreen control, no hidden hit targets and all controls fit after resize', async ({
  page,
  baseURL,
}) => {
  const external = [];
  page.on('request', (req) => {
    if (
      new URL(req.url()).origin !== new URL(baseURL).origin &&
      !['data:', 'blob:'].includes(new URL(req.url()).protocol)
    )
      external.push(req.url());
  });
  await openManual(page);
  await screen(page, 'health');
  await expect(page.locator('.a-enter-vr-button')).toHaveCount(0);
  await expect(page.locator('#expand')).toBeVisible();
  await expect(page.locator('#vr')).toBeHidden();
  await expect(page.locator(control('save'))).toHaveCount(0);
  await point(page, 'connect-health');
  expect(await state(page)).toBeNull();
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      () =>
        Math.abs(document.querySelector('a-scene').camera.aspect - innerWidth / innerHeight) <
        0.001,
    );
    const visible = await page.evaluate(() => {
      const camera = document.querySelector('a-scene').camera;
      const T = AFRAME.THREE;
      const caster = new T.Raycaster();
      const room = document.querySelector('#room').object3D;
      return [...document.querySelectorAll('.interactive')].every((el) => {
        const mesh = el.getObject3D('mesh');
        return [-0.49, 0, 0.49].every((x) =>
          [-0.49, 0, 0.49].every((y) => {
            const world = mesh.localToWorld(new T.Vector3(x, y, 0));
            const point = world.clone().project(camera);
            caster.setFromCamera(point, camera);
            const nearest = caster.intersectObject(room, true)[0];
            return (
              Math.abs(point.x) < 1 &&
              Math.abs(point.y) < 1 &&
              (!nearest || nearest.distance > world.distanceTo(caster.ray.origin))
            );
          }),
        );
      });
    });
    expect(visible, 'Controls should be visible at ' + width + '×' + height).toBe(true);
  }
  await select(page, 'skip-health', 'scan');
  expect((await state(page)).goal).toBe('balanced');
  await expect(page.locator('.interactive[data-shelf]')).toHaveCount(0);
  await select(page, 'scan', 'ingredients');
  await expect(page.locator('.interactive[data-shelf]')).toHaveCount(0);
  await expect(page.locator(control('edit-0'))).toHaveCount(1);
  await select(page, 'dishes', 'dishes');
  await expect(panel(page)).toContainText('+14 g');
  await expect(panel(page)).not.toContainText('+2.75 mg');
  await expect(panel(page)).not.toContainText(/Eaten today|\+ This serving/i);
  await select(page, 'micros', 'dishes');
  await expect(panel(page)).toContainText('+2.75 mg');
  await expect(panel(page)).toContainText('+656 mg');
  await select(page, 'details', 'dishes');
  await expect(panel(page)).toContainText('+485 kcal');
  await expect(panel(page)).not.toContainText('Potassium');
  expect(external).toEqual([]);
});

test('one optional profile import personalizes the kitchen and preserves meals across disconnects', async ({
  page,
}) => {
  await openManual(page);
  await screen(page, 'health');
  await expect(panel(page)).toContainText(/sample|demo|simulated/i);
  expect(
    await page
      .locator('#actions button')
      .evaluateAll((buttons) => buttons.map((button) => button.dataset.action)),
  ).toEqual(['connect-health', 'skip-health', 'voice']);
  await capture(page, 'health');
  expect(await state(page)).toBeNull();
  await connectProfile(page, 'scan');
  expect((await state(page)).meals).toEqual([]);
  for (const summary of [/Maya/i, /35[\s-]*min/i, /24\s*(?:g|grams)\b/i]) {
    await expect(panel(page)).toContainText(summary);
  }
  await capture(page, 'connected');
  await reloadManual(page);
  await screen(page, 'scan');
  await nutritionDetails(page, '600 kcal');
  await select(page, 'today', 'today');
  await select(page, 'health', 'health');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('3,600 mg');
  await capture(page, 'health-micros');
  await select(page, 'back', 'health');
  await select(page, 'back', 'today');
  await select(page, 'kitchen', 'scan');
  await select(page, 'scan', 'ingredients');
  await select(page, 'edit-0', 'correct');
  await select(page, 'choose-tofu', 'ingredients');
  await select(page, 'dishes', 'dishes');
  await expect(page.locator('a-scene .interactive[data-action^="open-"]').first()).toHaveAttribute(
    'data-action',
    'open-tofu-rice',
  );
  await select(page, 'open-tofu-rice', 'recipe');
  await select(page, 'plan', 'review');
  await select(page, 'save', 'today');
  const saved = (await state(page)).meals;
  await select(page, 'health', 'health');
  await select(page, 'disconnect-health', 'today');
  expect(await state(page)).toMatchObject({
    goal: 'balanced',
    healthConnected: false,
    meals: saved,
  });
  await nutritionDetails(page, '640 kcal');
  await select(page, 'health', 'health');
  await connectProfile(page, 'health');
  await select(page, 'back', 'today');
  expect(await state(page)).toMatchObject({ healthConnected: true, meals: saved });
  await select(page, 'demo-options', 'demo-options');
  await select(page, 'reset', 'reset');
  await select(page, 'confirm-reset', 'health');
  expect(await state(page)).toBeNull();
});

test('keyboard focus follows the task and comes back from detail views', async ({ page }) => {
  await openManual(page);
  await screen(page, 'health');
  const key = (action) => page.locator('#actions [data-action="' + action + '"]');
  await expect(key('continue')).toHaveCount(0);
  await page.locator('#expand').focus();
  await page.keyboard.press('Tab');
  await expect(key('connect-health')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(key('skip-health')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(key('voice')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(key('skip-health')).toBeFocused();
  await page.keyboard.press('Space');
  await screen(page, 'scan');
  await expect(key('scan')).toBeFocused();
  await page.keyboard.press('Enter');
  await screen(page, 'ingredients');
  await expect(key('edit-0')).toBeFocused();
  await page.keyboard.press('Enter');
  await screen(page, 'correct');
  await expect(key('choose-tofu')).toBeFocused();
  await page.keyboard.press('Enter');
  await screen(page, 'ingredients');
  await expect(key('edit-0')).toBeFocused();
  await expect(page.locator('#status')).toContainText('Updated to tofu');
  await expect(page.locator('[role="status"]:visible')).toHaveCount(1);
  await key('dishes').press('Enter');
  await screen(page, 'dishes');
  await key('micros').press('Space');
  await expect(key('micros')).toBeFocused();
  await expect(key('micros')).toHaveAttribute('aria-pressed', 'true');
  await expect(panel(page)).toContainText('Potassium +844 mg');
  await key('open-tofu-rice').press('Enter');
  await screen(page, 'recipe');
  await expect(key('plan')).toBeFocused();
});

test('returning users retain old meals and see the expanded micros', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    const day = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
    const meals = [
      {
        id: 'prev',
        recipeId: 'tofu-bowl',
        servings: 0.5,
        green: 'spinach',
        status: 'eaten',
        plannedDate: day,
        eatenDate: day,
        nutrients: { kcal: 255, protein: 16, carbs: 27.5, fat: 9, iron: 1.5, calcium: null },
      },
    ];
    localStorage.setItem('kwye.v1', JSON.stringify({ goal: 'strength', meals }));
  });
  await openManual(page);
  await screen(page, 'scan');
  await select(page, 'today', 'today');
  await select(page, 'micros', 'micros');
  await expect(panel(page)).toContainText('2,442 mg');
  await expect(panel(page)).toContainText('Partial');
  await select(page, 'back', 'today');
  await select(page, 'health', 'health');
  await connectProfile(page, 'health');
  await select(page, 'back', 'today');
  expect((await state(page)).meals).toMatchObject([
    {
      id: 'prev',
      nutrients: { calcium: null, iron: 1.5, magnesium: 80, potassium: 422, vitaminC: 14, zinc: 2 },
    },
  ]);
});
