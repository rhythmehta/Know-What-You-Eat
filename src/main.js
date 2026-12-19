import 'aframe';
import { IMPORT_STEP_MS } from './health.js';
import { buildKitchen } from './kitchen.js';
import { mountShelf } from './shelf.js';
import { mountSpace } from './spatial.js';
import { promptFor, interpret } from './dialogue.js';
import { createSpeech } from './speech.js';
import { spokenDetail } from './nutrition-display.js';
import { drawPanel } from './views.js';
import { W, H, PAD } from './painter.js';
import { createSession, servingsText } from './session.js';
import { localDay } from './model.js';

const T = AFRAME.THREE;
const scene = document.querySelector('a-scene');
// A-Frame 1.8 installs its default controls as the scene is connected, even
// when disabling the built-in fullscreen button in the original markup.
scene.setAttribute('xr-mode-ui', { enabled: false });
scene.setAttribute('device-orientation-permission-ui', { enabled: false });
scene.setAttribute('keyboard-shortcuts', { enterVR: false });

// A hollow outline stays legible over light food and dark controls without
// hiding the point of aim. Only a genuine ray hit gets a marker.
function makeReticle() {
  const image = document.createElement('canvas');
  image.width = image.height = 64;
  const ring = image.getContext('2d');
  ring.beginPath();
  ring.arc(32, 32, 21, 0, Math.PI * 2);
  ring.lineWidth = 19;
  ring.strokeStyle = '#13261e';
  ring.stroke();
  ring.lineWidth = 9;
  ring.strokeStyle = '#ffffff';
  ring.stroke();
  const mesh = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(image),
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.visible = false;
  mesh.renderOrder = 8;
  mesh.scale.setScalar(0.026);
  scene.object3D.add(mesh);
  return mesh;
}

// Model-free laser-controls follow the pose of the grip. Use the aim pose
// supplied by WebXR instead of hard-coding an offset for each controller.
AFRAME.registerComponent('pointing-pose', {
  after: ['tracked-controls', 'raycaster'],
  init() {
    this.reticle = makeReticle();
    this.lastAim = new T.Vector3();
    this.lastOrigin = new T.Vector3();
    this.movedAt = 0;
  },
  tock(time) {
    const { cursor, raycaster } = this.el.components;
    // A parked controller can draw a beam across both the food and the
    // speaker. Keep pointing available, but rest the beam during voice turns.
    const beam = this.el.getObject3D('line');
    if (beam && raycaster) {
      const { direction, origin } = raycaster.raycaster.ray;
      if (
        this.lastAim.dot(direction) < 0.9997 ||
        this.lastOrigin.distanceToSquared(origin) > 0.0004
      ) {
        this.lastAim.copy(direction);
        this.lastOrigin.copy(origin);
        this.movedAt = time;
      }
      beam.visible = !voice.active || time - this.movedAt < 1200;
    }
    const target = cursor?.intersectedEl;
    const hit =
      scene.is('vr-mode') &&
      target?.classList.contains('interactive') &&
      target.isConnected &&
      raycaster.getIntersection(target);
    this.reticle.visible = !!hit;
    if (hit) this.reticle.position.copy(hit.point);
  },
  tick() {
    const tracking = this.el.components['tracked-controls'];
    const source = tracking?.controller;
    const frame = this.el.sceneEl.frame;
    if (!source?.targetRaySpace || !frame || !tracking.system.referenceSpace) return;
    const pose = frame.getPose(source.targetRaySpace, tracking.system.referenceSpace);
    if (!pose) return;
    this.el.object3D.position.copy(pose.transform.position);
    this.el.object3D.quaternion.copy(pose.transform.orientation);
  },
});
scene
  .querySelectorAll('[laser-controls]')
  .forEach((hand) => hand.setAttribute('pointing-pose', ''));
