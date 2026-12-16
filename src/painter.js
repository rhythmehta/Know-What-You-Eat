import { drawArt } from './art.js';

export const W = 960,
  H = 792,
  PAD = 32;
export const ink = '#fafff7',
  muted = '#bccdc6',
  lime = '#c0f581',
  amber = '#ffd182';
export const tile = '#293c36',
  edge = '#475b53',
  black = '#122818';
const paths = {
  mic: 'M8 6a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
  stop: 'M5 5h14v14H5Z',
  sound: 'M3 9v6M7 6v12M12 3v18M17 7v10M21 10v4',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  left: 'M15 5l-7 7 7 7',
  check: 'M4 12l5 5L20 6',
  day: 'M6 5H5q-2 0-2 2v12q0 2 2 2h14q2 0 2-2V7q0-2-2-2H6M7 3v4m10-4v4M3 10h18M8 15h3',
  heart:
    'M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13ZM6 11h3l2-3 2 6 2-3h3',
  bars: 'M4 20V10m6 10V4m6 16v-7m5 7V7',
  leaf: 'M3 21 15 9M6 18C-2 4 15 7 21 3c0 12-4 19-15 15Z',
  scan: 'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M2 12h20',
  edit: 'M4 16 16.5 3.5q1.5-1.5 3 0l1 1q1.5 1.5 0 3L8 20l-5 1 1-5ZM14 6l4 4',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 .8 6',
  plus: 'M5 12h14M12 5v14',
  swap: 'M3 7h17m-4-4 4 4-4 4m5 6H4m4-4-4 4 4 4',
  fork: 'M4 3v5q0 3 3 3t3-3V3M7 3v18M19 21V3c-3 1-5 6-5 11h5',
  fire: 'M10 2c5 2 8 6 6 10 2-1 3-3 3-3 5 7-1 13-7 13-8 0-11-8-6-14 0 3 2 4 2 4-1-4 4-5 2-10Z',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v5m0 4v.2',
};

// All layout uses the same design coordinates. Each interactive outline also
// describes a physical target in the scene and a keyboard-accessible button.
export function painter(ctx, focus, drawBase = true) {
  const targets = [],
    copy = [];
  function box(x, y, w, h, r, fill, stroke, line = 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = line;
      ctx.stroke();
    }
  }
  function text(value, x, y, size = 26, weight = 550, color = ink, align = 'left', max = 900) {
    ctx.font = weight + ' ' + size + 'px "DM Sans Variable", sans-serif';
    ctx.letterSpacing = (size >= 40 ? -1.35 : size >= 28 ? -0.55 : -0.15) + 'px';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(value, x, y, max);
    copy.push(String(value));
  }
  function icon(key, x, y, size = 30, color = ink) {
    ctx.save();
    ctx.translate(x - size / 2, y - size / 2);
    ctx.scale(size / 24, size / 24);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(paths[key]));
    ctx.restore();
  }
  function logo() {
    ctx.save();
    ctx.translate(45, 28);
    ctx.scale(1.13, 1.13);
    ctx.fillStyle = lime;
    ctx.fill(
      new Path2D('M21 39C5 37 2 28 2 17c13 0 20 7 19 22Zm1-13C21 14 29 7 41 7c0 12-8 20-19 19Z'),
    );
    ctx.strokeStyle = lime;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M21 37Q21 27 27 20'));
    ctx.restore();
    text('Know What You Eat', 108, 55, 29, 770);
  }
  function art(key, x, y, size, green) {
    drawArt(ctx, key.replace('-rice', '-skillet'), x - size / 2, y - size / 2, size, green);
  }
  function hero(key, x, y, size, green) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 0.62);
    glow.addColorStop(0, key === 'strength' ? '#c9aeff4a' : '#f7d79042');
    glow.addColorStop(1, '#fff3c000');
    box(x - size * 0.7, y - size * 0.7, size * 1.4, size * 1.4, 0, glow);
    art(key, x, y, size, green);
  }
  function meter(x, y, w, fraction, color) {
    box(x, y, w, 10, 5, edge);
    if (fraction > 0) box(x, y, w * Math.min(fraction, 1), 10, 5, color);
  }
  // One plate per full serving, with the half filled on the left.
  function portion(x, y, n, selected) {
    const color = selected ? lime : muted;
    for (let i = 0; i < Math.ceil(n); i++) {
      const cx = x + (n > 1 ? i * 44 - 22 : 0);
      box(cx - 18, y - 18, 36, 36, 18, '#10241e', color, 2.5);
      ctx.beginPath();
      ctx.arc(cx, y, 12, Math.PI / 2, n - i < 1 ? 1.5 * Math.PI : 2.5 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function hit(action, label, x, y, w, h, r = 22, style = 'card', selected = false) {
    targets.push({ action, label, x, y, w, h, selected });
    const over = focus === action;
    const fills = {
      card: over ? '#384f44' : tile,
      chosen: over ? '#415d3c' : '#30492f',
      uncertain: over ? '#5d4e35' : '#433b2b',
      primary: over ? '#d9ffa9' : lime,
      bare: over ? '#ffffff1c' : null,
      secondary: over ? '#3e544b' : '#ffffff09',
      danger: over ? '#ffcfad' : '#ffa982',
    };
    const stroke = over
      ? '#fbfff2'
      : style === 'chosen'
        ? lime
        : style === 'uncertain'
          ? amber
          : ['secondary', 'card'].includes(style)
            ? edge
            : null;
    box(x, y, w, h, r, fills[style], stroke, over ? 4 : style === 'chosen' ? 3 : 2);
  }
  function button(action, label, x, y, w, h, style = 'secondary', glyph = null, sz = 26) {
    hit(action, label, x, y, w, h, Math.min(22, h / 2), style);
    const color = ['primary', 'danger'].includes(style) ? black : ink;
    const right = glyph === 'arrow' || glyph === 'right';
    const offset = glyph ? (right ? -22 : 21) : 0;
    ctx.font = '720 ' + sz + 'px "DM Sans Variable", sans-serif';
    const width = Math.min(w - (glyph ? 64 : 24), ctx.measureText(label).width);
    if (glyph)
      icon(glyph, x + w / 2 + (right ? 1 : -1) * (width / 2 + 9), y + h / 2, sz + 2, color);
    text(
      label,
      x + w / 2 + offset,
      y + h / 2 + 1,
      sz,
      720,
      color,
      'center',
      Math.max(1, w - (glyph ? 64 : 24)),
    );
  }
  function radio(x, y, selected) {
    box(x - 17, y - 17, 34, 34, 17, selected ? lime : null, selected ? lime : '#82968c', 2.5);
    if (selected) icon('check', x, y, 25, black);
  }
  function base() {
    ctx.clearRect(-PAD, -PAD, W + 2 * PAD, H + 2 * PAD);
    const bg = ctx.createLinearGradient(0, 0, W * 0.68, H);
    bg.addColorStop(0, '#1c322b');
    bg.addColorStop(1, '#11231f');
    ctx.save();
    ctx.shadowColor = '#08140fb0';
    ctx.shadowBlur = 42;
    ctx.shadowOffsetY = 16;
    box(1, 1, W - 2, H - 2, 40, bg, '#ffffff45', 2);
    ctx.restore();
    logo();
  }
  if (drawBase) base();
  return { text, box, button, icon, art, hero, meter, portion, hit, radio, targets, copy };
}
