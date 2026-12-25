// SPDX-License-Identifier: 0BSD
.pragma library

// The preview's cubic orbits and strand geometry, rendered with Qt Canvas.
const tau = Math.PI * 2;
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (u) => clamp(u) ** 2 * (3 - 2 * clamp(u));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const rand = (n) => {
  const v = Math.sin(71.34 * n + 78.23) * 39531;
  return v - Math.floor(v);
};

const curves = [
  [0, 0, 51, -18, 152, -4, 168, 78],
  [168, 78, 183, 131, 141, 164, 78, 156],
  [78, 156, 17, 146, -1, 58, 0, 0],
];
const slots = [[], [0.566], [0.665, 0.339], [0.725, 0.509, 0.288]];
const overflowArcs = [0.855, 0.161, 0.616, 0.398];
const slot = (count, index) => slots[Math.min(3, count)][index];

const filaments = Array.from({ length: 110 }, (_, n) => ({
  phase: n * 2.399963,
  grit: rand(n + 31) - 0.5,
  weight: 0.24 + 0.42 * rand(n + 215),
  alpha: 0.067 + 0.139 * rand(n + 71) ** 1.6,
}));

const clusters = Array.from({ length: 32 }, (_, index) => {
  const points = [{ x: 0, y: 0, r: 0, parent: 0 }];

  for (let j = 1; j <= 32; j++) {
    const theta = j * 2.4 + index * 0.68;
    const radius = Math.sqrt(j / 32) * (7 + rand(index * 317 + j) * 4);
    const point = {
      x: Math.cos(theta) * radius,
      y: Math.sin(theta) * radius,
      r: 0.53 + rand(index * 49 + j * 17) ** 2 * 1.27,
      parent: 0,
    };
    let shortest = Infinity;

    for (let p = 0; p < points.length; p++) {
      const gap = distance(points[p], point);

      if (gap < shortest) {
        shortest = gap;
        point.parent = p;
      }
    }

    points.push(point);
  }

  return points;
});

function seed(id) {
  let hash = 0;

  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;

  return 1 + hash % (clusters.length - 1);
}

function copyPoint(point) {
  return { x: point.x, y: point.y };
}

function quadrant(x, y, w, h, prior = -1) {
  if (x < 0 || y < 0 || x > w || y > h) return -1;

  const dx = x - w / 2;
  const dy = y - h / 2;

  if (Math.hypot(dx, dy) < 16) return -1;

  const right = Math.abs(dx) < 6 && prior >= 0 ? prior % 2 === 1 : dx > 0;
  const bottom = Math.abs(dy) < 6 && prior >= 0 ? prior >= 2 : dy > 0;

  return Number(right) + 2 * Number(bottom);
}