const panel = document.querySelector('#panel');
const a11y = document.querySelector('#accessible');
const actions = document.querySelector('#actions');
const status = document.querySelector('#status');
const description = document.querySelector('#description');
const loading = document.querySelector('#loading');
const { ui, dispatch, rollover } = createSession();
const meter = 1.55 / W;
let ctx, texture;
let syncShelf, renderSpace, shelfActive, anchorHeight;
const voice = {
  active: false,
  captions: true,
  phase: 'idle',
  step: 'start',
  detail: 'none',
  error: '',
  message: '',
};
let resumeStep = 'start';
let missedAnswers = 0;
function dismissDetail() {
  voice.detail = 'none';
  if (voice.step.startsWith('compare-')) voice.step = 'start';
}
function askAgain(prefix = '') {
  if (ui.screen === 'sync') return;
  const { question, hint, optional, clip } = promptFor(ui, voice.step, voice.detail);
  const reply = prefix || spokenDetail(ui, voice.detail, hint);
  const leadClip = {
    'Captions on.': 'captions-on',
    'Captions off.': 'captions-off',
    'I didn’t catch that.': 'retry',
  }[prefix];
  speech.ask([reply, question].filter(Boolean).join(' '), { optional, clip, leadClip });
}
const speech = createSpeech({
  onChange(next) {
    Object.assign(voice, next);
    if (!next.active) {
      voice.error = '';
      if (voice.step === 'later') voice.step = 'start';
      dismissDetail();
    }
    if (ctx) updatePanel();
  },
  onAnswer(answer) {
    const result = interpret(ui, voice.step, answer);
    if (result?.stop) return speech.stop();
    if (result?.captions !== undefined) {
      missedAnswers = 0;
      voice.captions = result.captions;
      voice.error = '';
      return askAgain(voice.captions ? 'Captions on.' : 'Captions off.');
    }
    const close =
      /^(?:go )?back[.!?]?$/i.test(answer.trim()) &&
      (voice.detail !== 'none' || voice.step.startsWith('compare-'));
    if (close || result?.detail || result?.actions?.[0] === 'micros') {
      missedAnswers = 0;
      // Requests change the view, never the portion or the question in progress.
      dismissDetail();
      voice.error = '';
      if (!close) voice.detail = result.detail ?? 'micros';
      updatePanel();
      return askAgain();
    }
    if (!result || result.repeat) {
      if (!result && ++missedAnswers >= 2) {
        speech.stop();
        voice.phase = 'paused';
        voice.message = 'Use the controls or choose Retry voice.';
        updatePanel();
        return;
      }
      voice.error = result ? '' : 'Not recognized · Try again';
      askAgain(result ? '' : 'I didn’t catch that.');
      return;
    }
    missedAnswers = 0;
    applyActions(result.actions || [], result.step);
  },
});
voice.supported = speech.supported;
// The first button press lets the browser play the prompt and request the mic.
if (voice.supported) voice.phase = 'ready';
// Sample once, in the floor reference space. The surface then stays in
// the kitchen even when the wearer turns, leans in or changes posture.
AFRAME.registerComponent('fit-at-entry', {
  tick(time) {
    renderSpace?.tick(time);
    if (anchorHeight !== undefined || !scene.is('vr-mode') || !scene.frame) return;
    const space = scene.renderer.xr.getReferenceSpace();
    const eyes = space && scene.frame.getViewerPose(space)?.transform.position.y;
    if (!Number.isFinite(eyes) || eyes < 0.6) return;
    anchorHeight = T.MathUtils.clamp(eyes - 0.06, 1.05, 1.8);
    panel.object3D.position.y = anchorHeight;
    if (ctx) updatePanel();
  },
});
panel.setAttribute('fit-at-entry', '');
const screenMesh = new T.Mesh(
  new T.PlaneGeometry((W + PAD * 2) * meter, (H + PAD * 2) * meter),
  new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }),
);
screenMesh.renderOrder = 5;

