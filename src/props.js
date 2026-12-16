import { scenery } from './kitchen.js';
import { IMPORT_STEP_MS } from './health.js';

// Build each prop in metres, with its resting surface at local y = 0.
function bicycle(T, { add, box, group, pot, ball, shadow }) {
  const jade = '#12af99',
    cream = '#fff1c7',
    bronze = '#c27536',
    ink = '#173243';
  // A miniature market bike. All of the tubes and spokes share one batch.
  function tube(x1, y1, x2, y2, z, r, color) {
    const dx = x2 - x1,
      dy = y2 - y1;
    group((x1 + x2) / 2, (y1 + y2) / 2, z, 0, 0, -Math.atan2(dx, dy), () => {
      pot(0, 0, 0, r, r, Math.hypot(dx, dy), color, 10);
    });
  }
  for (const x of [-0.148, 0.148]) {
    shadow(x, 0.001, 0, 0.172, 0.095);
    for (const [radius, thickness, color] of [
      [0.088, 0.013, ink],
      [0.079, 0.008, cream],
      [0.071, 0.003, bronze],
    ]) {
      add(new T.TorusGeometry(radius, thickness, 8, 40), x, 0.101, 0, color);
    }
    for (let i = 0; i < 8; i++) {
      group(x, 0.101, 0, 0, 0, (Math.PI * i) / 8, () =>
        pot(0, 0, 0, 0.0013, 0.0013, 0.142, '#c7e6dc', 5),
      );
    }
    ball(x, 0.101, 0, 0.015, 0.015, 0.024, bronze);
    ball(x, 0.101, 0.023, 0.009, 0.009, 0.007, cream);
  }
  for (const z of [-0.016, 0.016]) {
    tube(-0.148, 0.101, -0.053, 0.212, z, 0.006, jade);
    tube(-0.148, 0.101, -0.012, 0.085, z, 0.006, jade);
    tube(0.148, 0.101, 0.105, 0.214, z, 0.008, jade);
  }
  tube(-0.012, 0.085, -0.067, 0.249, 0, 0.009, jade);
  tube(-0.012, 0.085, 0.104, 0.209, 0, 0.012, jade);
  tube(-0.056, 0.214, 0.1, 0.237, 0, 0.01, jade);
  tube(0.11, 0.202, 0.089, 0.268, 0, 0.012, jade);
  tube(-0.055, 0.215, -0.068, 0.252, 0, 0.006, ink);
  ball(-0.077, 0.248, 0, 0.042, 0.012, 0.026, '#944522');
  ball(-0.078, 0.254, 0, 0.042, 0.009, 0.026, bronze);
  tube(0.09, 0.263, 0.077, 0.289, 0, 0.006, ink);
  group(0.077, 0.29, 0, Math.PI / 2, 0, 0, () => {
    pot(0, 0, 0, 0.005, 0.005, 0.128, ink);
    for (const sign of [-1, 1]) pot(0, sign * 0.057, 0, 0.008, 0.008, 0.033, bronze);
  });
  // Chain guard, crank, pedals.
  tube(-0.148, 0.114, -0.012, 0.106, 0.022, 0.005, cream);
  ball(-0.012, 0.085, 0.027, 0.028, 0.028, 0.009, bronze);
  ball(-0.012, 0.085, 0.036, 0.018, 0.018, 0.005, cream);
  tube(-0.012, 0.085, 0.006, 0.054, 0.04, 0.004, ink);
  box(0.006, 0.054, 0.047, 0.03, 0.008, 0.022, ink, 0.003);
  // Woven basket of greens and a loaf.
  pot(0.165, 0.253, 0, 0.049, 0.036, 0.056, '#cf793a');
  for (let i = 0; i < 5; i++) {
    const r = 0.038 + i * 0.003;
    pot(0.165, 0.229 + i * 0.013, 0, r, r, 0.006, '#ffb747');
  }
  group(0.183, 0.302, -0.012, 0, 0, -0.32, () => {
    ball(0, 0, 0, 0.015, 0.055, 0.016, '#f5ad45');
    for (let i = 0; i < 3; i++) ball(-0.003, 0.003 + i * 0.012, 0.014, 0.01, 0.002, 0.003, cream);
  });
  for (let i = 0; i < 5; i++)
    group(0.15, 0.278, 0.004, 0.4, i * 1.25, 0.48, () => {
      ball(0, 0.016, 0, 0.017, 0.031, 0.009, i % 2 ? '#369642' : '#89c937');
    });
  ball(0.175, 0.289, 0.027, 0.017, 0.017, 0.017, '#ef4d30');
}

