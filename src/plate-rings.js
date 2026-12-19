import { drawProgress } from './nutrition-display.js';

// The serving plate is a lathed ceramic object. The inlay follows its bevel,
// including at oblique viewing angles. Only the near part encodes amounts so
// neither the bowl nor the skillet can hide the filled end behind the food.
const top = 0.088;
const width = 324;
const standardFace = 82;
const previewFace = 150;
const end = 1.2;
const gold = '#ffdb95';

function porcelain(T, profile) {
  const shape = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    96,
  );
  const colors = profile.map(([, , color]) => new T.Color(color));
  const attr = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
  for (let i = 0; i < attr.count; i++) {
    const c = colors[i % profile.length];
    attr.setXYZ(i, c.r, c.g, c.b);
  }
  shape.setAttribute('color', attr);
  return new T.Mesh(shape, new T.MeshLambertMaterial({ vertexColors: true }));
}

// A single inlay moves with the serving. Use the same positions and units on
// both plates, including when a spoken request isolates just one nutrient.
function previewGlaze(ctx, text, title, rows, micros, calories) {
  text(title, 162, 18, 22, '#fffdf0', 254);
  if (rows.length === 1) {
    const row = rows[0];
    text(row.label + '  ' + row.delta, 162, 55, 25, row.color, 266);
    drawProgress(ctx, row, 31, 84, 262, 13);
    const total = row.preview.after === null ? row.projection : 'With serving  ' + row.projection;
    text(total, 162, 114, 18, '#e1efe6', 266, 620);
    return;
  }
  const overview = rows.length === 3;
  if (overview) {
    if (calories) text(calories, 162, 43, 23, '#ffdc95', 278, 780);
    rows.forEach((row, i) => {
      const center = 162 + (i - 1) * 99;
      text(row.label, center, 72, 18, '#ebf4eb', 90, 630);
      drawProgress(ctx, row, center - 43, 91, 86, 10);
      text(row.delta, center, 115, 21, row.color, 88, 760);
    });
    return;
  }
  const nutrients = rows;
  nutrients.forEach((row, i) => {
    const center = i % 2 ? 236 : 88;
    const y = 113 - 35 * Math.floor(i / 2);
    text(row.label + ' ' + row.delta, center, y, 18, row.color, 136, 680);
    drawProgress(ctx, row, center - 65, y + 18, 130, 9);
  });
}

function glaze(ctx, title, sub, rows, selected, choices, micros, calories) {
  const face = rows[0]?.preview ? previewFace : standardFace;
  ctx.setTransform(3, 0, 0, (previewFace * 3) / face, 0, 0);
  ctx.clearRect(0, 0, width, face);
  const gradient = ctx.createLinearGradient(0, 0, 0, face);
  gradient.addColorStop(0, '#2b584c');
  gradient.addColorStop(0.24, '#1b4137');
  gradient.addColorStop(0.78, '#102d29');
  gradient.addColorStop(1, '#0c201d');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, face);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (s, x, y, px, color = '#fffdf0', max = 249, weight = 710) => {
    ctx.font = weight + ' ' + px + 'px "DM Sans Variable",sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(s, x, y, max);
  };
  if (rows[0]?.preview) return previewGlaze(ctx, text, title, rows, micros, calories);
  if (!rows.length) {
    if (choices) {
      choices.forEach((s, i) => text(s, i === 0 ? 90 : 234, 42, 21, '#fffdf0', 122));
      text('·', 162, 42, 24, gold);
    } else {
      text(
        (selected ? '✓  ' : '') + title,
        162,
        sub ? 30 : 42,
        23,
        selected ? '#c6fb98' : '#fffdf0',
      );
      if (calories) text(calories, 162, 56, 21, gold, 252, 760);
      else if (sub) text(sub, 162, 56, 17, '#d7e6dc', 252, 550);
    }
    return;
  }
  const single = rows.length === 1;
  text(title, 162, calories ? 13 : 19, 23, '#fffdf0', 268);
  if (calories) text(calories, 162, 33, 17, gold, 268, 760);
  rows.forEach(({ color, label, ratio, value }, i) => {
    const span = single ? 280 : 80;
    const center = single ? 162 : 162 + (i - 1) * 102;
    const x = center - span / 2;
    const y = calories ? 51 : 41;
    const bar = (length, tone, size) => {
      ctx.beginPath();
      ctx.strokeStyle = tone;
      ctx.lineWidth = size;
      ctx.lineCap = 'round';
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y);
      ctx.stroke();
    };
    ctx.save();
    if (ratio === null) ctx.setLineDash([1, 8]);
    bar(span, '#071e1b', 13);
    bar(span, '#506b63', 9);
    ctx.setLineDash([]);
    if (ratio !== null && ratio > 0) {
      const fill = span * Math.min(1, ratio);
      ctx.shadowColor = color;
      ctx.shadowBlur = 9;
      bar(fill, color, 9);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fffcf3';
      ctx.beginPath();
      ctx.arc(x + fill, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (single) {
      const pct = ratio === null ? '' : '  ·  ' + Math.round(ratio * 100) + '% of target';
      text(label + '  ' + value + pct, center, 71, 20, color, 280);
    } else
      text(ratio === null ? value : label + ' ' + value, center, calories ? 72 : 63, 17, color, 98);
  });
}

