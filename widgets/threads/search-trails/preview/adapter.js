// SPDX-License-Identifier: 0BSD
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Each pair of points gives the root and centre of one cluster, in paper coordinates.
  const searchLayout = [
    [359, 167, 369, 190],
    [267, 221, 280, 235],
    [490, 209, 492, 228],
    [154, 333, 178, 333],
    [78, 507, 101, 507],
    [234, 597, 258, 569],
    [501, 541, 524, 526],
    [628, 354, 623, 367],
    [612, 466, 612, 466],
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

  const orbitLayout = [
    [261, 264, 261, 264],
    [370, 228, 370, 228],
    [486, 298, 486, 298],
    [510, 458, 510, 458],
    [431, 516, 431, 516],
    [325, 548, 325, 548],
    [212, 507, 212, 507],
    [145, 398, 145, 398],
  ];

  const groupOffset = 265;

  const queryLinks = [
    [0, 1, 7, 333, 236, 327, 228, 0.13],
    [0, 2, 5, 392, 221, 442, 227, 0.19],
    [0, 3, 20, 320, 282, 235, 353, 0.24],
    [0, 5, 21, 342, 344, 315, 536, 0.24],
    [0, 8, 9, 397, 298, 535, 395, 0.21],
    [1, 5, 3, 309, 311, 283, 476, 0.15],
    [1, 8, 10, 374, 316, 472, 358, 0.31],
    [2, 8, 3, 540, 271, 567, 371, 0.17],
    [3, 8, 22, 283, 360, 503, 394, 0.28],
    [3, 7, 6, 326, 383, 541, 393, 0.21, true],
    [4, 5, 6, 185, 460, 222, 479, 0.21],
    [4, 8, 8, 243, 429, 478, 411, 0.2],
    [5, 6, 6, 349, 536, 426, 525, 0.17, true],
    [5, 8, 14, 380, 540, 552, 471, 0.35],
    [6, 8, 11, 549, 476, 547, 468, 0.35, true],
    [7, 8, 11, 585, 386, 586, 406, 0.31, true],
  ];

  // Attach each mark to its two closest neighbours nearer the centre.
  // Keep those connections as the marks drift, so the weave never flickers.
  function joinDots(dots) {
    const joins = [];

    for (let i = 1; i < dots.length; i++) {
      const dot = dots[i];
      let first;
      let second;
      let nearest = Infinity;
      let next = Infinity;

      for (let j = 0; j < i; j++) {
        const candidate = dots[j];
        const distance = (dot.dx - candidate.dx) ** 2 + (dot.dy - candidate.dy) ** 2;

        if (distance < nearest) {
          second = first;
          next = nearest;
          first = candidate;
          nearest = distance;
        } else if (distance < next) {
          second = candidate;
          next = distance;
        }
      }

      joins.push([dot, first]);

      if (second) joins.push([dot, second]);
    }

    return joins;
  }

  function stipple(seed) {
    const random = randomSource(seed);
    const path = new Path2D();

    for (let i = 0; i < 56; i++) {
      const angle = random() * tau;
      const distance = 3 + random() ** 1.65 * 13;
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance;
      const size = 0.5 + random() * 0.85;
      path.moveTo(x + size, y);
      path.arc(x, y, size, 0, tau);
    }

    return path;
  }

  const hubGrain = stipple(3149);

  function createClusters(data, seed) {
    const random = randomSource(seed);
    const detail = data.kind === 'star';
    const orbit = data.kind === 'orbit';

    return data.layout.map(([x, y, cx, cy], index) => {
      const count = data.counts[index];
      const clusterSpread = index === 8 ? 12 : 12 + Math.min(20, count * 0.73);
      const spread = orbit ? 12 : detail ? 11 + Math.sqrt(count) * 1.8 : clusterSpread;

      const dots = Array.from({ length: count }, (_, n) => {
        const angle = n * 2.399963 + random() * 0.53;
        const radius = Math.sqrt((n + 0.5) / count) * spread * (0.88 + 0.24 * random());
        const size = orbit ? 2.38 + random() * 1.7 : 1.55 + random() * 1.78;
        const dx = Math.cos(angle) * radius;
        const dy = Math.sin(angle) * radius * 0.92;

        return { dx, dy, size, phase: random() * tau, x: cx + dx, y: cy + dy };
      });

      const amber = detail ? index === 0 || index === 4 : !orbit && (index === 6 || index === 7);

      const joins = joinDots(dots);
      const grain = stipple(seed + index * 163);

      return { x, y, cx, cy, dots, joins, grain, spread, amber, offsetX: 0, offsetY: 0 };
    });
  }

  function buildThreads(nodes, seed) {
    // Keep the original paths in place as finer strands fill the gaps.
    const original = randomSource(seed);
    const extra = randomSource(seed + 1);

    return queryLinks.map(([first, last, count, ax, ay, bx, by, alpha, amber]) => {
      const source = nodes[first];
      const destination = nodes[last];

      const strands = Array.from({ length: count * 2 }, (_, i) => {
        const random = i < count ? original : extra;

        return {
          start: source.dots[Math.floor(random() * source.dots.length)],
          end: destination.dots[Math.floor(random() * destination.dots.length)],
          offset: (random() - 0.5) * 14,
          opacity: alpha * (0.72 + random() * 0.95),
          width: 0.74 + random() * 0.65,
          bright: i % 5 === 0,
        };
      });

      return { first, last, count, ax, ay, bx, by, amber, strands };
    });
  }

  function thread({ ctx, alpha, width }, x, y, u, v, w, z, endX, endY, weight, ink, opacity) {
    ctx.globalAlpha = alpha * Math.min(1, opacity);
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight * width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(u, v, w, z, endX, endY);
    ctx.stroke();
  }

  function drawLinks(pen, links, nodes, emphasis, dragBend) {
    const dim = Math.max(...emphasis);

    for (const { first, last, count, ax, ay, bx, by, amber, strands } of links) {
      const a = nodes[first];
      const b = nodes[last];
      const selected = Math.max(emphasis[first], emphasis[last]);
      const power = 1 - 0.86 * dim + 1.88 * selected;
      const fine = amber ? '#ffac30' : '#bcb4e5';
      const light = amber ? '#ffda93' : '#f8f7ff';
      const dx = b.cx - a.cx;
      const dy = b.cy - a.cy;
      const bend = dragBend * ((first + last) % 2 ? 0.07 : -0.08);
      const u = ax + a.offsetX * 0.74 + b.offsetX * 0.26 - dy * bend;
      const v = ay + a.offsetY * 0.74 + b.offsetY * 0.26 + dx * bend;
      const w = bx + a.offsetX * 0.26 + b.offsetX * 0.74 - dy * bend;
      const z = by + a.offsetY * 0.26 + b.offsetY * 0.74 + dx * bend;
      const total = count + Math.round(count * pen.extra);

      for (let i = 0; i < total; i++) {
        const { start, end, offset, opacity, width, bright } = strands[i];
        const toX = last === 8 ? b.cx + b.offsetX : end.x;
        const toY = last === 8 ? b.cy + b.offsetY : end.y;

        thread(
          pen,
          start.x,
          start.y,
          u + offset + start.dx * 0.23,
          v + offset + start.dy * 0.24,
          w + offset + end.dx * 0.29,
          z + offset + end.dy * 0.32,
          toX,
          toY,
          width,
          bright ? light : fine,
          power * opacity,
        );
      }
    }
  }

  // Fine strands leave the spine gradually and land on existing marks.
  function drawBranch(pen, center, node, index, focus, dim, bend) {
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
    const extensions = Math.round(leaves * pen.extra);

    for (let i = 0; i < extensions; i++) {
      const dot = node.dots[node.dots.length - 1 - i];
      thread(
        pen,
        center.x,
        center.y,
        u + dot.dx * 0.09,
        v + dot.dy * 0.09,
        w + dot.dx * 0.43,
        z + dot.dy * 0.43,
        dot.x,
        dot.y,
        0.9,
        ink,
        0.35 * strength,
      );
    }

    for (let i = 0; i < leaves; i++) {
      const dot = node.dots[Math.floor((i * node.dots.length) / leaves)];
      thread(
        pen,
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
        pen,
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
      pen,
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

  function drawOrbit(pen, center, nodes, emphasis, dim, bend) {
    const { x, y } = center;
    const length = groupOffset;

    thread(
      pen,
      x,
      y,
      x + length * 0.32,
      y,
      x + length * 0.69,
      y + 5,
      x + length,
      y + 7,
      1.26,
      '#f6f4ff',
      0.93 - 0.6 * dim,
    );

    for (const [i, node] of nodes.entries()) {
      const dx = node.cx + node.offsetX - x;
      const dy = node.cy + node.offsetY - y;
      const bow = [-0.17, -0.24, 0.17, -0.21, -0.14, -0.17, 0.21, -0.15][i] + bend * 0.09;
      const strength = 1 - dim * 0.76 + emphasis[i] * 1.1;

      const count = node.dots.length;
      const extra = Math.round(count * pen.extra);

      for (let j = 0; j < count + extra; j++) {
        const added = j >= count;
        const slot = added ? Math.floor(((j - count + 0.5) * count) / extra) : j;
        const dot = node.dots[slot];
        const curve = bow + (slot - count * 0.5) * 0.032 - (added ? 0.016 : 0);
        const weight = added ? 1.03 : j === 0 ? 1.2 : 0.85;
        const opacity = added ? 0.44 : j === 0 ? 0.54 : 0.31;

        thread(
          pen,
          x,
          y,
          x + dx * 0.28 - dy * curve,
          y + dy * 0.28 + dx * curve,
          x + dx * 0.77 - dy * curve + dot.dx * 0.6,
          y + dy * 0.77 + dx * curve + dot.dy * 0.6,
          dot.x,
          dot.y,
          weight,
          '#c6c1ec',
          strength * opacity,
        );
      }
    }
  }

  function drawJunction({ ctx, alpha, width }, x, y, grain, amber, level, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width * size, width * size);
    ctx.globalAlpha = alpha * level * 0.65;
    ctx.fillStyle = amber ? '#ffad34' : '#dbd8ff';
    ctx.fill(grain);
    ctx.globalAlpha = alpha * level;
    ctx.fillStyle = amber ? '#ffdf8d' : '#fffaff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.85, 0, tau);
    ctx.fill();
    ctx.restore();
  }

  function drawMarks(pen, node, layer, dim, focus) {
    const { ctx, alpha, width } = pen;
    const { dots, joins, amber } = node;
    const level = 1 - 0.67 * (dim - focus);
    const x = (layer ? node.cx : node.x) + node.offsetX;
    const y = (layer ? node.cy : node.y) + node.offsetY;

    ctx.strokeStyle = amber ? '#ffb346' : '#d4d1f5';
    ctx.lineWidth = (1.05 + 0.2 * focus) * width;
    ctx.globalAlpha = alpha * level * (0.43 + 0.24 * focus);
    ctx.beginPath();

    for (const [a, b] of joins) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }

    ctx.stroke();

    ctx.lineWidth = 0.85 * width;
    ctx.globalAlpha = alpha * level * (0.4 + 0.19 * focus);
    ctx.beginPath();

    for (const dot of dots) {
      ctx.moveTo(x, y);
      ctx.lineTo(dot.x, dot.y);
    }

    ctx.stroke();

    const size = 1 + 0.09 * focus;
    drawJunction(pen, x, y, node.grain, amber, level, size * (layer ? 0.79 : 1));
    ctx.globalAlpha = alpha * level;
    ctx.fillStyle = amber ? '#ffaf32' : '#f7f6ff';
    ctx.beginPath();

    for (const dot of dots) {
      const radius = dot.size * width * size;
      ctx.moveTo(dot.x + radius, dot.y);
      ctx.arc(dot.x, dot.y, radius, 0, tau);
    }

    ctx.fill();
  }

  const searches = [
    [
      'can Mark Ellis still return his bike?',
      'Order|Part|Date|Ticket|Policy|Product|Preference|Event|Person',
      'Mark Ellis',
      'Event|Part|Product|Order|Preference|Date|Policy|Ticket',
      'Delivery confirmed|Rear rack|Commuter 2|Order 9037|Store credit|18 November|30-day returns|Ticket 11',
    ],
    [
      'Which app is using the microphone?',
      'Source|Port|Stream|Service|Device|Profile|Channel|Session|App',
      'Discord',
      'Input|Format|Device|Stream|Channel|Rate|Service|Profile',
      'USB microphone|Float 32|Scarlett Solo|Voice capture|Mono|48 kHz|PipeWire|Pro Audio',
    ],
    [
      'Where is my last screen recording?',
      'Folder|Date|App|Codec|Device|Audio|Tag|Format|File',
      'demo-03.mkv',
      'Folder|App|Length|Audio|Date|Codec|Size|Tag',
      '~/Videos/Captures|OBS Studio|01:42|Stereo|Today at 11:24|H.264|186 MB|Project demo',
    ],
    [
      'What changed in my dotfiles?',
      'Branch|Commit|Date|Module|Remote|File|Update|Path|Project',
      'Waybar',
      'Commit|File|Layout|Branch|Author|Path|Theme|Change',
      'Adjusted bar spacing|style.css|Right modules|main|Local user|~/.config/waybar|Dusk|4 lines added',
    ],
    [
      'Why did the last build fail?',
      'Target|File|Time|Tool|Script|Test|Runner|Log|Build',
      'Type check',
      'File|Line|Issue|Tool|Code|Build|Target|Fix',
      'src/panel.ts|42|Missing property|TypeScript|TS2741|Local|Frontend|Declare the title',
    ],
    [
      'What filled my home drive?',
      'Cache|Media|Source|Build|Log|Package|Game|Image|Folder',
      'Projects',
      'Build|Cache|Repo|Docs|Assets|Target|Log|Other',
      '37.6 GB|14.4 GB|11.9 GB|2.4 GB|9.8 GB|7.1 GB|428 MB|2.8 GB',
    ],
  ];

  const searchCounts = [24, 9, 7, 20, 12, 16, 30, 40, 6];
  const starCounts = [40, 13, 27, 38, 46, 11, 14, 27];
  const orbitCounts = [4, 5, 5, 4, 3, 4, 2, 4];
  const orbitLabels = ['Policy', 'Event', 'Product', 'Order', 'Date', 'Ticket', 'Part', 'Preference'];

  function graphData(page, layer, branch) {
    const entry = searches[page];
    const labels = entry[1].split('|');
    const title = entry[0];

    if (layer === 0) {
      return {
        kind: 'query',
        layout: searchLayout,
        counts: searchCounts,
        names: labels,
        center: title,
      };
    }

    if (layer === 1) {
      const selected = branch === 8 ? entry[2] : labels[branch];
      const fields = entry[3].split('|');
      const values = entry[4].split('|');
      const names = page === 0 && branch === 8 ? orbitLabels : fields;

      return {
        kind: 'orbit',
        layout: orbitLayout,
        counts: orbitCounts,
        names,
        details: names.map((name) => values[fields.indexOf(name)]),
        center: selected,
        group: labels[branch],
      };
    }

    return {
      kind: 'star',
      layout: radialLayout,
      counts: starCounts,
      names: entry[3].split('|'),
      details: entry[4].split('|'),
      center: branch === 8 ? entry[2] : labels[branch],
      group: branch === 8 ? labels[8] : 'Related',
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
    const pages = searches;
    const design = { grain: 100, strength: 100, density: 140, motion: true };
    const gesture = { angle: 0, scale: 1, x: 0, y: 0 };
    const view = { ...gesture };
    const returnViews = [];

    function rest() {
      spin = 0;
      view.angle = Math.atan2(Math.sin(view.angle), Math.cos(view.angle));
      Object.assign(gesture, { angle: 0, scale: 1, x: 0, y: 0 });
    }

    let listType = 'groups';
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
      const kind = data.kind;
      center.x = kind === 'orbit' ? 292 : 364;
      center.y = kind === 'orbit' ? 389 : 378;
      nodes = createClusters(data, 500 + page * 73 + layer);
      links = layer ? [] : buildThreads(nodes, 35971 + page);
      emphasis = nodes.map(() => 0);
      spin = 0;
      bend = 0;
      tugIndex = -1;
      names.replaceChildren();
      tags = data.names.map((label, index) =>
        newTag(label, kind === 'orbit' ? undefined : data.counts[index], index, kind === 'star'),
      );

      if (kind === 'star' || kind === 'orbit') {
        for (const tag of tags) tag.setAttribute('aria-pressed', 'false');

        const isOrbit = kind === 'orbit';
        const main = newTag(data.center, isOrbit ? data.group + '  ↗' : data.group, nodes.length);
        main.classList.add('is-main');
        main.setAttribute('aria-label', isOrbit ? 'Open ' + data.center : 'Back from ' + data.center);
        tags.push(main);

        if (isOrbit) {
          main.classList.add('is-node');
          const group = newTag(data.group, searchCounts[branch], nodes.length + 1);
          group.classList.add('is-main', 'is-group');
          tags.push(group);
        }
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

    function scene() {
      return { layer, center, view, nodes, links, emphasis, bend };
    }

    function projectNode(node) {
      if (node === center) return projected(center.x, center.y);

      return projected(node.cx + node.offsetX, node.cy + node.offsetY);
    }

    function travel(next, anchor) {
      if (flight) return;

      const forward = next > layer;

      if (forward) returnViews[layer] = { ...view };

      cancelDrag();
      Object.assign(gesture, view);
      list.hidden = true;
      result.hidden = true;

      // Keep the outgoing curves alive while the selected point becomes the next hub.
      flight = {
        start: performance.now(),
        next,
        forward,
        entering: false,
        from: projectNode(anchor),
        outgoing: { ...scene(), view: { ...view }, center: { ...center } },
        duration: reduced.matches ? 0 : forward ? 1380 : 890,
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
        if (data.kind === 'orbit') travel(2, center);
        else travel(layer - 1, center);
      } else {
        pinDetail(selected === index ? -1 : index);
      }
    }

    function renderMatches() {
      const choices = listType === 'examples' ? pages.map((entry) => entry[0]) : data.names;
      matches.replaceChildren();
      const term = filter.value.toLowerCase().trim();
      choices.forEach((name, index) => {
        if (!name.toLowerCase().includes(term)) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'cursor-interaction';
        button.textContent = name;
        const amount = document.createElement('span');
        amount.textContent = listType === 'examples' ? '↗' : data.counts[index];
        button.append(amount);
        button.onclick = () => {
          list.hidden = true;

          if (listType === 'examples') showPage(index);
          else choose(index);
        };
        matches.append(button);
      });

      if (!matches.children.length) matches.textContent = 'No matches';
    }

    function toggleList(type) {
      if (flight) return;
      if (!list.hidden && listType === type) {
        list.hidden = true;
        field.focus({ preventScroll: true });

        return;
      }

      listType = type;
      filter.placeholder = type === 'examples' ? 'Search recent questions' : 'Find a group';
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
    el('.loom-terminal').onclick = () => toggleList('examples');
    el('.loom-link').onclick = () => toggleList('groups');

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
      let groupLabel;
      let hoverTop = Infinity;
      const middle = projected(center.x, center.y);
      const small = width < 360;
      const bottom = 756;

      // Check every occupied interval before choosing a side. A label displaced
      // away from one neighbour can otherwise land on the previous neighbour.
      function labelY(tag, x, nominal, preferred, top, base) {
        let above = preferred;
        let below = preferred;

        for (let pass = 0; pass < placed.length; pass++) {
          let changed = false;

          for (const item of placed) {
            if (Math.abs(x - item.x) >= tag.half + item.half) continue;
            const spacing = tag.rise + item.rise;

            if (Math.abs(above - item.y) < spacing - 0.01) {
              above = item.y - spacing;
              changed = true;
            }

            if (Math.abs(below - item.y) < spacing - 0.01) {
              below = item.y + spacing;
              changed = true;
            }
          }

          if (!changed) break;
        }

        const up = preferred - above;
        const down = below - preferred;
        const y = below > base || (above >= top && up < down) ? above : below;
        const target = clamp(y, top, base) - nominal;
        const ease = tag.adjustY === undefined || reduced.matches ? 1 : 1 - Math.exp(-dt * 28);
        tag.adjustY = mix(tag.adjustY ?? target, target, ease);

        if (Math.abs(target - tag.adjustY) > 0.075) labelsMoving = true;

        return clamp(nominal + tag.adjustY, top, base);
      }

      if (layer) {
        const tag = tags[nodes.length];
        const orbit = layer === 1;
        const x = orbit ? middle.x - tag.half - 5 : middle.x;
        const y = orbit ? middle.y - tag.rise - 2 : middle.y + Math.min(74, 48 + tag.rise);
        const inside = x >= tag.half && x <= 728 - tag.half && y >= tag.rise && y <= bottom - tag.rise;

        position(tag, x, y, inside ? visibility * (1 - 0.38 * dim) : 0);

        if (inside) placed.push({ x, y, half: tag.half, rise: tag.rise });

        if (orbit) {
          const group = tags[nodes.length + 1];
          const end = projected(center.x + groupOffset, center.y + 7);
          const x = clamp(end.x, group.half, 728 - group.half);
          const nominal = clamp(end.y, group.rise, bottom - group.rise);
          const y = labelY(group, x, nominal, nominal, group.rise, bottom - group.rise);
          const margin = Math.min(end.x + 15, 743 - end.x, end.y + 15, 771 - end.y);
          const alpha = visibility * clamp(margin / 22, 0, 1) * (1 - 0.42 * dim);

          position(group, x, y, alpha);

          if (alpha > 0.025) {
            groupLabel = { x, y, half: group.half, rise: group.rise };
            placed.push(groupLabel);
          }
        }
      }

      const points = nodes.map(projectNode);

      if (layer === 1) {
        for (const [i, point] of points.entries()) {
          const gap = nodes[i].spread * view.scale;
          placed.push({ x: point.x, y: point.y, half: gap, rise: gap });
        }
      }

      nodes.forEach((node, i) => {
        const tag = tags[i];
        const spot = points[i];
        const dx = spot.x - middle.x;
        const dy = spot.y - middle.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        const radialX = dx / distance;
        const radialY = dy / distance;
        const gap = node.spread * view.scale + 10;
        let x = clamp(spot.x + radialX * (gap + tag.half * 0.86), tag.half, 728 - tag.half);

        if (groupLabel) {
          const gapX = x - groupLabel.x;
          const gapY = spot.y + radialY * (gap + tag.rise) - groupLabel.y;
          const span = tag.half + groupLabel.half + 2;
          const across = smooth(clamp((Math.abs(gapX) / span - 0.12) / 0.24, 0, 1));
          const near = smooth(clamp((1.55 - Math.abs(gapY) / (groupLabel.rise + tag.rise)) / 0.55, 0, 1));
          const offset = Math.sign(gapX) * Math.max(0, span - Math.abs(gapX));
          x = clamp(x + offset * across * near, tag.half, 728 - tag.half);
        }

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

        y = labelY(tag, x, nominal, y, top, base);

        if (hoverDetail === i) hoverTop = y - tag.rise;

        const margin = Math.min(spot.x + 24, 752 - spot.x, spot.y + 24, 780 - spot.y);
        const tone = layer === 1 ? 0.62 + 0.38 * emphasis[i] : 1;
        const alpha = visibility * clamp(margin / 28, 0, 1) * tone * (1 - dim * 0.63 + emphasis[i] * 0.63);

        if (alpha > 0.025) placed.push({ x, y, half: tag.half, rise: tag.rise });
        tag.classList.toggle('is-lit', hover === i);
        position(tag, x, y, alpha);
      });

      if (result.hidden) return;

      if (selected >= 0) {
        result.style.left = '50%';
        result.style.top = small ? '16%' : '12%';
      } else if (hoverDetail >= 0) {
        const p = points[hoverDetail];
        const margin = ((result.offsetWidth / 2 + 7) * 728) / width;
        const boxHeight = (result.offsetHeight * 756) / height;
        const gap = nodes[hoverDetail].spread * view.scale + 18;
        const above = Math.min(p.y - gap, hoverTop - 8);
        const bottomEdge = above >= boxHeight + 8 ? above : p.y + gap + boxHeight;

        result.style.left = (clamp(p.x, margin, 728 - margin) / 728) * 100 + '%';
        result.style.top = (clamp(bottomEdge, boxHeight + 8, 748) / 756) * 100 + '%';
      }
    }

    function transition(now) {
      if (!flight) return null;

      const { start, duration, forward, outgoing, from } = flight;
      const t = duration && !reduced.matches ? clamp((now - start) / duration, 0, 1) : 1;

      if (t >= 0.32 && !flight.entering) {
        flight.entering = true;
        layer = flight.next;
        makeScene(flight.previousView);
        flight.to = projectNode(layer ? center : nodes[branch]);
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

      // Retrace the same path on Back, including any turn or zoom of the outer view.
      const p = forward ? t : 1 - t;
      const segment = (a, b) => clamp((p - a) / (b - a), 0, 1);
      const move = smooth(segment(0.335, 0.92));
      const outerPoint = forward ? from : (flight.to ?? from);
      const innerPoint = forward ? (flight.to ?? from) : from;

      const anchor = {
        x: mix(outerPoint.x, innerPoint.x, move),
        y: mix(outerPoint.y, innerPoint.y, move),
      };

      const magnify = segment(0, 0.67);
      const unfold = segment(0.36, 0.925);

      const outer = {
        scene: forward ? outgoing : scene(),
        point: outerPoint,
        scale: 1 + 6 * magnify ** 3,
        alpha: 1 - smooth(segment(0.235, 0.676)),
      };

      const inner = {
        scene: forward ? scene() : outgoing,
        point: innerPoint,
        scale: 0.032 + 0.968 * (1 - (1 - unfold) ** 3 * (1 + 3 * unfold)),
        alpha: smooth(segment(0.36, 0.522)),
      };

      const showInner = forward === flight.entering;
      const labels = showInner ? smooth(segment(0.717, 0.967)) : 1 - smooth(segment(0.012, 0.205));
      const labelPoint = showInner ? innerPoint : outerPoint;

      return { outer, inner, anchor, labels, labelPoint, glint: Math.sin(p * Math.PI) ** 2 };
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

    function finishArrival() {
      if (!flight?.entering || performance.now() - flight.start < flight.duration * 0.83) return;

      flight = null;
      names.style.transform = '';
      drawSoon();
    }

    function drawSoon() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function drawScene(graph, alpha = 1, scale = 1, anchor, point) {
      if (alpha <= 0) return;

      const { layer, center, view, nodes, links, emphasis, bend } = graph;
      const dim = Math.max(...emphasis);
      const stroke = 1 / Math.max(0.21, scale * view.scale) ** 0.73;
      const pen = { ctx, alpha, width: stroke, extra: clamp(design.density / 100 - 1, 0, 1) };

      ctx.save();

      if (anchor) {
        ctx.translate(anchor.x, anchor.y);
        ctx.scale(scale, scale);
        ctx.translate(-point.x, -point.y);
      }

      ctx.translate(center.x + view.x, center.y + view.y);
      ctx.rotate(view.angle);
      ctx.scale(view.scale, view.scale);
      ctx.translate(-center.x, -center.y);

      if (layer === 0) {
        drawLinks(pen, links, nodes, emphasis, bend);
      } else if (layer === 1) {
        drawOrbit(pen, center, nodes, emphasis, dim, bend);
      } else {
        nodes.forEach((node, i) => drawBranch(pen, center, node, i, emphasis[i], dim, bend));
      }

      nodes.forEach((node, i) => drawMarks(pen, node, layer, dim, emphasis[i]));

      if (layer) drawJunction(pen, center.x, center.y, hubGrain, false, 1, 1.12);
      ctx.restore();
    }

    function drawFlight(phase) {
      const { outer, inner, anchor, glint } = phase;
      drawScene(outer.scene, outer.alpha, outer.scale, anchor, outer.point);
      drawScene(inner.scene, inner.alpha, inner.scale, anchor, inner.point);
      ctx.save();
      ctx.fillStyle = '#fffaff';
      ctx.globalAlpha = glint;
      ctx.beginPath();
      ctx.arc(anchor.x, anchor.y, 2.3 + glint * 1.15, 0, tau);
      ctx.fill();
      ctx.restore();
    }

    function draw(now) {
      frame = 0;

      if (!width) return;

      const dt = clamp((now - previousTime) * 0.001, 0.001, 0.048);
      previousTime = now;
      const phase = transition(now);
      const moving = (!flight || flight.entering) && settle(now, dt);
      ctx.setTransform(canvas.width / 728, 0, 0, canvas.height / 756, 0, 0);
      ctx.clearRect(0, 0, 728, 756);

      if (phase) {
        drawFlight(phase);
        const dx = ((phase.anchor.x - phase.labelPoint.x) * width) / 728;
        const dy = ((phase.anchor.y - phase.labelPoint.y) * height) / 756;
        names.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      } else {
        drawScene(scene());
        names.style.transform = '';
      }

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

      const test = (x, y, index, radius = threshold) => {
        const p = projected(x, y);
        const distance = Math.hypot(point.x - p.x, point.y - p.y);

        if (distance < closest && distance < radius) {
          closest = distance;
          id = index;
        }
      };

      nodes.forEach((node, i) => {
        test(node.cx + node.offsetX, node.cy + node.offsetY, i);
        test(node.x + node.offsetX, node.y + node.offsetY, i);

        if (node.spread * view.scale > threshold - 5) {
          for (const dot of node.dots) test(dot.x, dot.y, i, 12);
        }
      });

      if (layer > 0) test(center.x, center.y, nodes.length);

      return id;
    }

    function overControls(event) {
      return Boolean(event.target.closest('.loom-return,.loom-list,.loom-controls'));
    }

    field.addEventListener('pointerdown', (event) => {
      finishArrival();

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
      const length = Math.hypot(dx, dy);

      if (length === 0) return;

      if (!drag.axis) {
        const sign = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : -Math.sign(dy);
        drag.axis = { x: (sign * dx) / length, y: (sign * dy) / length };
        drag.radialSign = sign * (r1 >= r0 ? 1 : -1);
        drag.throughCenter = Math.abs(x * drag.axis.y - y * drag.axis.x) < 54;
      }

      // A straight swipe through the hub must keep turning after it crosses the pivot.
      const along = dx * drag.axis.x + dy * drag.axis.y;
      const straight = drag.throughCenter ? smooth(clamp((Math.abs(along) / length - 0.78) / 0.19, 0, 1)) : 0;
      const outside = smooth(clamp((Math.min(r0, r1) - 18) / 48, 0, 1));
      const radial = (drag.radialSign * (r1 - r0)) / 255;
      const turn = mix(along / 205, polar + radial, outside * (1 - straight));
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

    function zoom(factor, pivot = center) {
      if (flight) return;

      const next = clamp(gesture.scale * factor, 0.68, 3.5);
      const ratio = next / gesture.scale;
      gesture.x = (pivot.x - center.x) * (1 - ratio) + gesture.x * ratio;
      gesture.y = (pivot.y - center.y) * (1 - ratio) + gesture.y * ratio;
      gesture.scale = next;
      drawSoon();
    }

    zoomButtons[0].onclick = () => zoom(1.27);
    zoomButtons[1].onclick = () => zoom(1 / 1.27);
    zoomButtons[2].onclick = () => {
      if (flight) return;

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
      finishArrival();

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
    connectGraph({ field, canvas, dust, dustSeed: 33049, design, resize, drawSoon });
    new IntersectionObserver((entries) => {
      playing = entries[0].isIntersecting;

      if (playing) resize();
      else cancelDrag();
    }).observe(field);
    reduced.addEventListener('change', drawSoon);
    document.addEventListener('visibilitychange', drawSoon);
  }

  mountInspector(document.getElementById('loom-search'));
})();