function salad({ group, pot, ball, shadow }) {
  shadow(0, 0.001, 0, 0.436, 0.416);
  // Mint glaze with a pale rolled lip and a thin ochre band at the foot.
  const bowl = (y, h, r1, r2, color) => pot(0, y + h / 2, 0, r2, r1, h, color, 48);
  bowl(0, 0.013, 0.087, 0.089, '#226569');
  bowl(0.013, 0.006, 0.09, 0.104, '#dfa04b');
  bowl(0.019, 0.032, 0.104, 0.161, '#268684');
  bowl(0.051, 0.037, 0.161, 0.198, '#45b3a5');
  bowl(0.088, 0.032, 0.198, 0.215, '#7dd9c7');
  bowl(0.12, 0.008, 0.215, 0.218, '#4ab6ac');
  bowl(0.128, 0.012, 0.218, 0.221, '#fff1c9');
  bowl(0.14, 0.002, 0.21, 0.21, '#377b35');
  // Broad, overlapping leaves with raised ribs. Vary their tilt around
  // the bowl, keeping the foreground low to reveal the sliced vegetables.
  for (let i = 0; i < 18; i++) {
    const a = 2.4 * i;
    const ring = i % 2 ? 0.14 : 0.075;
    const front = Math.cos(a);
    const scale = 0.9 - 0.17 * front;
    group(
      Math.sin(a) * ring,
      0.135,
      front * ring,
      0.38 + 0.29 * front,
      a,
      -0.31 + 0.3 * Math.sin(i),
      () => {
        ball(0, 0.048, 0, 0.047, 0.069, 0.018, ['#197245', '#68ae2a', '#44a13a', '#8dc832'][i % 4]);
        for (const sign of [-1, 1]) {
          ball(0.028 * sign, 0.048, 0, 0.027, 0.039, 0.015, i % 2 ? '#84c338' : '#399838');
          group(0.014 * sign, 0.04, 0.016, 0, 0, -sign * 0.82, () => {
            ball(0, 0, 0, 0.0019, 0.021, 0.0017, '#b6d960');
          });
        }
        ball(0, 0.049, 0.016, 0.0025, 0.051, 0.003, '#cae670');
      },
      scale,
    );
  }
  // Cucumber rounds on the far side.
  for (let i = 0; i < 2; i++) {
    group(-0.062 + i * 0.055, 0.224 + i * 0.002, -0.071, -0.41, 0.2, -0.42, () => {
      for (const [r, z, color] of [
        [0.055, 0, '#1c8647'],
        [0.047, 0.009, '#d7f297'],
        [0.028, 0.011, '#a6d64e'],
      ]) {
        ball(0, 0, z, r, r, 0.01, color);
      }
      for (let j = 0; j < 5; j++) {
        const a = j * 1.257;
        ball(0.018 * Math.sin(a), 0.018 * Math.cos(a), 0.021, 0.003, 0.006, 0.001, '#ebf3ba');
      }
    });
  }
  for (const [x, y, z] of [
    [-0.132, 0.198, 0.006],
    [-0.073, 0.206, 0.078],
    [0.139, 0.197, -0.039],
  ]) {
    ball(x, y, z, 0.044, 0.042, 0.044, '#e8391f');
    ball(x - 0.014, y + 0.022, z + 0.034, 0.009, 0.006, 0.004, '#ffad77');
    for (let i = 0; i < 3; i++) {
      group(x, y + 0.041, z, 0, i * 1.047, 0, () => ball(0, 0, 0, 0.004, 0.003, 0.021, '#358635'));
    }
  }
  // A fan of avocado slices faces the viewer.
  for (let i = 0; i < 3; i++) {
    group(0.018 + 0.035 * i, 0.201 - 0.011 * i, 0.066 + 0.024 * i, -0.57, -0.25, -0.53, () => {
      ball(0, 0, 0, 0.042, 0.085, 0.016, '#237044');
      ball(0, 0.002, 0.009, 0.038, 0.08, 0.013, '#87c635');
      ball(0.003, 0.007, 0.017, 0.03, 0.067, 0.008, '#d5e75f');
    });
  }
}