export function createPlateRings(T) {
  const object = new T.Group();
  object.name = 'plate-rings';
  const body = porcelain(T, [
    [0, 0, '#142d27'],
    [0.298, 0, '#142d27'],
    [0.324, 0.005, '#163731'],
    [0.341, 0.009, '#386151'],
    [0.346, 0.013, '#a27137'],
    [0.346, 0.018, gold],
    [0.345, 0.019, '#123027'],
    [0.255, 0.084, '#22473b'],
    [0.255, 0.087, '#89b89e'],
    [0.254, 0.091, '#e1ba7d'],
    [0.251, 0.095, '#f0e2b9'],
    [0.246, 0.098, '#fff5db'],
    [0.244, 0.098, '#c7a86f'],
    [0.24, 0.097, '#fffae2'],
    [0.234, 0.091, '#eee0bc'],
    [0.222, top, '#fff3d4'],
    [0.17, top, '#f1deb3'],
    [0.135, top, '#b39871'],
    [0.105, top, '#8e775a'],
    [0, top, '#715336'],
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = previewFace * 3;
  const ctx = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const band = new T.LatheGeometry(
    [new T.Vector2(0.347, 0.018), new T.Vector2(0.257, 0.085)],
    96,
    -Math.PI,
    Math.PI * 2,
  );
  // Compensate for foreshortening at the place setting's designed viewing
  // angle. UVs are baked once and never move with the viewer.
  const uv = band.attributes.uv;
  const angles = Array.from({ length: uv.count }, (_, i) => (uv.getX(i) - 0.5) * Math.PI * 2);
  let heading;
  function align(yaw) {
    if (heading === yaw) return;
    heading = yaw;
    const project = (a, r) =>
      (-1.38 * Math.tan(yaw) + r * Math.sin(a + yaw)) / (1.38 - r * Math.cos(a + yaw));
    const first = project(-end, 0.3);
    const last = project(end, 0.3);
    angles.forEach((angle, i) => {
      const a = Math.max(-end, Math.min(end, angle));
      const r = uv.getY(i) === 0 ? 0.332 : 0.274;
      const u = (project(a, r) - first) / (last - first);
      uv.setX(i, angle < -end ? 0 : angle > end ? 1 : Math.max(0, Math.min(1, u)));
    });
    uv.needsUpdate = true;
  }
  const rim = new T.Mesh(band, new T.MeshBasicMaterial({ map, toneMapped: false }));
  rim.name = 'glazed-rim';
  const focus = new T.Mesh(
    new T.RingGeometry(0.35, 0.364, 96),
    new T.MeshBasicMaterial({ color: '#c7ff93', side: T.DoubleSide, toneMapped: false }),
  );
  focus.rotation.x = -Math.PI / 2;
  focus.position.y = 0.008;
  focus.visible = false;
  object.add(body, rim, focus);

  let stamp;
  function update({
    title,
    sub,
    rows = [],
    servings,
    selected,
    over,
    choices,
    micros = [],
    calories,
  }) {
    object.visible = true;
    // Keep the foot on the counter and leave room for the additions without
    // reducing the type size. The vessel sits on the new upper surface.
    object.scale.y = rows[0]?.preview ? 2.2 : 1;
    align(object.rotation.y);
    focus.visible = !!(over || selected);
    // The first paint can precede the local font. Repaint the glaze when it loads.
    const fontReady = document.fonts?.check('710 23px "DM Sans Variable"');
    const next = JSON.stringify([
      title,
      sub,
      rows,
      servings,
      selected,
      choices,
      micros,
      calories,
      fontReady,
    ]);
    if (stamp === next) return;
    object.userData = { keys: [...rows, ...micros].map((r) => r.key), servings, title };
    glaze(ctx, title, sub, rows, selected, choices, micros, calories);
    map.needsUpdate = true;
    stamp = next;
  }
  return {
    object,
    update,
    get top() {
      return top * object.scale.y;
    },
  };
}
