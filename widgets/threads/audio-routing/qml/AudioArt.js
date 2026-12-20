// SPDX-License-Identifier: 0BSD
const tau = Math.PI * 2;

function mix(a, b, amount) {
  return a + (b - a) * amount;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function smooth(value) {
  const t = clamp(value, 0, 1);

  return t * t * (3 - 2 * t);
}

function random(seed) {
  const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;

  return value - Math.floor(value);
}

function makeCluster(seed, count) {
  const dots = [];

  for (let i = 0; i < count; i++) {
    const sequence = seed + i * 4;
    const angle = i * 2.39996 + random(sequence) * 0.36;
    const radius = Math.sqrt((i + 0.25) / count) * (9.9 + random(sequence + 1) * 2.9);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius * 0.93;
    let nearest = { x: 0, y: 0 };
    let distance = x * x + y * y;

    for (const other of dots) {
      const dx = other.x - x;
      const dy = other.y - y;
      const gap = dx * dx + dy * dy;

      if (gap < distance) {
        nearest = other;
        distance = gap;
      }
    }

    dots.push({
      x, y, nearest,
      size: 0.8 + random(sequence + 2) * 1.02,
      bend: random(sequence + 3) - 0.5,
      weight: 0.32 + random(sequence) * 0.56,
    });
  }

  return dots;
}

const streamClusters = Array.from({ length: 16 }, (_, index) => makeCluster(77 + index * 121, 24));
const outputClusters = Array.from({ length: 16 }, (_, index) => makeCluster(591 + index * 151, 29));

function idSeed(id) {
  let seed = 0;

  for (let i = 0; i < id.length; i++) {
    seed = (seed * 31 + id.charCodeAt(i)) >>> 0;
  }

  return seed;
}

function paintNoise(ctx, width, height, grain) {
  ctx.save();
  ctx.fillStyle = '#030306';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#c0b4e0';

  if (grain > 0) {
    const count = Math.min(72000, width * height * 0.24);

    for (let i = 0; i < count; i++) {
      const x = random(i * 4) * width;
      const y = random(i * 4 + 1) * height;
      const size = 0.28 + Math.pow(random(i * 4 + 2), 2) * 0.84;
      const bank = 0.76 + 0.24 * Math.cos(x * 0.028 - y * 0.046);
      ctx.globalAlpha = (0.04 + Math.pow(random(i * 4 + 3), 3) * 0.25) * bank * grain / 100;
      ctx.fillRect(x, y, size, size);
    }
  }

  ctx.restore();
}

function ink(light, bright) {
  const from = bright ? [247, 245, 255] : [198, 192, 232];
  const to = bright ? [255, 217, 147] : [255, 162, 45];

  return 'rgb(' + from.map((value, index) => Math.round(mix(value, to[index], light))).join(',') + ')';
}

function paintCluster(ctx, node, dots, strength, scale) {
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 0.45 * strength;
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = ink(node.light, false);
  ctx.beginPath();

  for (const dot of dots) {
    ctx.moveTo(dot.nearest.x, dot.nearest.y);
    ctx.lineTo(dot.x, dot.y);
    ctx.lineTo(0, 0);
  }

  ctx.stroke();
  ctx.globalAlpha = strength;
  ctx.fillStyle = ink(node.light, true);
  ctx.beginPath();

  for (const dot of dots) {
    ctx.moveTo(dot.x + dot.size, dot.y);
    ctx.arc(dot.x, dot.y, dot.size, 0, tau);
  }

  const core = 2.1 + 0.85 * node.light;
  ctx.moveTo(core, 0);
  ctx.arc(0, 0, core, 0, tau);
  ctx.fill();
  ctx.restore();
}

function cable(stream) {
  const start = { x: stream.x, y: stream.y };
  const end = { x: stream.endX, y: stream.endY };
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const curl = clamp(dy * 0.1, -16, 16);
  const slack = Math.min(1, Math.hypot(dx, dy) / 90);
  const bend = clamp(stream.bend, -46, 46) * slack;

  return {
    start,
    end,
    a: { x: start.x + dx * 0.46, y: start.y - curl + bend * 0.24 },
    b: { x: start.x + dx * 0.54, y: end.y + curl + bend * 0.58 },
  };
}

function onCable({ start, a, b, end }, t) {
  const s = 1 - t;
  const u = s * s * s;
  const v = 3 * s * s * t;
  const w = 3 * s * t * t;
  const z = t * t * t;

  return {
    x: start.x * u + a.x * v + b.x * w + end.x * z,
    y: start.y * u + a.y * v + b.y * w + end.y * z,
  };
}

function strokeCable(ctx, { start, a, b, end }, opacity, weight) {
  ctx.globalAlpha = opacity;
  ctx.lineWidth = weight;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.bezierCurveTo(a.x, a.y, b.x, b.y, end.x, end.y);
  ctx.stroke();
}

function paintSignal(ctx, path, stream, seconds, seed) {
  const { light, volume, fade, opacity } = stream;
  const phase = (seed % 101) / 101 + seconds * (0.16 + 0.43 * volume);
  ctx.fillStyle = '#fff8e7';

  for (const [index, offset] of [0, 0.5, 0.25, 0.75].entries()) {
    const energy = smooth((volume - index * 0.21) / 0.3);

    if (energy === 0) break;

    const t = (phase + offset) % 1;
    const point = onCable(path, t);
    ctx.globalAlpha = opacity * (0.62 + 0.38 * light) * Math.sin(Math.PI * t) * fade * energy;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 0.72 + volume * (0.62 + 0.65 * light), 0, tau);
    ctx.fill();
  }
}

