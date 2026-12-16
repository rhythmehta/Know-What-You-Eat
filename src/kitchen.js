// Fixed scenery. Bake all the little shapes into a few indexed meshes once so
// the number of ingredients on the shelves doesn't affect XR draw calls.
export function buildKitchen(T, root) {
  const pi = Math.PI;
  const { box, ball, pot, group, shadow, wash, sunPatch, finish } = scenery(T, root);
  const cream = '#fff3d7';
  const oak = '#de995e';
  const green = '#267669';
  const gold = '#e9b86c';
  const mint = '#c9ebe1';
  const white = '#fffefa';

  function herbs(x, y, z, s) {
    group(
      x,
      y,
      z,
      0,
      0,
      0,
      () => {
        shadow(0, 0.002, 0, 0.54, 0.38);
        pot(0, 0.067, 0, 0.124, 0.096, 0.134, '#bb5939');
        pot(0, 0.135, 0, 0.136, 0.136, 0.034, '#e18555');
        pot(0, 0.154, 0, 0.117, 0.117, 0.01, '#433929');
        for (let i = 0; i < 13; i++) {
          const a = i * 2.4;
          const tilt = 0.25 + i * 0.077;
          const shade = ['#369754', '#61ba52', '#277c47', '#559737'][i % 4];
          group(0.042 * Math.sin(a), 0.137, 0.042 * Math.cos(a), tilt, a, 0, () => {
            pot(0, 0.068, 0, 0.007, 0.005, 0.136, '#91bd49');
            ball(0, 0.155, 0, 0.057, 0.108, 0.021, shade);
            ball(0, 0.142, 0.019, 0.003, 0.079, 0.003, '#a3cf5b');
          });
        }
      },
      s,
    );
  }

  function spinach(x, y, z) {
    group(x, y, z, 0, 0.137, 0, () => {
      // Loose leaves in a folded kraft produce punnet.
      shadow(0, 0.002, 0, 0.56, 0.399);
      box(0, 0.049, 0, 0.347, 0.09, 0.221, '#d29659', 0.016);
      box(0, 0.096, 0, 0.383, 0.036, 0.246, '#f3c788', 0.013);
      box(0, 0.112, 0, 0.347, 0.018, 0.213, '#304427', 0.008);
      for (let i = 0; i < 15; i++) {
        const col = i % 5,
          row = Math.floor(i / 5);
        const side = (col - 2) / 2;
        const turn = 0.51 * Math.sin(2.6 * i);
        group(
          side * 0.081,
          0.094,
          0.069 * (row - 1),
          row * 0.28 - 0.13,
          turn,
          -side * 0.635 + turn * 0.35,
          () => {
            const shade = ['#207244', '#3a903f', '#196337', '#298747'][i % 4];
            const reach = 0.17 + 0.033 * Math.sin(i * 1.6) - 0.026 * row;
            pot(0, 0.062, 0, 0.006, 0.008, 0.124, '#84b952', 8);
            ball(0, reach, 0, 0.068, 0.106, 0.022, shade);
            ball(0, reach - 0.028, 0.02, 0.004, 0.079, 0.004, '#7cbb55');
            for (const sign of [-1, 1]) {
              group(0.021 * sign, reach - 0.014, 0.019, 0, 0, -0.965 * sign, () => {
                ball(0, 0, 0, 0.002, 0.026, 0.002, '#79b44a');
              });
            }
          },
        );
      }
    });
  }

  function broccoli(x, y, z, scale, tilt) {
    shadow(x, y + 0.002, z, 0.37, 0.31);
    group(
      x,
      y,
      z,
      0,
      0,
      tilt,
      () => {
        pot(0, 0.085, 0, 0.04, 0.053, 0.17, '#abcf6d');
        for (let i = 0; i < 7; i++) {
          const a = (i * pi) / 3;
          const bx = i === 6 ? 0 : 0.076 * Math.cos(a);
          const bz = i === 6 ? 0 : 0.076 * Math.sin(a);
          const by = i === 6 ? 0.257 : 0.213 + 0.009 * Math.cos(3 * a);
          group(bx / 2, 0.147, bz / 2, 0, -a, -0.63, () => {
            pot(0, 0, 0, 0.031, 0.024, 0.128, '#8fc451');
          });
          ball(bx, by, bz, 0.076, 0.071, 0.071, '#267341');
          for (let j = 0; j < 5; j++) {
            const t = j * pi * 0.4;
            ball(
              bx + 0.046 * Math.cos(t),
              by + 0.029,
              bz + 0.045 * Math.sin(t),
              0.036,
              0.036,
              0.036,
              ['#549d35', '#3a8b39', '#267342'][j % 3],
            );
          }
          ball(bx, by + 0.052, bz, 0.042, 0.036, 0.04, '#62a338');
        }
      },
      scale,
    );
  }

  // Stamped labels share one set of letterforms and the room's geometry batch.
  function stamp(word, y, z) {
    const letters = {
      R: '110101110101101',
      I: '111010010010111',
      C: '111100100100111',
      E: '111100110100111',
      T: '111010010010010',
      O: '111101101101111',
      F: '111100110100100',
      U: '101101101101111',
    };
    [...word].forEach((letter, i) => {
      for (let j = 0; j < 15; j++) {
        if (letters[letter][j] === '1')
          box(
            (i * 4 + (j % 3) - 7) * 0.011,
            y + (2 - Math.floor(j / 3)) * 0.012,
            z,
            0.0111,
            0.0121,
            0.002,
            cream,
          );
      }
    });
  }

  function rice(x, y, z) {
    group(x, y, z, 0, 0.12, 0, () => {
      shadow(0, 0.002, 0, 0.47, 0.37);
      pot(0, 0.157, 0, 0.13, 0.13, 0.304, '#b3d4c8');
      pot(0, 0.151, 0, 0.133, 0.133, 0.266, '#f8e6bf');
      pot(0, 0.31, 0, 0.12, 0.12, 0.031, '#709b98');
      pot(0, 0.343, 0, 0.136, 0.136, 0.045, oak);
      pot(0, 0.364, 0, 0.13, 0.13, 0.012, '#ffc483');
      // Individual grains and a small stamped label on the canister.
      for (let i = 0; i < 60; i++) {
        const a = -1.3 + i * 0.57;
        const h = (((i * 13) % 61) / 61) * 0.232 + 0.033;
        ball(
          0.133 * Math.sin(a),
          h,
          0.133 * Math.cos(a),
          0.011,
          0.005,
          0.008,
          i % 2 ? '#dfc497' : '#fffbe3',
        );
      }
      box(0, 0.161, 0.127, 0.214, 0.106, 0.035, '#1b6054', 0.016);
      stamp('RICE', 0.161, 0.145);
    });
  }

  function tofu(x, y, z) {
    group(x, y, z, 0, 0.12, 0, () => {
      shadow(0, 0.002, 0, 0.63, 0.49);
      box(0, 0.055, 0, 0.385, 0.104, 0.294, '#acd5c7', 0.023);
      box(0, 0.114, 0, 0.415, 0.03, 0.325, '#f5fff6', 0.011);
      box(0, 0.129, 0, 0.368, 0.012, 0.279, '#a8c6b4', 0.004);
      box(0, 0.089, 0.159, 0.219, 0.096, 0.03, '#165449', 0.013);
      stamp('TOFU', 0.089, 0.175);
      for (let i = 0; i < 3; i++) {
        group(
          i === 2 ? 0.014 : (i - 0.5) * 0.166,
          i === 2 ? 0.294 : 0.188,
          i === 2 ? -0.018 : 0.009,
          0,
          [0.04, -0.055, 0.39][i],
          0,
          () => {
            box(0, 0, 0, 0.157, 0.107, 0.184, '#fffce8', 0.012);
            for (let j = 0; j < 7; j++) {
              const r = j % 2 ? 0.003 : 0.005;
              ball(
                0.061 * Math.cos(j * 7.3),
                0.034 * Math.sin(j * 7.7),
                0.092,
                r,
                r,
                r * 0.38,
                '#ebd6b1',
              );
            }
          },
        );
      }
    });
  }

  function bottle(x, y, z, color, cap, s = 1) {
    group(
      x,
      y,
      z,
      0,
      0,
      0,
      () => {
        shadow(0, 0.002, 0, 0.25, 0.22);
        pot(0, 0.12, 0, 0.071, 0.071, 0.23, color);
        pot(0, 0.256, 0, 0.034, 0.071, 0.045, color);
        pot(0, 0.299, 0, 0.034, 0.034, 0.048, color);
        pot(0, 0.335, 0, 0.04, 0.04, 0.04, cap);
        pot(0, 0.14, 0, 0.072, 0.072, 0.096, cream);
        pot(0, 0.112, 0, 0.073, 0.073, 0.015, cap);
      },
      s,
    );
  }

  function fruit(x, y, z, color, size) {
    const r = size;
    ball(x, y, z, r, r * 0.91, r, color);
    pot(x, y + r * 0.91, z, 0.008, 0.008, 0.037, '#695b2d', 7);
    ball(x + r * 0.3, y + r * 0.88, z, r * 0.4, r * 0.12, r * 0.19, '#599042');
  }

  function fridge() {
    // Tall enamel surround with gasket, pale liner and contrasting metal trim.
    const enamel = '#207166';
    box(0, 1.335, -0.38, 1.13, 2.57, 0.81, enamel, 0.087);
    box(0, 1.586, 0.033, 1.047, 1.913, 0.055, '#104740', 0.027);
    box(0, 1.586, 0.059, 1.006, 1.88, 0.041, '#d1f6ee', 0.019);
    box(0, 1.58, 0.086, 0.924, 1.792, 0.035, '#a1cdca', 0.017);
    // Lower freezer and curved enamel surround.
    box(0, 0.065, -0.21, 1.015, 0.13, 1.012, '#184b43', 0.012);
    box(0, 0.37, 0.178, 1.12, 0.54, 0.36, green, 0.066);
    box(0, 0.524, 0.372, 0.41, 0.042, 0.054, gold, 0.017);
    for (const sign of [-1, 1]) {
      box(sign * 0.531, 1.583, 0.178, 0.069, 1.94, 0.36, enamel, 0.034);
      box(sign * 0.479, 1.594, 0.23, 0.047, 1.808, 0.263, mint, 0.021);
    }
    box(0, 2.55, 0.176, 1.13, 0.14, 0.363, enamel, 0.067);
    box(0, 2.464, 0.216, 0.968, 0.056, 0.276, mint, 0.025);
    box(0, 2.43, 0.258, 0.58, 0.017, 0.124, '#ffffed', 0.007, 'lit');
    const shelves = [0.695, 1.104, 1.535, 1.962];
    for (const [i, y] of shelves.entries()) {
      // Recessed liner with soft falloff under each shelf, brightest beneath
      // the refrigerator light. Bake these gradients rather than adding lights.
      const height = (shelves[i + 1] ?? 2.469) - y;
      wash(0, y + height / 2, 0.108, 0.925, height, '#658d8b', '#d2fcf7', (u, v) => {
        const center = 1 - (u * 2 - 1) ** 4;
        const fill = i === 3 ? v ** 2 : 1 - (v * 2 - 1) ** 2;
        return center * (0.15 + 0.85 * fill);
      });
      box(0, y - 0.017, 0.242, 0.984, 0.034, 0.333, '#e1fffc', 0.012);
      box(0, y - 0.022, 0.401, 0.987, 0.042, 0.021, '#87c8c0', 0.009);
      box(0, y - 0.007, 0.411, 0.972, 0.009, 0.008, '#d7fff9', 0.003, 'lit');
      shadow(-0.189, y + 0.087, 0.112, 0.531, 0.308, true);
      shadow(0.222, y + 0.096, 0.112, 0.439, 0.341, true);
    }
    spinach(-0.214, 1.962, 0.261);
    rice(0.224, 1.962, 0.258);
    tofu(-0.211, 1.535, 0.265);
    broccoli(0.176, 1.535, 0.263, 1.06, 0.12);
    broccoli(0.28, 1.535, 0.312, 0.89, -0.34);

    // Preserves, tomatoes and orange juice.
    bottle(0.321, 1.104, 0.256, '#ffab2e', '#e66131', 1.08);
    bottle(0.122, 1.104, 0.282, '#fef6da', '#5185a6', 0.96);
    shadow(-0.217, 1.106, 0.257, 0.57, 0.38);
    pot(-0.218, 1.17, 0.257, 0.189, 0.102, 0.131, '#f1a551');
    pot(-0.218, 1.236, 0.257, 0.195, 0.191, 0.024, '#ffd48e');
    fruit(-0.322, 1.289, 0.284, '#dc3c26', 0.079);
    fruit(-0.163, 1.296, 0.309, '#ff532d', 0.087);
    fruit(-0.23, 1.354, 0.191, '#ec4126', 0.078);
    for (let i = 0; i < 5; i++) {
      fruit(
        -0.363 + i * 0.181,
        0.898 + 0.026 * (i % 2),
        0.265,
        ['#c5c944', '#ffd44a', '#ef8422', '#f7be30', '#9cb435'][i],
        0.104,
      );
    }
    box(0, 0.803, 0.376, 0.935, 0.242, 0.057, '#97cbc5', 0.024);
    box(0, 0.918, 0.396, 0.945, 0.037, 0.033, '#d3f9f4', 0.014);
    box(0, 0.866, 0.413, 0.269, 0.037, 0.02, '#629f98', 0.009);

    // The open door is hinged to the left, its inner rails face the wearer.
    group(-0.544, 0.64, 0.354, 0, -1.872, 0, () => {
      box(0.553, 0.99, 0.067, 1.11, 1.978, 0.143, enamel, 0.065);
      box(0.552, 0.99, -0.016, 1.033, 1.896, 0.067, mint, 0.032);
      box(0.556, 0.99, -0.054, 0.932, 1.816, 0.04, '#b3d7cf', 0.019);
      for (const y of [0.23, 0.827, 1.396]) {
        box(0.55, y, -0.134, 0.871, 0.043, 0.225, '#d6f1e7', 0.02);
        box(0.55, y + 0.091, -0.238, 0.88, 0.169, 0.035, mint, 0.016);
        for (const x of [0.123, 0.975]) box(x, y + 0.089, -0.15, 0.043, 0.196, 0.197, mint, 0.017);
      }
      for (let i = 0; i < 4; i++) {
        bottle(0.258 + i * 0.197, 0.25, -0.156, '#e7e1b4', '#43958b', 1.14);
        bottle(
          0.237 + i * 0.194,
          0.848,
          -0.156,
          ['#b43324', '#edbd39', '#a3321c', '#539745'][i],
          '#fff0d3',
          [1, 0.88, 1.1, 1][i],
        );
        ball(0.28 + i * 0.174, 1.533, -0.159, 0.067, 0.095, 0.067, i % 2 ? '#fbc997' : '#ffebc4');
      }
    });
  }

  function windowGarden() {
    // Layered landscape in the window, kept bright independently of room lights.
    wash(2.62, 1.94, -3.542, 1.98, 1.89, '#fffbe2', '#8dd8f5', (u, v) => v ** 2);
    for (let i = 0; i < 7; i++) {
      const x = 1.84 + 0.26 * i;
      const y = 1.84 + Math.cos(i * 1.68) * 0.19;
      ball(x, y, -3.512, 0.197, 0.29, 0.021, '#b5d094', 'lit');
      ball(x, y - 0.18, -3.489, 0.206, 0.396, 0.01, i % 2 ? '#9cc589' : '#9fc79c', 'lit');
      ball(x, 1.25, -3.46, 0.205, 0.34 + 0.14 * Math.sin(i * 1.29), 0.027, '#7daf89', 'lit');
    }
    for (const x of [1.667, 2.62, 3.573]) {
      box(x, 1.948, -3.388, 0.076, 1.92, 0.16, white, 0.011);
    }
    for (const y of [1.008, 2.46, 2.882]) {
      box(2.62, y, -3.379, 2, 0.073, 0.173, white, 0.012);
    }
    box(2.62, 1.03, -3.249, 2.066, 0.057, 0.32, '#f3c68a', 0.012);
    box(2.62, 2.915, -3.211, 2.12, 0.079, 0.093, oak, 0.018);
    for (let i = 0; i < 7; i++) {
      box(2.62, 2.872 - i * 0.043, -3.26, 2.04, 0.039, 0.069, '#d5a570', 0.009);
    }
    for (const x of [1.803, 3.424]) box(x, 2.748, -3.218, 0.021, 0.28, 0.012, cream);
  }

  function cabinets() {
    box(1.48, 0.45, -3.2, 4.42, 0.9, 0.814, '#254c41');
    for (let i = 0; i < 6; i++) {
      const x = -0.349 + i * 0.735;
      for (const [y, height] of [
        [0.402, 0.621],
        [0.818, 0.183],
      ]) {
        box(x, y, -2.761, 0.718, height, 0.079, '#598d79', 0.018);
        box(x, y + height / 2 - 0.09, -2.691, 0.21, 0.018, 0.046, gold, 0.008);
        shadow(x, y + height / 2 - 0.119, -2.719, 0.338, 0.068, true);
      }
    }
    box(1.475, 0.937, -3.19, 4.471, 0.09, 1.074, '#c48245', 0.02);
    box(1.475, 0.972, -3.19, 4.473, 0.045, 1.076, '#edbb7b', 0.018);
    for (const x of [1.971, 2.924]) {
      sunPatch(x, 0.995, -3.279, 0.873, 0.595);
      sunPatch(x - 0.99, 0.001, -1.664, 0.873, 1.251);
      sunPatch(x - 1.826, 0.001, -0.304, 0.873, 0.233);
    }
    for (let i = 0; i < 6; i++) {
      for (let j = -4; j < 5; j++) {
        const x = j * 0.394 + (i % 2) * 0.197 - 0.279;
        box(
          x,
          1.102 + i * 0.196,
          -3.584,
          0.39,
          0.192,
          0.061,
          ['#f3eddc', '#fdf2d9', '#fbf3e5'][(j + 6 + i) % 3],
          0.006,
        );
      }
    }
    box(0.337, 2.472, -3.311, 2.476, 1.002, 0.563, '#996034');
    for (let i = 0; i < 4; i++) {
      const x = -0.588 + i * 0.617;
      box(x, 2.477, -2.98, 0.608, 0.989, 0.102, i % 2 ? '#dfab6e' : '#e5b678', 0.018);
      box(x + (i % 2 ? -0.22 : 0.22), 2.143, -2.909, 0.023, 0.204, 0.057, '#875732', 0.011);
    }
    box(0.333, 1.962, -3.23, 2.5, 0.054, 0.639, '#f1bb7a', 0.01);
    box(0.333, 1.926, -3.07, 2.36, 0.019, 0.064, '#ffefbf', 0, 'lit');

    // Cutting boards, herb pots and an earthenware crock with wooden utensils.
    for (let i = 0; i < 2; i++) {
      group(1.339 + i * 0.21, 1.241, -3.317 + i * 0.166, -0.182, 0, i * 0.29, () => {
        box(0, 0, 0, 0.35, 0.554, 0.056, i ? '#d2894a' : '#f1c280', 0.027);
        box(0, 0.327, 0, 0.078, 0.184, 0.045, i ? '#d2894a' : '#f1c280', 0.018);
      });
    }
    herbs(2.235, 0.995, -2.998, 1.52);
    shadow(2.813, 0.996, -3.11, 0.566, 0.43);
    pot(2.813, 1.158, -3.11, 0.149, 0.142, 0.322, '#fdf5db');
    pot(2.813, 1.32, -3.11, 0.151, 0.151, 0.034, '#3a7666');
    pot(2.813, 1.338, -3.11, 0.127, 0.127, 0.012, '#65523c');
    for (let i = 0; i < 4; i++) {
      group(2.813, 1.167, -3.152 + 0.031 * i, 0, -0.355, 0.63 - i * 0.393, () => {
        pot(0, 0.233, 0, 0.014, 0.014, 0.468, oak);
        ball(
          0,
          0.494 + 0.079 * Math.sin(i * 3.91),
          0,
          0.048,
          0.087,
          0.016,
          i % 2 ? '#c17842' : '#ecb46d',
        );
      });
    }
    bottle(1.076, 0.995, -3.099, '#80772e', '#e3b067', 1.44);
    bottle(0.807, 0.995, -3.158, '#9d4e2a', '#2c5948', 1.18);
  }

  // Wrap the room with a wood floor and pale walls so turning in VR does
  // not reveal the edge of the desktop stage.
  box(0, 1.592, -3.66, 7.5, 3.2, 0.102, '#e6d9bf');
  box(0, 1.592, 3.26, 7.5, 3.2, 0.102, '#e6d9bf');
  for (const side of [-1, 1]) {
    box(3.746 * side, 1.592, -0.21, 0.1, 3.2, 7, '#ecdfc8');
    box(3.685 * side, 0.105, -0.21, 0.045, 0.21, 7, cream);
    // Small framed botanical prints on the side walls.
    group(3.662 * side, 1.635, 0.19, 0, (-side * pi) / 2, 0, () => {
      box(0, 0, 0, 1.04, 1.288, 0.056, '#976639', 0.014);
      box(0, 0, 0.031, 0.964, 1.22, 0.023, cream);
      ball(0.123, 0.237, 0.049, 0.253, 0.253, 0.005, side < 0 ? '#de7447' : '#f6bc53');
      box(-0.104, -0.14, 0.064, 0.023, 0.767, 0.005, green);
      for (let i = 0; i < 5; i++) {
        const dir = i % 2 ? -1 : 1;
        group(-0.104, -0.366 + i * 0.135, 0.068, 0, 0, -0.972 * dir, () =>
          ball(0, 0.154, 0, 0.084, 0.18, 0.008, dir > 0 ? '#3d8162' : '#76a375'),
        );
      }
    });
  }
  box(0, 3.22, -0.2, 7.5, 0.064, 7, cream);
  for (let i = 0; i < 25; i++) {
    for (let j = 0; j < 3; j++) {
      box(
        -3.609 + 0.301 * i,
        -0.041,
        -3.194 + 3.072 * j + 0.892 * (i % 2),
        0.301,
        0.082,
        3.072,
        ['#c49365', '#d2a679', '#deaf7c', '#c69965'][(i + 3 * j) % 4],
        0.003,
      );
    }
  }
  box(0, 0.116, 3.204, 7.42, 0.232, 0.057, cream);
  box(-1.3, 1.18, 3.172, 1.44, 2.36, 0.09, '#b48652', 0.02);
  box(-1.3, 1.164, 3.11, 1.31, 2.279, 0.068, '#66967f', 0.017);
  ball(-0.827, 1.13, 3.04, 0.063, 0.063, 0.063, gold);
  herbs(2.068, 0, 2.754, 3.24);
  shadow(1.46, 0.003, -2.7, 6.432, 0.694);
  shadow(-1.379, 0.003, -2.755, 1.83, 1.831);
  windowGarden();
  cabinets();
  group(-1.388, 0, -2.734, 0, 0.345, 0, fridge);
  finish();
}

