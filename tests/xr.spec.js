import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Only the WebXR runtime is emulated. The production app must pick up the
// tracked pose, raycast against the correct mesh and process trigger edges.
async function select(page, side, action) {
  const selector =
    action === 'scan' || action === 'edit-0'
      ? '#room .interactive[data-shelf="' + action + '"]'
      : '#panel .interactive[data-action="' + action + '"]';
  const target = page.locator(selector);
  await expect(target).toHaveCount(1);
  await target.evaluate((el, side) => {
    const T = AFRAME.THREE;
    const hand = window.quest.controllers[side];
    const origin = new T.Vector3(side === 'right' ? 0.26 : -0.26, 0.96, -0.31);
    const dir = el.object3D.getWorldPosition(new T.Vector3()).sub(origin).normalize();
    const aim = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, -1), dir);
    hand.position.copy(origin);
    hand.quaternion.copy(aim);
  }, side);
  await page.waitForFunction(
    ({ side, selector }) => {
      const { cursor, 'pointing-pose': aim } = document.getElementById(side + '-hand').components;
      const hit = cursor?.intersectedEl;
      // Make each press deliberate even when successive actions occupy the
      // same spot. The app rejects repeated trigger edges during transitions.
      const released = window.quest.controllers[side].lastReleaseAt;
      return (
        hit &&
        hit === document.querySelector(selector) &&
        aim.reticle.visible &&
        (released === undefined || performance.now() - released >= 400)
      );
    },
    { side, selector },
    { timeout: 10000 },
  );
  await page.evaluate(
    (side) =>
      new Promise((resolve) => {
        const hand = document.getElementById(side + '-hand');
        const controller = window.quest.controllers[side];
        hand.addEventListener('triggerdown', () => controller.updateButtonValue('trigger', 0), {
          once: true,
        });
        hand.addEventListener(
          'triggerup',
          () => {
            controller.lastReleaseAt = performance.now();
            resolve();
          },
          { once: true },
        );
        controller.updateButtonValue('trigger', 1);
      }),
    side,
  );
}

