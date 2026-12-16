import { scenery } from './kitchen.js';

// Profiles run from the foot, up the outside and back down inside the vessel.
// The same enamel, cream lip and copper band appear in the recipe cards.
function vessel(T, pan, feta = false) {
  const glaze = feta ? ['#234471', '#598bce', '#a7d2ef'] : ['#104659', '#168f93', '#80d8ca'];
  const profile = pan
    ? [
        [0, 0, '#1c2432'],
        [0.122, 0.001, '#222b35'],
        [0.135, 0.009, '#273543'],
        [0.14, 0.018, '#bb6533'],
        [0.141, 0.021, '#ffa255'],
        [0.142, 0.023, '#2c3948'],
        [0.153, 0.056, '#364354'],
        [0.154, 0.06, '#96a4ad'],
        [0.149, 0.062, '#ccd5d5'],
        [0.145, 0.058, '#292e38'],
        [0.13, 0.017, '#23252a'],
        [0, 0.017, '#292c33'],
      ]
    : [
        [0, 0, glaze[0]],
        [0.072, 0.001, glaze[0]],
        [0.073, 0.008, '#d58f42'],
        [0.074, 0.012, '#ffcf70'],
        [0.092, 0.019, glaze[0]],
        [0.117, 0.035, glaze[1]],
        [0.135, 0.054, glaze[1]],
        [0.145, 0.076, glaze[2]],
        [0.146, 0.079, '#b6682e'],
        [0.147, 0.082, '#ffd27d'],
        [0.149, 0.094, glaze[2]],
        [0.149, 0.1, '#fff5d8'],
        [0.144, 0.103, '#fffdde'],
        [0.139, 0.098, '#fff4d8'],
        [0.132, 0.068, '#dcccb1'],
        [0.103, 0.038, '#e1d2b4'],
        [0, 0.02, '#f5e1ba'],
      ];
  const geometry = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    48,
  );
  const colors = profile.map(([, , color]) => new T.Color(color));
  const attr = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
  for (let i = 0; i < attr.count; i++) {
    const { r, g, b } = colors[i % colors.length];
    attr.setXYZ(i, r, g, b);
  }
  geometry.setAttribute('color', attr);
  return new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }));
}

function skilletHandles({ box, group, pot }) {
  // Angle the wood handle away from both the camera and the controls.
  group(0, 0, 0, 0, 0.76, 0.14, () => {
    box(0.18, 0.022, 0, 0.08, 0.019, 0.042, '#435361', 0.008);
    box(0.24, 0.022, 0, 0.112, 0.032, 0.048, '#bd682b', 0.015);
    box(0.19, 0.022, 0, 0.016, 0.034, 0.049, '#ffc079', 0.007);
    pot(0.27, 0.038, 0, 0.008, 0.008, 0.002, '#4e2818', 12);
  });
  box(-0.178, 0.051, 0, 0.012, 0.014, 0.072, '#596674', 0.006);
  for (const z of [-0.03, 0.03]) box(-0.16, 0.051, z, 0.048, 0.014, 0.012, '#3e4d5a', 0.005);
}

