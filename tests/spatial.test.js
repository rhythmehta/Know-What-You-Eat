import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { mountSpace } from '../src/spatial.js';
import { promptFor } from '../src/dialogue.js';
import { createSession } from '../src/session.js';
import { nutritionFrame } from '../src/nutrition-display.js';

// Use the actual scene graph, including both dishes. Only the Canvas artwork
// is stubbed here. Chromium exercises the textures and the orb shader.
function mockCanvas() {
  const gradient = () => ({ addColorStop() {} });
  const canvas = { width: 300, height: 150 };
  const ctx = new Proxy(
    {
      canvas,
      measureText: (s) => ({ width: s.length * 10 }),
      createLinearGradient: gradient,
      createRadialGradient: gradient,
    },
    { get: (t, k) => t[k] ?? (() => {}) },
  );
  canvas.getContext = () => ctx;
  return canvas;
}

function kitchen(t, reducedMotion = false) {
  const mocks = {
    document: { createElement: mockCanvas },
    window: { matchMedia: () => ({ matches: reducedMotion }) },
    Path2D: class {},
    localStorage: { getItem: () => null, setItem() {} },
  };
  for (const [key, value] of Object.entries(mocks)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => (old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]));
  }
  const world = new T.Scene();
  const render = mountSpace(T, { object3D: world });
  return { world, render };
}

test('the phone shows each import stage, with a cancel action and no listening cue', (t) => {
  const { world, render } = kitchen(t, true);
  const { ui, dispatch } = createSession();
  function view(active = false) {
    const voice = {
      active,
      step: 'start',
      detail: 'none',
      phase: active ? 'syncing' : 'idle',
      ...promptFor(ui),
    };
    return render(ui, null, voice, 1.2, 1, true);
  }
  const phone = world.getObjectByName('health-phone');
  const orb = world.getObjectByName('voice-orb');
  const bike = world.getObjectByName('activity-bike');
  assert.deepEqual(
    view().targets.map((t) => t.action),
    ['connect-health', 'skip-health', 'voice'],
  );
  assert.ok(phone.visible && bike.visible && orb.visible);
  dispatch('connect-health');
  for (const [index, label] of ['goal', 'activity', 'targets'].entries()) {
    const { targets, copy } = view();
    assert.deepEqual(
      targets.map((t) => t.action),
      ['cancel-sync'],
    );
    assert.equal(orb.visible, false);
    assert.ok(copy.includes('Step ' + (index + 1) + ' of 3'));
    assert.ok(copy.some((s) => s.includes(label)));
    const rings = [];
    phone.traverseVisible((o) => {
      if (o.geometry?.type === 'RingGeometry') rings.push(o.geometry);
    });
    const progress = rings.find((g) => Number.isFinite(g.drawRange.count));
    assert.equal(progress.drawRange.count / progress.index.count, (index + 1) / 3);
    const held = view(true);
    assert.deepEqual(
      held.targets.map((t) => t.action),
      ['cancel-sync', 'voice'],
    );
    assert.equal(held.targets.at(-1).label, 'Stop voice');
    assert.equal(orb.userData.phase, 'syncing');
    assert.ok(!held.copy.includes('Listening'));
    dispatch('sync-next');
  }
  assert.match(view().copy.join(' '), /Maya.*35 min.*24 g/);
  assert.ok(!phone.visible && bike.visible && orb.visible);
});

test('one-step logging keeps either dish in place and leaves undo away from the last press', (t) => {
  const { world, render } = kitchen(t);
  for (const [index, side] of ['left', 'right'].entries()) {
    const { ui, dispatch } = createSession();
    ['skip-health', 'scan', 'edit-0', 'choose-tofu', 'dishes'].forEach(dispatch);
    ['open-' + ui.options[index].id, 'plan', 'swap', 'serving-1.5', 'save'].forEach(dispatch);
    if (index) dispatch('kitchen');
    function view(active = false) {
      const voice = {
        active,
        step: 'start',
        detail: 'none',
        phase: active ? 'listening' : 'idle',
        ...promptFor(ui),
      };
      const result = render(ui, null, voice, 1.2, 1, true);
      world.updateMatrixWorld(true);
      return result;
    }
    const before = view();
    const log = before.targets.find((t) => t.action === 'log').pose;
    const stand = world.getObjectByName(side + '-setting');
    const pose = stand.matrixWorld.clone();
    const meal = { ...stand.userData };
    assert.ok(stand.visible);
    assert.match(before.copy.join(' '), /Planned.*1½ servings.*Broccoli/);
    dispatch('log');
    const after = view();
    const undo = after.targets.find((t) => t.action === 'undo-log').pose;
    assert.ok(Math.abs(log.y / log.z - undo.y / undo.z) > (log.h / -log.z + undo.h / -undo.z) / 2);
    assert.match(after.copy.join(' '), /Logged.*1½ servings.*Broccoli/);
    assert.ok(stand.visible && stand.matrixWorld.equals(pose));
    assert.deepEqual(stand.userData, meal);
    assert.deepEqual(
      view(true).targets.map((t) => t.action),
      ['voice'],
    );
    dispatch('undo-log');
    assert.match(view().copy.join(' '), /Planned.*1½ servings.*Broccoli/);
    assert.ok(stand.visible && stand.matrixWorld.equals(pose));
  }
});