function filament(ctx, stream, source, target, seconds, width, density) {
  const path = cable(stream);
  const { start, end, a, b } = path;
  const { volume, fade, light, opacity } = stream;
  const room = Math.min(1, width / 345, Math.hypot(end.x - start.x, end.y - start.y) / 105);
  const spread = (3 + 77 * Math.pow(volume, 1.65)) * room * (0.72 + 0.28 * fade);
  const strength = (0.32 + light * 0.47) * Math.sqrt(volume) * fade * opacity;
  const visible = smooth(volume * 8) * fade;
  const threads = Math.round(source.dots.length * 1.36 * density / 100);

  if (visible < 1) {
    ctx.strokeStyle = ink(light, true);
    ctx.setLineDash([2, 4]);
    strokeCable(ctx, path, (1 - visible) * (0.22 + light * 0.45) * opacity, 0.88 + 0.2 * light);
    ctx.setLineDash([]);
  }

  if (strength === 0) return;

  ctx.strokeStyle = ink(light, false);

  for (let i = 0; i < threads; i++) {
    const reveal = smooth((volume + 0.23 - (i + 0.5) / threads) / 0.23);

    if (reveal === 0) break;

    const left = source.dots[i % source.dots.length];
    const right = target.dots[(i * 11 + source.seed) % target.dots.length];
    const bend = i < source.dots.length ? left.bend : right.bend;
    const phase = seconds * 3.6 + i * 1.3 + source.seed % 13;
    const sway = 5 * volume * volume * room * fade;
    const startBend = spread * bend + Math.sin(phase) * sway;
    const endBend = -spread * bend * 0.78 + Math.sin(phase - 1.6) * sway;

    ctx.globalAlpha = strength * left.weight * reveal;
    ctx.lineWidth = (i % 6 ? 0.56 : 0.77) + 0.23 * volume + 0.12 * light;
    ctx.beginPath();
    ctx.moveTo(start.x + left.x * source.scale, start.y + left.y * source.scale);
    ctx.bezierCurveTo(
      a.x, a.y + left.y * 0.3 + startBend,
      b.x, b.y + right.y * 0.3 + endBend,
      end.x + right.x * target.scale, end.y + right.y * target.scale,
    );
    ctx.stroke();
  }

  ctx.strokeStyle = ink(light, true);
  const intensity = (0.38 + 0.62 * Math.sqrt(volume)) * (0.71 + 0.29 * light);
  strokeCable(ctx, path, opacity * visible * mix(intensity, 1, light * 0.6), 0.68 + 0.44 * volume + 0.29 * light);
  paintSignal(ctx, path, stream, seconds, source.seed);
}