// Desktop gets a 2x backing store matched to the actual projected size.
// In VR the viewing angle changes, so keep mipmaps for off-axis reading.
function fitTexture(immersive, pixels) {
  const scale = immersive ? 2 : Math.min(2, pixels * 2);
  const width = Math.round((W + 2 * PAD) * scale),
    height = Math.round((H + 2 * PAD) * scale);
  if (texture?.image.width === width && texture.generateMipmaps === immersive) return;
  const surface = document.createElement('canvas');
  surface.width = width;
  surface.height = height;
  ctx = surface.getContext('2d');
  ctx.scale(width / (W + 2 * PAD), height / (H + 2 * PAD));
  ctx.translate(PAD, PAD);
  texture?.dispose();
  texture = new T.CanvasTexture(surface);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = immersive;
  texture.minFilter = immersive ? T.LinearMipmapNearestFilter : T.LinearFilter;
  screenMesh.material.map = texture;
  screenMesh.material.needsUpdate = true;
}

let focus = null;
let repaint = 0;
function paint(redraw = false) {
  const immersive = scene.is('vr-mode');
  Object.assign(voice, promptFor(ui, voice.step, voice.detail));
  voice.showCaptions = voice.active && (voice.captions || speech.needsCaptions);
  const view = renderSpace(
    ui,
    focus,
    voice,
    panel.object3D.position.y,
    innerWidth / innerHeight,
    immersive,
    redraw,
  );
  // Keep the room aligned with the worktop in the desktop view. The immersive
  // view always uses the runtime's unmodified world axes and eye height.
  const room = document.querySelector('#room').object3D;
  const dy = 1.6 - (!immersive && innerWidth < innerHeight ? 0.17 : 0);
  room.rotation.x = view.incline;
  room.position.y = 1.6 - Math.cos(view.incline) * dy;
  room.position.z = -Math.sin(view.incline) * dy;
  syncShelf(ui, focus, shelfActive, voice.active || ['ready', 'permission'].includes(voice.phase));
  screenMesh.visible = !view.spatial;
  if (view.spatial) return view;
  const detail = drawPanel(ctx, ui, focus, shelfActive, immersive, voice);
  texture.needsUpdate = true;
  detail.targets.push(...view.targets);
  detail.copy.push(...view.copy);
  return detail;
}
function hover(action) {
  if (focus === action) return;
  focus = action;
  if (!repaint)
    repaint = (scene.xrSession || window).requestAnimationFrame(() => {
      repaint = 0;
      paint();
    });
}

// Keep one shared unit plane for the Stage 2 raycasters. Visibility of the
// artwork and membership of the hit list always change together.
const plane = new T.PlaneGeometry(1, 1);
const volume = new T.CylinderGeometry(0.5, 0.5, 1, 24);
const material = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function placeTarget(el, { label, x, y, w, h, pose }) {
  el.setAttribute('aria-label', label);
  const mesh = el.getObject3D('mesh');
  mesh.geometry = pose?.depth ? volume : plane;
  mesh.rotation.x = pose?.pitch || 0;
  if (pose) {
    const origin = panel.object3D.position;
    const scale = panel.object3D.scale.x;
    el.setAttribute('position', {
      x: (pose.x - origin.x) / scale,
      y: (pose.y + 0.05) / scale,
      z: (pose.z - origin.z) / scale,
    });
    mesh.scale.set(pose.w / scale, pose.h / scale, (pose.depth || 1) / scale);

    return;
  }
  el.setAttribute('position', {
    x: (x + w / 2 - W / 2) * meter,
    y: (H / 2 - y - h / 2) * meter,
    z: 0.002,
  });
  el.getObject3D('mesh').scale.set(w * meter, h * meter, 1);
}
function targetEntity(target) {
  const { action } = target;
  const el = document.createElement('a-entity');
  el.className = 'interactive';
  el.dataset.action = action;
  el.setObject3D('mesh', new T.Mesh(plane, material));
  placeTarget(el, target);
  el.addEventListener('mouseenter', () => hover(action));
  el.addEventListener('mouseleave', () => {
    if (focus === action) hover(null);
  });
  el.addEventListener('click', (event) => {
    event.stopPropagation();
    if (el.isConnected) choose(action, event);
  });
  return el;
}