test('returning to both plates after logging or undoing uses today’s current intake', (t) => {
  const { world, render } = kitchen(t);
  const { ui, dispatch } = createSession();
  const scan = ['scan', 'edit-0', 'choose-tofu', 'dishes'];
  const voice = { active: false, step: 'start', detail: 'none', phase: 'idle' };
  function show(...commands) {
    commands.forEach(dispatch);
    return render(ui, null, voice, 1.55, 879 / 655, false);
  }
  const choice = show('skip-health', ...scan);
  assert.ok(choice.copy.includes('Protein +32 g · 84 g eaten · 116 g after · 120 g daily target'));
  const bowl = world.getObjectByName('left-setting').getObjectByName('plated-dish');
  const height = bowl.position.y;
  show('open-tofu-bowl');
  assert.ok(bowl.position.y < height);
  show('plan', 'save', 'kitchen');
  const planned = show(...scan);
  assert.equal(bowl.position.y, height);
  assert.deepEqual(planned.copy, choice.copy);
  const logged = show('today', 'log', 'kitchen');
  assert.ok(logged.copy.includes('Protein +32 g · 116 g eaten · 148 g after · 120 g daily target'));
  assert.ok(logged.copy.includes('Protein +21 g · 116 g eaten · 137 g after · 120 g daily target'));
  assert.ok(
    logged.copy.includes('Calcium +155 mg · 810 mg eaten · 965 mg after · 1,000 mg daily target'),
  );
  const undone = show('today', 'undo-log', 'kitchen');
  assert.deepEqual(undone.copy, choice.copy);
  assert.equal(ui.data.meals.length, 1);
  assert.equal(ui.data.meals[0].status, 'planned');
});

test('switching nutrients repaints split tracks in place on the same ceramic rim', (t) => {
  const { world, render } = kitchen(t);
  const { ui, dispatch } = createSession();
  ['skip-health', 'scan', 'edit-0', 'choose-tofu', 'dishes'].forEach(dispatch);
  const { id, green } = ui.options[0];
  const left = world.getObjectByName('left-setting');
  const dish = left.getObjectByName('plated-dish');
  const rimTexture = () => left.getObjectByName('glazed-rim').material.map;
  const texture = rimTexture();
  const ctx = texture.image.getContext('2d');
  // Record only the rim texture, so bars painted on separate panels cannot pass.
  const tracks = [];
  ctx.roundRect = (x, y, width) => tracks.push({ x, y, width, fills: [] });
  ctx.fillRect = (x, y, width) => {
    tracks.at(-1)?.fills.push({ x, width, alpha: ctx.globalAlpha, color: ctx.fillStyle });
  };
  const voice = { active: true, phase: 'listening', step: 'start' };
  let pose;
  const positions = new Map();
  for (const [detail, count] of [
    ['none', 5],
    ['micros', 6],
    ['iron', 1],
    ['none', 5],
  ]) {
    tracks.length = 0;
    const turn = { ...voice, detail, ...promptFor(ui, voice.step, detail) };
    render(ui, null, turn, 1.2, 1, true);
    world.updateMatrixWorld(true);
    pose ??= dish.matrixWorld.clone();
    assert.ok(dish.matrixWorld.equals(pose));
    assert.equal(rimTexture(), texture);
    assert.equal(tracks.length, count, detail);
    const { rows, highlights } = nutritionFrame(ui, detail, { recipeId: id, green, servings: 1 });
    [...rows, ...highlights].forEach(({ preview, color, key }, i) => {
      const { x, y, width, fills } = tracks[i];
      if (count > 1 && (key === 'iron' || key === 'calcium')) {
        if (!positions.has(key)) positions.set(key, [x, y, width]);
        assert.deepEqual([x, y, width], positions.get(key), key + ' should stay in place');
      }
      const [eaten, added] = fills;
      assert.equal(eaten.color, color, key);
      assert.equal(added.color, color, key);
      assert.ok(eaten.alpha > 0 && eaten.alpha < added.alpha, key);
      assert.equal(eaten.x, x);
      assert.equal(added.x, x + eaten.width);
      assert.ok(Math.abs(eaten.width / width - preview.before / preview.scale) < 1e-6, key);
      assert.ok(Math.abs(added.width / width - preview.added / preview.scale) < 1e-6, key);
    });
    const version = texture.version;
    render(ui, 'open-' + id, turn, 1.2, 1, true);
    assert.equal(texture.version, version, 'hover should not repaint the glaze');
  }
});