// A reproducible scattering of individual long grains, without a smooth
// dome showing above the rim. All grains share one low-poly geometry.
function rice(T, food) {
  const count = 710;
  const falloff = (r) => -Math.max(0, r - 0.095) * 0.61;
  const profile = [
    new T.Vector2(0, -0.039),
    new T.Vector2(0.085, -0.037),
    new T.Vector2(0.134, falloff(0.134)),
    new T.Vector2(0.095, 0),
    new T.Vector2(0, 0),
  ];
  const body = new T.Mesh(new T.LatheGeometry(profile, 44), new T.MeshLambertMaterial());
  const grains = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 3),
    new T.MeshLambertMaterial(),
    count,
  );
  const shades = ['#fffdf3', '#ffefcc', '#fff7dc', '#eee0b7', '#fff8e2', '#f4e3b5'];
  const pose = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < count; i++) {
    const radius = Math.sqrt((i + 0.5) / count);
    const a = 2.39996 * i;
    const x = 0.129 * radius * Math.cos(a) + 0.0023 * Math.sin(i * 3.13);
    const z = 0.129 * radius * Math.sin(a) + 0.0023 * Math.cos(i * 1.654);
    const height =
      0.002 +
      0.003 * (1 - radius * radius) +
      0.0018 * Math.sin(i * 1.2) +
      falloff(Math.hypot(x, z));
    const fleck = Math.sin(i * i * 1.12) > 0.991;
    pose.position.set(x, height, z);
    pose.scale.set(
      0.008 + 0.0016 * Math.sin(i),
      fleck ? 0.0016 : 0.003,
      0.0037 + 0.0007 * Math.cos(i),
    );
    pose.rotation.set(Math.sin(i * 0.48) * 0.8, i * 1.814, Math.sin(i * 4.348) * 0.45, 'YXZ');
    pose.updateMatrix();
    grains.setMatrixAt(i, pose.matrix);
    color.set(fleck ? '#518c32' : shades[i % shades.length]);
    grains.setColorAt(i, color.multiplyScalar(0.94 + 0.13 * Math.cos(i * 0.72)));
  }
  food.add(body, grains);
  return (skillet) => {
    body.material.color.set(skillet ? '#a9531f' : '#dbc18c');
    grains.material.color.set(skillet ? '#ffc366' : '#ffffff');
  };
}

function protein({ box, ball, group }, feta) {
  if (feta) {
    box(0, 0, 0, 0.041, 0.039, 0.042, '#fffdf1', 0.004);
    // Crumbled edges, two pores and a creamy, uneven top.
    box(-0.003, 0.018, -0.003, 0.032, 0.006, 0.031, '#fffef7', 0.002);
    box(0.018, -0.01, 0.016, 0.009, 0.012, 0.008, '#fffce7', 0.002);
    ball(-0.009, 0.021, 0.005, 0.003, 0.0007, 0.003, '#c7b9a1');
    ball(0.005, 0.007, 0.021, 0.002, 0.003, 0.0009, '#dacbb4');
  } else {
    box(0, 0, 0, 0.043, 0.039, 0.043, '#c3651b', 0.006);
    box(0, 0.002, 0, 0.0436, 0.032, 0.0436, '#ef952e', 0.004);
    box(0, 0.019, 0, 0.038, 0.0045, 0.039, '#ffb347', 0.002);
    group(0, 0.0214, 0, 0.0, -0.24, 0, () => {
      for (const x of [-0.01, 0, 0.01]) {
        box(x, 0, 0, 0.0036, 0.0007, x === 0 ? 0.033 : 0.025, '#9b410f');
      }
    });
    box(-0.006, -0.005, 0.0219, 0.009, 0.003, 0.0006, '#cb631a');
    box(0.009, 0.002, 0.0219, 0.004, 0.004, 0.0006, '#a75210');
  }
}