// Return focus to the control that opened a detail view. On a new screen,
// start with the decision, ahead of settings or other navigation.
const lastControl = new Map();
function updatePanel(restore = false, preferred = null) {
  const { targets, copy, heading, spatial } = paint(true);
  scene.dataset.layout = spatial ? 'spatial' : 'detail';
  scene.dataset.voice = voice.phase;
  scene.dataset.captions = String(voice.showCaptions);
  document.querySelector('#tools').classList.toggle('guided', voice.active);
  scene.dataset.question = voice.question;
  scene.dataset.step = voice.step;
  scene.dataset.detail = voice.detail;
  description.textContent = copy.join(' · ');
  const adjusting = ['review', 'eating'].includes(ui.screen);
  const detail = adjusting ? servingsText(ui.draft.servings) + ' with ' + ui.draft.green : ui.note;
  const message =
    voice.active && ui.screen !== 'sync'
      ? [voice.phase, voice.phase === 'loading' ? voice.message : voice.question, voice.error]
          .filter(Boolean)
          .join('. ')
      : [heading, ui.warning, detail, voice.message].filter(Boolean).join('. ');
  if (status.textContent !== message) status.textContent = message;
  const old = new Map([...panel.children].map((el) => [el.dataset.action, el]));
  const keys = new Map([...actions.children].map((el) => [el.dataset.action, el]));
  for (const target of targets) {
    const { action, label, selected } = target;
    const existing = old.get(action);
    if (!existing) panel.append(targetEntity(target));
    else {
      old.delete(action);
      placeTarget(existing, target);
    }
    let button = keys.get(action);
    if (!button) {
      button = document.createElement('button');
      button.dataset.action = action;
      button.addEventListener('focus', () => hover(action));
      button.addEventListener('blur', () => hover(null));
      button.addEventListener('click', () => choose(action));
      if (action === 'stop-voice') actions.append(button);
      else actions.insertBefore(button, actions.querySelector('[data-action="voice"]'));
    }
    keys.delete(action);
    if (button.textContent !== label) button.textContent = label;
    if (action === 'details' || (ui.screen === 'dishes' && action === 'micros'))
      button.setAttribute(
        'aria-pressed',
        String(voice.detail === (action === 'details' ? 'nutrition' : 'micros')),
      );
    else if (selected || /^(serving|choose)-/.test(action))
      button.setAttribute('aria-pressed', String(selected));
  }
  for (const el of [...old.values(), ...keys.values()]) el.remove();
  for (const el of [scene, ...scene.querySelectorAll('[raycaster]')])
    el.components.raycaster?.refreshObjects();
  scene.dataset.screen = ui.screen;
  scene.dataset.syncStage = ui.syncStage ?? '';
  if (restore) {
    const get = (name) => actions.querySelector('[data-action="' + name + '"]');
    const initial = {
      health: ui.data.healthConnected ? 'back' : 'connect-health',
      sync: 'cancel-sync',
      scan: get('log') ? 'log' : 'scan',
      ingredients: 'edit-0',
      dishes: targets.find((t) => t.action.startsWith('open-'))?.action ?? 'edit-ingredients',
      recipe: 'plan',
      review: 'serving-' + ui.draft?.servings,
      eating: 'serving-' + ui.draft?.servings,
      today: get('log') ? 'log' : 'details',
      reset: 'cancel',
    };
    (get(preferred) || get(initial[ui.screen]) || actions.firstElementChild)?.focus({
      preventScroll: true,
    });
  }
}
actions.addEventListener('keydown', (event) => {
  if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
});

