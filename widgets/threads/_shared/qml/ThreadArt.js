// SPDX-License-Identifier: 0BSD
const tau = 2 * Math.PI;
const center = { x: 364, y: 378 };

// Each pair of points gives the root and centre of one cluster, in paper coordinates.
const filesLayout = [
  [359, 156, 364, 184],
  [240, 249, 251, 267],
  [549, 206, 531, 232],
  [81, 434, 108, 438],
  [670, 397, 653, 413],
  [559, 530, 542, 521],
  [198, 598, 220, 596],
];

const radialLayout = [
  [309, 202, 302, 212],
  [466, 211, 459, 219],
  [590, 312, 578, 318],
  [573, 475, 563, 466],
  [468, 559, 461, 546],
  [271, 594, 278, 578],
  [142, 462, 155, 457],
  [175, 280, 188, 290],
];
// End points, number of fine threads, their two control points, base opacity.
const fileLinks = [
  [0, 1, 6, 329, 219, 303, 230, 0.19],
  [0, 3, 3, 301, 255, 197, 382, 0.18],
  [0, 5, 8, 367, 299, 443, 433, 0.19],
  [1, 2, 7, 355, 228, 464, 225, 0.22],
  [1, 3, 8, 223, 319, 185, 399, 0.23],
  [1, 5, 25, 323, 299, 494, 465, 0.32],
  [2, 5, 28, 476, 285, 471, 431, 0.3],
  [2, 6, 7, 417, 362, 335, 452, 0.19],
  [3, 5, 16, 193, 393, 487, 479, 0.26],
  [4, 5, 5, 621, 413, 575, 467, 0.27],
  [5, 6, 24, 451, 564, 279, 564, 0.37],
];

function randomSource(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;

    return seed / 4294967296;
  };
}

function clusterLayout(count, detail, random) {
  if (!detail && count === filesLayout.length) return filesLayout;
  if (detail && count === radialLayout.length - 1) return radialLayout.slice(1);
  if (!detail && count === 1) return [[346, 367, 364, 378]];

  const start = -Math.PI / 2 + (random() - 0.5) * 0.38;

  return Array.from({ length: count }, (_, index) => {
    const angle = start + (index * tau) / count;
    const x = center.x + Math.cos(angle) * (193 + random() * 30);
    const y = center.y + Math.sin(angle) * (162 + random() * 42);

    return [x - Math.cos(angle) * 20, y - Math.sin(angle) * 20, x, y];
  });
}

function makeScene(items, detail, seed) {
  const random = randomSource(seed >>> 0);
  const layout = clusterLayout(items.length, detail, random);
  const nodes = items.map((item, index) => {
    const [x, y, cx, cy] = layout[index];
    const count = item.folder
      ? Math.min(38, 7 + Math.round(Math.sqrt(Math.max(0, item.count)) * 3))
      : 6 + Math.floor(random() * 17);
    const spread = detail ? 11 + Math.sqrt(count) * 1.8 : 13 + Math.min(26, count * 0.89);
    const amber = item.accent || (detail && (index === 0 || index === 4));
    const dots = Array.from({ length: count }, (_, dotIndex) => {
      const angle = dotIndex * 2.399963 + random() * 0.53;
      const radius = Math.sqrt((dotIndex + 0.5) / count) * spread * (0.88 + 0.24 * random());
      const size = detail ? 1.33 + random() * 1.36 : 1.12 + Math.pow(random(), 0.58) * 2.11;
      const dx = Math.cos(angle) * radius;
      const dy = Math.sin(angle) * radius * 0.92;

      return { dx, dy, size, phase: random() * tau, x: cx + dx, y: cy + dy };
    });

    return { x, y, cx, cy, dots, spread, amber };
  });
  const links = detail ? [] : buildThreads(nodes, random);

  return { nodes, links, detail };
}

function linkLayout(nodes) {
  if (nodes.length === filesLayout.length) return fileLinks;

  return nodes.slice(1).map((destination, index) => {
    const source = nodes[index];
    const dx = destination.cx - source.cx;
    const dy = destination.cy - source.cy;
    const turn = index % 2 === 0 ? -0.09 : 0.12;

    return [
      index, index + 1, 12 + index * 2,
      source.cx + dx * 0.32 - dy * turn, source.cy + dy * 0.32 + dx * turn,
      source.cx + dx * 0.76 - dy * turn, source.cy + dy * 0.76 + dx * turn,
      0.25,
    ];
  });
}