// Keep both eyes active, but render fewer pixels on software WebGL.
test.use({ viewport: { width: 800, height: 450 } });
test('Quest 3 emulation · log a saved meal with one trigger press', async ({ page }) => {
  test.setTimeout(210000);
  const runtime = readFileSync(
    new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url),
    'utf8',
  );
  await page.addInitScript({
    content:
      runtime +
      `
    window.quest = new IWER.XRDevice(IWER.metaQuest3, {stereoEnabled:true});
    window.quest.position.set(0, 1.26, 0);
    window.quest.installRuntime({forceInstall:true});
  `,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/');
  await expect(page.locator('#loading')).toBeHidden();
  await page.locator('#vr').click();
  await page.waitForFunction(
    () => {
      const scene = document.querySelector('a-scene');
      return (
        scene.is('vr-mode') &&
        scene.renderer.xr.isPresenting &&
        scene.renderer.xr.getCamera().cameras.length === 2
      );
    },
    null,
    { timeout: 10000 },
  );

  const panelHeight = () => page.locator('#panel').evaluate((el) => el.object3D.position.y);
  await expect.poll(panelHeight).toBeCloseTo(1.2, 2);
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('kwye.v1')));
  const panel = page.locator('#accessible');
  const press = (side, action) =>
    test.step(side + ' · ' + action, () => select(page, side, action), { timeout: 15000 });
  const scene = page.locator('a-scene');
  await expect(scene).toHaveAttribute('data-screen', 'health');
  await expect(page.locator('#panel .interactive[data-action^="goal-"]')).toHaveCount(0);
  expect(await state()).toBeNull();
  await expect(scene).toHaveAttribute('data-voice', 'ready');
  await press('left', 'stop-voice');
  await press('right', 'connect-health');
  await expect(scene).toHaveAttribute('data-screen', 'scan', { timeout: 12_000 });
  expect(await state()).toMatchObject({ goal: 'strength', healthConnected: true, meals: [] });
  await expect(panel).toContainText('Maya');
  await expect(panel).toContainText(/24\s*(?:g|grams)\b/i);

  await press('left', 'scan');
  await press('right', 'edit-0');
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', 'correct');
  await expect(page.locator('#room .interactive[data-shelf]')).toHaveCount(0);

  // Observe the new head pose on an actual XR frame before checking that
  // the panel stays anchored at the seated entry height.
  const headHeight = await page.evaluate(() => {
    window.quest.position.set(0, 1.58, 0);
    const xr = document.querySelector('a-scene').renderer.xr;
    return new Promise((resolve) =>
      xr.getSession().requestAnimationFrame((time, frame) => {
        resolve(frame.getViewerPose(xr.getReferenceSpace()).transform.position.y);
      }),
    );
  });
  expect(headHeight).toBeCloseTo(1.58, 2);
  expect(await panelHeight()).toBeCloseTo(1.2, 2);
  await press('right', 'choose-tofu');
  await press('right', 'dishes');
  await expect(panel).toContainText('Protein +32 g');
  await expect(panel).toContainText('510 kcal per serving');
  await page.screenshot({ path: 'test-results/dishes-stereo.png' });
  await press('left', 'micros');
  await expect(scene).toHaveAttribute('data-screen', 'dishes');
  await expect(scene).toHaveAttribute('data-detail', 'micros');
  await expect(panel).toContainText('Calcium +155 mg');
  await expect(panel).toContainText('Potassium +844 mg');
  await expect(panel).toContainText('Potassium +754 mg');
  await expect(panel).not.toContainText(/Protein \+|Eaten today|\+ This serving/i);
  const keys = await scene.evaluate(({ object3D }) =>
    ['left-setting', 'right-setting'].map(
      (side) => object3D.getObjectByName(side).getObjectByName('plate-rings').userData.keys,
    ),
  );
  const micros = ['iron', 'calcium', 'magnesium', 'potassium', 'vitaminC', 'zinc'];
  expect(keys).toEqual([micros, micros]);
  await page.screenshot({ path: 'test-results/micros-stereo.png' });
  expect((await state()).meals).toEqual([]);
  // Select directly while comparing micros. No dismissal or new choice is required.
  await press('right', 'open-tofu-bowl');
  await expect(scene).toHaveAttribute('data-screen', 'recipe');
  await expect(scene).toHaveAttribute('data-detail', 'none');
  for (const action of ['plan', 'swap']) {
    await press('right', action);
  }
  const previewVisible = () =>
    page
      .locator('a-scene')
      .evaluate((el) => el.object3D.getObjectByName('serving-preview').visible);
  expect(await previewVisible()).toBe(true);
  await press('right', 'micros');
  expect(await previewVisible()).toBe(false);
  for (const nutrient of ['Vitamin C', 'Magnesium', 'Potassium']) {
    await expect(panel).toContainText(nutrient);
  }
  await press('right', 'back');
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', 'review');
  await press('right', 'save');
  const [plan] = (await state()).meals;
  expect(plan).toMatchObject({
    status: 'planned',
    recipeId: 'tofu-bowl',
    green: 'broccoli',
    servings: 1,
  });
  await press('left', 'log');
  await expect(scene).toHaveAttribute('data-screen', 'today');
  await expect(panel).toContainText('Logged as eaten');
  await expect(page.locator('#panel .interactive[data-action="undo-log"]')).toHaveCount(1);
  await expect(page.locator('#panel .interactive[data-action="confirm"]')).toHaveCount(0);
  expect((await state()).meals).toEqual([
    { ...plan, status: 'eaten', eatenDate: expect.any(String) },
  ]);
  await press('left', 'details');
  await expect(panel).toContainText('1,984 kcal');
  await expect(panel).toContainText('118 g');
  await press('left', 'details');
  await press('left', 'micros');
  await expect(panel).toContainText('2,724 mg');
  await expect(panel).toContainText('Vitamin C');
  await expect(panel).toContainText('Zinc');
  await press('left', 'back');
  await expect(page.locator('a-scene')).toHaveAttribute('data-screen', 'today');
  expect(await panelHeight()).toBeCloseTo(1.2, 2);
  await page.evaluate(() => document.querySelector('a-scene').exitVR());
  await expect(page.locator('#vr')).toBeVisible();
  await expect.poll(panelHeight).toBeCloseTo(1.55, 2);
  expect(errors).toEqual([]);
});
