// One drawing surface sits just in front of the upper two shelves. Coordinates
// are millimetres on that surface, shared by the artwork and the hit planes.
// The four regions follow the scan's slot order even when a food is removed.
const size = 1024;
const scan = { x: 130, y: 58, w: 781, h: 895, action: 'scan' };
const items = [
  [128, 574, 361, 367], // white block
  [522, 107, 386, 411], // rice
  [128, 81, 361, 437], // spinach
  [522, 574, 386, 367], // broccoli
].map(([x, y, w, h], i) => ({ x, y, w, h, action: 'edit-' + i }));

const dark = '#112c24';
const white = '#fafff7';
const green = '#c0f581';
const amber = '#ffd182';
const icons = {
  scan: 'M-23 -7v-9q0-7 7-7h9m14 0h9q7 0 7 7v9m0 14v9q0 7-7 7h-9m-14 0h-9q-7 0-7-7v-9M-24 0H24',
  edit: 'M-16 7 7-16q4-4 8 0l2 2q4 4 0 8L-6 17l-13 3ZM3-12l10 10',
  add: 'M-18 0H18M0-18V18',
  question: 'M-13-11C-12-29 17-28 15-10 14 0 0-1 0 10M0 23v.5',
};

function bracket(ctx, rect, highlighted) {
  const { x, y, w, h } = rect;
  const length = rect === scan ? 88 : 56;
  const r = rect === scan ? 42 : 36;
  ctx.save();
  if (highlighted) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.strokeStyle = '#143626a6';
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = green;
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.save();
      ctx.translate(sx === 1 ? x : x + w, sy === 1 ? y : y + h);
      ctx.scale(sx, sy);
      ctx.moveTo(length, 0);
      ctx.lineTo(r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.lineTo(0, length);
      ctx.restore();
    }
  }
  ctx.strokeStyle = '#0a2e20b8';
  ctx.lineWidth = highlighted ? 19 : 16;
  ctx.stroke();
  ctx.shadowBlur = 22;
  ctx.shadowColor = green;
  ctx.strokeStyle = highlighted ? green : white;
  ctx.lineWidth = highlighted ? 12 : 9;
  ctx.stroke();
  ctx.restore();
}

function marker(ctx, rect, symbol, highlighted) {
  const scanning = rect === scan;
  const color = symbol === 'question' ? amber : highlighted ? green : dark;
  ctx.save();
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h);
  ctx.beginPath();
  if (scanning) ctx.roundRect(-160, -56, 320, 112, 56);
  else ctx.arc(0, 0, highlighted ? 54 : 48, 0, Math.PI * 2);
  ctx.shadowColor = '#071d17a6';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = color;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 5;
  ctx.strokeStyle = color === dark ? (scanning ? green : white) : dark;
  ctx.stroke();
  if (scanning) {
    ctx.font = '720 58px "DM Sans Variable", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = highlighted ? dark : white;
    ctx.fillText('Scan', -46, 3);
    ctx.translate(-96, 0);
  }
  ctx.lineWidth = symbol === 'question' ? 11 : 8;
  ctx.stroke(new Path2D(icons[symbol]));
  ctx.restore();
}