function buildThreads(nodes, random) {
  return linkLayout(nodes).map(([first, last, count, ax, ay, bx, by, alpha]) => {
    const source = nodes[first];
    const destination = nodes[last];
    const strands = Array.from({ length: count * 2 }, (_, index) => ({
      start: source.dots[Math.floor(random() * source.dots.length)],
      end: destination.dots[Math.floor(random() * destination.dots.length)],
      offset: (random() - 0.5) * 14,
      opacity: alpha * (0.72 + random() * 0.95),
      width: 0.65 + random() * 0.69,
      bright: index % 5 === 0,
    }));

    return { first, last, count, ax, ay, bx, by, strands };
  });
}

function thread(ctx, x, y, u, v, w, z, endX, endY, weight, ink, opacity) {
  ctx.globalAlpha = Math.min(1, opacity);
  ctx.strokeStyle = ink;
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(u, v, w, z, endX, endY);
  ctx.stroke();
}

function drawLinks(ctx, links, nodes, emphasis, dim, dragBend, strength, density) {
  for (const { first, last, count, ax, ay, bx, by, strands } of links) {
    const a = nodes[first];
    const b = nodes[last];
    const selected = Math.max(emphasis[first] || 0, emphasis[last] || 0);
    const power = (1 - 0.83 * dim + 1.25 * selected) * strength;
    const dx = b.cx - a.cx;
    const dy = b.cy - a.cy;
    const bend = dragBend * ((first + last) % 2 ? 0.07 : -0.08);
    const u = ax - dy * bend;
    const v = ay + dx * bend;
    const w = bx - dy * bend;
    const z = by + dx * bend;

    const visible = Math.round(count * density);

    for (let index = 0; index < visible; index++) {
      const { start, end, offset, opacity, width, bright } = strands[index];
      thread(
        ctx,
        start.x,
        start.y,
        u + offset + start.dx * 0.23,
        v + offset + start.dy * 0.24,
        w + offset + end.dx * 0.29,
        z + offset + end.dy * 0.32,
        end.x,
        end.y,
        width,
        a.amber || b.amber ? '#ffbd65' : bright ? '#f7f6ff' : '#c4bde7',
        power * opacity,
      );
    }
  }
}

// One ink line per branch. Only the last part fans out to the individual marks.
function drawBranch(ctx, node, index, focus, dim, bend, strength, density) {
  const endX = node.cx;
  const endY = node.cy;
  const dx = endX - center.x;
  const dy = endY - center.y;
  const turn = [-0.1, 0.051, -0.069, 0.096, -0.094, 0.06, -0.072, 0.085][index] + bend * 0.073;
  const ink = node.amber ? '#ffbb51' : '#e2dff4';
  const power = (1 - dim * 0.71 + focus * 0.71) * strength;
  const u = center.x + dx * 0.32 - dy * turn;
  const v = center.y + dy * 0.32 + dx * turn;
  const w = center.x + dx * 0.76 - dy * turn * 0.78;
  const z = center.y + dy * 0.76 + dx * turn * 0.78;
  const junctionX = (center.x + 3 * u + 3 * w + endX) / 8;
  const junctionY = (center.y + 3 * v + 3 * z + endY) / 8;
  const elbowX = (u + 2 * w + endX) * 0.25;
  const elbowY = (v + 2 * z + endY) * 0.25;
  const leaves = Math.min(Math.round(12 * density), node.dots.length);

  for (let i = 0; i < leaves; i++) {
    const dot = node.dots[Math.floor((i * node.dots.length) / leaves)];
    thread(
      ctx,
      junctionX,
      junctionY,
      elbowX,
      elbowY,
      (w + endX) * 0.5 + dot.dx * 0.39,
      (z + endY) * 0.5 + dot.dy * 0.39,
      dot.x,
      dot.y,
      0.86,
      ink,
      (0.32 + 0.06 * (i % 4)) * power,
    );
  }

  const normal = 1 / Math.max(1, Math.hypot(dx, dy));

  for (const offset of [-1.6, 1.6]) {
    thread(
      ctx,
      center.x,
      center.y,
      u,
      v,
      w - dy * normal * offset,
      z + dx * normal * offset,
      endX,
      endY,
      0.77,
      ink,
      power * 0.42,
    );
  }

  thread(
    ctx,
    center.x,
    center.y,
    u,
    v,
    w,
    z,
    endX,
    endY,
    1.36,
    node.amber ? '#ffd079' : '#eeedf8',
    power * 0.94,
  );
}

