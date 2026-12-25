// SPDX-License-Identifier: 0BSD
(() => {
  'use strict';

  const host = document.getElementById('ct-orbit');
  const get = (selector) => host.querySelector(selector);
  const runtime = window.ChaldeaPreview;
  const field = get('.wo-field');
  const spaceList = get('.wo-spaces');
  const windowList = get('.wo-apps');
  const canvas = get('.wo-threads');
  const sky = get('.wo-sky');
  const ctx = canvas.getContext('2d');
  const bg = sky.getContext('2d');
  const choose = get('select');
  const status = get('.wo-note');
  const caption = get('.wo-choose span');
  const command = get('.wo-command');
  const undoButton = get('.wo-shift');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const design = { accent: '#ffbf72', fibers: 100, speed: 85, flex: 100, settle: 360, flow: 820, quiet: 26 };
  const names = ['Code', 'Web', 'Media', 'Chat'];
  const apps = [
    ['Neovim', 'init.lua'],
    ['Foot', '~/src'],
    ['Firefox', 'Wayland'],
    ['Zathura', 'guide.pdf'],
    ['Spotify', 'Now playing'],
    ['Signal', 'Messages'],
    ['Slack', 'Development'],
  ];
  const tau = Math.PI * 2;
  const mix = (a, b, k) => a + (b - a) * k;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (u) => clamp(u) ** 2 * (3 - 2 * clamp(u));
  const approach = (ms, lag) => (reduced.matches ? 1 : 1 - Math.exp(-ms / lag));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const rand = (n) => {
    const v = Math.sin(71.34 * n + 78.23) * 39531;
    return v - Math.floor(v);
  };

  let groups = [[0, 1], [2, 3], [4], [5, 6]];
  let active = 0;
  let selected = 0;
  let undo = null;
  let armed = false;
  let pointedControl = null;
  let focusedControl = null;
  let illuminatedSpace = -1;
  const wash = [0, 0, 0, 0];
  const labelStrength = [1, 1, 1, 1];
  let drag = null;
  let flight = null;
  let preview = null;
  let pulse = null;
  let width = 0,
    height = 0,
    unit = 1,
    pixelRatio = 0;
  let visible = true,
    frame = 0,
    previous = 0,
    clock = 0;
  let accent = [255, 191, 114];
  const light = [0, 0, 0, 0];
  const gold = [1, 0, 0, 0];
  const entry = [1, 1, 1, 1];
  let crossing = null;
  let requested = active;
  let hubLight = 0;
  let arcTable = [];
  const opacity = [1, 1, 1, 1];
  const lavender = [205, 199, 235];
  const ink = (v, base = lavender) =>
    'rgb(' + base.map((value, i) => Math.round(mix(value, accent[i], v))).join(',') + ')';
  const positions = apps.map(() => ({
    group: -1,
    arc: 0,
    target: 0,
    offset: 0,
    label: 0,
    layer: 1,
    show: true,
    x: 0,
    y: 0,
    lit: 0,
    highlighted: false,
    shine: 0,
    spread: 1,
    textX: 0,
    textY: 0,
  }));
  const nearestGroup = (i) => groups.findIndex((row) => row.includes(i));
  const snapshot = () => ({ groups: groups.map((row) => row.slice()), active, selected });

  // A single coordinate on a petal drives its braid, moving glints and window knots.
  const curves = [
    [0, 0, 51, -18, 152, -4, 168, 78],
    [168, 78, 183, 131, 141, 164, 78, 156],
    [78, 156, 17, 146, -1, 58, 0, 0],
  ];
  const slots = [[], [0.566], [0.665, 0.339], [0.725, 0.509, 0.288]];
  const overflowArcs = [0.855, 0.161, 0.616, 0.398];
  const slot = (count, index) => slots[Math.min(3, count)][index];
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

  function makeButton(className) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;

    return button;
  }

  function trackPreview(button, target) {
    button.onpointerenter = (event) => {
      if (drag || event.pointerType === 'touch' || event.buttons) return;

      focusedControl = null;
      pointedControl = target;
      request();
    };

    button.onpointerleave = () => {
      if (pointedControl === target) pointedControl = null;
      request();
    };

    button.onfocus = () => {
      if (drag || !button.matches(':focus-visible')) return;

      pointedControl = null;
      focusedControl = target;
      request();
    };

    button.onblur = () => {
      if (focusedControl === target) focusedControl = null;
      request();
    };
  }

  // Extend the hub's hit area along its own loop. The app buttons sit above it.
  const outline = 'M0 0 ' + curves.map((c) => 'C' + c.slice(2).join(' ')).join(' ') + ' Z';
  const svgNamespace = 'http://www.w3.org/2000/svg';

  const spaces = names.map((name, g) => {
    const b = makeButton('wo-space');
    const area = document.createElementNS(svgNamespace, 'svg');
    const path = document.createElementNS(svgNamespace, 'path');
    const number = document.createElement('strong');
    const label = document.createElement('small');

    area.classList.add('wo-area');
    area.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', outline);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke-width', '14');
    area.append(path);

    number.textContent = '0' + (g + 1);
    label.textContent = name;
    b.append(area, number, label);
    spaceList.append(b);
    trackPreview(b, { space: g });

    b.onclick = () => {
      if (drag) return;
      if (armed && selected >= 0) {
        if (g !== active) moveViaKeys(selected, g);
        else {
          armed = false;
          refresh();
        }
        return;
      }

      const team = groups[g];
      if (active === g && team.length > 3) {
        // Window order on screen changes when a hidden member takes a slot.
        const cycle = team.slice().sort((a, b) => a - b);
        focusApp(cycle[(cycle.indexOf(selected) + 1) % cycle.length], g);
      } else {
        focusApp(team[0] ?? -1, g);
      }
    };
    return b;
  });

  const windows = apps.map(([name], i) => {
    const b = makeButton('wo-app');
    const label = document.createElement('span');
    label.textContent = name;
    b.append(label);
    windowList.append(b);
    choose.add(new Option(name, String(i)));
    trackPreview(b, { app: i });
    b.onpointerdown = (event) => pickUp(event, i);
    b.onlostpointercapture = lost;
    b.onclick = (event) => {
      if (event.detail === 0 && !drag) focusApp(i, nearestGroup(i));
    };
    b.oncontextmenu = (event) => {
      if (drag) event.preventDefault();
    };

    return b;
  });

  function refresh() {
    if (active !== requested) switchTo(active);
    const held = !!drag?.live;
    const current = held ? drag.i : selected;
    host.toggleAttribute('data-moving', armed || held);
    field.toggleAttribute('data-grab', !!held);
    for (const [g, b] of spaces.entries()) {
      const count = groups[g].length;
      const target = held && drag.to === g && drag.from !== g;
      b.classList.toggle('wo-hot', !!target);
      b.setAttribute('aria-pressed', String(active === g));
      b.setAttribute('aria-label', (armed ? 'Move to ' : 'Switch to ') + names[g] + ', ' + count + ' windows');
      b.lastElementChild.textContent =
        armed && g !== active ? 'Move here' : names[g] + (count > 3 ? ' +' + (count - 3) : '');
    }

    for (const [i, b] of windows.entries()) {
      const group = names[nearestGroup(i)];
      b.setAttribute('aria-pressed', String(i === current));
      b.setAttribute('aria-label', apps[i][0] + ' on ' + group);
      choose.options[i].textContent = apps[i][0] + '   ·   ' + group;
    }

    choose.selectedIndex = current;
    caption.textContent = apps[current]?.[0] ?? 'No windows';
    command.disabled = current < 0;
    command.textContent = armed || held ? 'Cancel' : 'Move ↗';
    undoButton.hidden = !undo || !!held || armed;
    if (held) {
      status.textContent = preview
        ? '0' + (drag.from + 1) + '  →  0' + (drag.to + 1) + ' / ' + names[drag.to]
        : drag.to === drag.from
          ? 'On ' + names[drag.from]
          : 'Release to cancel';
    } else if (armed) {
      status.textContent = 'Choose a workspace';
    } else if (undo && undo.i === selected) {
      status.textContent = 'Moved to ' + names[active];
    } else {
      status.textContent =
        '0' + (active + 1) + ' / ' + names[active] + (current >= 0 ? ' · ' + apps[current][1] : '');
    }
    request();
  }

  function focusApp(i, g) {
    if (i >= 0 && groups[g].indexOf(i) > 2) {
      const row = groups[g];
      const index = row.indexOf(i);
      [row[index], row[2]] = [row[2], row[index]];
    }
    armed = false;
    selected = i;
    active = g;
    place();
    refresh();
  }

  function place(now = false) {
    if (!width) return;
    for (const [g, b] of spaces.entries()) {
      const c = center(g);
      b.style.left = c.x + 'px';
      b.style.top = c.y + 'px';
      b.firstElementChild.style.transform = 'scale(' + petalX(g) + ',' + petalY(g) + ') translate(-96px,-77px)';
    }
    const rows = preview ? groups.map((row, g) => (g === preview.group ? preview.row : row)) : groups;
    for (const [i, p] of positions.entries()) {
      if (drag?.live && drag.i === i) continue;

      const g = nearestGroup(i);
      const row = rows[g];
      const index = row.indexOf(i);
      const shown = index >= 0 && index < 3;
      const reset = now || p.group !== g || (!p.show && shown);
      p.show = shown;
      p.group = g;
      windows[i].style.pointerEvents = shown ? '' : 'none';
      if (!shown) {
        p.target = overflowArcs[index - 3];
        continue;
      }

      p.target = slot(row.length, index);
      const outside = p.target > 0.4;
      p.label = (g < 2 ? -1 : 1) * (outside ? 24 : -24);
      if (reset) {
        p.arc = p.target;
        if (flight?.i !== i) p.offset = p.label;
        if (now) p.layer = 1;
        windows[i].hidden = false;
      }
    }
    request();
  }

  function targetFor(point, prior) {
    if (point.x < 0 || point.y < 0 || point.x > width || point.y > height) return -1;
    const x = point.x - width * 0.5,
      y = point.y - height * 0.5;
    if (Math.hypot(x, y) < 16) return -1;

    // Hysteresis along the seams prevents a trembling pointer from switching repeatedly.
    const right = Math.abs(x) < 6 && prior >= 0 ? prior % 2 === 1 : x > 0;
    const bottom = Math.abs(y) < 6 && prior >= 0 ? prior >= 2 : y > 0;
    return Number(right) + 2 * Number(bottom);
  }

  function insertion(i, g, tip, prior) {
    const row = groups[g].slice();
    const count = Math.min(3, row.length + 1);
    const preferred = prior?.group === g ? prior.slot : -1;
    let nearest = Infinity,
      index = 0;
    for (let k = 0; k < count; k++) {
      const point = onArc(g, slot(count, k));
      const score = distance(tip, point) - (preferred === k ? 24 : 0);
      if (score < nearest) {
        nearest = score;
        index = k;
      }
    }
    row.splice(index, 0, i);
    return { group: g, row, slot: index, arc: slot(count, index) };
  }

  function local(event) {
    const bounds = field.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function pickUp(event, i) {
    if (drag || !event.isPrimary || event.button !== 0) return;

    const b = windows[i],
      p = positions[i];
    const point = local(event);
    focusedControl = null;
    if (flight) {
      const prior = positions[flight.i];
      prior.arc = prior.target;
      flight = null;
    }
    pulse = null;
    drag = {
      i,
      pointer: event.pointerId,
      live: false,
      from: p.group,
      to: -1,
      start: point,
      ox: p.x,
      oy: p.y,
      arc: p.arc,
      tip: { x: p.x, y: p.y },
      trail: { x: p.x, y: p.y },
      wake: { x: p.x, y: p.y },
      reach: 0,
      travel: 0,
      side: Math.sign(p.label) || -1,
      magnet: null,
    };
    b.setPointerCapture(event.pointerId);
    request();
  }

  function follow(event) {
    if (!drag || drag.pointer !== event.pointerId) return;

    const point = local(event);
    const travel = distance(point, drag.start);
    if (!drag.live && travel < 3) return;

    const old = drag.to;
    if (!drag.live) {
      drag.live = true;
      armed = false;
      pointedControl = null;
      windows[drag.i].classList.add('wo-drag');
    }
    drag.travel = Math.max(drag.travel, travel);
    const bias = 1 - smooth(drag.travel / 35);
    drag.tip.x = clamp(point.x + (drag.ox - drag.start.x) * bias, 10, width - 10);
    drag.tip.y = clamp(point.y + (drag.oy - drag.start.y) * bias, 10, height - 10);
    drag.to = targetFor(point, old);
    const before = preview;
    preview = drag.to >= 0 && drag.to !== drag.from ? insertion(drag.i, drag.to, drag.tip, before) : null;
    if (before?.group !== preview?.group) {
      drag.magnet = preview ? { group: preview.group, arc: preview.arc, alpha: 0 } : null;
    }
    if (before?.group !== preview?.group || before?.slot !== preview?.slot) place();
    if (old !== drag.to || !field.hasAttribute('data-grab')) refresh();
    request();
  }

  function releasePointer() {
    const held = drag;
    drag = null;
    preview = null;
    pointedControl = focusedControl = null;
    const b = windows[held.i];
    b.classList.remove('wo-drag');
    if (b.hasPointerCapture(held.pointer)) b.releasePointerCapture(held.pointer);
    return held;
  }

  function drop(event) {
    if (!drag || event.pointerId !== drag.pointer) return;
    follow(event);
    const target = preview;
    const held = releasePointer();
    if (!held.live) {
      focusApp(held.i, held.from);
      return;
    }
    if (target) commit(held, target);
    else land(held, false);
  }

  function lost(event) {
    if (drag?.pointer === event.pointerId) cancel();
  }

  function cancel() {
    armed = false;
    if (!drag) {
      refresh();
      return;
    }

    const held = releasePointer();
    if (held.live) land(held, false);
    else refresh();
  }

  function commit(held, destination) {
    const { i, from } = held;
    undo = { before: snapshot(), i };
    groups[from] = groups[from].filter((id) => id !== i);
    groups[destination.group] = destination.row;
    active = destination.group;
    selected = i;
    armed = false;
    land(held, true);
  }

  function transfer(i) {
    const p = positions[i];
    return {
      i,
      from: p.group,
      arc: p.arc,
      tip: { x: p.x, y: p.y },
      trail: { x: p.x, y: p.y },
      wake: { x: p.x, y: p.y },
      reach: 0,
    };
  }

  function moveViaKeys(i, g) {
    const held = transfer(i);
    commit(held, insertion(i, g, held.tip, null));
  }

  function land(held, changed) {
    const p = positions[held.i];
    pulse = null;
    const t = performance.now();
    flight = { ...held, changed, startTime: t, duration: 1, amount: 0 };
    place();
    const dest = onArc(p.group, p.target);
    const len = distance(held.tip, dest);
    const ux = (dest.x - held.tip.x) / Math.max(1, len),
      uy = (dest.y - held.tip.y) / Math.max(1, len);
    const transverse = clamp((held.tip.y - held.trail.y) * ux - (held.tip.x - held.trail.x) * uy, -40, 40);
    const arc = clamp(len * 0.12, 0, 26) * (p.group % 2 ? -1 : 1) + transverse * 0.24;
    const momentum = Math.min(12, len * 0.16);
    flight.carryX = clamp((held.tip.x - held.trail.x) * 0.14, -momentum, momentum);
    flight.carryY = clamp((held.tip.y - held.trail.y) * 0.14, -momentum, momentum);
    flight.bend = { x: -uy * arc, y: ux * arc };
    flight.duration = design.settle * clamp(0.65 + len / 260, 0.68, 1.34);
    p.x = held.tip.x;
    p.y = held.tip.y;
    if (reduced.matches) flight = null;
    refresh();
  }

  choose.onchange = () => {
    const i = choose.selectedIndex;
    if (!drag && i >= 0) focusApp(i, nearestGroup(i));
  };
  command.onclick = () => {
    if (armed || drag) cancel();
    else {
      armed = true;
      refresh();
    }
  };
  undoButton.onclick = () => {
    if (!undo || drag) return;
    const held = transfer(undo.i);
    const before = undo.before;
    groups = before.groups.map((row) => row.slice());
    active = before.active;
    selected = before.selected;
    undo = null;
    armed = false;
    land(held, true);
  };
  host.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') cancel();
  });
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!drag || drag.pointer !== event.pointerId) return;
      if (event.pointerType === 'mouse' && !(event.buttons & 1)) cancel();
      else follow(event);
    },
    true,
  );
  window.addEventListener('pointerup', drop, true);
  window.addEventListener('pointercancel', lost, true);
  function leaveField() {
    pointedControl = focusedControl = null;
    if (drag) cancel();
    request();
  }

  window.addEventListener('blur', leaveField);
  field.addEventListener('pointerleave', () => {
    if (!drag) pointedControl = null;
    request();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) leaveField();
    else request();
  });

  const filaments = Array.from({ length: 110 }, (_, n) => ({
    phase: n * 2.399963,
    grit: rand(n + 31) - 0.5,
    weight: 0.24 + 0.42 * rand(n + 215),
    alpha: 0.067 + 0.139 * rand(n + 71) ** 1.6,
  }));

  // Keep the background and the tiny constellations out of the per-frame geometry.
  const clusters = Array.from({ length: apps.length + 1 }, (_, i) => {
    const web = new Path2D(),
      dots = new Path2D();
    const points = [{ x: 0, y: 0 }];
    for (let j = 1; j <= 32; j++) {
      const theta = j * 2.4 + i * 0.68;
      const r = Math.sqrt(j / 32) * (7 + rand(i * 317 + j) * 4);
      const dot = { x: Math.cos(theta) * r, y: Math.sin(theta) * r };
      const radius = 0.53 + rand(i * 49 + j * 17) ** 2 * 1.27;
      let shortest = Infinity,
        other = points[0];
      for (const point of points) {
        const d = distance(point, dot);
        if (d < shortest) {
          shortest = d;
          other = point;
        }
      }
      web.moveTo(other.x, other.y);
      web.lineTo(dot.x, dot.y);
      web.lineTo(dot.x * 0.12, dot.y * 0.12);
      dots.moveTo(dot.x + radius, dot.y);
      dots.arc(dot.x, dot.y, radius, 0, tau);
      points.push(dot);
    }
    return { dots, web, points };
  });

  function resize() {
    const bounds = field.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {
      width = height = 0;

      return;
    }
    if (width === bounds.width && height === bounds.height) {
      resizeCanvases();

      return;
    }
    if (drag) cancel();

    flight = pulse = null;
    width = bounds.width;
    height = bounds.height;
    unit = clamp(width / 411, 0.76, 1);
    arcTable = measureArc();
    place(true);
    paintSky(clamp(window.devicePixelRatio || 1, 2, 4));
  }

  function resizeCanvases() {
    const ratio = clamp(window.devicePixelRatio || 1, 2, 4);

    if (width && height && ratio !== pixelRatio) paintSky(ratio);
  }

  function paintSky(ratio) {
    pixelRatio = ratio;
    canvas.width = sky.width = Math.round(width * ratio);
    canvas.height = sky.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);

    bg.setTransform(sky.width / width, 0, 0, sky.height / height, 0, 0);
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
    previous = 0;
    redraw();
  }

  function bead(x, y, r, alpha, color) {
    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fill();
  }

  function knot(index, x, y, energy, alpha, size) {
    const { web, dots } = clusters[index];
    const color = ink(energy, [237, 234, 252]);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.lineWidth = 0.53;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.globalAlpha = alpha * 0.47;
    ctx.stroke(web);
    ctx.globalAlpha = clamp(alpha);
    ctx.fill(dots);
    bead(0, 0, 2.17 + energy * 0.45, alpha, '#fff4cf');
    ctx.restore();
  }

  // Measure once in screen pixels. Equal advances along a curve then have
  // the same apparent speed around the shoulders and through the narrow hub.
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
    if (reduced.matches || !width) {
      settleSwitch();
      return;
    }
    const source = gold.indexOf(Math.max(...gold));
    const side = source >> 1 === next >> 1 ? 1 : (source & 1) === (next & 1) ? -1 : source < next ? 1 : -1;
    // An interrupted pour starts with the lengths already on screen. An
    // occupied strand keeps its direction, so reversing it never jumps.
    if (gold[source] === 1) entry[source] = side;
    if (gold[next] === 0) entry[next] = side;

    const departed = [];
    for (const [i, p] of positions.entries()) {
      if (p.lit > 0.1 && p.group !== next) departed.push(i);
    }
    const remaining = 1 - gold[next];
    if (remaining < 0.0001 && gold.every((v, g) => g === next || v < 0.0001)) {
      settleSwitch();
      return;
    }

    crossing = {
      source,
      next,
      departed,
      initial: gold.slice(),
      start: performance.now(),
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

  // The preview has its own envelope. It never moves the selection or
  // spends the gold currently flowing through a workspace switch.
  function updatePreview(dt, held) {
    const target = pointedControl ?? focusedControl;
    const app = target?.app ?? -1;
    const node = positions[app];
    const group = target?.space ?? (node?.show ? node.group : -1);
    const blocked = held || armed || flight?.i === app || (crossing && group === active);
    const owner = blocked ? -1 : group;

    if (owner !== illuminatedSpace) {
      spaces[illuminatedSpace]?.removeAttribute('data-lit');
      spaces[owner]?.setAttribute('data-lit', '');
      illuminatedSpace = owner;
    }

    let changing = false;

    for (const [i, p] of positions.entries()) {
      const highlighted = owner >= 0 && p.group === owner && (app < 0 || app === i);

      if (p.highlighted !== highlighted) {
        p.highlighted = highlighted;
        windows[i].toggleAttribute('data-lit', highlighted);
        if (highlighted && p.shine < 0.45) p.spread = reduced.matches ? 1 : 0;
      }

      const goal = Number(highlighted);
      const lag = goal ? 52 : held ? 35 : 82;
      p.shine = nearValue(p.shine, goal, approach(dt, lag));
      if (p.shine > 0 && p.spread < 1) p.spread = reduced.matches ? 1 : clamp(p.spread + dt / 530);
      if (p.shine !== goal || (goal && p.spread < 1)) changing = true;
    }

    return changing;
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
  function traceWindow(g, n, level, i) {
    const p = positions[i];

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
    const dot = clusters[i].points[(n * 3 + 1) % 32];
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
      for (const i of groups[g]) glow += positions[i].shine;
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
          const node = positions[i];
          if (node.shine > 0.005 && flight?.i !== i && drag?.i !== i) {
            traceWindow(g, n, traceLevel, i);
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
    const points = clusters[rope.i].points;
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

  function advanceFlight(ms, dt) {
    const p = positions[flight.i];
    const finish = onArc(p.group, p.target);
    const t = reduced.matches ? 1 : clamp((ms - flight.startTime) / flight.duration);
    flight.amount = t;
    const s = 1 - (1 - t) ** 3 * (1 + 3 * t);
    const arc = 4 * s * (1 - s);
    const coast = 16 * t * (1 - t) ** 3;
    p.x = mix(flight.tip.x, finish.x, s) + flight.bend.x * arc + flight.carryX * coast;
    p.y = mix(flight.tip.y, finish.y, s) + flight.bend.y * arc + flight.carryY * coast;
    smoothTrail(flight, p, dt);

    if (!pulse && flight.changed && t > 0.61 && !reduced.matches) {
      pulse = { g: p.group, arc: p.target, t: 0 };
    }
    if (t >= 1) {
      p.arc = p.target;
      flight = null;
    }
  }

  function draw(ms) {
    frame = 0;
    if (!width || !height) return;

    const dt = previous ? clamp(ms - previous, 1, 48) : 16;
    previous = ms;
    if (!reduced.matches) clock += (dt * 0.001 * design.speed) / 100;
    const held = drag?.live ? drag : null;
    if (held) {
      const p = positions[held.i];
      p.x = held.tip.x;
      p.y = held.tip.y;
      held.reach = mix(held.reach, 1, approach(dt, 51));
      smoothTrail(held, p, dt);
    }
    if (crossing) advanceSwitch(ms);
    if (flight) advanceFlight(ms, dt);
    if (pulse) {
      pulse.t += dt / 495;
      if (pulse.t >= 1 || reduced.matches) pulse = null;
    }
    let settling = updatePreview(dt, held);
    const hoverSpace = (pointedControl ?? focusedControl)?.space ?? -1;
    const tracing = held ? held.to : illuminatedSpace >= 0 ? illuminatedSpace : hoverSpace;
    const moving = held || flight;
    ctx.clearRect(0, 0, width, height);

    for (let g = 0; g < 4; g++) {
      const lifted = held?.from === g;
      const chosen = g === active;
      const pointed = g === tracing;
      const hue = held && pointed ? 0.73 : lifted ? 0.76 : 0;
      const engaged = chosen || pointed || gold[g] > 0.001;
      const owner = illuminatedSpace === g;
      const dim = illuminatedSpace >= 0 && !owner;
      const target = Number(owner);
      let amount = groups[g].length ? 1 : 0.43;
      if (held) amount = pointed ? 1 : lifted ? 0.74 : 0.37;
      else if (owner) amount = 1.23;
      else if (dim) amount = design.quiet / 100;
      else if (engaged) amount = pointed && !chosen ? 1.16 : 1;
      else if (tracing >= 0) amount = 0.55;

      const strength = held ? smooth((distance(held.tip, center(g)) - 19) / 34) : 1;
      const label = dim ? 0.53 : 0.15 + 0.85 * strength;
      light[g] = nearValue(light[g], hue, approach(dt, 82));
      wash[g] = nearValue(wash[g], target, approach(dt, owner ? 68 : 86));
      opacity[g] = nearValue(opacity[g], amount, approach(dt, held ? 82 : owner ? 61 : 85));
      labelStrength[g] = nearValue(labelStrength[g], label, approach(dt, held ? 42 : 80));
      if (light[g] !== hue || wash[g] !== target || opacity[g] !== amount || labelStrength[g] !== label)
        settling = true;
      paintOrbit(g);
      spaces[g].style.opacity = String(labelStrength[g]);
    }

    if (held) {
      stretch(held.from, held.arc, held.tip, held, held.reach, false);
      if (preview) {
        const mark = held.magnet;
        mark.arc = mix(mark.arc, preview.arc, approach(dt, 59));
        mark.alpha = mix(mark.alpha, 1, approach(dt, 72));
        if (Math.abs(mark.arc - preview.arc) > 0.001 || mark.alpha < 0.997) settling = true;
        const target = onArc(mark.group, mark.arc);
        const attraction = 1 - smooth(distance(target, held.tip) / 170);
        const strength = Math.min(1, light[mark.group] * 1.4) * mark.alpha;
        stretch(mark.group, mark.arc, held.tip, held, (0.15 + 0.65 * attraction) * strength, true);
        orbitMark(mark, strength);
      }
      if (held.reach < 0.998 || distance(held.tip, held.wake) > 0.2) settling = true;
    }

    if (flight) {
      const p = positions[flight.i];
      const t = flight.amount;
      const anchor = onArc(flight.from, flight.arc);
      const retract = smooth((t - 0.04) / 0.89);
      const tail = { x: mix(p.x, anchor.x, retract), y: mix(p.y, anchor.y, retract) };
      stretch(flight.from, flight.arc, tail, flight, (1 - retract) * flight.reach, false);
      if (flight.changed) {
        const arc = mix(flight.magnet?.arc ?? p.target, p.target, smooth(t / 0.59));
        stretch(p.group, arc, p, flight, 1 - smooth((t - 0.29) / 0.66), true);
        orbitMark({ group: p.group, arc }, 1 - smooth(t / 0.72));
      }
    }
    if (crossing) drawCurrent();
    knot(apps.length, width / 2, height / 2, 0.68 + 0.32 * hubLight, 0.94, unit * (0.7 + 0.23 * hubLight));
    if (pulse) impact();

    for (const [i, p] of positions.entries()) {
      const el = windows[i];
      const heldHere = held?.i === i;
      const flying = flight?.i === i;
      const mobile = heldHere || flying;
      const visibleLevel = p.show ? 1 : 0;
      p.layer = mix(p.layer, visibleLevel, approach(dt, 58));
      if (!p.show && p.layer < 0.01) {
        el.hidden = true;
        // Windows behind the +N label get their own knots in the gaps.
        if (p.shine > 0.005) {
          const spot = onArc(p.group, p.target);
          knot(i, spot.x, spot.y, 1, p.shine, unit * 0.81);
          bead(spot.x, spot.y, 2 * unit, p.shine, '#fffae1');
        }

        continue;
      }
      if (!mobile && drag?.i !== i) {
        p.arc = mix(p.arc, p.target, approach(dt, 74));
        if (Math.abs(p.arc - p.target) < 0.0001) p.arc = p.target;
        const spot = onArc(p.group, p.arc);
        p.x = spot.x;
        p.y = spot.y;
      }
      const inkLevel = goldAt(p.group, p.arc);
      const arrived = mobile || p.highlighted;
      const owning = !held && i === selected;
      const retiring = crossing?.departed.includes(i) && !owning;
      const strength = arrived ? 1 : owning || retiring ? inkLevel : 0;
      p.lit = mix(p.lit, strength, approach(dt, 48));
      const a = p.layer * (mobile ? 1 : Math.min(1, opacity[p.group]));
      if (heldHere) {
        if (p.y < 38) held.side = 1;
        else if (p.y > height - 38) held.side = -1;
      }
      const goal = heldHere ? held.side * 25 : p.label;
      p.offset = mix(p.offset, goal, approach(dt, 50));
      const align = clamp(p.x, 29, width - 29) - p.x;
      p.textX = align;
      p.textY = clamp(p.y + p.offset, 11, height - 11) - p.y;
      const gap = moving && !mobile ? distance(moving === held ? held.tip : positions[flight.i], p) : 100;
      const textAlpha = (0.39 + 0.61 * a) * p.layer * (0.12 + 0.88 * smooth((gap - 14) / 42));
      el.style.transform =
        'translate3d(' + p.x.toFixed(2) + 'px,' + p.y.toFixed(2) + 'px,0) translate(-50%,-50%)';
      el.style.opacity = String(textAlpha * smooth((Math.abs(p.offset) - 3) / 12));
      el.firstElementChild.style.transform =
        'translateX(-50%) translate3d(' + p.textX.toFixed(2) + 'px,' + p.textY.toFixed(2) + 'px,0)';
      const arrive = pulse?.g === p.group && i === selected ? (1 - pulse.t) ** 2 * 0.16 : 0;
      const ripple = crest(p.group, p.arc);
      const shine = mobile ? 0 : p.shine;
      if (shine > 0.005) appHalo(p);
      knot(
        i,
        p.x,
        p.y,
        Math.max(p.lit, ripple),
        a,
        unit * (0.89 + 0.23 * p.lit + arrive + 0.21 * ripple + 0.18 * shine),
      );
      if (shine > 0.005) bead(p.x, p.y, 2.65 * unit, shine, '#fffae1');

      if (
        p.arc !== p.target ||
        Math.abs(p.lit - strength) > 0.004 ||
        Math.abs(p.layer - visibleLevel) > 0.006 ||
        Math.abs(p.offset - goal) > 0.09
      )
        settling = true;
    }
    if ((visible && !reduced.matches && design.speed > 0) || settling || crossing || flight || pulse) request();
  }

  function request() {
    if (!frame && width && !document.hidden) frame = requestAnimationFrame(draw);
  }

  function redraw() {
    if (frame) cancelAnimationFrame(frame);
    draw(performance.now());
  }

  function applySettings(settings) {
    Object.assign(design, settings);
    host.style.setProperty('--wo-on', design.accent);
    accent = [1, 3, 5].map((i) => parseInt(design.accent.slice(i, i + 2), 16));
    redraw();
  }

  new ResizeObserver(resize).observe(field);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;

    if (visible) {
      previous = 0;
      request();
    }
  }).observe(host);

  reduced.addEventListener('change', request);
  window.addEventListener('resize', resize);

  refresh();
  resize();
  runtime?.watchPixelRatio(resizeCanvases);
  runtime?.connect(applySettings);
})();