// The phone display is one unlit, vertex-coloured mesh. The icon is geometry
// instead of text so it remains clear from oblique viewing angles in stereo.
function display(T) {
  const vertices = [],
    colors = [],
    indices = [];
  const tint = new T.Color();
  function layer(path, z, bottom, top = bottom) {
    const outline = path.getPoints(8);
    const faces = T.ShapeUtils.triangulateShape(outline, []);
    const offset = vertices.length / 3;
    const low = Math.min(...outline.map((p) => p.y));
    const high = Math.max(...outline.map((p) => p.y));
    const from = new T.Color(bottom),
      to = new T.Color(top);
    for (const p of outline) {
      vertices.push(p.x, p.y, z);
      tint.lerpColors(from, to, (p.y - low) / (high - low));
      colors.push(tint.r, tint.g, tint.b);
    }
    for (const face of faces) indices.push(offset + face[0], offset + face[1], offset + face[2]);
  }
  function rounded(x, y, w, h, r) {
    const shape = new T.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + w - r, y);
    shape.quadraticCurveTo(x + w, y, x + w, y + r);
    shape.lineTo(x + w, y + h - r);
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    shape.lineTo(x + r, y + h);
    shape.quadraticCurveTo(x, y + h, x, y + h - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
  }
  layer(rounded(-105, -194, 210, 388, 21), 0, '#092f41', '#2f9f96');
  layer(rounded(-28, 163, 56, 15, 7), 0.4, '#102b38');
  const heart = new T.Shape();
  heart.moveTo(0, -29);
  heart.bezierCurveTo(-20, -8, -76, 27, -76, 75);
  heart.bezierCurveTo(-76, 119, -26, 138, 0, 99);
  heart.bezierCurveTo(27, 138, 76, 119, 76, 75);
  heart.bezierCurveTo(76, 29, 25, -5, 0, -29);
  layer(heart, 1, '#c52254', '#ff8073');
  const pulse = new T.Shape();
  pulse.moveTo(-92, 34);
  for (const [u, v] of [
    [-36, 34],
    [-22, 55],
    [-3, 5],
    [19, 70],
    [36, 34],
    [92, 34],
    [92, 44],
    [42, 44],
    [18, 96],
    [-3, 34],
    [-19, 77],
    [-42, 44],
    [-92, 44],
  ])
    pulse.lineTo(u, v);
  layer(pulse, 1.5, '#fffde8');
  const bars = ['#85f0c1', '#ffca78', '#ff8591', '#b9acff', '#87e7bf'];
  [38, 62, 47, 78, 56].forEach((h, i) => layer(rounded(-78 + 34 * i, -132, 20, h, 9), 1, bars[i]));
  layer(rounded(-36, -172, 72, 6, 3), 1, '#d8feef');
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
  mesh.scale.setScalar(0.001);
  return mesh;
}