function create() {
  const lavender = [205, 199, 235];
  const light = [0, 0, 0, 0];
  const wash = [0, 0, 0, 0];
  const opacity = [1, 1, 1, 1];
  const labelStrength = [1, 1, 1, 1];
  const gold = [0, 0, 0, 0];
  const entry = [1, 1, 1, 1];
  const reduced = { matches: false };
  let groups = [[], [], [], []];
  let positions = new Map();
  let design = null;
  let active = -1;
  let requested = -1;
  let crossing = null;
  let flight = null;
  let pulse = null;
  let previousHeld = null;
  let hubLight = 0;
  let arcTable = [];
  let accent = [255, 191, 114];
  let clock = 0;
  let width = 0;
  let height = 0;
  let unit = 1;
  let timestamp = 0;
  let ctx;

  const approach = (ms, lag) => reduced.matches ? 1 : 1 - Math.exp(-ms / lag);
  const ink = (value, base = lavender) =>
    'rgb(' + base.map((channel, i) => Math.round(mix(channel, accent[i], value))).join(',') + ')';

  const petalX = (g) => ((g % 2 ? 1 : -1) * width) / 446;
  const petalY = (g) => ((g < 2 ? -1 : 1) * height) / 412;

  function onArc(g, f) {
    const v = (((f % 1) + 1) % 1) * 3;
    const k = Math.floor(v);
    const t = v - k,
      s = 1 - t;
    const c = curves[k];
    const a = s * s * s,
      b = 3 * t * s * s,
      d = 3 * t * t * s,
      e = t * t * t;

    return {
      x: width * 0.5 + petalX(g) * (a * c[0] + b * c[2] + d * c[4] + e * c[6]),
      y: height * 0.5 + petalY(g) * (a * c[1] + b * c[3] + d * c[5] + e * c[7]),
    };
  }

  function center(g) {
    return { x: width * 0.5 + petalX(g) * 96, y: height * 0.5 + petalY(g) * 77 };
  }

  function resize(w, h) {
    if (w === width && h === height) return;

    width = w;
    height = h;
    unit = clamp(width / 411, 0.76, 1);
    arcTable = measureArc();
    flight = null;
  }

  function paintSky(bg, w, h) {
    resize(w, h);
    bg.reset();
    bg.fillStyle = '#020204';
    bg.fillRect(0, 0, width, height);
    bg.fillStyle = '#bab1e0';
    for (let n = 0; n < Math.round(width * height * 0.205); n++) {
      const px = rand(n * 4 + 7) * width,
        py = rand(n * 4 + 8) * height;
      const s = 0.26 + 0.84 * rand(n * 4 + 9) ** 3;
      bg.globalAlpha = 0.026 + 0.29 * rand(n * 4 + 10) ** 3;
      bg.fillRect(px, py, s, s);
    }
    for (let n = 0; n < 2180; n++) {
      const at = onArc(n % 4, rand(n * 6 + 501));
      const r = 0.7 + 18 * rand(n * 6 + 503) ** 1.6;
      const px = at.x + Math.cos(n * 5) * r,
        py = at.y + Math.sin(n * 5) * r;
      const s = 0.35 + rand(n * 6 + 508) ** 3 * 1.21;
      bg.globalAlpha = 0.08 + 0.44 * rand(n * 6 + 506) ** 3;
      bg.fillRect(px, py, s, s);
    }

  }

  function bead(x, y, r, alpha, color) {
    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }

  function knot(index, x, y, energy, alpha, size) {
    const points = clusters[index];
    const color = ink(energy, [237, 234, 252]);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.lineWidth = 0.53;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.47;
    ctx.beginPath();

    for (const dot of points) {
      const parent = points[dot.parent];
      ctx.moveTo(parent.x, parent.y);
      ctx.lineTo(dot.x, dot.y);
      ctx.lineTo(dot.x * 0.12, dot.y * 0.12);
    }

    ctx.stroke();
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();

    for (const dot of points) {
      if (!dot.r) continue;

      ctx.moveTo(dot.x + dot.r, dot.y);
      ctx.arc(dot.x, dot.y, dot.r, 0, tau);
    }

    ctx.fill();
    bead(0, 0, 2.17 + energy * 0.45, alpha, '#fff4cf');
    ctx.restore();
  }

  const slices = 66;
  const strand = new Float32Array(20);
  const sampleX = new Float32Array(slices + 1);
  const sampleY = new Float32Array(slices + 1);

  function measureArc() {
    const table = [];
    let length = 0;
    const sx = width / 446,
      sy = height / 412;
    for (let i = 0; i <= slices; i++) {
      const v = (3 * i) / slices;
      const k = Math.min(2, Math.floor(v));
      const t = v - k,
        s = 1 - t;
      const a = s * s * s,
        b = 3 * s * s * t,
        c = 3 * s * t * t,
        d = t * t * t;
      const r = curves[k];
      const x = r[0] * a + r[2] * b + r[4] * c + r[6] * d;
      const y = r[1] * a + r[3] * b + r[5] * c + r[7] * d;
      const dx = s * s * (r[2] - r[0]) + 2 * s * t * (r[4] - r[2]) + t * t * (r[6] - r[4]);
      const dy = s * s * (r[3] - r[1]) + 2 * s * t * (r[5] - r[3]) + t * t * (r[7] - r[5]);
      const magnitude = Math.max(0.1, Math.hypot(dx, dy));
      const last = table[i - 1];
      if (last) length += Math.hypot((x - last.x) * sx, (y - last.y) * sy);

      table.push({
        a,
        b,
        c,
        d,
        offset: 6 * k,
        x,
        y,
        nx: -dy / magnitude,
        ny: dx / magnitude,
        progress: length,
        compress: 0,
        deflect: 0,
      });
    }
    for (const mark of table) mark.progress /= length;
    return table;
  }

  function along(g, t) {
    const u = clamp(t) * slices;
    const i = Math.min(slices - 1, Math.floor(u));
    const d = mix(arcTable[i].progress, arcTable[i + 1].progress, u - i);
    return entry[g] > 0 ? d : 1 - d;
  }

  function goldAt(g, t) {
    const v = gold[g];
    if (v <= 0 || v >= 1) return v;
    return smooth(0.5 + (v - along(g, t)) / 0.115);
  }

  function crest(g, t) {
    const v = gold[g];
    if (!crossing || v <= 0 || v >= 1) return 0;
    return smooth(1 - Math.abs(v - along(g, t)) / 0.13) * smooth(Math.min(v, 1 - v) / 0.11);
  }

  function settleSwitch() {
    requested = active;
    for (let g = 0; g < 4; g++) gold[g] = Number(g === active);
    crossing = null;
    hubLight = 0;
  }

  function switchTo(next) {
    if (reduced.matches || !width || next < 0 || requested < 0) {
      settleSwitch();
      return;
    }
    const source = gold.indexOf(Math.max(...gold));
    const side = source >> 1 === next >> 1 ? 1 : (source & 1) === (next & 1) ? -1 : source < next ? 1 : -1;
    // An interrupted pour starts with the lengths already on screen. An
    // occupied strand keeps its direction, so reversing it never jumps.
    if (gold[source] === 1) entry[source] = side;
    if (gold[next] === 0) entry[next] = side;

    const remaining = 1 - gold[next];
    if (remaining < 0.0001 && gold.every((v, g) => g === next || v < 0.0001)) {
      settleSwitch();
      return;
    }

    crossing = {
      source,
      next,
      initial: gold.slice(),
      start: timestamp,
      duration: design.flow * (0.56 + 0.44 * Math.sqrt(remaining)),
      phase: 0,
      initialHub: hubLight,
    };
    requested = next;
  }

  function advanceSwitch(ms) {
    const journey = crossing;
    const t = clamp((ms - journey.start) / journey.duration);
    if (t >= 1 || reduced.matches) {
      settleSwitch();
      return;
    }

    journey.phase = t;
    const sending = smooth(t / 0.89);
    const receiving = smooth((t - 0.105) / 0.895);
    for (let g = 0; g < 4; g++) {
      gold[g] = g === journey.next ? mix(journey.initial[g], 1, receiving) : journey.initial[g] * (1 - sending);
    }
    const swell = Math.sin(Math.PI * smooth((t - 0.035) / 0.86));
    hubLight = clamp(journey.initialHub * (1 - smooth(t / 0.24)) + swell * 0.96);
  }

  function prepareFront(g) {
    const amount = gold[g];
    const envelope = smooth(Math.min(amount, 1 - amount) / 0.15);
    const sign = g === active ? 1 : -1;
    for (const mark of arcTable) {
      const distance = entry[g] > 0 ? mark.progress : 1 - mark.progress;
      const gap = (distance - amount) * sign;
      const flank = smooth(1 - Math.abs(gap) / 0.19) * envelope;
      const pin = smooth(Math.min(distance, 1 - distance) / 0.16);
      // The weave gathers at the traveling tip and opens behind it.
      mark.compress = flank * (0.68 + 0.18 * Math.sin(gap * 18));
      mark.deflect = pin * flank * (4.8 * Math.sin(16 * gap + 0.45) + 1.5) * sign;
    }
  }

  function traceSpan(lo, hi) {
    const k = Math.floor(lo);
    const j = Math.min(slices - 1, Math.floor(hi));
    ctx.beginPath();
    ctx.moveTo(mix(sampleX[k], sampleX[k + 1], lo - k), mix(sampleY[k], sampleY[k + 1], lo - k));
    for (let i = k + 1; i <= j; i++) ctx.lineTo(sampleX[i], sampleY[i]);
    ctx.lineTo(mix(sampleX[j], sampleX[j + 1], hi - j), mix(sampleY[j], sampleY[j + 1], hi - j));
    ctx.stroke();
  }

  // Each moving filament uses the very same three cubics as the resting orbit.
  // Fill complementary spans, with a slightly different leading edge per fiber.
  function sweptFiber(g, n, fiber, level, baseInk) {
    const amount = gold[g];
    const spread = smooth(Math.min(amount, 1 - amount) / 0.18);
    const tip = amount + spread * (0.084 * fiber.grit + 0.033 * Math.sin(fiber.phase + amount * 6));
    const cut = entry[g] > 0 ? tip : 1 - tip;
    let split = 0;
    for (let i = 0; i <= slices; i++) {
      const mark = arcTable[i];
      const j = mark.offset;
      const x = mark.a * strand[j] + mark.b * strand[j + 2] + mark.c * strand[j + 4] + mark.d * strand[j + 6];
      const y =
        mark.a * strand[j + 1] + mark.b * strand[j + 3] + mark.c * strand[j + 5] + mark.d * strand[j + 7];
      sampleX[i] = mix(x, mark.x, mark.compress) + mark.nx * mark.deflect;
      sampleY[i] = mix(y, mark.y, mark.compress) + mark.ny * mark.deflect;
      if (i > 0 && mark.progress >= cut && arcTable[i - 1].progress < cut) {
        const last = arcTable[i - 1].progress;
        split = i - 1 + (cut - last) / (mark.progress - last);
      }
    }
    split = clamp(split, 0.0001, slices - 0.0001);
    const forward = entry[g] > 0;
    const opacity = level * fiber.alpha;

    ctx.strokeStyle = baseInk;
    ctx.globalAlpha = clamp(opacity * 1.3);
    ctx.lineWidth = fiber.weight + 0.05;
    if (forward) traceSpan(split, slices);
    else traceSpan(0, split);

    ctx.strokeStyle = design.accent;
    ctx.globalAlpha = clamp(opacity * 1.6);
    ctx.lineWidth = fiber.weight * 1.16 + 0.05;
    if (forward) traceSpan(0, split);
    else traceSpan(split, slices);

    if (n % 5 !== 1) return;
    const i = Math.floor(split);
    const px = mix(sampleX[i], sampleX[i + 1], split - i);
    const py = mix(sampleY[i], sampleY[i + 1], split - i);
    const end = clamp(split + (g === active ? -1 : 1) * entry[g] * (3.5 + 5 * fiber.grit), 0, slices - 0.001);
    ctx.lineWidth = 0.63;
    ctx.globalAlpha = 0.47 * spread;
    ctx.strokeStyle = design.accent;
    traceSpan(Math.min(split, end), Math.max(split, end));
    bead(px, py, 0.58 + fiber.weight * 0.86, 0.82 * spread, '#ffedc7');
  }

  // A single train of points follows the shared seam, including during
  // a diagonal switch. Local positions use each orbit's measured arc length.
  function currentPoint(g, progress, side) {
    const s = clamp(entry[g] > 0 ? progress : 1 - progress);
    let lo = 0,
      hi = slices;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (arcTable[mid].progress <= s) lo = mid;
      else hi = mid;
    }
    const p = arcTable[lo],
      q = arcTable[hi];
    const k = clamp((s - p.progress) / (q.progress - p.progress));
    const offset = side * Math.sin(Math.PI * s) * Math.sin(s * 9.4 + 0.4);
    return {
      x: width * 0.5 + petalX(g) * (mix(p.x, q.x, k) + p.nx * offset),
      y: height * 0.5 + petalY(g) * (mix(p.y, q.y, k) + p.ny * offset),
    };
  }

  function drawCurrent() {
    const { source, next, phase, initial } = crossing;
    if (source === next) return;

    const fraction = smooth(phase);
    const power = Math.sin(Math.PI * phase) * Math.sqrt(initial[source]);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const start = 0.15 + 0.052 * i;
      const side = filaments[i].grit * 17;
      const head = 1.12 * fraction - start;
      const length = 0.043 + filaments[i].weight * 0.076;
      const g = head < 0 ? source : next;
      const local = Math.abs(head);
      const onInk = smooth((gold[g] - local + 0.06) / 0.12);
      if (!onInk || local >= 1) continue;

      const point = currentPoint(g, local, side);
      const brightness = power * onInk;
      let last = point;
      ctx.strokeStyle = design.accent;
      for (let j = 1; j <= 9; j++) {
        const place = head - (length * j) / 9;
        const here = currentPoint(place < 0 ? source : next, Math.abs(place), side);
        ctx.lineWidth = 1.28 - 0.087 * j;
        ctx.globalAlpha = (1 - j / 10) * 0.56 * brightness;
        ctx.beginPath();
        ctx.moveTo(last.x, last.y);
        ctx.lineTo(here.x, here.y);
        ctx.stroke();
        last = here;
      }
      bead(point.x, point.y, 2.9, 0.15 * brightness, design.accent);
      bead(point.x, point.y, 1.45, 0.94 * brightness, '#fff5d6');
    }
    ctx.restore();
  }

  function nearValue(value, goal, weight) {
    const next = mix(value, goal, weight);
    return Math.abs(next - goal) < 0.004 ? goal : next;
  }

  function sampleAt(distance) {
    if (distance <= 0) return 0;
    if (distance >= 1) return slices;

    let lo = 0,
      hi = slices;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (arcTable[mid].progress < distance) lo = mid;
      else hi = mid;
    }
    const start = arcTable[lo].progress;
    return lo + (distance - start) / (arcTable[hi].progress - start);
  }

  // Split a pulse in two at the app’s knot. Both ends run along
  // the actual moving fibers, at matching speeds, until they reach the hub.

  function traceWindow(g, n, level, p) {

    const arc = p.show ? p.arc : p.target;
    const origin = arc * slices;
    const distance = along(g, arc);
    const start = entry[g] > 0 ? distance : 1 - distance;
    const fiber = filaments[n];
    const time = clamp((p.spread - 0.07 * rand(n + 49)) / 0.93);
    const reach = Math.max(start, 1 - start) * (1 - (1 - time) ** 1.6);
    const lo = sampleAt(start - reach),
      hi = sampleAt(start + reach);
    if (hi - lo < 0.001) return;
    const dot = clusters[p.seed][(n * 3 + 1) % 32];
    const pinX = (dot.x * 0.46) / petalX(g);
    const pinY = (dot.y * 0.46) / petalY(g);
    for (let j = 0; j <= slices; j++) {
      const mark = arcTable[j];
      const k = mark.offset;
      const x = mark.a * strand[k] + mark.b * strand[k + 2] + mark.c * strand[k + 4] + mark.d * strand[k + 6];
      const y =
        mark.a * strand[k + 1] + mark.b * strand[k + 3] + mark.c * strand[k + 5] + mark.d * strand[k + 7];
      const pinch = smooth(1 - Math.abs(j - origin) / 7);
      sampleX[j] = mix(x, mark.x + pinX, pinch);
      sampleY[j] = mix(y, mark.y + pinY, pinch);
    }

    const power = clamp(level * p.shine);
    ctx.strokeStyle = design.accent;
    ctx.globalAlpha = power * (0.13 + 0.18 * fiber.weight);
    ctx.lineWidth = 0.46 + fiber.weight * 0.51;
    traceSpan(lo, hi);
    for (const side of [-1, 1]) {
      const head = side < 0 ? lo : hi;
      const inset = side < 0 ? start : 1 - start;
      const fade = smooth((inset - reach) / 0.1);
      if (fade <= 0 || time >= 1) continue;
      const trail = clamp(head - side * (3.4 + 2 * fiber.grit), lo, hi);
      ctx.lineWidth = 0.95;
      ctx.globalAlpha = power * fade * 0.81;
      ctx.strokeStyle = '#fff1cc';
      traceSpan(Math.min(head, trail), Math.max(head, trail));
      const k = Math.min(slices - 1, Math.floor(head));
      const x = mix(sampleX[k], sampleX[k + 1], head - k);
      const y = mix(sampleY[k], sampleY[k + 1], head - k);
      bead(x, y, 0.65 + fiber.weight, fade * power, '#fff4d4');
    }
  }

  function appHalo(p) {
    const power = p.shine;
    const size = unit * (26 + 6 * smooth(p.spread));
    const bloom = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, size);
    bloom.addColorStop(0, design.accent + '8e');
    bloom.addColorStop(0.24, design.accent + '4d');
    bloom.addColorStop(0.63, design.accent + '10');
    bloom.addColorStop(1, design.accent + '00');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = power;
    ctx.fillStyle = bloom;
    ctx.fillRect(p.x - size, p.y - size, 2 * size, 2 * size);
    if (p.spread < 1) {
      ctx.globalAlpha = 0.59 * power * (1 - p.spread) ** 2;
      ctx.strokeStyle = design.accent;
      ctx.lineWidth = 0.76;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (10 + 18 * smooth(p.spread)) * unit, 0, tau);
      ctx.stroke();
    }
    ctx.restore();
  }

  function paintOrbit(g) {
    const count = Math.round(design.fibers * 0.55);
    const amount = gold[g];
    const passing = amount > 0 && amount < 1;
    const previewLight = Math.max(light[g], wash[g] * 0.94);
    const baseInk = ink(previewLight);
    const hue = amount === 1 ? design.accent : baseInk;
    const warm = Math.max(amount, previewLight);
    const lit = wash[g] > 0.002 && !passing;
    if (passing) prepareFront(g);
    const time = clock * 0.62 + 1.43 * g;
    const level = opacity[g];
    const kick = pulse?.g === g ? Math.sin(Math.PI * pulse.t) * (1 - pulse.t) : 0;
    const breathing = 1 + kick * 0.38;
    const countFactor = Math.sqrt(55 / count);
    // Share the extra light between the knots as their pulses overlap.
    let glow = 0;

    if (lit) {
      for (const i of groups[g]) glow += positions.get(i).shine;
    }

    const traceLevel = (level * countFactor) / Math.max(1, glow ** 0.8);

    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.scale(petalX(g), petalY(g));
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = hue;

    for (let n = 0; n < count; n++) {
      const fiber = filaments[n],
        phi = fiber.phase;
      const a = Math.sin(phi + time * 0.58);
      const b = Math.cos(phi - time * 0.36);
      const c = Math.sin(phi * 2 + time * 0.93);
      const fuzz = fiber.grit * 3;
      const x1 = 168 + (10 * a + fuzz) * breathing;
      const y1 = 78 + 22 * b + 4 * c;
      const x2 = 78 + 21 * b;
      const y2 = 156 + (7 * c + fuzz) * breathing;
      const x0 = 5 * Math.sin(phi + time * 0.35);
      const y0 = 6 * Math.sin(phi * 2 + time * 0.4);
      const accentFiber = lit && n % 5 === 2;
      if (passing || accentFiber) {
        strand[0] = x0;
        strand[1] = y0;
        strand[2] = 51 + 17 * a;
        strand[3] = -18 + 9 * b;
        strand[4] = 152 - 25 * b;
        strand[5] = -4 + 23 * c;
        strand[6] = x1;
        strand[7] = y1;
        strand[8] = 183 + 12 * b;
        strand[9] = 131 + 19 * a;
        strand[10] = 141 + 14 * c;
        strand[11] = 164 + 15 * a;
        strand[12] = x2;
        strand[13] = y2;
        strand[14] = 17 + 24 * c;
        strand[15] = 146 + 17 * a;
        strand[16] = -1 + 19 * b;
        strand[17] = 58 + 24 * c;
        strand[18] = x0;
        strand[19] = y0;
        if (passing) {
          sweptFiber(g, n, fiber, level * countFactor, baseInk);
          continue;
        }
        for (const i of groups[g]) {
          const node = positions.get(i);
          if (node.shine > 0.005 && flight?.id !== i && previousHeld?.id !== i) {
            traceWindow(g, n, traceLevel, node);
          }
        }
        ctx.strokeStyle = hue;
      }
      ctx.lineWidth = fiber.weight * (1 + 0.16 * warm) + 0.05;
      ctx.globalAlpha = clamp(level * countFactor * fiber.alpha * (1.3 + 0.3 * warm));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(51 + 17 * a, -18 + 9 * b, 152 - 25 * b, -4 + 23 * c, x1, y1);
      ctx.bezierCurveTo(183 + 12 * b, 131 + 19 * a, 141 + 14 * c, 164 + 15 * a, x2, y2);
      ctx.bezierCurveTo(17 + 24 * c, 146 + 17 * a, -1 + 19 * b, 58 + 24 * c, x0, y0);
      ctx.stroke();
    }
    ctx.restore();

    for (let n = 0; n < 10; n++) {
      const k = (clock * 0.056 * (1 + n * 0.027) + g * 0.13 + rand(n * 7 + 300)) % 1;
      const p = onArc(g, k);
      const twinkle = 0.58 + 0.41 * Math.cos(k * tau * 3) ** 2;
      const signalInk = passing ? ink(Math.max(light[g], goldAt(g, k))) : hue;
      bead(p.x, p.y, n === 0 ? 1.52 : 0.62 + rand(n) * 0.64, level * twinkle, signalInk);
    }
  }

  function trailPoint(a, b, c, d, t) {
    const s = 1 - t;
    return s * s * s * a + 3 * t * s * s * b + 3 * t * t * s * c + t * t * t * d;
  }

  // The pressed knot follows the pointer exactly. Only the two bends have inertia.
  function stretch(g, arc, tip, rope, weight, gather) {
    const anchor = onArc(g, arc);
    const length = distance(anchor, tip);
    if (length < 1 || weight < 0.003) return;

    const force = clamp(length / 155);
    const taut = smooth(length / 41);
    const strain = design.flex / 100;
    const swayX = clamp((rope.wake.x - tip.x) * 0.64, -72, 72) * strain;
    const swayY = clamp((rope.wake.y - tip.y) * 0.64, -72, 72) * strain;
    const curveX = clamp((rope.trail.x - tip.x) * 0.73, -47, 47) * strain;
    const curveY = clamp((rope.trail.y - tip.y) * 0.73, -47, 47) * strain;
    const total = Math.round(design.fibers * (gather ? 0.13 : 0.22));
    const points = clusters[seed(rope.id)];
    const alpha = weight * taut;
    const lift = unit * (4 + 12 * force) * strain;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = design.accent;

    for (const side of [-1, 1]) {
      const span = (0.078 + force * 0.078) * side;
      const base = onArc(g, arc + span);
      const turn = onArc(g, arc + span * 0.91);
      const px = tip.x - base.x,
        py = tip.y - base.y;
      const len = Math.max(1, Math.hypot(px, py));
      const nx = -py / len,
        ny = px / len;
      // Launch the loose fibers tangent to the orbit, then turn toward the hand.
      const handle = clamp(len * 0.35, 11, 77) / Math.max(1, distance(turn, base));
      const bx = base.x + (turn.x - base.x) * handle + swayX * 0.25;
      const by = base.y + (turn.y - base.y) * handle + swayY * 0.25;
      const bow = side * taut * (5 + 12 * force);
      const cx = mix(anchor.x, tip.x, 0.64) + curveX + nx * bow;
      const cy = mix(anchor.y, tip.y, 0.64) + curveY + ny * bow + 24 * force;
      for (let n = 0; n < total; n++) {
        const f = filaments[n];
        const wind = Math.sin(clock * 2.2 + f.phase) * taut;
        const thread = points[(n * 7 + (side === 1 ? 3 : 0)) % points.length];
        const roll = Math.cos(f.phase + clock * 0.54);
        const left = lift * (f.grit * 1.7 + wind * 0.31);
        const right = lift * (roll * 0.77 - wind * 0.22);
        const start = (0.4 + force * 0.6) * 5 * roll;
        const end = (0.34 + 0.36 * force) * unit;
        ctx.globalAlpha = clamp(alpha * (0.14 + 0.16 * (f.grit + 0.5)));
        ctx.lineWidth = 0.31 + f.weight * 0.58;
        ctx.beginPath();
        ctx.moveTo(base.x + nx * start, base.y + ny * start);
        ctx.bezierCurveTo(
          bx + nx * left,
          by + ny * left,
          cx + nx * right,
          cy + ny * right,
          tip.x + thread.x * end,
          tip.y + thread.y * end,
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 0.66 * alpha;
      ctx.lineWidth = 0.83;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.bezierCurveTo(bx, by, cx, cy, tip.x, tip.y);
      ctx.stroke();
      for (let j = 0; j < 3; j++) {
        const t = (clock * 0.93 + j / 3 + side * 0.071 + 1) % 1;
        const x = trailPoint(base.x, bx, cx, tip.x, t);
        const y = trailPoint(base.y, by, cy, tip.y, t);
        bead(x, y, 1.23, alpha * Math.sin(t * Math.PI), '#fff2ca');
      }
    }
    ctx.restore();
  }

  function orbitMark(site, amount) {
    const p = onArc(site.group, site.arc);
    const size = (9 + 1.8 * Math.sin(clock * 5)) * unit;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(clock * 0.89);
    ctx.strokeStyle = design.accent;
    ctx.lineWidth = 1.02;
    ctx.globalAlpha = 0.82 * amount;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, size, (i * tau) / 4, (i * tau) / 4 + 0.98);
      ctx.stroke();
    }
    bead(0, 0, 2.1, 0.88 * amount, design.accent);
    ctx.restore();
  }

  function impact() {
    const k = pulse.t;
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 20; j++) {
        const t = clamp(k - j * 0.012);
        const p = onArc(pulse.g, pulse.arc + sign * 0.42 * (1 - (1 - t) ** 2));
        const a = (1 - k) ** 1.3 * (1 - j / 20);
        bead(p.x, p.y, 0.66 + 1.37 * a, a, j < 4 ? '#fff3c8' : design.accent);
      }
    }
    const at = onArc(pulse.g, pulse.arc);
    ctx.globalAlpha = (1 - k) ** 2 * 0.54;
    ctx.strokeStyle = design.accent;
    ctx.lineWidth = 0.87;
    ctx.beginPath();
    ctx.arc(at.x, at.y, (7 + 27 * (1 - (1 - k) ** 3)) * unit, 0, tau);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function smoothTrail(rope, tip, dt) {
    const fast = approach(dt, 44);
    const slow = approach(dt, 74);
    rope.trail.x = mix(rope.trail.x, tip.x, fast);
    rope.trail.y = mix(rope.trail.y, tip.y, fast);
    rope.wake.x = mix(rope.wake.x, rope.trail.x, slow);
    rope.wake.y = mix(rope.wake.y, rope.trail.y, slow);
  }

  function layout(records, selected, held) {
    const rows = [[], [], [], []];
    const rendered = [[], [], [], []];
    const counts = [0, 0, 0, 0];
    const next = new Map();
    let magnet = null;

    for (const record of records) rows[record.workspace - 1].push(record);

    for (const [g, row] of rows.entries()) {
      counts[g] = row.length;
      const selectedIndex = row.findIndex(record => record.address === selected);

      if (selectedIndex > 2) [row[selectedIndex], row[2]] = [row[2], row[selectedIndex]];

      if (held?.to === g && held.from !== g) {
        const total = Math.min(row.length + 1, 3);
        let targetIndex = 0;
        let nearest = Infinity;

        for (let k = 0; k < total; k++) {
          const gap = distance(onArc(g, slot(total, k)), held.tip);

          if (gap < nearest) {
            nearest = gap;
            targetIndex = k;
          }
        }

        row.splice(targetIndex, 0, null);
        magnet = { group: g, arc: slot(total, targetIndex) };
      }

      for (let i = 0; i < Math.min(row.length, 9); i++) {
        const record = row[i];

        if (!record) continue;

        const shown = i < 3 || held?.id === record.address;
        const target = i < 3 ? slot(row.length, i) : overflowArcs[(i - 3) % overflowArcs.length];
        const offset = (g < 2 ? -1 : 1) * (target > 0.4 ? 24 : -24);
        const point = onArc(g, target);
        const p = positions.get(record.address) ?? {
          x: point.x,
          y: point.y,
          seed: seed(record.address),
          arc: target,
          offset,
          lit: 0,
          shine: 0,
          spread: 0,
        };
        p.record = record;
        p.show = shown;
        p.group = g;
        p.target = target;
        p.label = offset;
        next.set(record.address, p);
        rendered[g].push(record.address);
      }
    }

    positions = next;
    groups = rendered;

    return { counts, magnet };
  }

  function beginLand(held, changed) {
    if (!held?.live) return;

    const point = copyPoint(held.tip);
    flight = {
      id: held.id,
      from: held.from,
      arc: held.arc,
      tip: point,
      trail: copyPoint(previousHeld?.trail ?? point),
      wake: copyPoint(previousHeld?.wake ?? point),
      reach: previousHeld?.reach ?? 1,
      changed,
      start: 0,
    };
    pulse = null;
  }

  function fly(ms, dt) {
    const p = positions.get(flight.id);

    if (!p || reduced.matches) {
      flight = null;

      return;
    }

    const end = onArc(p.group, p.target);
    const length = distance(flight.tip, end);

    if (!flight.start) {
      flight.start = ms;
      flight.duration = design.settle * clamp(0.65 + length / 260, 0.68, 1.34);
    }

    const t = clamp((ms - flight.start) / flight.duration);
    const eased = 1 - (1 - t) ** 3 * (1 + 3 * t);
    const bulge = 4 * eased * (1 - eased) * clamp(length * 0.12, 0, 26);
    const side = p.group % 2 ? -1 : 1;
    p.x = mix(flight.tip.x, end.x, eased) - (end.y - flight.tip.y) / Math.max(1, length) * bulge * side;
    p.y = mix(flight.tip.y, end.y, eased) + (end.x - flight.tip.x) / Math.max(1, length) * bulge * side;
    p.arc = p.target;
    smoothTrail(flight, p, dt);

    if (flight.changed && !pulse && t > 0.61) pulse = { g: p.group, arc: p.target, t: 0 };

    if (t === 1) {
      flight = null;

      return;
    }

    const anchor = onArc(flight.from, flight.arc);
    const retract = smooth((t - 0.04) / 0.89);
    const tail = { x: mix(p.x, anchor.x, retract), y: mix(p.y, anchor.y, retract) };
    stretch(flight.from, flight.arc, tail, flight, (1 - retract) * flight.reach, false);

    if (flight.changed) {
      stretch(p.group, p.target, p, flight, 1 - smooth((t - 0.29) / 0.66), true);
      orbitMark({ group: p.group, arc: p.target }, 1 - smooth(t / 0.72));
    }
  }

  function trace(nodes, group, window, dt) {
    for (const [id, p] of nodes) {
      const lit = group === p.group && (!window || window === id);

      if (lit && p.shine === 0) p.spread = 0;

      p.shine = nearValue(p.shine, Number(lit), approach(dt, lit ? 52 : 82));

      if (p.shine > 0) p.spread = reduced.matches ? 1 : clamp(p.spread + dt / 530);
    }
  }

  function paint(context, w, h, ms, input) {
    resize(w, h);
    ctx = context;
    ctx.reset();
    ctx.clearRect(0, 0, w, h);
    const dt = timestamp ? clamp(ms - timestamp, 1, 48) : 16;
    timestamp = ms;

    if (design?.accent !== input.design.accent) {
      accent = [1, 3, 5].map(i => parseInt(input.design.accent.slice(i, i + 2), 16));
    }

    design = input.design;
    reduced.matches = input.reduced;

    if (!reduced.matches) clock += dt * 0.001 * design.speed / 100;

    active = input.active;
    if (requested !== active) switchTo(active);
    if (crossing) advanceSwitch(ms);

    const held = input.held?.live ? input.held : null;
    const { counts, magnet } = layout(input.windows, input.selected, held);
    const aiming = held?.to ?? -1;
    const tracing = held || input.armed ? -1 : (positions.get(input.hoverWindow)?.group ?? input.hoverSpace);
    trace(positions, tracing, input.hoverWindow, dt);

    if (held) {
      if (previousHeld?.id !== held.id) {
        previousHeld = { id: held.id, trail: copyPoint(held.tip), wake: copyPoint(held.tip), reach: 0 };
      }
      previousHeld.reach = mix(previousHeld.reach, 1, approach(dt, 51));
      smoothTrail(previousHeld, held.tip, dt);
    } else {
      previousHeld = null;
    }

    const spaces = [];

    for (let g = 0; g < 4; g++) {
      const owner = g === tracing;
      const dim = tracing >= 0 && !owner;
      const lifted = g === held?.from;
      const highlighted = !!held && aiming === g;
      const hue = highlighted ? 0.73 : lifted ? 0.76 : 0;
      let amount = counts[g] ? 1 : 0.43;

      if (held) amount = highlighted ? 1 : lifted ? 0.74 : 0.37;
      else if (owner) amount = 1.23;
      else if (dim) amount = design.quiet / 100;

      const c = center(g);
      const strength = held ? smooth((distance(held.tip, c) - 19) / 34) : 1;
      light[g] = nearValue(light[g], hue, approach(dt, 82));
      wash[g] = nearValue(wash[g], Number(owner), approach(dt, owner ? 68 : 86));
      opacity[g] = nearValue(opacity[g], amount, approach(dt, 82));
      labelStrength[g] = nearValue(labelStrength[g], dim ? 0.53 : 0.15 + 0.85 * strength, approach(dt, 70));
      spaces.push({ x: c.x, y: c.y, strength: labelStrength[g] });

      paintOrbit(g);
    }

    if (held) {
      const rope = previousHeld;
      stretch(held.from, held.arc, held.tip, rope, rope.reach, false);

      if (magnet) {
        const target = onArc(magnet.group, magnet.arc);
        const attraction = 1 - smooth(distance(target, held.tip) / 170);
        const strength = Math.min(1, light[magnet.group] * 1.4);
        stretch(magnet.group, magnet.arc, held.tip, rope, (0.15 + 0.65 * attraction) * strength, true);
        orbitMark(magnet, strength);
      }
    }

    if (flight) fly(ms, dt);
    if (crossing) drawCurrent();
    knot(0, w / 2, h / 2, 0.68 + 0.32 * hubLight, 0.94, unit * (0.7 + 0.23 * hubLight));

    if (pulse) {
      pulse.t += dt / 495;

      if (pulse.t >= 1 || reduced.matches) pulse = null;
      else impact();
    }

    const ports = [];

    for (const [id, p] of positions) {
      const lifted = held?.id === id;
      const mobile = lifted || flight?.id === id;

      if (!p.show) {
        if (p.shine > 0.005) {
          const point = onArc(p.group, p.target);
          knot(p.seed, point.x, point.y, 1, p.shine, unit * 0.82);
        }

        continue;
      }

      if (lifted) {
        p.x = held.tip.x;
        p.y = held.tip.y;
      } else if (!mobile) {
        p.arc = mix(p.arc, p.target, approach(dt, 74));
        const point = onArc(p.group, p.arc);
        p.x = point.x;
        p.y = point.y;
      }

      const energy = mobile || p.shine > 0.45 ? 1 : input.selected === id ? goldAt(p.group, p.arc) : 0;
      p.lit = mix(p.lit, energy, approach(dt, 48));
      const alpha = mobile ? 1 : Math.min(1, opacity[p.group]);
      const offset = lifted ? (p.y < 38 ? 25 : p.y > h - 38 ? -25 : Math.sign(p.label) * 25) : p.label;
      p.offset = mix(p.offset, offset, approach(dt, 50));
      const ripple = crest(p.group, p.arc);

      if (!mobile && p.shine > 0.005) appHalo(p);
      knot(p.seed, p.x, p.y, Math.max(p.lit, ripple), alpha, unit * (0.89 + 0.23 * p.lit + 0.21 * ripple));
      if (!mobile && p.shine > 0.005) bead(p.x, p.y, 2.65 * unit, p.shine, '#fffae1');

      ports.push({
        id,
        name: p.record.name,
        title: p.record.title,
        group: p.group,
        arc: p.arc,
        x: p.x,
        y: p.y,
        labelX: clamp(p.x, 29, w - 29),
        labelY: clamp(p.y + p.offset, 11, h - 11),
        opacity: 0.39 + 0.61 * alpha,
        lit: mobile || p.shine > 0.45 || input.selected === id,
        lifted,
      });
    }

    return { spaces, ports, tracing, animating: !!crossing || !!flight || !!pulse };
  }

  function hitSpace(x, y) {
    const group = quadrant(x, y, width, height);

    if (group < 0) return -1;

    const c = center(group);
    if (Math.abs(x - c.x) < 35 && Math.abs(y - c.y) < 30) return group;

    // The hit area follows the cubic loop including its braided edges.
    let inside = false;
    let previous = onArc(group, 0);

    for (let i = 1; i <= 30; i++) {
      const point = onArc(group, i / 30);

      if (distance(point, { x, y }) < 8) return group;

      if ((point.y > y) !== (previous.y > y) &&
          x < (previous.x - point.x) * (y - point.y) / (previous.y - point.y) + point.x) {
        inside = !inside;
      }

      previous = point;
    }

    return inside ? group : -1;
  }

  return { paint, paintSky, beginLand, hitSpace };
}