let transition;
function choose(action, event) {
  const input = event?.detail;
  const hand = input?.cursorEl;
  const point = input?.intersection?.point;
  // A second click/trigger can otherwise hit a new confirmation underneath
  // the old button. Keep other edits responsive and never commit on hover.
  if (input?.mouseEvent?.detail > 1) return;
  if (
    hand &&
    (hand !== scene || input.touchEvent) &&
    transition?.hand === hand &&
    performance.now() - transition.time < 360 &&
    (!point || !transition.point || point.distanceTo(transition.point) < 0.1)
  )
    return;
  if (action === 'stop-voice') {
    const fromKeys = !event && a11y.contains(document.activeElement);
    speech.stop();
    if (fromKeys) updatePanel(true);
    return;
  }
  if (action === 'voice') {
    voice.error = '';
    missedAnswers = 0;
    if (voice.active) speech.stop();
    else {
      dismissDetail();
      const { question, optional, clip } = promptFor(ui, voice.step);
      speech.start(question, { optional, clip });
    }
    return;
  }
  const fromKeys = !event && a11y.contains(document.activeElement);
  if (action === 'details' || (ui.screen === 'dishes' && action === 'micros')) {
    const detail = action === 'details' ? 'nutrition' : 'micros';
    voice.detail = voice.detail === detail ? 'none' : detail;
    updatePanel(fromKeys, action);
    return;
  }
  let step;
  if (action.startsWith('serving-'))
    step = ui.screen === 'review' && ui.draft.greens.length > 1 ? 'green' : 'confirm';
  else if (action === 'swap') step = 'confirm';
  applyActions([action], step, fromKeys, hand, point);
}
// Only an explicit connection starts this short local simulation. Rendering,
// controller focus and resizing never advance it. Canceling invalidates an
// already queued callback, even when a new connection starts immediately.
let syncTimer;
function scheduleImport() {
  const timer = window.setTimeout(() => {
    if (timer !== syncTimer || ui.screen !== 'sync') return;
    applyActions(['sync-next'], 'start', actions.contains(document.activeElement));
  }, IMPORT_STEP_MS);
  syncTimer = timer;
}
function applyActions(sequence, nextStep, fromKeys = false, hand, point) {
  const before = ui.screen;
  const action = sequence[0] || '';
  if (action === 'micros') resumeStep = voice.step;
  if (before === 'micros' && action === 'back') nextStep = resumeStep;
  voice.error = '';
  missedAnswers = 0;
  voice.detail = 'none';
  lastControl.set(before, action);
  for (const command of sequence) dispatch(command);
  if (ui.screen === 'reset' && voice.active) speech.stop();
  if (before === 'sync') {
    window.clearTimeout(syncTimer);
    syncTimer = undefined;
  }
  // Logging and undo can replace the active controls without leaving Today.
  const changed =
    before !== ui.screen || sequence.length > 1 || action === 'log' || action === 'undo-log';
  voice.step = nextStep ?? 'start';
  if (!voice.active) voice.message = '';
  if (changed) {
    transition = { hand, point: point?.clone(), time: performance.now() };
    focus = null;
    // Keep the stop control reachable by keyboard across spoken turns.
    if (!voice.active) {
      panel.replaceChildren();
      actions.replaceChildren();
    }
  }
  const returning =
    ['back', 'cancel', 'cancel-sync', 'kitchen', 'edit-ingredients'].includes(action) ||
    action.startsWith('choose-');
  if (ui.screen === 'sync') {
    if (changed && voice.active) speech.hold();
    else updatePanel(fromKeys && changed);
    scheduleImport();
    return;
  }
  updatePanel(fromKeys, !changed ? action : returning ? lastControl.get(ui.screen) : null);
  if (voice.active) askAgain();
}