function paintGraph(ctx, width, height, streams, outputs, seconds, density) {
  if (width <= 0 || height <= 0) return;

  const ports = outputs.map(node => ({
    node,
    dots: outputClusters[idSeed(node.id) % outputClusters.length],
    energy: 0,
    scale: 0.86 + 0.16 * node.light,
  }));
  const inputs = streams.map(stream => {
    const seed = idSeed(stream.id);
    const energy = Math.sqrt(stream.volume) * stream.fade;
    let target = { dots: outputClusters[seed % outputClusters.length], scale: 0.38 };
    let reach = 30;

    for (const port of ports) {
      const distance = Math.hypot(port.node.x - stream.endX, port.node.y - stream.endY);

      if (distance < reach) {
        target = port;
        reach = distance;
      }
    }

    if (reach <= 3) target.energy = Math.max(target.energy, energy);

    return {
      stream, energy, seed, target, reach,
      dots: streamClusters[seed % streamClusters.length],
      scale: 0.83 + 0.24 * energy + 0.13 * stream.light,
    };
  });

  for (const port of ports) port.scale += 0.18 * port.energy;
  inputs.sort((first, second) => first.stream.light - second.stream.light || first.stream.opacity - second.stream.opacity);
  ctx.save();

  for (const input of inputs) {
    const scale = mix(input.target.scale, 0.38, smooth((input.reach - 3) / 24));
    filament(ctx, input.stream, input, { dots: input.target.dots, scale }, seconds, width, density);

    if (input.reach > 3) {
      const { stream } = input;
      const loose = smooth((input.reach - 3) / 24);
      paintCluster(ctx, {
        x: stream.endX, y: stream.endY, light: 1,
      }, input.target.dots, stream.opacity * loose, scale);
    }
  }

  for (const input of inputs) {
    const { stream, energy, dots, scale } = input;
    const strength = (0.31 + 0.69 * Math.min(1, energy * 1.36)) * stream.opacity;
    paintCluster(ctx, stream, dots, strength, scale);
  }

  for (const { node, energy, dots, scale } of ports) {
    const strength = mix(0.36 + 0.64 * Math.min(1, energy * 1.36), 1, node.light * 0.65);
    paintCluster(ctx, node, dots, strength * node.opacity, scale);
  }

  ctx.restore();
}

function paintWave(ctx, width, height, level, mute, seconds) {
  if (width <= 2 || height <= 0) return;

  const center = height / 2;
  const cut = 1 + level * (width - 2);
  const count = Math.max(1, Math.round(width / 3.3));
  const beat = seconds * 2.4;
  const audible = 1 - mute;
  const amplitude = Math.pow(level, 0.78) * audible;
  const lit = [mix(83, 255, audible), mix(77, 188, audible), mix(93, 102, audible)];
  const litInk = 'rgb(' + lit.map(Math.round).join(',') + ')';
  ctx.save();

  for (let i = 0; i < count; i++) {
    const x = (i + 0.5) * width / count;
    const sample = 0.24 + random(171 + i * 4) * 0.76;
    const envelope = 0.68 + 0.21 * Math.sin(i * 0.27 - beat) + 0.11 * Math.cos(i * 0.48 + beat);
    const half = 1.05 + sample * envelope * amplitude * Math.min(14.5, center - 1.05);
    ctx.globalAlpha = smooth((Math.abs(x - cut) - 1.3) / 2.1);
    ctx.fillStyle = x < cut ? litInk : '#534d5d';
    ctx.fillRect(x - 0.8, center - half, 1.6, half * 2);
  }

  const marker = Math.min(15, center);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffdda0';
  ctx.fillRect(cut - 1, center - marker, 2, marker * 2);
  ctx.restore();
}

function cableAt(streams, x, y) {
  let closest = -1;
  let bestGap = Infinity;

  streams.forEach((stream, index) => {
    const path = cable(stream);
    // Loud streams fan out beyond the central curve. Keep the nearest cable at crossings.
    const reach = 12 + 10 * Math.pow(stream.volume, 1.65) * stream.fade;
    let previous = path.start;

    for (let sample = 1; sample <= 32; sample++) {
      const point = onCable(path, sample / 32);
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared
        ? clamp(((x - previous.x) * dx + (y - previous.y) * dy) / lengthSquared, 0, 1)
        : 0;
      const gap = Math.hypot(x - previous.x - dx * fraction, y - previous.y - dy * fraction);

      if (gap < reach && gap < bestGap) {
        bestGap = gap;
        closest = index;
      }

      previous = point;
    }
  });

  return closest;
}
