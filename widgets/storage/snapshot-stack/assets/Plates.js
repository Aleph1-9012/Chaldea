// SPDX-License-Identifier: 0BSD
// Plate geometry and pixel lettering for both Canvas renderers.
const W = 292;
const H = 180;
const tilt = .294;
const skew = .82;
const depth = .45;
const det = depth + tilt * skew;

// Nine columns per digit. The diagonal through zero stays visible at desktop scale.
const glyphs = [
  [124,254,455,387,391,399,415,443,499,483,451,387,455,254,124],
  [24,56,120,216,152,24,24,24,24,24,24,24,24,255,255],
  [124,254,455,387,3,3,6,14,28,56,112,224,448,511,511],
  [252,510,391,3,3,7,126,124,14,7,3,387,455,254,124],
  [14,30,30,54,54,102,102,198,198,390,511,511,6,6,6],
  [511,511,384,384,384,508,510,7,3,3,3,387,455,254,124],
  [62,126,224,192,384,444,510,455,387,387,387,387,455,254,124]
];

function clamp(t) {
  return Math.max(0, Math.min(1, t));
}

function ease(t) {
  const v = clamp(t);

  return v * v * (3 - 2 * v);
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

const digits = glyphs.map(rows => {
  const cells = [];

  for (const row of rows) {
    for (let bit = 8; bit >= 0; bit--) cells.push((row >> bit) & 1);
  }

  return cells;
});

function blendCells(from, to, fraction) {
  const start = digits[from + 1];
  const end = digits[to + 1];

  return start.map((cell, i) => {
    const row = Math.floor(i / 9) / 14;
    const delay = (to > from ? 1 - row : row) * .26;

    return mix(cell, end[i], ease((fraction - delay) / .74));
  });
}

function numeral(g, index, ink, amount, cells = null) {
  const opacity = g.globalAlpha;
  const cell = mix(5.3, 4.7, amount);
  const line = mix(5.55, 4.8, amount);
  const left = mix(168, 180, amount);
  const top = mix(63, 61, amount);

  g.save();
  g.fillStyle = ink;

  for (let place = 0; place < 2; place++) {
    const digit = place ? index + 1 : 0;
    const pixels = cells && place === 1 ? cells : digits[digit];

    for (let row = 0; row < glyphs[digit].length; row++) {
      for (let column = 0; column < 9; column++) {
        const x = left + (place * 11 + column) * cell;
        const y = top + row * line;
        const fill = pixels[row * 9 + column];
        const w = mix(1, cell * .78, fill);
        const h = mix(1, line * .8, fill);
        const alpha = .8 + .2 * ((column + row * 5) % 3) / 2;
        g.globalAlpha = opacity * mix(.21, alpha, fill);
        g.fillRect(x + (1 - fill) * 1.6, y + (1 - fill) * 1.6, w, h);
      }
    }
  }

  g.restore();
}

function layout(layers, width, height, scale, style) {
  const last = layers.length - 1;
  const spread = 56 * ease(layers[last].above.value);
  const cx = width / 2 - (W - H * skew) * scale / 2;
  const cy = height / 2 - (W * tilt + H * depth) * scale / 2;

  for (const layer of layers) {
    const focus = ease(layer.focus.value);
    const above = ease(layer.above.value);
    const peek = ease(layer.hover);
    const pull = mix(33, 10, focus) * peek;
    const dx = (layer.index - last / 2) * 4.5 + 33 - focus * style.slide + above * 4;
    const dy = (last / 2 - layer.index) * style.pitch + spread / 2 - above * 56 - focus * 10;
    layer.restX = cx + scale * dx;
    layer.restY = cy + scale * dy;
    layer.x = layer.restX - scale * pull;
    layer.y = layer.restY + scale * (4 * peek * (1 - focus) - pull * tilt);
  }

  // The selected plate can cover the line of text just beneath it.
  for (let i = 1; i < layers.length; i++) {
    const upper = layers[i];
    const lower = layers[i - 1];

    if (!lower.hover) continue;

    const gap = lower.restY - upper.restY - tilt * (lower.restX - upper.restX);
    const lineHeight = 27 * det * scale;
    upper.y -= ease(lower.hover) * Math.max(0, lineHeight - gap);
  }
}

function pose(layer, phase, width, height, scale, detailWidth, detailHeight, duplicate, exchange) {
  // Lift the angled sheet clear of its slot before turning it toward the reader.
  const lift = ease(phase / .4);
  const turn = ease((phase - .16) / .84);
  const raisedX = Math.max(layer.restX - 18 * scale, (H * skew + 7) * scale);
  const raisedY = Math.max(layer.restY - 34 * scale, 9 * scale);
  const split = ease(duplicate) * ease((phase - .66) / .34);
  const compact = width < 493;
  const reachX = compact ? width * .055 : width * .276;
  const reachY = compact ? 42 : height * .156;
  const dx = reachX * split;
  const dy = reachY * split;
  const pairedWidth = width * (compact ? .96 : .94) - reachX;
  const pairedHeight = height * (compact ? .95 : .90) - reachY;
  const plateWidth = mix(detailWidth, pairedWidth, split);
  const plateHeight = mix(detailHeight, pairedHeight, split);
  const left = (width - plateWidth - dx) / 2;
  const top = (height - plateHeight + dy) / 2;

  // The two plates meet along a shallow arc. At the crossing they share
  // both a position and a velocity, so the visible edge stays continuous.
  const angle = Math.PI * exchange;
  const overlap = Math.sin(angle) ** 2;
  const bend = Math.sin(2 * angle);
  const slideX = dx * overlap * (.32 + .14 * bend);
  const slideY = dy * overlap * (.66 - .19 * bend);
  const x = mix(mix(layer.x, raisedX, lift), left + slideX, turn);
  const y = mix(mix(layer.y, raisedY, lift), top - slideY, turn);
  const a = mix(scale, plateWidth / W, turn);
  const b = tilt * scale * (1 - turn);
  const c = -skew * scale * (1 - turn);
  const d = mix(depth * scale, plateHeight / H, turn);

  return { turn, split, compact, dx, dy, pairedWidth, pairedHeight, plateWidth, plateHeight,
    left, top, overlap, x, y, a, b, c, d };
}