function drawMarks(ctx, node, detail, level) {
  if (!detail) {
    ctx.strokeStyle = '#d4d0e9';
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = level * 0.42;
    ctx.beginPath();
    node.dots.forEach((dot, i) => {
      ctx.moveTo(node.x, node.y);
      ctx.lineTo(dot.x, dot.y);

      if (i > 1) ctx.lineTo(node.dots[i - 2].x, node.dots[i - 2].y);
    });
    ctx.stroke();
  }

  ctx.globalAlpha = Math.min(1, level);
  ctx.fillStyle = node.amber ? '#ffb140' : '#f5f4fa';
  ctx.beginPath();

  for (const dot of node.dots) {
    ctx.moveTo(dot.x + dot.size, dot.y);
    ctx.arc(dot.x, dot.y, dot.size, 0, tau);
  }

  ctx.fill();
}

function paintScene(ctx, scene, seconds, emphasis, bend, strength, density) {
  const power = strength / 100;
  const strandDensity = density / 100;
  const drift = scene.detail ? 0.52 : 1.12;
  let dim = 0;

  scene.nodes.forEach((node, index) => {
    dim = Math.max(dim, emphasis[index] || 0);

    for (const dot of node.dots) {
      dot.x = node.cx + dot.dx + Math.sin(seconds * 0.83 + dot.phase) * drift;
      dot.y = node.cy + dot.dy + Math.cos(seconds * 0.77 + dot.phase) * drift;
    }
  });

  ctx.save();

  if (scene.detail) {
    scene.nodes.forEach((node, index) => {
      drawBranch(ctx, node, index, emphasis[index] || 0, dim, bend, power, strandDensity);
    });

    ctx.globalAlpha = Math.min(1, (1 - dim * 0.47) * power);
    ctx.fillStyle = '#f5f4fa';
    ctx.beginPath();
    ctx.arc(center.x, center.y, 3.5, 0, tau);
    ctx.fill();
  } else {
    drawLinks(ctx, scene.links, scene.nodes, emphasis, dim, bend, power, strandDensity);
  }

  scene.nodes.forEach((node, index) => {
    drawMarks(ctx, node, scene.detail, (1 - dim * 0.67 + (emphasis[index] || 0) * 0.67) * power);
  });

  ctx.restore();
}

function paintDust(ctx, width, height, grain) {
  const random = randomSource(110429);
  const groups = [26300, 10800, 6800];

  ctx.save();
  ctx.fillStyle = '#010103';
  ctx.fillRect(0, 0, width, height);
  ctx.scale(width / 728, height / 756);
  ctx.fillStyle = '#bcb8db';

  if (grain > 0) {
    for (let group = 0; group < groups.length; group++) {
      for (let index = 0; index < groups[group]; index++) {
        let x = random() * 728;
        let y = random() * 756;

        if (group > 0) {
          const radius = Math.pow(random(), 0.7);
          const angle = random() * tau;
          x = (group === 1 ? 376 : 571) + Math.cos(angle) * radius * (group === 1 ? 350 : 289);
          y = (group === 1 ? 649 : 89) + Math.sin(angle) * radius * (group === 1 ? 163 : 276) - x * 0.073;
        }

        const size = 0.44 + Math.pow(random(), 2) * 1.93;
        ctx.globalAlpha = (0.038 + Math.pow(random(), 2) * 0.26) * grain / 100;
        ctx.fillRect(x, y, size, size);
      }
    }
  }

  ctx.restore();
}