// Cupped spinach leaves, with a folded midrib and lighter tips. Geometry
// follows the curve on both sides so the greens can be viewed from above.
function spinach(T) {
  const positions = [],
    colors = [],
    indices = [];
  const base = new T.Color('#115326');
  const tip = new T.Color();
  const vein = new T.Color('#b6d960');
  const point = new T.Vector3(),
    tint = new T.Color();
  const across = [-1, -0.49, -0.045, 0.045, 0.49, 1];
  for (let leaf = -1; leaf <= 1; leaf++) {
    const rotation = new T.Euler(-0.44 + 0.13 * leaf, -0.35 * leaf, -0.82 * leaf, 'YXZ');
    tip.set(['#48b94a', '#21893b', '#8bcf37'][leaf + 1]);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const arc = Math.sin(t * Math.PI) ** 0.72;
      for (let j = 0; j < across.length; j++) {
        const u = across[j];
        const idx = positions.length / 3,
          prev = idx - across.length;
        point.set(
          0.026 * u * arc * (0.78 + 0.22 * t),
          t * (leaf === 0 ? 0.078 : 0.066),
          0.014 * arc * u * u - 0.018 * t * t + 0.004 * Math.sin(leaf + t * 5) * u,
        );
        point.applyEuler(rotation);
        positions.push(point.x, point.y, point.z);
        tint.lerpColors(base, tip, 0.16 + 0.84 * t);
        if (Math.abs(u) < 0.1) tint.lerp(vein, 0.87 * (1 - t * t));
        else if (u < 0) tint.multiplyScalar(0.83);
        colors.push(tint.r, tint.g, tint.b);
        if (i && j) indices.push(prev - 1, prev, idx, prev - 1, idx, idx - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
}

function broccoli({ pot, ball, group }) {
  pot(0, 0.017, 0, 0.011, 0.008, 0.036, '#96c944', 9);
  for (const side of [-1, 1])
    group(side * 0.009, 0.026, 0, 0, 0, -0.82 * side, () => {
      pot(0, 0, 0, 0.007, 0.005, 0.026, '#b3d959', 7);
    });
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI) / 2 + 0.24;
    const x = i === 4 ? 0 : Math.cos(a) * 0.019;
    const z = i === 4 ? 0 : Math.sin(a) * 0.019;
    const y = i === 4 ? 0.059 : 0.043 + 0.002 * Math.sin(i);
    ball(x, y, z, 0.02, 0.018, 0.019, i % 2 ? '#24863a' : '#166537');
    for (let j = 0; j < 2; j++) {
      const t = Math.PI * j + 0.7 * i;
      ball(
        x + Math.sin(t) * 0.011,
        y + 0.011,
        z + Math.cos(t) * 0.011,
        0.01,
        0.009,
        0.011,
        j === 0 ? '#89c73a' : '#47a639',
      );
    }
  }
}

function batch(T, draw) {
  const group = new T.Group();
  const kit = scenery(T, group);
  draw(kit);
  kit.finish();
  return group;
}

// The mounting point is the surface of the place settings, not the floor.
// The board edge and contact shadows sit just below y=0.
export function createIsland(T) {
  const island = batch(T, ({ box, shadow }) => {
    box(0, -0.55, 0, 1.77, 0.91, 0.665, '#26544b', 0.025);
    box(0, -0.081, 0, 1.86, 0.049, 0.747, '#ae6938', 0.012);
    box(0, -0.042, 0, 1.9, 0.068, 0.79, '#c78749', 0.018);
    const wood = ['#e7b779', '#dda664', '#e7aa65', '#edb779', '#eab476'];
    for (let i = 0; i < 10; i++) {
      const z = (i - 4.5) * 0.077;
      box(0, -0.013, z, 1.88, 0.014, 0.077, wood[i % wood.length], 0.004);
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 0.458 + Math.cos(i * 1.77 + j) * 0.066;
        const length = 0.196 + 0.1 * Math.sin(i * 2.9 + j);
        box(x, -0.006, z + 0.019 * Math.cos(i + j), length, 0.0007, 0.0017, wood[(i + j + 1) % 5]);
      }
    }
    for (const sign of [-1, 1]) {
      const x = 0.39 * sign;
      // Contact shadows belong to occupied places only.
      shadow(x + 0.008, -0.004, 0, 0.81, 0.76);
      shadow(x, -0.0039, 0, 0.715, 0.69);
      const front = sign * 0.439;
      box(front, -0.526, 0.338, 0.862, 0.811, 0.045, '#558973', 0.014);
      box(front, -0.23, 0.363, 0.845, 0.195, 0.025, '#62977e', 0.012);
      box(front, -0.65, 0.362, 0.779, 0.502, 0.018, '#487a67', 0.008);
      box(front, -0.65, 0.373, 0.757, 0.48, 0.015, '#598f76', 0.007);
      box(front, -0.215, 0.382, 0.221, 0.019, 0.024, '#edbb6c', 0.008);
    }
  });
  island.name = 'prep-island';
  return island;
}