function phone(T, root, { box, shadow, group }) {
  shadow(0, 0.001, 0, 0.414, 0.283);
  box(0, 0.016, 0, 0.244, 0.032, 0.163, '#536572', 0.014);
  box(0, 0.027, 0.003, 0.243, 0.012, 0.159, '#b9d1db', 0.005);
  group(0, 0.095, -0.052, -0.17, 0, 0, () => box(0, 0, 0, 0.142, 0.162, 0.026, '#607e84', 0.011));
  const tilt = -0.23;
  group(0, 0.226, 0, tilt, 0, 0, () => {
    box(0, 0, 0, 0.23, 0.412, 0.035, '#bcd1dd', 0.017);
    box(0, 0, 0.003, 0.222, 0.404, 0.034, '#163744', 0.016);
    for (const y of [0.052, 0.11]) box(-0.115, y, 0, 0.007, 0.041, 0.013, '#8797ad', 0.003);
    box(0.115, 0.065, 0, 0.007, 0.067, 0.013, '#8797ad', 0.003);
  });
  const face = display(T);
  face.position.set(0, 0.226 - Math.sin(tilt) * 0.021, 0.021 * Math.cos(tilt));
  face.rotation.x = tilt;
  root.add(face);

  // The progress follows the glass, including when viewed from the side in XR.
  const progress = new T.Group();
  progress.position.set(0, 47, 2);
  progress.rotation.y = Math.PI;
  face.add(progress);
  function ring(color, z) {
    const mesh = new T.Mesh(
      new T.RingGeometry(94, 100, 96, 1, Math.PI / 2),
      new T.MeshBasicMaterial({ color, side: T.DoubleSide, toneMapped: false }),
    );
    mesh.position.z = z;
    progress.add(mesh);
    return mesh.geometry;
  }
  ring('#16505b', 0);
  const arc = ring('#caff90', -1);
  let stage, start;
  root.userData.progress = (next, reducedMotion) => {
    progress.visible = next != null;
    if (!progress.visible) {
      stage = null;
      return;
    }
    const now = performance.now();
    if (stage !== next) {
      stage = next;
      start = now;
    }
    const fraction = reducedMotion ? 1 : Math.min(1, (now - start) / IMPORT_STEP_MS);
    arc.setDrawRange(0, 6 * Math.round(32 * (stage + fraction)));
  };
}

// A small sunrise sculpture marks the separate daily plate. Its rays do
// not encode intake and are unchanged by saving or logging a meal.
function daybreak({ ball, group, box, shadow }) {
  shadow(0, 0.002, 0, 0.4, 0.27);
  ball(0, 0.106, 0, 0.103, 0.103, 0.07, '#ffb839');
  for (let i = -3; i <= 3; i++) {
    group(0, 0.106, 0, 0, 0, i * 0.455, () => {
      box(0, 0.137, 0, 0.014, 0.042, 0.016, '#ffc252', 0.006);
    });
  }
  for (const [x, y, z, scale] of [
    [-0.065, 0.038, 0.057, 1],
    [0.086, 0.027, 0.1, 0.76],
  ]) {
    group(
      x,
      y,
      z,
      0,
      0,
      0,
      () => {
        box(0, -0.013, 0, 0.218, 0.048, 0.077, '#e1f3eb', 0.022);
        ball(-0.051, 0.004, 0, 0.043, 0.043, 0.039, '#fff7dd');
        ball(0.008, 0.015, 0, 0.057, 0.058, 0.043, '#fffaf1');
        ball(0.069, 0.003, 0, 0.033, 0.033, 0.035, '#e5f5ee');
      },
      scale,
    );
  }
}

export function createProps(T) {
  function assemble(name, draw) {
    const root = new T.Group();
    root.name = name;
    const kit = scenery(T, root);
    draw(kit, root);
    kit.finish();
    return root;
  }
  return {
    holder: assemble('recipe-holder', ({ box, shadow }) => {
      shadow(0, 0.002, 0, 0.56, 0.2);
      box(0, 0.017, 0, 0.42, 0.034, 0.102, '#71452d', 0.012);
      box(0, 0.034, 0, 0.4, 0.029, 0.087, '#af6838', 0.008);
      box(0, 0.046, 0.028, 0.397, 0.012, 0.025, '#f4c278', 0.004);
    }),
    sunrise: assemble('sunrise', daybreak),
    bike: assemble('activity-bike', (kit) => bicycle(T, kit)),
    salad: assemble('salad', salad),
    phone: assemble('health-phone', (kit, root) => phone(T, root, kit)),
  };
}
