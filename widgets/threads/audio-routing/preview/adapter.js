// SPDX-License-Identifier: 0BSD
(() => {
  const root = document.getElementById('patch-audio');
  const graph = root.querySelector('.pa-graph');
  const canvas = root.querySelector('.pa-canvas');
  const context = canvas.getContext('2d');
  const noise = document.createElement('canvas');
  const noiseContext = noise.getContext('2d');
  const volume = root.querySelector('.pa-volume');
  const mute = root.querySelector('.pa-mute');
  const percent = root.querySelector('.pa-percent');
  const source = root.querySelector('.pa-source');
  const destination = root.querySelector('.pa-destination');
  const status = root.querySelector('[role=status]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const streamButtons = [...root.querySelectorAll('.pa-streams .pa-node')];
  const outputButtons = [...root.querySelectorAll('.pa-outputs .pa-node')];
  const wave = root.querySelector('.pa-wave');
  const bars = wave.getContext('2d');
  const tau = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const smooth = (t) => t * t * (3 - 2 * t);
  const outputNames = outputButtons.map((button) => button.textContent.trim());
  const volumeDefaults = [55, 72, 46, 81];
  const design = { density: 120, speed: 120, grain: 95 };

  const streams = streamButtons.map((button, index) => ({
    name: button.textContent.trim(),
    output: [1, 2, 0, 1][index],
    volume: volumeDefaults[index],
    level: volumeDefaults[index] / 100,
    tailLevel: volumeDefaults[index] / 100,
    waveWeight: index === 1 ? 1 : 0,
    waveAmplitude: (volumeDefaults[index] / 100) ** 0.78,
    samples: [],
    openness: 1,
    gain: 1,
    phase: index * 0.217,
    muted: false,
    highlighted: index === 1,
    focus: index === 1 ? 1 : 0,
    trace: 0,
    sweep: 1,
    cluster: makeCluster(77 + index * 121, 24),
    endpoint: null,
    trail: null,
    contacts: [],
    landing: null,
    pickup: null,
    grip: 0,
    path: null,
  }));

  const outputs = outputButtons.map((_, index) => ({
    cluster: makeCluster(591 + index * 151, 29),
    highlighted: index === 2,
    focus: index === 2 ? 1 : 0,
    trace: 0,
    pull: 0,
    flash: 0,
  }));

  let selected = 1;
  let hovered = -1;
  let hoveredOutput = -1;
  let dropOutput = -1;
  let tracing = false;
  let backgroundFade = 0;
  let drag = null;
  let frame = 0;
  let visible = false;
  let width = 0;
  let height = 0;
  let starts = [];
  let ends = [];
  let previousTime = 0;
  let barWidth = 0;
  let barHeight = 0;
  let barCount = 0;
  let displayedVolume = streams[selected].volume;
  let appSwitch = null;
  let playhead = 0;

  function random(seed) {
    const value = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;

    return value - Math.floor(value);
  }

  function nodePoints(buttons, bounds) {
    return buttons.map((button) => {
      const anchor = button.querySelector('.pa-anchor').getBoundingClientRect();

      return { x: anchor.left - bounds.left, y: anchor.top - bounds.top };
    });
  }

  // Every curve ends on a mark in its port. Cache the little web between
  // marks so that neither the cable nor the port reshuffles as it moves.
  function makeCluster(seed, count) {
    const dots = [];
    const marks = new Path2D();
    const web = new Path2D();

    for (let i = 0; i < count; i++) {
      const id = seed + i * 4;
      const angle = i * 2.39996 + random(id) * 0.36;
      const radius = Math.sqrt((i + 0.25) / count) * (9.9 + random(id + 1) * 2.9);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius * 0.93;
      const size = 0.8 + random(id + 2) * 1.02;
      const dot = { x, y, bend: random(id + 3) - 0.5, weight: 0.32 + random(id) * 0.56 };
      marks.moveTo(x + size, y);
      marks.arc(x, y, size, 0, tau);

      let nearest = { x: 0, y: 0 };
      let distance = x * x + y * y;

      for (const other of dots) {
        const gap = (other.x - x) ** 2 + (other.y - y) ** 2;

        if (gap < distance) {
          nearest = other;
          distance = gap;
        }
      }

      web.moveTo(nearest.x, nearest.y);
      web.lineTo(x, y);
      web.lineTo(0, 0);
      dots.push(dot);
    }

    return { dots, marks, web };
  }

  function paintNoise() {
    noise.width = canvas.width;
    noise.height = canvas.height;
    noiseContext.fillStyle = '#030306';
    noiseContext.fillRect(0, 0, noise.width, noise.height);
    noiseContext.setTransform(noise.width / width, 0, 0, noise.height / height, 0, 0);
    noiseContext.fillStyle = '#c0b4e0';

    for (let i = 0; i < width * height * 0.24; i++) {
      const x = random(i * 4) * width;
      const y = random(i * 4 + 1) * height;
      const size = 0.28 + random(i * 4 + 2) ** 2 * 0.84;
      const bank = 0.76 + 0.24 * Math.cos(x * 0.028 - y * 0.046);
      noiseContext.globalAlpha = ((0.04 + random(i * 4 + 3) ** 3 * 0.25) * bank * design.grain) / 100;
      noiseContext.fillRect(x, y, size, size);
    }
  }

  function resizeCanvases() {
    const ratio = window.ChaldeaPreview.pixelRatio(width, height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    paintNoise();

    if (!barWidth || !barHeight) return;

    const waveRatio = window.ChaldeaPreview.pixelRatio(barWidth, barHeight);
    wave.width = Math.round(barWidth * waveRatio);
    wave.height = Math.round(barHeight * waveRatio);
    bars.setTransform(wave.width / barWidth, 0, 0, wave.height / barHeight, 0, 0);
  }

  function resize() {
    const bounds = graph.getBoundingClientRect();

    if (!bounds.width || !bounds.height) return;

    const waveBounds = wave.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    barWidth = waveBounds.width;
    barHeight = waveBounds.height;
    barCount = Math.floor(barWidth / 3.4);
    resizeCanvases();

    starts = nodePoints(streamButtons, bounds);
    ends = nodePoints(outputButtons, bounds);

    for (const [index, stream] of streams.entries()) {
      stream.samples = Array.from({ length: barCount }, (_, i) => 0.2 + 0.8 * random(439 + index * 93 + i));
      stream.endpoint = { ...ends[stream.output] };
      stream.trail = { ...stream.endpoint };
      stream.contacts = outputs[stream.output].cluster.dots.map((dot) => ({ ...dot }));
      stream.landing = null;
      stream.pickup = null;
      stream.grip = 0;
    }

    paint(0);
    requestPaint();
  }

  function ink(focus, bright) {
    const from = bright ? [247, 245, 255] : [198, 192, 232];
    const to = bright ? [255, 217, 147] : [255, 162, 45];

    return 'rgb(' + from.map((v, i) => Math.round(mix(v, to[i], focus))).join(',') + ')';
  }

  function cluster(point, model, light, strength, scale, trace = 0) {
    context.save();
    context.translate(point.x, point.y);
    context.scale(scale, scale);
    context.globalAlpha = 0.45 * strength;
    context.lineWidth = 0.6;
    context.strokeStyle = ink(light, false);
    context.stroke(model.web);
    context.globalAlpha = strength;
    const green = mix(246, 171, light) + 25 * trace;
    const blue = mix(255, 48, light) + 35 * trace;
    context.fillStyle = 'rgb(249,' + Math.min(255, green) + ',' + Math.min(255, blue) + ')';
    context.fill(model.marks);
    context.beginPath();
    context.arc(0, 0, 2.1 + 0.85 * trace, 0, tau);
    context.fillStyle = ink(light, true);
    context.fill();
    context.restore();
  }

  function cable(start, end, trail = end) {
    const dx = end.x - start.x;
    const curl = clamp((end.y - start.y) * 0.1, -16, 16);
    const slack = Math.min(1, Math.hypot(dx, end.y - start.y) / 90);
    const bendX = clamp(trail.x - end.x, -46, 46) * slack;
    const bendY = clamp(trail.y - end.y, -46, 46) * slack;

    return {
      start,
      end,
      a: { x: start.x + dx * 0.46 + bendX * 0.24, y: start.y - curl + bendY * 0.24 },
      b: { x: start.x + dx * 0.54 + bendX * 0.58, y: end.y + curl + bendY * 0.58 },
    };
  }

  function land(stream, output) {
    const from = { ...stream.endpoint };
    const port = ends[output];
    const distance = Math.hypot(port.x - from.x, port.y - from.y);
    const duration = 152 + Math.min(230, distance * 1.25);

    stream.landing = { from, duration, elapsed: 0, changed: stream.output !== output };
  }

  // Split the old cubic at the grab point, keeping the curve on the app side.
  function pickupBend(path, t) {
    const { start, a, b } = path;
    const rest = cable(start, onCable(path, t));
    const x = mix(start.x, a.x, t);
    const y = mix(start.y, a.y, t);

    return {
      ax: x - rest.a.x,
      ay: y - rest.a.y,
      bx: mix(x, mix(a.x, b.x, t), t) - rest.b.x,
      by: mix(y, mix(a.y, b.y, t), t) - rest.b.y,
      elapsed: 0,
    };
  }

  function moveCable(stream, index, held, elapsed) {
    const { endpoint, trail, landing } = stream;
    const port = ends[stream.output];
    const instant = reducedMotion.matches;
    const snapping = held && dropOutput >= 0;
    const target = snapping ? dropOutput : stream.output;

    // Track the hand at the tip. Only the two bends carry momentum.
    if (held) {
      const attraction = snapping ? drag.attraction : 0;
      const engage = instant ? 1 : 1 - Math.exp(-elapsed / 34);
      drag.pull = Math.min(attraction, mix(drag.pull, attraction, engage));
      endpoint.x = mix(drag.point.x, ends[target].x, drag.pull);
      endpoint.y = mix(drag.point.y, ends[target].y, drag.pull);
    } else if (landing) {
      landing.elapsed += elapsed;
      const t = instant ? 1 : Math.min(1, landing.elapsed / landing.duration);
      const settle = 1 - (1 - t) ** 3 * (1 + 3 * t);
      endpoint.x = mix(landing.from.x, port.x, settle);
      endpoint.y = mix(landing.from.y, port.y, settle);

      if (landing.changed && Math.hypot(endpoint.x - port.x, endpoint.y - port.y) < 5) {
        outputs[stream.output].flash = 1;
        landing.changed = false;
      }

      if (t === 1) stream.landing = null;
    }

    const follow = instant ? 1 : 1 - Math.exp(-elapsed / 50);
    trail.x = mix(trail.x, endpoint.x, follow);
    trail.y = mix(trail.y, endpoint.y, follow);
    stream.path = cable(starts[index], endpoint, trail);

    if (stream.pickup) {
      const bend = stream.pickup;
      bend.elapsed += elapsed;
      const keep = instant ? 0 : 1 - smooth(Math.min(1, bend.elapsed / 185));
      stream.path.a.x += bend.ax * keep;
      stream.path.a.y += bend.ay * keep;
      stream.path.b.x += bend.bx * keep;
      stream.path.b.y += bend.by * keep;

      if (!keep) stream.pickup = null;
    }

    // Gather the ends at the cursor, then fan them onto the new port's marks.
    const distance = Math.hypot(endpoint.x - ends[target].x, endpoint.y - ends[target].y);
    const free = held && !snapping ? 1 : smooth(clamp((distance - 3) / 20, 0, 1));
    const gather = instant ? 1 : 1 - Math.exp(-elapsed / 36);
    stream.grip = mix(stream.grip, free, gather);
    const radius = 1 - stream.grip * 0.63;
    const dots = outputs[target].cluster.dots;

    for (const [j, contact] of stream.contacts.entries()) {
      contact.x = mix(contact.x, dots[j].x * radius, gather);
      contact.y = mix(contact.y, dots[j].y * radius, gather);
      contact.bend = mix(contact.bend, dots[j].bend, gather);
    }
  }

  // Light and hit testing use the same cubic as the central thread.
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

  function strokeCable({ start, a, b, end }, opacity, weight) {
    context.globalAlpha = opacity;
    context.lineWidth = weight;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.bezierCurveTo(a.x, a.y, b.x, b.y, end.x, end.y);
    context.stroke();
  }

  function updateLevels(stream, elapsed) {
    const target = stream.volume / 100;

    if (reducedMotion.matches) {
      stream.level = target;
      stream.tailLevel = target;
      stream.openness = stream.muted ? 0 : 1;
    } else {
      // The change reaches the app first, then travels down the cable.
      stream.level = mix(stream.level, target, 1 - Math.exp(-elapsed / 35));
      stream.tailLevel = mix(stream.tailLevel, stream.level, 1 - Math.exp(-elapsed / 76));

      // Reversing mid-fade continues from the current gain and keeps the set volume.
      const step = stream.muted ? -elapsed / 560 : elapsed / 440;
      stream.openness = clamp(stream.openness + step, 0, 1);
    }

    stream.gain = smooth(stream.openness);

    if (!reducedMotion.matches) {
      const speed = (0.00016 + 0.00043 * stream.level) * stream.gain;
      stream.phase = (stream.phase + (elapsed * speed * design.speed) / 100) % 1;
    }
  }

  function signal(stream, opacity) {
    const { path, phase, focus, level, gain, trace, sweep } = stream;
    context.fillStyle = '#fff8e7';

    // Keep the lights on fixed tracks so no light jumps when the level changes.
    for (const [i, offset] of [0, 0.5, 0.25, 0.75].entries()) {
      const light = smooth(clamp((level - i * 0.21) / 0.3, 0, 1));

      if (!light) continue;

      const t = (phase + offset) % 1;
      const point = onCable(path, t);
      const strength = Math.sin(Math.PI * t) * gain * light;

      context.globalAlpha = opacity * (0.62 + 0.38 * focus) * strength;
      context.beginPath();
      context.arc(point.x, point.y, 0.72 + level * (0.62 + 0.65 * focus), 0, tau);
      context.fill();
    }

    if (sweep >= 1 || !trace) return;

    // A single glint follows the live cable from the app to its output.
    const t = smooth(sweep);
    const light = trace * gain * Math.sqrt(level) * Math.sin(sweep * Math.PI);

    for (let i = 0; i < 9; i++) {
      const progress = t - i * 0.009;

      if (progress < 0) break;

      const point = onCable(path, progress);
      const taper = 1 - i / 9;
      context.globalAlpha = light * taper;
      context.beginPath();
      context.arc(point.x, point.y, 0.8 + 1.55 * taper, 0, tau);
      context.fill();
    }
  }

  function filament(index, time) {
    const stream = streams[index];
    const { path, focus, level, tailLevel, gain, trace } = stream;
    const opacity = 1 - 0.86 * (backgroundFade - trace);
    const { start, end, a, b } = path;
    const sourceDots = stream.cluster.dots;
    const targetDots = stream.contacts;
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const room = Math.min(1, width / 345, length / 105);
    const energy = 0.63 * level + 0.37 * tailLevel;
    const spread = room * (0.72 + 0.28 * gain);
    const near = (3 + 77 * level ** 1.65) * spread;
    const far = (3 + 77 * tailLevel ** 1.65) * spread;
    const strength = (0.32 + focus * 0.28 + 0.28 * trace) * Math.sqrt(energy) * gain * opacity;
    const visible = smooth(clamp(energy * 8, 0, 1)) * gain;
    const threads = Math.round((sourceDots.length * 1.36 * design.density) / 100);

    // A muted route stays available to grab even after all the live strands recede.
    if (visible < 1) {
      context.strokeStyle = ink(focus, true);
      context.setLineDash([2, 4]);
      strokeCable(path, (1 - visible) * (0.22 + focus * 0.13 + trace * 0.39) * opacity, 0.88 + 0.2 * trace);
      context.setLineDash([]);
    }

    context.strokeStyle = ink(focus, false);

    for (let i = 0; i < threads; i++) {
      const rank = (i + 0.5) / threads;
      const reveal = smooth(clamp((energy + 0.23 - rank) / 0.23, 0, 1));

      if (!reveal || !strength) break;

      const left = sourceDots[i % sourceDots.length];
      const right = targetDots[(i * 11 + index) % targetDots.length];
      const bend = i < sourceDots.length ? left.bend : right.bend;
      const phase = time * 0.0036 + i * 1.3 + index;
      const sway = 5 * energy * energy * room * gain;
      const startBend = near * bend + Math.sin(phase) * sway;
      const endBend = -far * bend * 0.78 + Math.sin(phase - 1.6) * sway;

      context.globalAlpha = strength * left.weight * reveal;
      context.lineWidth = (i % 6 ? 0.56 : 0.77) + 0.23 * energy + 0.12 * trace;
      context.beginPath();
      context.moveTo(start.x + left.x, start.y + left.y);
      context.bezierCurveTo(
        a.x,
        a.y + left.y * 0.3 + startBend,
        b.x,
        b.y + right.y * 0.3 + endBend,
        end.x + right.x,
        end.y + right.y,
      );
      context.stroke();
    }

    if (visible > 0) {
      context.strokeStyle = ink(focus, true);
      const intensity = (0.38 + 0.62 * Math.sqrt(energy)) * (0.71 + 0.29 * focus);
      strokeCable(
        path,
        opacity * visible * mix(intensity, 1, trace),
        0.68 + 0.44 * energy + focus * 0.13 + 0.27 * trace,
      );
      signal(stream, opacity);
    }

    if (stream.grip > 0.01) {
      context.fillStyle = '#ffc163';
      context.globalAlpha = stream.grip;
      context.beginPath();

      for (const dot of targetDots) {
        context.moveTo(end.x + dot.x + 0.84, end.y + dot.y);
        context.arc(end.x + dot.x, end.y + dot.y, 0.84, 0, tau);
      }

      context.fill();
      context.fillStyle = '#fff2cc';
      context.beginPath();
      context.arc(end.x, end.y, 2.35, 0, tau);
      context.fill();
    }
  }

  function showPercent(value) {
    const text = Math.round(value) + '%';

    if (percent.value !== text) percent.value = text;
  }

  function paintWave(time, elapsed) {
    bars.clearRect(0, 0, barWidth, barHeight);
    const fade = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 36);
    let progress = 1;

    if (appSwitch && !reducedMotion.matches) {
      appSwitch.elapsed += elapsed;
      const t = Math.min(1, appSwitch.elapsed / appSwitch.duration);
      progress = 1 - (1 - t) ** 3 * (1 + 3 * t);
    }

    if (progress === 1) appSwitch = null;

    // Mix live signals so the bars keep moving through a switch, even on reversal.
    let gain = 0;
    displayedVolume = 0;

    for (const [i, stream] of streams.entries()) {
      const target = i === selected ? 1 : 0;
      stream.waveWeight = appSwitch ? mix(appSwitch.from[i], target, progress) : target;
      stream.waveAmplitude = mix(stream.waveAmplitude, stream.level ** 0.78, fade);
      displayedVolume += stream.waveWeight * stream.volume;
      gain += stream.waveWeight * stream.gain;
    }

    showPercent(displayedVolume);
    const beat = time * 0.0024;
    const center = barHeight / 2;
    const cut = 1 + (displayedVolume / 100) * (barWidth - 2);

    const litInk =
      'rgb(' +
      Math.round(mix(83, 255, gain)) +
      ',' +
      Math.round(mix(77, 188, gain)) +
      ',' +
      Math.round(mix(93, 102, gain)) +
      ')';

    for (let i = 0; i < barCount; i++) {
      const x = ((i + 0.5) * barWidth) / barCount;
      let sample = 0;

      for (const stream of streams) {
        sample += stream.samples[i] * stream.waveWeight * stream.waveAmplitude * stream.gain;
      }

      const envelope = 0.68 + 0.21 * Math.sin(i * 0.27 - beat) + 0.11 * Math.cos(i * 0.48 + beat);
      const h = sample * envelope * 14.5 + 1.05;
      bars.globalAlpha = smooth(clamp((Math.abs(x - cut) - 1.3) / 2.1, 0, 1));

      bars.fillStyle = x < cut ? litInk : '#534d5d';
      bars.fillRect(x - 0.8, center - h, 1.6, h * 2);
    }

    // Paint the marker with the fill. The native range keeps the selected app's
    // actual value, so arrow keys never edit an intermediate animation frame.
    bars.globalAlpha = 1;
    bars.fillStyle = '#ffdda0';
    bars.beginPath();
    bars.roundRect(cut - 1, center - 15, 2, 30, 1);
    bars.fill();
  }

  function paint(elapsed) {
    if (!width || !height) return;

    const loose = drag?.moved;

    if (!reducedMotion.matches) playhead += (elapsed * design.speed) / 100;
    const time = reducedMotion.matches ? 0 : playhead;
    const fade = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 82);
    const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / (tracing ? 86 : 114));
    // Fade the background once, independent of the number of connected apps.
    backgroundFade = mix(backgroundFade, tracing ? 1 : 0, ease);
    context.globalAlpha = 1;
    context.drawImage(noise, 0, 0, width, height);

    for (const [i, stream] of streams.entries()) {
      stream.focus = mix(stream.focus, stream.highlighted ? 1 : 0, fade);
      stream.trace = mix(stream.trace, tracing && stream.highlighted ? 1 : 0, ease);
      stream.sweep = reducedMotion.matches ? 1 : Math.min(1, stream.sweep + elapsed / 440);
      updateLevels(stream, elapsed);
      moveCable(stream, i, loose && i === drag.index, elapsed);
    }

    if (loose) {
      context.strokeStyle = '#edc07a';
      context.setLineDash([2, 4]);
      const original = streams[drag.index].output;
      strokeCable(cable(starts[drag.index], ends[original]), 0.57, 0.82);
      context.setLineDash([]);
    }

    for (const foreground of [false, true]) {
      for (const [i, stream] of streams.entries()) {
        if (stream.highlighted === foreground) filament(i, time);
      }
    }

    for (const [i, node] of starts.entries()) {
      const stream = streams[i];
      const energy = Math.sqrt(stream.level) * stream.gain;
      const opacity = 1 - 0.69 * (backgroundFade - stream.trace);
      const strength = mix(0.31 + 0.69 * Math.min(1, energy * 1.36), 1, 0.65 * stream.trace);
      const size = 0.83 + 0.24 * energy + 0.09 * stream.focus + 0.1 * stream.trace;
      cluster(node, stream.cluster, stream.focus, strength * opacity, size, stream.trace);
    }

    for (const [i, node] of ends.entries()) {
      const output = outputs[i];
      output.focus = mix(output.focus, output.highlighted ? 1 : 0, fade);
      output.trace = mix(output.trace, tracing && output.highlighted ? 1 : 0, ease);
      output.flash = reducedMotion.matches ? 0 : Math.max(0, output.flash - elapsed / 310);
      output.pull = mix(output.pull, dropOutput === i ? 1 : 0, fade);
      let energy = output.pull;
      const trace = output.trace;

      for (const stream of streams) {
        if (stream.output !== i) continue;
        energy = Math.max(energy, Math.sqrt(stream.tailLevel) * stream.gain);
      }

      const opacity = 1 - 0.69 * (backgroundFade - trace);
      const strength = mix(0.36 + 0.64 * Math.min(1, energy * 1.36), 1, trace);
      const lift = 0.06 * output.focus + 0.1 * output.pull + 0.14 * Math.sin(output.flash * Math.PI);
      cluster(
        node,
        output.cluster,
        output.focus,
        strength * opacity,
        0.86 + 0.18 * energy + lift + 0.14 * trace,
        trace,
      );
    }

    paintWave(time, elapsed);
  }

  function draw(now) {
    frame = 0;
    const elapsed = previousTime ? clamp(now - previousTime, 0, 56) : 16;
    previousTime = now;
    paint(elapsed);

    if (!reducedMotion.matches) requestPaint();
  }

  function requestPaint() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function showPreview() {
    const loose = Boolean(drag?.moved);
    const active = hovered < 0 ? selected : hovered;
    const byOutput = !loose && hoveredOutput >= 0;
    const indicatedOutput = loose ? dropOutput : byOutput ? hoveredOutput : streams[active].output;
    tracing = !loose && (hovered >= 0 || byOutput);

    root.toggleAttribute('data-tracing', tracing);
    root.toggleAttribute('data-hovering-stream', tracing || loose);

    streamButtons.forEach((button, index) => {
      const stream = streams[index];
      stream.highlighted = byOutput ? stream.output === hoveredOutput : index === active;
      button.toggleAttribute('data-preview', stream.highlighted);
    });

    outputButtons.forEach((button, index) => {
      outputs[index].highlighted = index === indicatedOutput;
      button.toggleAttribute('data-preview', outputs[index].highlighted);
      button.toggleAttribute('data-target', loose && index === dropOutput);
    });
    requestPaint();
  }

  function refreshControls() {
    const stream = streams[selected];

    streamButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selected));
      button.toggleAttribute('data-muted', streams[index].muted);
    });
    outputButtons.forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === stream.output));
    });

    source.textContent = stream.name;
    destination.textContent = outputNames[stream.output];

    if (!appSwitch) showPercent(stream.volume);
    volume.value = String(stream.volume);
    mute.setAttribute('aria-label', 'Mute ' + stream.name);
    mute.setAttribute('aria-pressed', String(stream.muted));
    showPreview();
  }

  function select(index) {
    if (index !== selected && !reducedMotion.matches) {
      const distance = Math.abs(streams[index].volume - displayedVolume);
      appSwitch = {
        from: streams.map((stream) => stream.waveWeight),
        elapsed: 0,
        duration: 310 + 19 * Math.sqrt(distance),
      };
    }

    selected = index;

    if (drag?.moved || hovered !== index) hovered = -1;
    hoveredOutput = -1;
    dropOutput = -1;
    refreshControls();
    status.textContent = source.textContent + ' is routed to ' + destination.textContent + '.';
  }

  function route(index) {
    const stream = streams[selected];
    land(stream, index);

    stream.output = index;
    hovered = -1;

    if (hoveredOutput !== index) hoveredOutput = -1;
    dropOutput = -1;
    refreshControls();
    status.textContent = stream.name + ' routed to ' + destination.textContent + '.';
  }

  function localPoint(event) {
    const bounds = graph.getBoundingClientRect();

    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function wireAt(point) {
    let distance = Infinity;
    let nearest = -1;
    let fraction = 0;

    for (const [i, stream] of streams.entries()) {
      if (!stream.path) continue;

      // Match the desktop grab area as louder threads spread out.
      const reach = 12 + 10 * Math.max(stream.level, stream.tailLevel) ** 1.65 * stream.gain;

      for (let step = 0; step <= 40; step++) {
        const sample = onCable(stream.path, step / 40);
        const gap = Math.hypot(sample.x - point.x, sample.y - point.y);

        if (gap < reach && gap < distance) {
          nearest = i;
          fraction = step / 40;
          distance = gap;
        }
      }
    }

    return { index: nearest, fraction };
  }

  function moveDrag(event, point) {
    drag.point.x = clamp(point.x, 6, width - 6);
    drag.point.y = clamp(point.y, 6, height - 6);
    const radius = event.pointerType === 'touch' ? 38 : 34;
    let next = -1;
    let attraction = 0;

    // The small outer margin keeps a port highlighted through hand tremor.
    // Pull falls to zero there, so the tip is free as soon as it leaves.
    for (const [i, end] of ends.entries()) {
      const distance = Math.hypot(end.x - point.x, end.y - point.y);
      const reach = dropOutput === i ? radius + 4 : radius;

      if (distance >= reach) continue;

      next = i;

      if (i !== drag.origin) attraction = smooth(clamp((radius - distance) / (radius - 8), 0, 1));
      break;
    }

    if (next !== drag.origin) drag.origin = -1;

    // A label is also a drop target, but it never pulls the cable across a row.
    if (next < 0) {
      const label = document.elementFromPoint(event.clientX, event.clientY)?.closest('.pa-outputs .pa-node-label');

      if (label) next = outputButtons.indexOf(label.closest('.pa-node'));
    }

    drag.attraction = attraction;

    if (next !== dropOutput) {
      drag.pull = 0;
      dropOutput = next;
      showPreview();
    } else {
      requestPaint();
    }
  }

  function previewRoute(index, output = -1) {
    if (index === hovered && output === hoveredOutput) return;

    for (const [i, stream] of streams.entries()) {
      if (i === index || stream.output === output) stream.sweep = 0;
    }

    hovered = index;
    hoveredOutput = output;
    showPreview();
  }

  function preview(event) {
    if (drag || event.pointerType === 'touch') return;

    const button = event.target.closest('.pa-node');
    const wire = button ? -1 : wireAt(localPoint(event)).index;
    const next = button ? streamButtons.indexOf(button) : wire;
    const output = outputButtons.indexOf(button);
    graph.toggleAttribute('data-wire', wire >= 0);

    previewRoute(next, output);
  }

  function endDrag(output) {
    const { id, moved, index } = drag;
    drag = null;
    graph.removeAttribute('data-dragging');
    graph.removeAttribute('data-wire');

    if (graph.hasPointerCapture(id)) graph.releasePointerCapture(id);

    if (output >= 0) {
      route(output);
    } else {
      if (moved) land(streams[index], streams[index].output);
      hovered = -1;
      hoveredOutput = -1;
      dropOutput = -1;
      showPreview();
    }
  }

  graph.addEventListener('pointerdown', (event) => {
    if (drag || !event.isPrimary || event.button !== 0) return;

    const point = localPoint(event);
    const button = event.target.closest('.pa-node');
    const output = outputButtons.indexOf(button);
    const wire = button ? null : wireAt(point);
    let index = wire ? wire.index : streamButtons.indexOf(button);

    if (output >= 0) {
      index = streams[selected].output === output ? selected : streams.findIndex((s) => s.output === output);
    }

    if (index < 0) return;

    drag = {
      id: event.pointerId,
      index,
      start: point,
      point: { ...point },
      origin: output,
      moved: false,
      wire,
      pull: 0,
      attraction: 0,
    };
  });

  graph.addEventListener('pointermove', (event) => {
    if (!drag) {
      preview(event);

      return;
    }

    if (event.pointerId !== drag.id) return;

    const point = localPoint(event);

    if (!drag.moved) {
      const threshold = event.pointerType === 'touch' ? 5 : 3;

      if (Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < threshold) return;

      graph.setPointerCapture(event.pointerId);
      graph.setAttribute('data-dragging', '');

      if (graph.contains(document.activeElement)) document.activeElement.blur();

      drag.moved = true;
      const stream = streams[drag.index];
      stream.pickup = drag.wire ? pickupBend(stream.path, drag.wire.fraction) : null;
      stream.landing = null;
      stream.trail = { ...drag.start };
      stream.endpoint = { ...drag.start };
      select(drag.index);
    }

    moveDrag(event, point);
  });

  graph.addEventListener('pointerup', (event) => {
    if (event.pointerId !== drag?.id) return;

    if (drag.moved) {
      moveDrag(event, localPoint(event));
      endDrag(dropOutput);

      return;
    }

    const { wire, index } = drag;
    drag = null;

    if (wire) select(index);
  });

  graph.addEventListener('pointerleave', () => {
    if (drag?.moved) return;

    drag = null;
    graph.removeAttribute('data-wire');
    previewRoute(-1);
  });

  function cancel(event) {
    if (event.pointerId === drag?.id) endDrag(-1);
  }

  graph.addEventListener('pointercancel', cancel);
  graph.addEventListener('lostpointercapture', (event) => {
    if (event.target === graph) cancel(event);
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && drag) endDrag(-1);
  });
  window.addEventListener('blur', () => {
    if (drag) endDrag(-1);
    else previewRoute(-1);
  });

  function bindPreview(button, app, output) {
    button.addEventListener('pointerenter', preview);
    button.addEventListener('focus', () => {
      if (!drag && button.matches(':focus-visible')) previewRoute(app, output);
    });
    button.addEventListener('blur', () => {
      if (!drag && hovered === app && hoveredOutput === output && !button.matches(':hover')) {
        previewRoute(-1);
      }
    });
  }

  streamButtons.forEach((button, index) => {
    bindPreview(button, index, -1);
    button.addEventListener('click', () => select(index));
  });
  outputButtons.forEach((button, index) => {
    bindPreview(button, -1, index);
    button.addEventListener('click', () => route(index));
  });

  function takeFader() {
    appSwitch = null;
    displayedVolume = volume.valueAsNumber;
    showPercent(displayedVolume);
    requestPaint();
  }

  volume.addEventListener('pointerdown', takeFader);
  volume.addEventListener('input', () => {
    streams[selected].volume = volume.valueAsNumber;
    takeFader();
  });
  mute.addEventListener('click', () => {
    const stream = streams[selected];

    stream.muted = !stream.muted;
    refreshControls();
    status.textContent = `${stream.name} ${stream.muted ? 'muted' : 'unmuted'}.`;
  });

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previousTime = 0;
    requestPaint();
  });

  visibility.observe(root);
  new ResizeObserver(resize).observe(graph);
  window.ChaldeaPreview.watchPixelRatio(() => {
    if (!width || !height) return;

    resizeCanvases();
    paint(0);
    requestPaint();
  });
  reducedMotion.addEventListener('change', requestPaint);
  document.addEventListener('visibilitychange', requestPaint);
  refreshControls();

  window.ChaldeaPreview.connect((settings) => {
    const redrawNoise = settings.grain !== design.grain;
    Object.assign(design, settings);

    if (redrawNoise && width && height) paintNoise();

    requestPaint();
  });
})();