test('the orb matches its target and both front rims stay visible from the entry poses', (t) => {
  const { world, render } = kitchen(t);
  const ray = new T.Raycaster();
  for (const profile of ['skip-health', 'connect-health']) {
    const { ui, dispatch } = createSession();
    dispatch(profile);
    if (profile === 'connect-health') ['sync-next', 'sync-next', 'sync-next'].forEach(dispatch);
    assert.equal(ui.screen, 'scan');
    ['scan', 'edit-0', 'choose-tofu', 'dishes'].forEach(dispatch);
    assert.equal(ui.options[0].id, profile === 'connect-health' ? 'tofu-rice' : 'tofu-bowl');

    for (const [ratio, eyeHeight, immersive] of [
      [16 / 9, 1.6, false],
      [4 / 3, 1.6, false],
      [390 / 844, 1.6, false],
      [1, 1.26, true],
      [1, 1.75, true],
    ]) {
      const cam = new T.PerspectiveCamera(immersive ? 88 : 54, ratio, 0.05, 30);
      const panelHeight = immersive ? eyeHeight - 0.06 : 1.55;
      for (const [step, detail] of [
        ['start', 'none'],
        ['compare-protein', 'none'],
        ['start', 'nutrition'],
        ['start', 'micros'],
      ]) {
        const voice = {
          active: true,
          step,
          detail,
          phase: 'listening',
          ...promptFor(ui, step, detail),
        };
        const view = render(ui, null, voice, panelHeight, ratio, immersive);
        world.updateMatrixWorld(true);
        assert.deepEqual(
          view.targets.map((t) => t.action),
          [...ui.options.map((r) => 'open-' + r.id), 'voice'],
        );
        const orb = world.getObjectByName('voice-orb').getWorldPosition(new T.Vector3());
        const { x, y, z } = view.targets.at(-1).pose;
        assert.ok(orb.distanceTo(new T.Vector3(x, y + panelHeight + 0.05, z)) < 1e-6);
        const meshes = [];
        world.traverseVisible((o) => {
          if (o.isMesh && !o.material.transparent) meshes.push(o);
        });
        for (const offset of immersive ? [-0.033, 0.033] : [0]) {
          cam.position.set(offset, eyeHeight, 0);
          cam.updateMatrixWorld();
          // Check both the split bars and the lower micronutrient line.
          for (const [radius, height] of [
            [0.302, 0.0515],
            [0.335, 0.027],
          ]) {
            let last = -1;
            for (const [i, side] of ['left', 'right'].entries()) {
              const group = world.getObjectByName(side + '-setting');
              assert.equal(group.userData.recipeId, ui.options[i].id);
              const band = group.getObjectByName('glazed-rim');
              // A hidden fill would hit the food or vessel before the glaze.
              for (const angle of [-0.98, -0.52, 0, 0.52, 0.98]) {
                const point = band.localToWorld(
                  new T.Vector3(radius * Math.sin(angle), height, radius * Math.cos(angle)),
                );
                const screen = point.clone().project(cam);
                assert.ok(
                  screen.x > last && screen.x < 1 && Math.abs(screen.y) < 1,
                  JSON.stringify({ ratio, side, angle, screen, last }),
                );
                last = screen.x;
                ray.set(cam.position, point.sub(cam.position).normalize());
                const first = ray.intersectObjects(meshes, false)[0]?.object;
                assert.ok(
                  first === band,
                  JSON.stringify({
                    profile,
                    ratio,
                    eyeHeight,
                    step,
                    detail,
                    offset,
                    side,
                    angle,
                    hit: first?.name,
                    geometry: first?.geometry.type,
                  }),
                );
              }
            }
          }
        }
      }
    }
  }
});
