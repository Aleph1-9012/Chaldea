// SPDX-License-Identifier: 0BSD
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const easeOut = (x) => 1 - (1 - x) ** 3;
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

  function createClusters(data, seed) {
    const random = randomSource(seed);
    const detail = data.kind === 'star';

    return data.layout.map(([x, y, cx, cy], index) => {
      const count = data.counts[index];
      const spread = detail ? 11 + Math.sqrt(count) * 1.8 : 13 + Math.min(26, count * 0.89);

      const dots = Array.from({ length: count }, (_, n) => {
        const angle = n * 2.399963 + random() * 0.53;
        const radius = Math.sqrt((n + 0.5) / count) * spread * (0.88 + 0.24 * random());
        const size = detail ? 1.33 + random() * 1.36 : 1.12 + random() ** 0.58 * 2.11;
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius * 0.92;

        return { dx, dy, size, phase: random() * tau, x: cx + dx, y: cy + dy };
      });

      const amber = detail && (index === 0 || index === 4);

      return { x, y, cx, cy, dots, spread, amber, offsetX: 0, offsetY: 0 };
    });
  }

  function buildThreads(nodes, seed) {
    const random = randomSource(seed);

    return fileLinks.map(([first, last, count, ax, ay, bx, by, alpha]) => {
      const source = nodes[first];
      const destination = nodes[last];

      const strands = Array.from({ length: count }, (_, i) => ({
        start: source.dots[Math.floor(random() * source.dots.length)],
        end: destination.dots[Math.floor(random() * destination.dots.length)],
        offset: (random() - 0.5) * 14,
        opacity: alpha * (0.72 + random() * 0.95),
        width: 0.65 + random() * 0.69,
        bright: i % 5 === 0,
      }));

      return { first, last, ax, ay, bx, by, strands };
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

  function drawLinks(ctx, links, nodes, emphasis, dragBend) {
    const dim = Math.max(...emphasis);

    for (const { first, last, ax, ay, bx, by, strands } of links) {
      const a = nodes[first];
      const b = nodes[last];
      const selected = Math.max(emphasis[first], emphasis[last]);
      const power = 1 - 0.83 * dim + 1.25 * selected;
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const bend = dragBend * ((first + last) % 2 ? 0.07 : -0.08);
      const u = ax + a.offsetX * 0.74 + b.offsetX * 0.26 - dy * bend;
      const v = ay + a.offsetY * 0.74 + b.offsetY * 0.26 + dx * bend;
      const w = bx + a.offsetX * 0.26 + b.offsetX * 0.74 - dy * bend;
      const z = by + a.offsetY * 0.26 + b.offsetY * 0.74 + dx * bend;

      for (const { start, end, offset, opacity, width, bright } of strands) {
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
          bright ? '#f7f6ff' : '#c4bde7',
          power * opacity,
        );
      }
    }
  }

  // One ink line per branch. Only the last part fans out to the individual marks.
  function drawBranch(ctx, center, node, index, focus, dim, bend) {
    const endX = node.cx + node.offsetX;
    const endY = node.cy + node.offsetY;
    const dx = endX - center.x;
    const dy = endY - center.y;
    const turn = [-0.1, 0.051, -0.069, 0.096, -0.094, 0.06, -0.072, 0.085][index] + bend * 0.073;
    const ink = node.amber ? '#ffbb51' : '#e2dff4';
    const strength = 1 - dim * 0.71 + focus * 0.71;
    const u = center.x + dx * 0.32 - dy * turn;
    const v = center.y + dy * 0.32 + dx * turn;
    const w = center.x + dx * 0.76 - dy * turn * 0.78;
    const z = center.y + dy * 0.76 + dx * turn * 0.78;
    const junctionX = (center.x + 3 * u + 3 * w + endX) / 8;
    const junctionY = (center.y + 3 * v + 3 * z + endY) / 8;
    const elbowX = (u + 2 * w + endX) * 0.25;
    const elbowY = (v + 2 * z + endY) * 0.25;
    const leaves = Math.min(12, node.dots.length);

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
        (0.32 + 0.06 * (i % 4)) * strength,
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
        strength * 0.42,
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
      strength * 0.94,
    );
  }

  function drawMarks(ctx, node, detail, level) {
    const x = node.x + node.offsetX;
    const y = node.y + node.offsetY;

    if (!detail) {
      ctx.strokeStyle = '#d4d0e9';
      ctx.lineWidth = 0.8;
      ctx.globalAlpha = level * 0.42;
      ctx.beginPath();
      node.dots.forEach((dot, i) => {
        ctx.moveTo(x, y);
        ctx.lineTo(dot.x, dot.y);

        if (i > 1) ctx.lineTo(node.dots[i - 2].x, node.dots[i - 2].y);
      });
      ctx.stroke();
    }

    ctx.globalAlpha = level;
    ctx.fillStyle = node.amber ? '#ffb140' : '#f5f4fa';
    ctx.beginPath();

    for (const dot of node.dots) {
      ctx.moveTo(dot.x + dot.size, dot.y);
      ctx.arc(dot.x, dot.y, dot.size, 0, tau);
    }

    ctx.fill();
  }

  const files = [
    [
      'commuter-2-owner-manual.md',
      '~/Documents/commuter-2-owner-manual.md',
      'Setting|Concept|Procedure|Metric|Product|Part|Error code',
      'Assist level|Ride mode|Brake check|Tire pressure|Commuter 2|Drive unit|E014',
    ],
    [
      'hyprland.conf',
      '~/.config/hypr/hyprland.conf',
      'Monitor|Workspace|Keybind|Input|Theme|Window rule|Startup',
      'eDP-1|Workspace 3|Super + Q|Touchpad|Dusk|Floating|Waybar',
    ],
    [
      'flake.nix',
      '~/dotfiles/flake.nix',
      'Input|Package|Module|Lock|Theme|Service|Overlay',
      'nixpkgs|Neovim|Desktop|flake.lock|Catppuccin|PipeWire|Fonts',
    ],
    [
      'shell.qml',
      '~/.config/quickshell/shell.qml',
      'Screen|Widget|Signal|Asset|Color|Property|Import',
      'DP-2|Clock|onClicked|panel.svg|Accent|Margins|QtQuick',
    ],
    [
      'theme.css',
      '~/.config/waybar/theme.css',
      'Font|State|Selector|Layout|Import|Module|Color',
      'Inter|Focused|#workspaces|Spacing|colors.css|Battery|Foreground',
    ],
    [
      'init.lua',
      '~/.config/nvim/init.lua',
      'Plugin|Command|Keymap|Option|Theme|Buffer|Event',
      'Telescope|Format|Leader + F|Tab width|Nord|Scratch|BufEnter',
    ],
    [
      'release-notes.md',
      '~/Projects/chaldea/docs/release-notes.md',
      'Release|Design|Task|Build|Export|Change|Issue',
      'Next|Storage|Review|Vite|Widget.qml|Retry|Slow loads',
    ],
  ];

  const fileCounts = [8, 17, 20, 12, 5, 36, 14];
  const starCounts = [40, 13, 27, 38, 46, 11, 14, 27];

  function graphData(page, layer, branch) {
    const entry = files[page];
    const labels = entry[2].split('|');
    const title = entry[0];

    if (layer === 0) {
      return {
        kind: 'file',
        layout: filesLayout,
        counts: fileCounts,
        names: labels,
        details: entry[3].split('|'),
        center: title,
      };
    }

    const focal = entry[3].split('|')[branch];
    const neighbours = labels.slice(branch + 1).concat(labels.slice(0, branch));
    const descriptions = entry[3].split('|');
    const data = neighbours.map((name) => descriptions[labels.indexOf(name)]);

    return {
      kind: 'star',
      layout: radialLayout,
      counts: starCounts,
      names: ['Source', ...neighbours, 'Location'],
      details: [title, ...data, entry[1]],
      center: focal,
      group: labels[branch],
    };
  }

  function mountInspector(panel) {
    const el = (selector) => panel.querySelector(selector);
    const field = el('.loom-field');
    const canvas = el('.loom-threads');
    const ctx = canvas.getContext('2d');
    const dust = el('.loom-speck');
    const names = el('.loom-names');
    const result = el('.loom-result');
    const back = el('.loom-return');
    const list = el('.loom-list');
    const matches = el('.loom-matches');
    const filter = el('input');
    const steps = [...panel.querySelectorAll('[data-step]')];
    const zoomButtons = [...el('.loom-zoom').children];
    const pages = files;
    const design = { grain: 100, strength: 100, motion: true };
    const gesture = { angle: 0, scale: 1, x: 0, y: 0 };
    const view = { ...gesture };
    const returnViews = [];

    function rest() {
      spin = 0;
      view.angle = Math.atan2(Math.sin(view.angle), Math.cos(view.angle));
      Object.assign(gesture, { angle: 0, scale: 1, x: 0, y: 0 });
    }

    let page = 0;
    let layer = 0;
    let branch = 0;
    let data;
    let nodes = [];
    let links = [];
    let tags = [];
    let emphasis = [];
    let hover = -1;
    let selected = -1;
    let flight;
    let drag;
    let frame = 0;
    let previousTime = 0;
    let playing = false;
    let width = 0;
    let height = 0;
    let spin = 0;
    let bend = 0;
    let tugIndex = -1;
    let lastPointerTime = 0;
    let labelsMoving = false;
    let hoverDetail = -1;
    const center = { x: 364, y: 378 };
    const origin = center;

    function newTag(label, value, index, icon = false) {
      const tag = document.createElement('button');
      tag.type = 'button';
      tag.className = 'loom-tag cursor-interaction';
      tag.dataset.group = String(index);
      tag.textContent = label;

      if (value !== undefined) {
        const hint = document.createElement('span');

        if (icon) hint.append(el('.loom-link svg').cloneNode(true));
        hint.append(String(value));
        tag.append(hint);
      }

      tag.addEventListener('focus', () => {
        if (tag.matches(':focus-visible')) pointAt(index);
      });
      tag.addEventListener('blur', () => pointAt(-1));
      tag.addEventListener('click', (event) => {
        if (event.detail === 0) choose(index);
      });
      names.append(tag);

      return tag;
    }

    function makeScene(previousView) {
      data = graphData(page, layer, branch);
      nodes = createClusters(data, 500 + page * 73 + layer);
      links = layer ? [] : buildThreads(nodes, 35971 + page);
      emphasis = nodes.map(() => 0);
      spin = 0;
      bend = 0;
      tugIndex = -1;
      names.replaceChildren();
      tags = data.names.map((label, index) => newTag(label, data.counts[index], index, layer === 1));

      if (layer) {
        for (const tag of tags) tag.setAttribute('aria-pressed', 'false');

        const main = newTag(data.center, data.group, nodes.length);
        main.classList.add('is-main');
        main.setAttribute('aria-label', 'Back from ' + data.center);
        tags.push(main);
      }

      back.hidden = layer === 0;
      canvas.setAttribute('aria-label', data.center + ' · ' + data.names.join(', '));
      hover = -1;
      hoverDetail = -1;
      selected = -1;
      result.hidden = true;
      result.classList.remove('is-pinned');

      if (previousView) Object.assign(gesture, previousView);
      else rest();

      Object.assign(view, gesture);
      measureLabels();
      drawSoon();
    }

    function showPage(next) {
      cancelDrag();
      page = clamp(next, 0, pages.length - 1);
      flight = null;
      returnViews.length = 0;
      layer = 0;
      steps[0].disabled = page === 0;
      steps[1].disabled = page === pages.length - 1;

      if (steps.some((button) => button.disabled && button === document.activeElement)) {
        field.focus({ preventScroll: true });
      }

      list.hidden = true;
      makeScene();
    }

    function pointAt(index) {
      if (flight || selected !== -1 || index === hover) return;
      hover = index;

      if (layer > 0) {
        hoverDetail = index >= 0 && index < nodes.length ? index : -1;
        displayDetail(hoverDetail);
      }

      drawSoon();
    }

    function displayDetail(index) {
      result.hidden = index < 0;

      if (index < 0) return;
      const label = document.createElement('small');
      label.textContent = selected >= 0 ? data.center : data.names[index] + ' · ' + data.center;
      result.replaceChildren(data.details[index], label);
    }

    function pinDetail(index) {
      if (selected >= 0) tags[selected].setAttribute('aria-pressed', 'false');
      selected = index;
      hover = index;
      hoverDetail = -1;

      if (index >= 0) tags[index].setAttribute('aria-pressed', 'true');

      result.classList.toggle('is-pinned', index >= 0);
      displayDetail(index);
      drawSoon();
    }

    function travel(next, anchor) {
      if (flight) return;
      const forward = next > layer;

      if (forward) returnViews[layer] = { ...view };

      cancelDrag();
      Object.assign(gesture, view);
      list.hidden = true;
      result.hidden = true;
      const start = performance.now();
      flight = {
        start,
        next,
        entering: false,
        from: projected(anchor.cx ?? anchor.x, anchor.cy ?? anchor.y),
        duration: reduced.matches ? 0 : forward ? 710 : 540,
        previousView: forward ? undefined : returnViews[next],
        keyboard: panel.querySelector(':focus-visible') !== null,
      };
      drawSoon();
    }

    function retreat() {
      if (flight) return;
      if (!list.hidden) {
        list.hidden = true;
        field.focus({ preventScroll: true });

        return;
      }

      if (selected >= 0) {
        pinDetail(-1);

        return;
      }

      if (layer) travel(layer - 1, center);
      else {
        rest();
        drawSoon();
      }
    }

    function choose(index) {
      if (flight || index < 0) return;
      if (layer === 0) {
        branch = index;
        travel(1, nodes[index]);
      } else if (index >= nodes.length) {
        travel(layer - 1, center);
      } else {
        pinDetail(selected === index ? -1 : index);
      }
    }

    function renderMatches() {
      const choices = data.names;
      matches.replaceChildren();
      const term = filter.value.toLowerCase().trim();
      choices.forEach((name, index) => {
        if (!name.toLowerCase().includes(term)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cursor-interaction';
        button.textContent = name;
        const amount = document.createElement('span');
        amount.textContent = data.counts[index];
        button.append(amount);
        button.onclick = () => {
          list.hidden = true;
          choose(index);
        };
        matches.append(button);
      });

      if (!matches.children.length) matches.textContent = 'No matches';
    }

    function toggleList() {
      if (flight) return;
      if (!list.hidden) {
        list.hidden = true;
        field.focus({ preventScroll: true });

        return;
      }

      filter.placeholder = 'Find a group';
      filter.value = '';
      list.hidden = false;
      renderMatches();
      filter.focus({ preventScroll: true });
    }

    filter.oninput = renderMatches;
    filter.onkeydown = (event) => {
      if (event.key === 'Enter') matches.firstElementChild?.click();
    };
    el('.loom-list button').onclick = retreat;
    el('.loom-link').onclick = toggleList;

    function measureLabels() {
      for (const tag of tags) {
        tag.half = ((tag.offsetWidth / 2 + 3) * 728) / Math.max(width, 1);
        tag.rise = ((tag.offsetHeight / 2 + 2) * 756) / Math.max(height, 1);
        tag.adjustY = undefined;
      }
    }

    function resize() {
      const rect = field.getBoundingClientRect();

      if (!rect.width || !rect.height) return;
      width = rect.width;
      height = rect.height;
      const density = window.ChaldeaPreview.pixelRatio(width, height);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      measureLabels();
      drawSoon();
    }

    function projected(x, y) {
      const dx = (x - center.x) * view.scale;
      const dy = (y - center.y) * view.scale;
      const cos = Math.cos(view.angle);
      const sin = Math.sin(view.angle);

      return { x: center.x + view.x + dx * cos - dy * sin, y: center.y + view.y + dx * sin + dy * cos };
    }

    function position(tag, x, y, opacity) {
      tag.style.left = (x / 728) * 100 + '%';
      tag.style.top = (y / 756) * 100 + '%';
      tag.style.opacity = String(opacity);
      tag.style.visibility = opacity > 0.025 ? 'visible' : 'hidden';
    }

    function placeLabels(visibility, dt) {
      labelsMoving = false;
      const dim = Math.max(...emphasis);
      const placed = [];
      const middle = projected(center.x, center.y);
      const small = width < 360;
      const bottom = 756;

      if (layer) {
        const tag = tags[nodes.length];
        const baseline = middle.y + Math.min(74, 48 + tag.rise);
        const inside = middle.x > tag.half && middle.x < 728 - tag.half && baseline > 0 && baseline < bottom;
        position(tag, middle.x, baseline, inside ? visibility * (1 - 0.38 * dim) : 0);

        if (inside) placed.push({ x: middle.x, y: baseline, half: tag.half, rise: tag.rise });
      }

      nodes.forEach((node, i) => {
        const tag = tags[i];
        const spot = projected(node.cx + node.offsetX, node.cy + node.offsetY);
        const dx = spot.x - middle.x;
        const dy = spot.y - middle.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const radialX = dx / distance;
        const radialY = dy / distance;
        const gap = node.spread * view.scale + 10;
        const x = clamp(spot.x + radialX * (gap + tag.half * 0.86), tag.half, 728 - tag.half);
        const highLimit = layer && x - tag.half < 94 ? 80 : 0;
        const top = highLimit + tag.rise;
        const base = bottom - tag.rise;
        const nominal = clamp(spot.y + radialY * (gap + tag.rise), top, base);
        let y = nominal;
        const sideRoom = Math.abs(x - spot.x) - tag.half;
        const clearance = tag.rise + gap * 0.9;

        if (sideRoom < gap && Math.abs(nominal - spot.y) < clearance) {
          const side = radialY < 0 ? -1 : 1;
          const weight = smooth(clamp((gap - sideRoom) / (gap * 0.6), 0, 1));
          y = clamp(mix(nominal, spot.y + side * clearance, weight), top, base);
        }

        for (const item of placed) {
          const minDistance = tag.rise + item.rise;

          if (Math.abs(x - item.x) < tag.half + item.half && Math.abs(y - item.y) < minDistance) {
            const down = (y >= item.y && item.y + minDistance <= base) || item.y - minDistance < top;
            y = clamp(item.y + (down ? 1 : -1) * minDistance, top, base);
          }
        }

        const target = y - nominal;
        const ease = tag.adjustY === undefined || reduced.matches ? 1 : 1 - Math.exp(-dt * 27);
        tag.adjustY = mix(tag.adjustY ?? target, target, ease);

        if (Math.abs(target - tag.adjustY) > 0.075) labelsMoving = true;
        y = clamp(nominal + tag.adjustY, top, base);
        const margin = Math.min(spot.x + 24, 752 - spot.x, spot.y + 24, 780 - spot.y);
        const alpha = visibility * clamp(margin / 28, 0, 1) * (1 - dim * 0.63 + emphasis[i] * 0.63);

        if (alpha > 0.025) placed.push({ x, y, half: tag.half, rise: tag.rise });
        tag.classList.toggle('is-lit', hover === i);
        position(tag, x, y, alpha);
      });

      if (result.hidden) return;

      if (selected >= 0) {
        result.style.left = '50%';
        result.style.top = small ? '16%' : '12%';
      } else if (hoverDetail >= 0) {
        const node = nodes[hoverDetail];
        const p = projected(node.cx + node.offsetX, node.cy + node.offsetY);
        const margin = ((result.offsetWidth / 2 + 7) * 728) / width;
        result.style.left = (clamp(p.x, margin, 728 - margin) / 728) * 100 + '%';
        result.style.top = (clamp(p.y - 45, 152, 700) / 756) * 100 + '%';
      }
    }

    function transition(now) {
      if (!flight) return null;
      const t = flight.duration ? clamp((now - flight.start) / flight.duration, 0, 1) : 1;

      if (t >= 0.42 && !flight.entering) {
        flight.entering = true;
        layer = flight.next;
        makeScene(flight.previousView);
        const destination = layer ? center : nodes[branch];
        flight.to = projected(destination.cx ?? destination.x, destination.cy ?? destination.y);
      }

      if (t >= 1) {
        const keyboard = flight.keyboard;
        flight = null;

        if (keyboard) {
          const target = layer ? tags[nodes.length] : tags[branch];
          requestAnimationFrame(() => {
            if (!target.isConnected) return;
            const control = target.style.visibility === 'visible' ? target : zoomButtons[2];
            control.focus({ preventScroll: true });
          });
        }

        return null;
      }

      const progress = flight.entering ? (t - 0.42) / 0.58 : 1 - t / 0.42;
      const spread = flight.entering ? easeOut(progress) : smooth(progress);
      const anchor = flight.entering ? flight.to : flight.from;

      return { spread, anchor, labels: smooth(clamp((spread - 0.5) * 2, 0, 1)) };
    }

    function settle(now, dt) {
      const movingByHand = drag?.moved;
      const follow = reduced.matches ? 1 : 1 - Math.exp(-dt * (movingByHand ? 57 : 24));

      if (!drag && Math.abs(spin) > 0.002) {
        const decay = Math.exp(-dt * 11);
        gesture.angle += (spin * (1 - decay)) / 11;
        spin *= decay;
      }

      let moving = Math.abs(spin) > 0.002;
      const delta = gesture.angle - view.angle;

      for (const key of Object.keys(view)) {
        view[key] = mix(view[key], gesture[key], follow);

        if (Math.abs(gesture[key] - view[key]) > 0.0001) moving = true;
      }

      const flex = reduced.matches ? 0 : Math.tanh(delta * 3.4);
      bend = mix(bend, flex, 1 - Math.exp(-dt * 19));

      if (Math.abs(bend) > 0.001) moving = true;

      const time = design.motion && !reduced.matches ? now * 0.001 : 0;
      const pull = drag?.moved && !drag.pan && tugIndex >= 0;

      let moveX = 0,
        moveY = 0;

      if (pull) {
        const grabbed = nodes[tugIndex];
        const anchor = projected(grabbed.cx, grabbed.cy);
        const dx = drag.cursor.x - drag.grip.x - anchor.x;
        const dy = drag.cursor.y - drag.grip.y - anchor.y;
        const cos = Math.cos(view.angle);
        const sin = Math.sin(view.angle);
        moveX = (dx * cos + dy * sin) / view.scale;
        moveY = (dy * cos - dx * sin) / view.scale;
      }

      for (const [i, node] of nodes.entries()) {
        const target = hover === i ? 1 : 0;
        emphasis[i] = mix(emphasis[i], target, reduced.matches ? 1 : 1 - Math.exp(-dt * 17));

        if (Math.abs(emphasis[i] - target) > 0.002) moving = true;
        const influence = tugIndex === i ? 1 : 0.086;
        const relax = pull ? follow : reduced.matches ? 1 : 1 - Math.exp(-dt * 15);
        node.offsetX = mix(node.offsetX, moveX * influence, relax);
        node.offsetY = mix(node.offsetY, moveY * influence, relax);

        if (Math.abs(node.offsetX) + Math.abs(node.offsetY) > 0.03) moving = true;

        const drift = layer ? 0.52 : 1.12;

        for (const dot of node.dots) {
          dot.x = node.cx + node.offsetX + dot.dx + Math.sin(time * 0.83 + dot.phase) * drift;
          dot.y = node.cy + node.offsetY + dot.dy + Math.cos(time * 0.77 + dot.phase) * drift;
        }
      }

      return moving;
    }

    function drawSoon() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function draw(now) {
      frame = 0;

      if (!width) return;
      const dt = clamp((now - previousTime) * 0.001, 0.001, 0.048);
      previousTime = now;
      const phase = transition(now);
      const moving = settle(now, dt);
      ctx.setTransform(canvas.width / 728, 0, 0, canvas.height / 756, 0, 0);
      ctx.clearRect(0, 0, 728, 756);
      ctx.save();

      if (phase) {
        const { anchor, spread } = phase;
        ctx.translate(anchor.x, anchor.y);
        ctx.scale(spread, spread);
        ctx.translate(-anchor.x, -anchor.y);
      }

      ctx.translate(center.x + view.x, center.y + view.y);
      ctx.rotate(view.angle);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-center.x, -center.y);
      const dim = Math.max(...emphasis);

      if (layer) {
        nodes.forEach((node, i) => drawBranch(ctx, center, node, i, emphasis[i], dim, bend));
      } else {
        drawLinks(ctx, links, nodes, emphasis, bend);
      }

      nodes.forEach((node, i) => drawMarks(ctx, node, layer, 1 - dim * 0.67 + emphasis[i] * 0.67));
      ctx.restore();
      placeLabels(phase?.labels ?? 1, dt);

      if (moving || labelsMoving || drag || flight || (playing && design.motion && !reduced.matches)) drawSoon();
    }

    function toLocal(event) {
      const rect = field.getBoundingClientRect();

      return {
        x: ((event.clientX - rect.left) * 728) / rect.width,
        y: ((event.clientY - rect.top) * 756) / rect.height,
      };
    }

    function findNode(event, point) {
      const tag = event.target.closest('[data-group]');

      if (tag) return Number(tag.dataset.group);
      const threshold = Math.max(36, (17 * 728) / width);
      let closest = threshold;
      let id = -1;

      const test = (x, y, index) => {
        const p = projected(x, y);
        const distance = Math.hypot(point.x - p.x, point.y - p.y);

        if (distance < closest) {
          closest = distance;
          id = index;
        }
      };

      nodes.forEach((node, i) => {
        test(node.cx + node.offsetX, node.cy + node.offsetY, i);
        test(node.x + node.offsetX, node.y + node.offsetY, i);
      });

      if (layer > 0) test(center.x, center.y, nodes.length);

      return id;
    }

    function overControls(event) {
      return Boolean(event.target.closest('.loom-return,.loom-list,.loom-controls'));
    }

    field.addEventListener('pointerdown', (event) => {
      if (flight || drag || event.button !== 0 || overControls(event)) return;
      const start = toLocal(event);
      const index = findNode(event, start);
      spin = 0;
      gesture.angle = view.angle;
      const pivot = projected(center.x, center.y);
      const pan = event.shiftKey || (view.scale > 1.05 && index < 0);
      tugIndex = nodes[index] ? index : -1;

      const spot =
        tugIndex < 0
          ? pivot
          : projected(nodes[index].cx + nodes[index].offsetX, nodes[index].cy + nodes[index].offsetY);

      drag = {
        id: event.pointerId,
        index,
        start,
        pivot,
        pan,
        moved: false,
        x: view.x,
        y: view.y,
        cursor: start,
        speed: 0,
        grip: { x: start.x - spot.x, y: start.y - spot.y },
      };
      lastPointerTime = event.timeStamp;
      field.setPointerCapture(event.pointerId);
    });

    // Accumulate signed turns between consecutive radii, including across ±π.
    // Close to the hub a short straight stroke is more stable than a polar angle.
    function rotateDrag(cursor, stamp) {
      const before = drag.cursor;
      const x = before.x - drag.pivot.x;
      const y = before.y - drag.pivot.y;
      const dx = cursor.x - before.x;
      const dy = cursor.y - before.y;
      const r0 = Math.hypot(x, y);
      const r1 = Math.hypot(x + dx, y + dy);
      const polar = Math.atan2(x * dy - y * dx, x * (x + dx) + y * (y + dy));
      const weight = smooth(clamp((Math.min(r0, r1) - 28) / 74, 0, 1));

      if (!drag.axis) {
        const length = Math.hypot(dx, dy) || 1;
        const sign = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : -Math.sign(dy);
        drag.axis = { x: (sign * dx) / length, y: (sign * dy) / length };
        drag.radialSign = sign * (r1 >= r0 ? 1 : -1);
      }

      const linear = (dx * drag.axis.x + dy * drag.axis.y) / 205;
      const radial = (drag.radialSign * (r1 - r0)) / 255;
      const turn = mix(linear, polar + radial, weight);
      const seconds = clamp((stamp - lastPointerTime) * 0.001, 0.002, 0.085);
      const speed = turn / seconds;
      drag.speed = mix(drag.speed, speed, 1 - Math.exp(-seconds * 24));
      lastPointerTime = stamp;
      gesture.angle += turn;
    }

    field.addEventListener('pointermove', (event) => {
      if (flight || !list.hidden) return;
      const cursor = toLocal(event);

      if (!drag) {
        if (event.pointerType !== 'touch') pointAt(overControls(event) ? -1 : findNode(event, cursor));

        return;
      }

      if (event.pointerId !== drag.id) return;
      const dx = cursor.x - drag.start.x;
      const dy = cursor.y - drag.start.y;

      if (!drag.moved && (Math.hypot(dx, dy) * width) / 728 < 3) return;
      if (!drag.moved) {
        drag.moved = true;
        field.classList.add('is-grabbing');
        pointAt(-1);
      }

      if (drag.pan) {
        gesture.x = clamp(drag.x + dx, -330 * gesture.scale, 330 * gesture.scale);
        gesture.y = clamp(drag.y + dy, -340 * gesture.scale, 340 * gesture.scale);
      } else {
        rotateDrag(cursor, event.timeStamp);
      }

      drag.cursor = cursor;
      drawSoon();
    });

    function cancelDrag() {
      spin = 0;
      const id = drag?.id;
      drag = null;
      field.classList.remove('is-grabbing');

      if (id !== undefined && field.hasPointerCapture(id)) field.releasePointerCapture(id);
    }

    function release(event) {
      if (!drag || drag.id !== event.pointerId) return;
      const { index, moved, speed, pan } = drag;
      cancelDrag();

      if (event.type === 'pointerup' && !moved) {
        if (index >= 0) {
          field.classList.remove('shows-controls');
          choose(index);
        } else {
          if (selected >= 0) retreat();
          else field.classList.toggle('shows-controls');
          pointAt(-1);
        }
      } else if (event.type === 'pointerup' && !pan && !reduced.matches) {
        const latency = Math.max(0, event.timeStamp - lastPointerTime - 18);
        spin = 3.4 * Math.tanh(speed / 4.6) * Math.exp(-latency / 43);
      }

      drawSoon();
    }

    field.addEventListener('pointerup', release);
    field.addEventListener('pointercancel', release);
    field.addEventListener('lostpointercapture', release);
    field.addEventListener('pointerleave', () => {
      if (!drag) pointAt(-1);
    });

    function zoom(factor, pivot = origin) {
      const next = clamp(gesture.scale * factor, 0.68, 3.5);
      const ratio = next / gesture.scale;
      gesture.x = (pivot.x - origin.x) * (1 - ratio) + gesture.x * ratio;
      gesture.y = (pivot.y - origin.y) * (1 - ratio) + gesture.y * ratio;
      gesture.scale = next;
      drawSoon();
    }

    zoomButtons[0].onclick = () => zoom(1.27);
    zoomButtons[1].onclick = () => zoom(1 / 1.27);
    zoomButtons[2].onclick = () => {
      rest();
      pointAt(-1);
      drawSoon();
    };
    field.addEventListener(
      'wheel',
      (event) => {
        if (!list.hidden || (!event.ctrlKey && !event.metaKey)) return;
        event.preventDefault();
        zoom(Math.exp(-event.deltaY * 0.008), toLocal(event));
      },
      { passive: false },
    );
    back.onclick = () => travel(layer - 1, center);
    panel.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        field.classList.remove('shows-controls');
        retreat();
      }

      if (event.target.closest('input') || flight) return;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
        spin = 0;
        gesture.angle += ((event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1) * Math.PI) / 12;
        event.preventDefault();
        drawSoon();
      }

      if (event.key === '+' || event.key === '=') zoom(1.27);
      if (event.key === '-') zoom(1 / 1.27);
    });
    steps.forEach((button) => (button.onclick = () => showPage(page + Number(button.dataset.step))));
    showPage(0);
    connectGraph({ field, canvas, dust, dustSeed: 2903, design, resize, drawSoon });
    new IntersectionObserver((entries) => {
      playing = entries[0].isIntersecting;

      if (playing) resize();
      else cancelDrag();
    }).observe(field);
    reduced.addEventListener('change', drawSoon);
    document.addEventListener('visibilitychange', drawSoon);
  }

  mountInspector(document.getElementById('loom-files'));
})();