export function createDish(T) {
  const object = new T.Group();
  object.name = 'plated-dish';
  const pan = vessel(T, true);
  pan.add(batch(T, skilletHandles));
  const jade = vessel(T, false),
    blue = vessel(T, false, true);
  const food = new T.Group();
  const fillRice = rice(T, food);
  object.add(pan, jade, blue, food);

  // The first slots form a complete small portion. Add pieces around that
  // center and finally a second layer. Entries are [x, z, yaw, lift] in m/rad.
  const proteinSlots = [
    [-0.067, 0.025, 0.32],
    [0.008, 0.065, -0.45],
    [-0.021, -0.031, 0.54],
    [0.03, -0.005, -0.11],
    [-0.054, -0.067, 0.47],
    [-0.096, -0.01, -0.61],
    [0.004, -0.084, 0.51],
    [-0.044, 0.088, -0.13],
    [0.031, 0.098, -0.24],
    [-0.093, 0.052, 0.28],
    [-0.036, 0.01, 0.58, 0.033],
    [0.006, 0.009, -0.45, 0.031],
    [-0.015, 0.063, -0.2, 0.032],
    [-0.078, -0.031, 0.43, 0.031],
    [0.007, -0.048, -0.31, 0.033],
    [-0.073, 0.052, 0.23, 0.034],
  ];
  const greenSlots = [
    [0.064, -0.048, 0.25],
    [-0.084, -0.057, -0.28],
    [0.079, 0.039, -0.52],
    [-0.021, 0.096, 0.68],
    [0.083, -0.008, -0.36],
    [0.023, -0.082, 0.77],
    [-0.1, 0.024, 0.4],
    [0.056, 0.077, 0.19],
  ];
  const pose = new T.Object3D();
  const tint = new T.Color();
  function topping(shape, slots, isCube) {
    const mesh = new T.InstancedMesh(shape.geometry, shape.material, slots.length);
    slots.forEach(([x, z, turn, lift = 0], i) => {
      const size = isCube
        ? [1, 0.83, 0.91][i % 3]
        : [1, 0.84, 0.96, 0.69, 0.78, 0.72, 0.51, 0.51][i];
      pose.scale.setScalar(size);
      pose.position.set(x, (isCube ? 0.005 + 0.018 * size : 0.003) + lift, z);
      const tilt = isCube ? 0.17 : 0.38;
      pose.rotation.set(
        tilt * Math.sin(2.4 * i + 0.64),
        turn + (isCube ? (i * Math.PI) / 2 : 0),
        -tilt * Math.cos(i * 1.57),
      );
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      tint.setScalar(0.91 + 0.09 * Math.sin(i * 1.612));
      mesh.setColorAt(i, tint);
    });
    mesh.computeBoundingSphere();
    food.add(mesh);
    return mesh;
  }
  const tofu = topping(batch(T, (kit) => protein(kit, false)).children[0], proteinSlots, true);
  const feta = topping(batch(T, (kit) => protein(kit, true)).children[0], proteinSlots, true);
  const leaves = topping(spinach(T), greenSlots, false);
  const florets = topping(batch(T, broccoli).children[0], greenSlots, false);

  function update(draft) {
    object.visible = !!draft;
    if (!draft) return;
    const skillet = draft.recipeId.endsWith('-rice');
    const cheese = draft.recipeId.startsWith('feta');
    const greens = draft.green === 'broccoli';
    const portions = draft.servings;
    pan.visible = skillet;
    jade.visible = !skillet && !cheese;
    blue.visible = !skillet && cheese;
    tofu.visible = !cheese;
    feta.visible = cheese;
    leaves.visible = !greens;
    florets.visible = greens;
    tofu.count = feta.count = (skillet ? 4 : 8) * portions;
    florets.count = leaves.count = 4 * portions;
    const scale = 0.86 + 0.08 * portions;
    food.scale.setScalar(scale);
    food.position.y = (skillet ? 0.039 : 0.079) + 0.018 * portions;
    fillRice(skillet);
  }
  object.visible = false;
  return { object, update };
}