// A tiny static geometry builder. Keep contact shadows transparent and the
// window / fridge lights unlit. Everything else uses the scene's lights.
export function scenery(T, root) {
  const batches = {};
  const sphere = new T.SphereGeometry(1, 10, 7);
  const position = new T.Vector3(),
    normal = new T.Vector3();
  const color = new T.Color();
  let world = new T.Matrix4();

  function group(x, y, z, rx, ry, rz, draw, s = 1) {
    const parent = world;
    const local = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ'));
    local.scale(new T.Vector3(s, s, s)).setPosition(x, y, z);
    world = parent.clone().multiply(local);
    draw();
    world = parent;
  }

  function add(shape, x, y, z, hex, style = 'solid', sx = 1, sy = 1, sz = 1) {
    const batch = (batches[style] ??= {
      positions: [],
      normals: [],
      colors: [],
      indices: [],
      uv: [],
    });
    const offset = batch.positions.length / 3;
    const model = world
      .clone()
      .multiply(new T.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z));
    const normalMatrix = new T.Matrix3().getNormalMatrix(model);
    const attr = shape.attributes;
    if (typeof hex !== 'function') color.set(hex);
    for (let i = 0; i < attr.position.count; i++) {
      position.fromBufferAttribute(attr.position, i).applyMatrix4(model);
      normal.fromBufferAttribute(attr.normal, i).applyNormalMatrix(normalMatrix);
      batch.positions.push(position.x, position.y, position.z);
      batch.normals.push(normal.x, normal.y, normal.z);
      if (typeof hex === 'function') hex(color, attr.uv.getX(i), attr.uv.getY(i));
      batch.colors.push(color.r, color.g, color.b);
      if (style === 'shadow') batch.uv.push(attr.uv.getX(i), attr.uv.getY(i));
    }
    for (const i of shape.index.array) batch.indices.push(i + offset);
  }

  function box(x, y, z, w, h, d, hex, r = 0, style) {
    if (!r) return add(new T.BoxGeometry(w, h, d), x, y, z, hex, style);
    // Bevel one ring around each face. Averaged edge normals make rounded
    // corners without sending a dense rounded-box mesh to a mobile GPU.
    const cube = new T.BoxGeometry(2, 2, 2, 3, 3, 3);
    const a = cube.attributes;
    for (let i = 0; i < a.position.count; i++) {
      const p = position.fromBufferAttribute(a.position, i);
      const n = normal.set(Math.trunc(p.x), Math.trunc(p.y), Math.trunc(p.z)).normalize();
      a.position.setXYZ(
        i,
        Math.sign(p.x) * (w / 2 - r) + n.x * r,
        Math.sign(p.y) * (h / 2 - r) + n.y * r,
        Math.sign(p.z) * (d / 2 - r) + n.z * r,
      );
      a.normal.setXYZ(i, n.x, n.y, n.z);
    }
    add(cube, x, y, z, hex, style);
  }

  function pot(x, y, z, top, base, height, hex, n = 20) {
    add(new T.CylinderGeometry(top, base, height, n), x, y, z, hex);
  }

  function ball(x, y, z, w, h, d, hex, style) {
    add(sphere, x, y, z, hex, style, w, h, d);
  }

  function shadow(x, y, z, w, d, vertical = false) {
    const plane = new T.PlaneGeometry(w, d);
    if (!vertical) plane.rotateX(-Math.PI / 2);
    add(plane, x, y, z, vertical ? '#244240' : '#382821', 'shadow');
  }

  function wash(x, y, z, width, height, dark, light, strength) {
    const a = new T.Color(dark),
      b = new T.Color(light);
    const tint = (color, u, v) => color.lerpColors(a, b, strength(u, v));
    add(new T.PlaneGeometry(width, height, 12, 12), x, y, z, tint, 'lit');
  }

  function sunPatch(x, y, z, width, length) {
    const pane = new T.PlaneGeometry(width, length).rotateX(-Math.PI / 2);
    const p = pane.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setXYZ(i, p.getX(i) - 0.612 * (p.getZ(i) + length / 2), 0, p.getZ(i) + length / 2);
    add(pane, x, y, z, '#fff0b5', 'sun');
  }

  function shadowTexture() {
    const data = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 64 * 64; i++) {
      const dx = ((i % 64) - 31.5) / 32;
      const dy = (Math.floor(i / 64) - 31.5) / 32;
      const opacity = 124 * Math.max(0, 1 - dx * dx - dy * dy) ** 2;
      data.set([255, 255, 255, opacity], i * 4);
    }
    const texture = new T.DataTexture(data, 64, 64);
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  function finish() {
    for (const [kind, { positions, normals, colors, uv, indices }] of Object.entries(batches)) {
      const geo = new T.BufferGeometry();
      geo.setIndex(indices);
      geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      const mat =
        kind === 'solid'
          ? new T.MeshLambertMaterial({ vertexColors: true })
          : new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      if (kind === 'shadow') {
        mat.transparent = true;
        mat.depthWrite = false;
        mat.map = shadowTexture();
      }
      if (kind === 'sun') {
        mat.transparent = true;
        mat.depthWrite = false;
        mat.opacity = 0.29;
      }
      const mesh = new T.Mesh(geo, mat);
      if (kind === 'sun') mesh.renderOrder = -1;
      mesh.name = 'kitchen-' + kind;
      root.add(mesh);
    }
  }

  return { add, box, pot, ball, group, shadow, wash, sunPatch, finish };
}
