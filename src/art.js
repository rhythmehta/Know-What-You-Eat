// All artwork uses local 100 × 100 coordinates so the same drawings work on
// ingredient rows, meal cards and the larger goal controls in the XR texture.
export function drawArt(ctx, key, x, y, size, green = 'spinach') {
  const at = (u, v, scale, angle, draw) => {
    ctx.save();
    ctx.translate(u, v);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(scale, scale);
    draw();
    ctx.restore();
  };
  const gradient = (x1, y1, x2, y2, ...colors) => {
    const fill = ctx.createLinearGradient(x1, y1, x2, y2);
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
    return fill;
  };
  const shape = (path, fill) => {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(path));
  };
  const line = (path, color, width = 1.5) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  };
  const oval = (u, v, a, b, color, degrees = 0) => {
    ctx.beginPath();
    ctx.ellipse(u, v, a, b, (degrees * Math.PI) / 180, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  const shadow = (u, v, width) => {
    oval(u, v, width, 5, '#08141524');
    oval(u, v, width * 0.75, 3.2, '#021d2338');
  };
  const star = (u, v, scale) =>
    at(u, v, scale, 8, () =>
      shape('M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10', '#ffe293'),
    );

  function health() {
    shadow(47, 94, 31);
    at(51, 48, 1, 13, () => {
      const shell = (u, v, w, h, r, color) => {
        ctx.beginPath();
        ctx.roundRect(u, v, w, h, r);
        ctx.fillStyle = color;
        ctx.fill();
      };
      shell(
        -28,
        -39,
        54,
        83,
        11,
        gradient(-25, -39, -22, 44, '#9baab3', '#eef1ff', '#737e92', '#b6c0c6'),
      );
      line('M-28 -17 V-8 M-28 -3 V3', '#a8afb7', 2.4);
      shell(
        -25,
        -41,
        52,
        82,
        10,
        gradient(-22, -33, 24, 40, '#fffdf0', '#dae7f0', '#ffffff', '#b0bcca'),
      );
      shell(-22, -38, 46, 76, 8, gradient(-18, -38, 17, 34, '#3da49b', '#106166', '#092f41'));
      shell(-5, -35, 12, 3, 1.5, '#123745');
      const glow = ctx.createRadialGradient(1, -8, 1, 1, -8, 23);
      glow.addColorStop(0, '#ff8472aa');
      glow.addColorStop(1, '#ff847200');
      oval(1, -8, 23, 23, glow);
      shape(
        'M1 7 C-5 2 -16 -4 -16 -14 C-16 -23 -6 -27 1 -19 C8 -27 18 -23 18 -14 C18 -4 7 2 1 7',
        gradient(-6, -23, 6, 6, '#ffae99', '#ff5268', '#ce2558'),
      );
      line('M-12 -15 Q-11 -19 -7 -19', '#ffe6d2', 2);
      line('M-18 -7 H-7 L-4 -11 L0 -2 L4 -15 L7 -7 H20', '#fffcef', 2);
      const bars = ['#7addcc', '#ffc87c', '#fc8692', '#b3a5ff', '#8ee5ba'];
      [7, 12, 9, 15, 11].forEach((h, i) => shell(-15 + 7 * i, 26 - h, 4, h, 2, bars[i]));
      line('M-6 33 H8', '#e3ffff99', 1.7);
    });
    star(15, 21, 0.96);
    star(86, 67, 0.72);
  }

  function dumbbell() {
    // Build the bevels and end caps from back to front along the tilted bar.
    const plate = (u, radius, depth) => {
      const rx = radius * 0.36;
      const edge = gradient(
        0,
        -radius,
        0,
        radius,
        '#ffe1e7',
        '#cfbcff',
        '#9072e8',
        '#6249b0',
        '#493586',
      );
      oval(u, 0, rx, radius, edge);
      ctx.fillStyle = edge;
      ctx.fillRect(u, -radius, depth, radius * 2);
      oval(
        u + depth,
        0,
        rx,
        radius,
        gradient(0, -radius, 0, radius, '#f2dfff', '#9c88f0', '#5544ac'),
      );
      oval(
        u + depth,
        0,
        rx - 1.3,
        radius - 1.4,
        gradient(u, -radius, u + depth, radius, '#ae9cff', '#7861d6', '#493e9b'),
      );
      oval(u + depth / 2, -radius * 0.85, depth * 0.49, 1, '#fff3f4ac');
    };
    shadow(44, 90, 32);
    at(50, 50, 1, -32, () => {
      plate(-45, 17, 9);
      plate(-34, 26, 12);
      oval(-21, 0, 5, 11, '#574197');
      const chrome = gradient(0, -7, 0, 7, '#c49c90', '#fff5cb', '#efc99b', '#a17080');
      ctx.fillStyle = chrome;
      ctx.fillRect(-21, -7, 43, 14);
      oval(-21, 0, 3, 7, chrome);
      for (let i = -10; i <= 10; i += 4) oval(i, 0, 0.75, 6.7, '#5e395341', -9);
      plate(12, 26, 12);
      plate(26, 18, 11);
      oval(37, 0, 4, 9, '#4e3b94');
      oval(40, 0, 3.5, 7, chrome);
    });
    star(18, 20, 1);
    star(32, 13, 0.48);
    star(82, 77, 0.85);
  }

  function leaf(u, v, scale, angle, light = false) {
    at(u, v, scale, angle, () => {
      shape(
        'M0 0 C-11 -7 -28 -1 -26 -23 C-26 -45 -15 -63 1 -66 C20 -59 31 -34 23 -15 C19 -3 9 -7 0 0',
        gradient(
          -20,
          -50,
          15,
          -12,
          ...(light ? ['#d3ed64', '#88c737', '#3d8d27'] : ['#86dc58', '#37a649', '#11693e']),
        ),
      );
      shape('M0 0 Q-14 -36 1 -66 C20 -59 31 -34 23 -15 C19 -3 9 -7 0 0', '#015f3738');
      line(
        'M-3 -50 Q-7 -26 2 14 M-4 -29 L-15 -39 M-3 -22 L12 -40 M-1 -11 L12 -22',
        '#e7f488a0',
        2.8,
      );
      line('M-22 -30 Q-21 -48 -7 -57', '#eeffa587', 2.8);
    });
  }

  function broccoli() {
    shadow(41, 90, 26);
    at(50, 55, 1, 25, () => {
      shape(
        'M-11 38 Q-7 11 -16 3 L-32 -6 L-26 -15 L-8 -7 L-9 -24 L11 -23 L9 -4 L28 -16 L31 -4 Q8 2 11 38 Q0 44 -11 38',
        gradient(-10, 0, 11, 0, '#dcef86', '#b6de56', '#70ae42', '#357940'),
      );
      line('M-3 32 Q2 7 -10 -9 M1 9 L17 -4', '#e3fa9077', 3);
      oval(0, 38, 11, 4, '#a7cc52');
      for (const [u, v, r] of [
        [-26, -16, 18],
        [24, -15, 18],
        [8, -28, 20],
        [-13, -29, 16],
        [-7, -11, 19],
        [14, -6, 16],
      ]) {
        const green = gradient(
          u - r,
          v - r,
          u + 6,
          v + r,
          '#bee966',
          '#57b347',
          '#0a693f',
          '#075741',
        );
        oval(u, v, r, r, green);
        for (let i = 0; i < 7; i++) {
          const angle = (i * Math.PI * 2) / 7;
          oval(
            u + Math.cos(angle) * r * 0.72,
            v + Math.sin(angle) * r * 0.72,
            r * 0.39,
            r * 0.39,
            green,
          );
        }
        for (const [dx, dy] of [
          [-7, -7],
          [-8, 1],
          [1, -11],
          [2, -4],
          [8, 2],
        ]) {
          oval(u + dx, v + dy, 2.4, 2.2, '#d8ff774b');
        }
      }
    });
  }

  function cube(u, v, scale, feta) {
    at(u, v, scale, 0, () => {
      shape(
        'M-25 -9 L3 1 L24 -10 L24 11 L3 24 L-25 13Z',
        gradient(-12, -6, -12, 21, ...(feta ? ['#fff8e4', '#d2c8c0'] : ['#ffe5ac', '#d2904f'])),
      );
      shape('M3 1 L24 -10 L24 11 L3 24Z', feta ? '#b7abac' : '#bb7841');
      shape('M-25 -9 L-3 -21 L24 -10 L3 3Z', feta ? '#fffef3' : '#fff1c8');
      if (feta) {
        oval(-5, -12, 4, 2.4, '#e1d5ca');
        oval(7, -7, 2.7, 1.6, '#dfd1c6');
        oval(-14, 5, 3, 4, '#c8b7ae');
        oval(-2, 13, 2, 2.4, '#c8b7ae');
      } else {
        for (const [dx, dy] of [
          [-15, -9],
          [2, -13],
          [11, -8],
          [-8, -3],
          [-16, 4],
          [-6, 9],
        ]) {
          oval(dx, dy, 1.6, 1.3, '#ad683a52');
        }
      }
    });
  }

  function rice(u, v, scale) {
    at(u, v, scale, 0, () => {
      oval(0, 0, 39, 24, gradient(0, -24, 0, 21, '#fffcec', '#fdf2d2', '#d1b892'));
      // Deterministic golden-angle placement keeps the grains still on redraw.
      for (let i = 0; i < 94; i++) {
        const r = Math.sqrt(i / 94);
        const a = i * 2.4;
        oval(
          38 * r * Math.cos(a),
          23 * r * Math.sin(a),
          4,
          2.5,
          ['#fffdf3', '#fff7de', '#ead6b1', '#fff9e8'][i % 4],
          i * 47,
        );
      }
    });
  }

  function salad() {
    leaf(48, 57, 0.84, -40, true);
    leaf(47, 53, 0.85, 6);
    leaf(52, 50, 0.72, 49, true);
    leaf(48, 57, 0.63, -73);
    // Sliced cucumber, tomato and a fan of avocado.
    for (const [u, v] of [
      [45, 30],
      [40, 40],
    ]) {
      oval(u, v, 14, 10, '#298952', -24);
      oval(u, v - 2, 12, 8, '#d8f495', -24);
      oval(u, v - 2, 8, 4, '#91c867', -24);
    }
    for (const [u, v] of [
      [22, 40],
      [34, 48],
      [72, 32],
    ]) {
      oval(u, v, 11, 10, gradient(u, v - 10, u + 5, v + 10, '#ffad53', '#ff5635', '#bb2923'));
      oval(u - 3, v - 5, 4, 2.2, '#ffefafbf', -20);
    }
    for (let i = 0; i < 3; i++) {
      at(49 + i * 6, 51 + i * 3, 1, 0, () => {
        shape('M-10 4 Q10 -29 30 -9 Q11 -8 6 12Z', '#346e36');
        shape('M-10 1 Q10 -32 30 -11 Q9 -10 6 9Z', gradient(5, -16, 5, 6, '#a8cd4b', '#f4f681'));
      });
    }
    star(15, 13, 0.64);
    star(88, 17, 0.44);
  }

  function dish() {
    const plainRice = key === 'rice';
    const glaze = plainRice ? ['#ffb785', '#f57e54', '#b44237'] : ['#d9fff3', '#79d9cc', '#287e83'];
    shadow(50, 91, 33);
    oval(50, 86, 20, 6, glaze[2]);
    oval(50, 46, 46, 21, '#fff7df');
    oval(50, 46, 43, 18, glaze[2]);
    if (plainRice) rice(50, 43, 1);
    else salad();
    shape('M4 45 C7 71 93 71 96 45 Q89 90 50 90 Q11 90 4 45', gradient(21, 49, 64, 94, ...glaze));
    line('M4 45 C7 71 93 71 96 45', '#fff4d8', 3.5);
    line('M12 61 Q20 73 37 77', '#fffdf49c', 3.4);
  }

  function fridge() {
    shadow(48, 91, 40);
    // The cabinet, inset lining and warm light above the first shelf.
    shape(
      'M34 10 L47 5 Q50 4 58 5 L82 8 Q91 9 91 19 V77 Q91 83 86 85 L74 93Z',
      gradient(75, 4, 98, 36, '#c6f5da', '#4ebfac', '#187878', '#16555d'),
    );
    shape(
      'M29 22 Q29 9 41 9 L71 12 Q82 13 82 24 V82 Q82 94 72 94 L37 90 Q29 89 29 78Z',
      gradient(29, 9, 70, 97, '#adffdf', '#55d6bf', '#339896', '#165461'),
    );
    line('M32 17 Q34 10 42 11 L68 13.5', '#e3ffe9', 1.7);
    shape(
      'M34 24 Q34 15 42 16 L70 19 Q77 19 77 27 V81 Q77 88 71 88 L39 85 Q34 85 34 78Z',
      gradient(34, 50, 78, 50, '#549798', '#a4d6c6', '#e2f5d6', '#fff9d8'),
    );
    shape(
      'M39 26 Q39 21 43 21 L70 24 V80 L39 77Z',
      gradient(59, 21, 59, 79, '#ffffdb', '#97b9ad', '#468c83'),
    );
    line('M47 20 L63 21.5', '#fffad6', 2.8);
    for (const h of [44, 66]) {
      shape(`M34 ${h} L40 ${h - 5} L70 ${h - 2} L77 ${h + 3} V${h + 6} L34 ${h + 3}Z`, '#498d8d');
      line(`M34 ${h} L76 ${h + 3}`, '#f6ffdf', 2.3);
    }
    // Rice, tofu, spinach and broccoli share the same silhouettes as the list.
    at(54, 25, 0.22, 0, () => {
      rice(50, 51, 1);
      shape(
        'M4 51 Q54 77 96 51 Q86 91 50 91 Q17 91 4 51',
        gradient(30, 60, 70, 90, '#ffb369', '#e56837'),
      );
      line('M5 51 Q54 77 95 51', '#fff0cc', 4);
    });
    cube(44, 57, 0.38, false);
    leaf(44, 41, 0.22, -30);
    leaf(44, 41, 0.24, 21, true);
    leaf(46, 42, 0.19, 52);
    at(53, 46, 0.23, 0, broccoli);
    shape(
      'M34 69 L77 72 V81 Q77 87 70 87 L40 84 Q34 84 34 79Z',
      gradient(34, 66, 34, 87, '#c6e8d2', '#529f97'),
    );
    line('M48 75 L63 76.2', '#437f7d', 2);
    // The foreshortened door swings out to the left.
    shape(
      'M31 13 L14 7 Q6 5 6 16 V73 Q6 79 11 81 L31 90Z',
      gradient(5, 5, 28, 83, '#9dffd8', '#49c5b4', '#277682'),
    );
    shape(
      'M31 17 L15 11 Q11 10 11 17 V72 Q11 77 14 78 L31 86Z',
      gradient(10, 52, 33, 52, '#457e83', '#cef0df', '#80bca8'),
    );
    line('M6 38 V54', '#334852', 4);
    line('M5 38 V52', '#ffe6ad', 2.5);
    for (const h of [40, 67]) {
      shape(`M12 ${h - 2} L30 ${h + 5} V${h + 12} L12 ${h + 5}Z`, '#69aca4');
      line(`M12 ${h - 2} L29 ${h + 5}`, '#fff3d4', 1.8);
    }
    star(88, 30, 0.98);
    star(77, 9, 0.58);
    star(18, 60, 0.59);
  }

  function meal() {
    const pan = key.endsWith('-skillet');
    const feta = key.startsWith('feta');
    // The rice bed is toasted and flatter in the pan. Draw the same grain
    // pattern at every scale so a hover never changes the food underneath.
    const grains = pan
      ? ['#ffdb82', '#f0a548', '#fff4bc', '#d08031', '#f8c56d']
      : ['#fffefa', '#fff2d6', '#edd2a3', '#fff6db', '#ffe9b9'];
    function grainBed() {
      oval(
        50,
        45,
        42,
        21,
        gradient(48, 24, 60, 65, grains[0], grains[2], pan ? '#af5418' : '#d49b58'),
      );
      for (let i = 0; i < 250; i++) {
        const r = Math.sqrt(i / 250);
        const x = 50 + 40 * r * Math.cos(i * 2.4);
        const y = 44 + 21 * r * Math.sin(i * 2.4);
        const angle = i * 41;
        oval(x, y + 0.7, 2.65, 1.6, '#80390832', angle);
        oval(x, y, 2.65, 1.5, grains[i % grains.length], angle);
      }
    }
    function protein(u, v, scale, angle) {
      oval(u, v + 18 * scale, 26 * scale, 12 * scale, '#6b260e49');
      at(u, v, scale, angle, () => {
        cube(0, 0, 1, feta);
        if (feta) {
          line('M-24 -7 L2 3 L22 -8', '#fff', 2);
          line('M-19 8 L-17 10 M12 9 L13 5', '#f7e9d8', 2.4);
          return;
        }
        shape(
          'M-24 -9 L-3 -21 L24 -10 L3 3Z',
          gradient(-12, -16, 5, 2, '#ffc35d', '#dd6b19', '#ffad36'),
        );
        shape(
          'M-21 -5 L-1 4 L-1 18 L-20 11Z',
          gradient(-12, -4, -10, 17, '#ff9d1f', '#dc5b08', '#ffc461'),
        );
        line('M-23 -8 L3 3 L22 -9 M3 3 V20', '#ffe485', 2);
        line('M-13 -6 L5 -15 M-4 -3 L14 -12', '#923708b5', 3.3);
        line('M-14 -14 L-3 -19 L8 -14', '#fff4ac', 2);
        oval(-14, 5, 2.6, 1.5, '#ab420d', 47);
        oval(-6, 11, 1.6, 2.2, '#ffbd58');
      });
    }
    function greens(u, v, scale, angle) {
      at(u, v, scale, angle, () => {
        if (green === 'broccoli') {
          at(-20, -35, 0.4, 0, broccoli);
        } else {
          leaf(0, 0, 0.5, -24);
          leaf(3, 0, 0.56, 13, true);
          leaf(5, 1, 0.48, 46);
        }
      });
    }
    shadow(50, pan ? 84 : 92, 37);
    const glaze = feta
      ? ['#d5eaff', '#6e9ed6', '#284877', '#203656']
      : ['#c5f8e9', '#56bfb8', '#097282', '#10425a'];
    if (pan) {
      line('M78 32 L105 5', '#30313a', 14);
      line('M82 26 L105 3', '#7f3415', 13);
      line('M82 24 L105 1', gradient(85, 10, 94, 19, '#ffb467', '#9f461e'), 11);
      line('M84 19 L103 0', '#ffd48e', 1.8);
      oval(104, 3, 3.1, 2.4, '#4d2314', -45);
      line('M77 21 L86 30', '#f6bb76', 3);
      line('M11 45 Q-7 51 9 60', '#627489', 5);
    } else {
      oval(50, 88, 19, 5, glaze[3]);
      oval(50, 86, 19, 5.5, '#dfa35e');
    }
    oval(50, 46, 46, 24, pan ? '#8294a8' : '#fff4d0');
    oval(50, 46, 43.5, 22.5, pan ? '#282938' : glaze[2]);
    grainBed();
    if (pan) {
      greens(31, 45, 0.73, -13);
      greens(69, 52, 0.68, 23);
      greens(50, 66, 0.57, -38);
      protein(49, 33, 0.32, -8);
      protein(33, 41, 0.27, 21);
      protein(57, 49, 0.37, 10);
      protein(74, 53, 0.24, -23);
      protein(36, 57, 0.24, -8);
      protein(19, 49, 0.19, -11);
    } else {
      greens(61, 45, 1.04, 7);
      greens(67, 55, 0.87, 30);
      protein(41, 30, 0.48, -12);
      protein(40, 49, 0.54, 6);
      protein(61, 45, 0.53, -8);
      greens(59, 64, 0.47, 44);
    }
    if (pan) {
      shape(
        'M4 46 C4 76 96 76 96 46 L92 66 C83 89 17 89 8 66Z',
        gradient(7, 46, 91, 67, '#93afc4', '#465669', '#1d2434', '#434f66', '#182434'),
      );
      line('M4 46 C4 76 96 76 96 46', '#cad8df', 2.8);
      line('M5 50 C12 78 88 78 95 50', '#394957', 1.5);
      line('M12 65 C23 84 79 84 88 65', '#d07843', 2.6);
      line('M14 66 Q20 73 31 74', '#ffdc9b', 1.3);
    } else {
      shape('M4 46 C4 76 96 76 96 46 C89 104 11 104 4 46', gradient(9, 52, 89, 84, ...glaze));
      line('M4 46 C4 76 96 76 96 46', '#fff6e2', 3.6);
      line('M7 56 C20 80 81 80 93 56', '#f9c977', 1.6);
      for (let i = -5; i <= 5; i++) {
        const u = i * 6.6;
        oval(50 + u, 79 - 0.011 * u * u, 1.1, 1.45, '#fff2ca9c', -i * 7);
      }
      line('M15 66 Q18 72 26 77', '#f7ffec80', 3.4);
      line('M35 86 Q49 91 64 86', '#62bec482', 1.6);
    }
    const steam = gradient(0, 0, 0, 23, '#fff3ca00', '#fff4d3bf', '#fffaea33');
    line('M23 23 C32 14 18 11 27 3 M37 19 C44 12 33 7 39 1', steam, 2.4);
  }

  at(x, y, size / 100, 0, () => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    switch (key) {
      case 'fridge':
        fridge();
        break;
      case 'health':
        health();
        break;
      case 'strength':
        dumbbell();
        break;
      case 'spinach':
        shadow(48, 91, 27);
        leaf(45, 77, 1.15, -14);
        leaf(44, 81, 1.02, 33, true);
        break;
      case 'broccoli':
        broccoli();
        break;
      case 'tofu':
      case 'feta':
        shadow(52, 85, 39);
        cube(39, 45, 1.32, key === 'feta');
        cube(69, 63, 1.05, key === 'feta');
        break;
      case 'balanced':
      case 'rice':
        dish();
        break;
      case 'tofu-bowl':
      case 'feta-bowl':
        meal();
        break;
      case 'tofu-skillet':
      case 'feta-skillet':
        at(2, 13, 0.86, 0, meal);
        break;
    }
  });
}