function layout() {
  const immersive = scene.is('vr-mode');
  const ratio = innerWidth / innerHeight;
  shelfActive = immersive || ratio >= 1.45;
  if (!immersive) anchorHeight = undefined;
  const scale = immersive ? 1 : Math.min(1, ratio * 1.034);
  const portrait = !immersive && ratio < 1;
  const x = immersive ? 0.32 : Math.min(0.32, Math.max(0, ratio * 0.82 - 0.78));
  const y = portrait ? 1.6 - Math.max(0.045, 0.6 - 0.77 * ratio) : 1.55;
  // Keep the fridge in shot above the controls on narrow browser windows.
  const shift = immersive ? 0 : portrait ? 0.4 : Math.max(0, (1.59 - ratio) * 0.65);
  const room = document.querySelector('#room').object3D;
  room.rotation.y = portrait ? -0.345 : 0;
  room.position.set(shift, portrait ? 0.17 : 0, 0);
  panel.object3D.scale.setScalar(scale);
  panel.object3D.position.set(x, anchorHeight ?? y, -1.68);
  const atPanel =
    (innerHeight * devicePixelRatio) /
    (2 * 1.68 * Math.tan(T.MathUtils.degToRad(scene.camera.fov / 2)));
  fitTexture(immersive, meter * scale * atPanel);
  updatePanel();
  document.querySelector('#tools').hidden = immersive;
}

// The built-in mouse cursor debounces canvas bounds for 500 ms. A fast
// selection after resizing or leaving fullscreen needs the new bounds now.
function syncPointerBounds() {
  scene.components.cursor.canvasBounds = scene.canvas.getBoundingClientRect();
}

async function tools() {
  const expand = document.querySelector('#expand');
  const vr = document.querySelector('#vr');
  const notice = document.querySelector('#notice');
  function warn(message) {
    notice.textContent = message;
    notice.hidden = false;
    setTimeout(() => {
      notice.hidden = true;
    }, 6000);
  }
  expand.hidden = !document.fullscreenEnabled;
  expand.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      warn('Fullscreen is unavailable in this window.');
    }
  };
  vr.onclick = async () => {
    try {
      await scene.enterVR();
    } catch {
      warn('VR could not start. Check headset access and try again.');
    }
  };
  async function available() {
    try {
      vr.hidden = !(await navigator.xr?.isSessionSupported('immersive-vr'));
    } catch {
      vr.hidden = true;
    }
    document.querySelector('#mode-label').textContent = vr.hidden ? 'Desktop mode' : 'Browser mode';
  }
  navigator.xr?.addEventListener('devicechange', available);
  await available();
}

async function start() {
  if (!scene.hasLoaded)
    await new Promise((resolve) => scene.addEventListener('loaded', resolve, { once: true }));
  scene.setAttribute('xr-mode-ui', 'enabled', false);
  const room = document.querySelector('#room');
  buildKitchen(T, room.object3D);
  syncShelf = mountShelf(T, room, choose, hover);
  renderSpace = mountSpace(T, scene);
  panel.setObject3D('mesh', screenMesh);
  window.addEventListener('resize', layout);
  scene.addEventListener('enter-vr', layout);
  scene.addEventListener('exit-vr', layout);
  scene.addEventListener('rendererresize', syncPointerBounds);
  layout();
  syncPointerBounds();
  await Promise.all(
    [500, 650, 760].map((w) => document.fonts.load(w + ' 30px "DM Sans Variable"')),
  );
  updatePanel();
  // Mouse motion and click can arrive within one frame. Refresh the intersection
  // before the cursor handles that press, just as A-Frame already does for touch.
  scene.canvas.addEventListener(
    'mousedown',
    (event) => {
      syncPointerBounds();
      scene.components.cursor.onMouseMove(event);
      scene.components.raycaster.checkIntersections();
    },
    true,
  );
  requestAnimationFrame(() => {
    loading.hidden = true;
  });
  tools();
  let day = localDay();
  function checkDate() {
    const next = localDay();
    if (next !== day) {
      day = next;
      rollover();
      updatePanel();
      if (voice.active) askAgain();
    }
  }
  document.addEventListener('visibilitychange', checkDate);
  setInterval(checkDate, 30000);
}
start().catch((error) => {
  console.error(error);
  loading.textContent = 'The kitchen could not open. Enable WebGL and reload the page.';
});