export function mountShelf(THREE, roomEl, choose, setFocus) {
  // Match the static fridge transform in kitchen.js, including the slight yaw.
  // Keep the entire fixture under #room for layout changes and head movement.
  const fridge = document.createElement('a-entity');
  fridge.setAttribute('position', { x: -1.388, y: 0, z: -2.734 });
  fridge.setAttribute('rotation', { x: 0, y: THREE.MathUtils.radToDeg(0.345), z: 0 });
  roomEl.append(fridge);
  const surface = document.createElement('canvas');
  surface.width = surface.height = size;
  const ctx = surface.getContext('2d');
  ctx.lineCap = ctx.lineJoin = 'round';
  const map = new THREE.CanvasTexture(surface);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const plane = new THREE.PlaneGeometry(1, 1);
  const overlay = new THREE.Mesh(
    plane,
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  overlay.position.set(0.059, 1.941, 0.51);
  overlay.scale.set(size / 1000, size / 1000, 1);
  overlay.renderOrder = 3;
  overlay.visible = false;
  fridge.object3D.add(overlay);

  // The mesh only exists for picking. Hidden actions explicitly leave the
  // raycaster's selector as Three.js still intersects an invisible mesh.
  const pick = new THREE.MeshBasicMaterial({ visible: false });
  let hovered = null;
  const hits = [scan, ...items].map((rect) => {
    const { action, x, y, w, h } = rect;
    const el = document.createElement('a-entity');
    el.dataset.shelf = action;
    const mesh = new THREE.Mesh(plane, pick);
    const extra = rect === scan ? 60 : 54;
    mesh.scale.set(w / 1000, (h + extra) / 1000, 1);
    el.setObject3D('mesh', mesh);
    el.setAttribute('position', {
      x: overlay.position.x + (x + w / 2 - size / 2) / 1000,
      y: overlay.position.y - (y + (h + extra) / 2 - size / 2) / 1000,
      z: overlay.position.z + 0.002,
    });
    el.addEventListener('mouseenter', () => {
      if (!el.classList.contains('interactive')) return;
      hovered = action;
      setFocus(action);
    });
    el.addEventListener('mouseleave', () => {
      if (hovered !== action) return;
      hovered = null;
      setFocus(null);
    });
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      if (el.classList.contains('interactive')) choose(action, event);
    });
    fridge.append(el);
    return el;
  });

  let mode = '';
  let listening = false;
  let previous;
  return function sync(ui, focus, active = true, voice = false) {
    const next = active && ['scan', 'ingredients', 'correct'].includes(ui.screen) ? ui.screen : '';
    if (mode !== next || listening !== voice) {
      mode = next;
      listening = voice;
      previous = undefined;
      overlay.visible = !!mode;
      const clearFocus = !active && hovered && hovered === focus;
      hovered = null;
      for (const el of hits) {
        const enabled =
          !voice && (el.dataset.shelf === 'scan' ? mode === 'scan' : mode === 'ingredients');
        el.classList.toggle('interactive', enabled);
      }
      const scene = roomEl.sceneEl;
      for (const el of [scene, ...scene.querySelectorAll('[raycaster]')])
        el.components.raycaster?.refreshObjects();
      if (clearFocus) setFocus(null);
    }
    if (!mode) return;
    // Hovering unrelated panel controls shouldn't upload a texture to the GPU.
    const key =
      mode === 'scan'
        ? 'scan-' + (focus === 'scan')
        : mode === 'correct'
          ? 'correct-' + ui.editing
          : [mode, items.findIndex((rect) => rect.action === focus), ui.checked, ...ui.foods].join(
              '|',
            );
    if (key === previous) return;
    previous = key;
    ctx.clearRect(0, 0, size, size);
    if (mode === 'scan') {
      bracket(ctx, scan, focus === 'scan');
      if (!voice) marker(ctx, scan, 'scan', focus === 'scan');
    } else {
      items.forEach((rect, i) => {
        if (mode === 'correct' && ui.editing !== i) return;
        if (voice) {
          if (mode === 'correct' || (i === 0 && !ui.checked)) bracket(ctx, rect, true);
          if (mode !== 'correct' && i === 0 && !ui.checked) marker(ctx, rect, 'question', false);
          return;
        }
        const highlight = mode === 'correct' || focus === rect.action;
        if (highlight) bracket(ctx, rect, true);
        if (mode === 'correct') return;
        const symbol = !ui.foods[i] ? 'add' : i === 0 && !ui.checked ? 'question' : 'edit';
        marker(ctx, rect, symbol, highlight);
      });
    }
    map.needsUpdate = true;
  };
}
