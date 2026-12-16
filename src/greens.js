import { scenery } from './kitchen.js';

const offset = 0.145;

function ceramics(T) {
  // Shared turned profile with a foot, sage pinstripe and rolled cream lip.
  const profile = [
    [0, 0, '#a28b67'],
    [0.052, 0, '#b3a184'],
    [0.054, 0.006, '#d7c6a9'],
    [0.069, 0.012, '#ead6b2'],
    [0.087, 0.022, '#fff0d3'],
    [0.102, 0.037, '#fff6dc'],
    [0.111, 0.052, '#fff6dc'],
    [0.113, 0.058, '#fff1d2'],
    [0.114, 0.059, '#44857a'],
    [0.115, 0.063, '#44857a'],
    [0.1155, 0.064, '#fff3d4'],
    [0.118, 0.074, '#fff6dd'],
    [0.1175, 0.078, '#fff9e8'],
    [0.114, 0.08, '#fff8df'],
    [0.11, 0.078, '#ead8b1'],
    [0.108, 0.069, '#e3cfb0'],
    [0.098, 0.046, '#c7ae83'],
    [0.079, 0.03, '#b09876'],
    [0, 0.019, '#a99165'],
  ];
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    40,
  );
  const glaze = profile.map(([, , tint]) => new T.Color(tint));
  const colors = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
  for (let i = 0; i < colors.count; i++) {
    const c = glaze[i % glaze.length];
    colors.setXYZ(i, c.r, c.g, c.b);
  }
  geo.setAttribute('color', colors);
  const bowls = new T.InstancedMesh(
    geo,
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: '#564932',
      shininess: 46,
    }),
    2,
  );
  bowls.setMatrixAt(0, new T.Matrix4().makeTranslation(-offset, 0, 0));
  bowls.setMatrixAt(1, new T.Matrix4().makeTranslation(offset, 0, 0));
  return bowls;
}

function leaves(T) {
  // Shorter, folded blades at the front leave the tall ones visible from
  // either side of the island. Each row describes a fan of leaves.
  const rows = [
    [-0.043, 0.125, 3, -0.25],
    [0.006, 0.105, 4, 0.02],
    [0.047, 0.071, 3, 0.54],
  ];
  const pos = [],
    rgb = [],
    index = [];
  const point = new T.Vector3(),
    tint = new T.Color();
  const base = new T.Color('#10451e'),
    vein = new T.Color('#cbec80');
  const tips = ['#429a38', '#70c146', '#238d42', '#46b54f'].map((c) => new T.Color(c));
  const across = [-1, -0.55, -0.118, -0.035, 0.035, 0.118, 0.55, 1];
  let n = 0;
  for (const [z, length, count, tilt] of rows) {
    for (let i = 0; i < count; i++, n++) {
      const side = (2 * i) / (count - 1) - 1;
      const rotation = new T.Euler(
        tilt,
        0.47 * Math.sin(n * 2.7),
        -0.64 * side + 0.13 * Math.cos(n),
        'YXZ',
      );
      for (let j = 0; j <= 12; j++) {
        const f = j / 12;
        const arc = Math.sin(f * Math.PI) ** 0.72;
        for (let k = 0; k < across.length; k++) {
          const u = across[k];
          const id = pos.length / 3,
            prev = id - across.length;
          // Pinch along the central rib and curl both edges towards the viewer.
          const ripple = 0.004 * Math.sin(13 * f + n);
          point.set(
            u * arc * (0.036 + ripple),
            f * length,
            arc * (0.018 * u * u + ripple * u) - 0.015 * f * f,
          );
          point.applyEuler(rotation);
          pos.push(point.x + side * 0.037, point.y + 0.066, point.z + z);
          tint.lerpColors(base, tips[n % tips.length], 0.18 + 0.82 * f);
          if (Math.abs(u) < 0.1) tint.lerp(vein, 0.94 * (1 - f * f));
          else if (u < 0) tint.multiplyScalar(0.81);
          rgb.push(tint.r, tint.g, tint.b);
          if (j && k) index.push(prev - 1, prev, id, prev - 1, id, id - 1);
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const spinach = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  spinach.position.x = -offset;
  return spinach;
}

function florets({ pot, group, ball }) {
  // Forked stalks, a dark core and a crown of smaller buds.
  function floret() {
    pot(0, 0.026, 0, 0.014, 0.011, 0.054, '#9cc94b', 10);
    for (const sign of [-1, 1]) {
      group(0.015 * sign, 0.041, 0, 0, 0, -0.8 * sign, () => {
        pot(0, 0, 0, 0.01, 0.006, 0.034, '#badf6a', 8);
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * 2 * Math.PI) / 5;
      const x = i === 5 ? 0 : Math.cos(a) * 0.026;
      const z = i === 5 ? 0 : Math.sin(a) * 0.026;
      const y = i === 5 ? 0.092 : 0.07 + 0.004 * Math.sin(i);
      ball(x, y, z, 0.025, 0.023, 0.024, i % 2 ? '#288639' : '#15623a');
      for (let j = 0; j < 3; j++) {
        const t = 2.094 * j + a;
        ball(
          x + 0.015 * Math.sin(t),
          y + 0.015,
          z + 0.015 * Math.cos(t),
          0.012,
          0.011,
          0.011,
          ['#58ad39', '#379c40', '#79bf35'][j],
        );
      }
    }
  }
  group(offset - 0.008, 0.069, -0.041, -0.17, 0.23, 0.17, floret, 1.05);
  group(offset - 0.052, 0.065, 0.016, 0.06, -0.2, 0.26, floret, 0.78);
  group(offset + 0.044, 0.064, -0.004, 0.06, 0.47, -0.37, floret, 0.9);
  group(offset + 0.004, 0.065, 0.05, 0.22, -0.06, -0.04, floret, 0.74);
  // Smaller buds nestle into the spaces between the larger stalks.
  for (let i = 0; i < 12; i++) {
    const a = (2 * Math.PI * i) / 12;
    const x = offset + 0.071 * Math.sin(a),
      z = 0.071 * Math.cos(a);
    const y = 0.068 + 0.012 * Math.sin(2 * a + 0.5);
    ball(x, y, z, 0.026, 0.023, 0.023, i % 2 ? '#297d3c' : '#216638');
    ball(x + 0.009, y + 0.009, z + 0.011, 0.015, 0.013, 0.012, '#489034');
  }
}

export function createGreens(T) {
  const root = new T.Group();
  root.name = 'prep-greens';
  root.add(ceramics(T), leaves(T));
  const kit = scenery(T, root);
  for (const x of [-offset, offset]) {
    kit.ball(x, 0.052, 0, 0.097, 0.032, 0.097, '#235b36');
  }
  florets(kit);
  kit.finish();
  return root;
}
