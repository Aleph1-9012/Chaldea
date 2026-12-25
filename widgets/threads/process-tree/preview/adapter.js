// SPDX-License-Identifier: 0BSD
(() => {
  'use strict';

  const root = document.getElementById("ct-grove");
  const field = root.querySelector(".grove-field");
  const canvas = root.querySelector(".grove-canvas");
  const sky = root.querySelector(".grove-grain");
  const ink = canvas.getContext("2d");
  const dust = sky.getContext("2d");
  const buttons = [...root.querySelectorAll("[data-process]")];
  const panel = root.querySelector(".grove-foot");
  const totalLabel = panel.querySelector(".grove-name");
  const totalValue = panel.querySelector("[data-cpu]");
  const list = panel.querySelector(".grove-workers");
  const extra = panel.querySelector(".grove-extra");
  const disclosure = panel.querySelector("[data-more]");
  const summaryLabel = disclosure.querySelector("[data-rest]");
  const summaryValue = disclosure.querySelector("[data-combined]");
  const summaryMeter = disclosure.querySelector(".grove-meter");
  const workerTemplate = root.querySelector("template");
  const action = root.querySelector(".grove-action");
  const actionText = action.querySelector("[data-action]");
  const status = root.querySelector('[role="status"]');
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const design = {
    accent: "#ffb966",
    thread: "#cbc5e5",
    weight: 1,
    quiet: 30,
    duration: 760,
    transfer: 880,
    details: 480,
    reveal: 360,
    fade: 680,
    drifting: true,
    foliage: 100
  };

  // The first three numbers locate a folded child along its process limb.
  // In the open tree, each bundle can share part of an earlier route before
  // peeling off at a fork. The forks only route the drawing, never process data.
  function child(from, budX, budY, route, split, a, b, c, d, x, y, limb = -1) {
    return { from, budX, budY, limb, route, split, path: [0, 0, a, b, c, d, x, y] };
  }

  // Each group of [x, y, radius] offsets follows one child in the same order.
  const processes = [
    {
      id: "firefox", name: "Firefox",
      workers: [
        ["Web", 9], ["GPU", 3], ["Extensions", .5], ["Socket", .4],
        ["Audio", .3], ["Video", .2], ["Canvas", .2], ["Web 2", .1],
        ["Web 3", .1], ["Web 4", .1], ["Utility", .1], ["Spare", 0]
      ],
      fork: .41, end: [43, 152], handles: [182, 205, 71, 247],
      layout: [[96, 192], [162, 267], [230, 236], [311, 260], [394, 226]],
      canopy: [
        [[-7, -7, 9], [3, -11, 10], [10, -4, 8], [4, 3, 6]],
        [[-9, -4, 10], [-2, -9, 11], [10, -6, 10], [16, -1, 7], [-14, 2, 6]],
        [[-10, -3, 8], [-4, -9, 11], [8, -7, 10], [16, -2, 8], [4, 2, 7]],
        [[-6, -7, 8], [3, -8, 8], [11, -2, 6]],
        [[-7, -2, 7], [-2, -9, 8], [7, -6, 7]],
        [[-8, -3, 7], [-1, -9, 9], [8, -5, 7]],
        [[-12, -3, 8], [-6, -10, 9], [3, -8, 10], [8, 0, 7]],
        [[-15, -5, 8], [-6, -10, 10], [4, -9, 11], [12, -2, 8], [-3, 2, 6]],
        [[-7, -5, 8], [2, -8, 9], [12, -4, 7]],
        [[-5, -11, 8], [4, -6, 9], [-8, -2, 6]],
        [[-8, -6, 9], [0, -10, 9], [8, -4, 8], [15, 1, 5]],
        [[-10, -4, 7], [-3, -9, 9], [5, -4, 8]]
      ],
      children: [
        child(.54, 83, 112, -1, 0, 117, 128, 65, 130, 98, 56),
        child(.23, 54, 243, 0, .14, 156, 110, 268, 155, 280, 56),
        child(.48, 82, 279, 0, .27, 67, 128, 39, 153, 32, 117, 1),
        child(.74, 28, 221, 2, .52, 49, 124, 30, 105, 43, 74, 1),
        child(.76, 29, 177, 0, .52, 83, 110, 62, 112, 67, 94),
        child(.52, 107, 158, 1, .25, 140, 113, 153, 117, 145, 71, 0),
        child(.32, 133, 189, 1, .49, 196, 98, 155, 89, 184, 36),
        child(.34, 132, 266, 6, .41, 201, 99, 216, 92, 220, 68, 1),
        child(.63, 36, 201, 1, .58, 264, 112, 313, 140, 358, 79),
        child(.31, 75, 155, 8, .62, 318, 107, 306, 91, 318, 86, 0),
        child(.14, 166, 214, 8, .36, 307, 131, 361, 152, 392, 116),
        child(.72, 55, 109, 10, .57, 358, 151, 386, 154, 413, 150, 0)
      ]
    },
    {
      id: "neovim", name: "Neovim",
      workers: [["tsserver", 5], ["rg", 2], ["eslint", 1.5], ["git", .5]],
      fork: .68, end: [123, 82], handles: [193, 165, 113, 169],
      layout: [[47, 274], [146, 194], [234, 255], [318, 228], [397, 255]],
      canopy: [
        [[-7, -7, 8], [-2, -13, 10], [6, -5, 9], [4, 5, 6]],
        [[-10, -5, 10], [0, -10, 11], [9, -6, 9], [5, 2, 7], [-14, 1, 6]],
        [[-14, -4, 7], [-5, -10, 11], [5, -9, 10], [14, -2, 7], [-3, 1, 7]],
        [[-14, -5, 7], [-7, -11, 9], [4, -9, 11], [8, 0, 7], [-4, 2, 6]]
      ],
      children: [
        child(.51, 149, 93, -1, 0, 130, 133, 86, 126, 115, 54),
        child(.4, 118, 129, 0, .21, 185, 111, 265, 151, 277, 57),
        child(.7, 84, 77, 0, .44, 98, 114, 52, 150, 40, 97),
        child(.21, 164, 147, 1, .54, 282, 125, 353, 160, 396, 103)
      ]
    },
    {
      id: "render", name: "Blender render",
      workers: [
        ["cycles", 52], ["denoise", 16], ["composite", 4], ["ffmpeg", 2],
        ["textures", 1], ["shader", 1], ["bake", 1], ["output", 1]
      ],
      fork: 1, end: [229, 46], handles: [246, 126, 199, 106],
      layout: [[49, 265], [123, 231], [218, 189], [328, 217], [395, 263]],
      canopy: [
        [[-9, -8, 10], [2, -13, 11], [10, -6, 9], [-13, -1, 5], [3, 7, 6]],
        [[-9, -10, 10], [2, -13, 13], [12, -7, 9], [1, -3, 9], [16, 1, 5], [-7, 5, 7]],
        [[-12, -8, 9], [-2, -12, 10], [4, -6, 7], [-8, -1, 7], [12, 4, 6]],
        [[-4, -6, 9], [6, -7, 10], [13, -2, 7], [21, 5, 6]],
        [[-7, -6, 8], [0, -8, 9], [6, -1, 6], [4, 7, 5]],
        [[-3, -6, 8], [3, -10, 9], [10, -6, 7], [-7, 2, 5]],
        [[-11, -5, 8], [-1, -9, 11], [10, -1, 8], [4, 2, 7], [-18, -1, 7], [-24, 5, 5]],
        [[-7, -8, 7], [4, -10, 9], [10, -4, 7]]
      ],
      children: [
        child(.31, 182, 54, -1, 0, 211, 107, 133, 139, 124, 54),
        child(.44, 275, 63, 0, .19, 232, 106, 295, 129, 306, 65),
        child(.12, 195, 115, 0, .31, 148, 143, 69, 164, 33, 102),
        child(.33, 174, 84, 2, .51, 88, 117, 103, 98, 70, 77, 0),
        child(.64, 205, 49, 0, .56, 156, 94, 184, 89, 171, 58),
        child(.71, 251, 52, 1, .32, 246, 90, 211, 81, 222, 33),
        child(.37, 276, 97, 1, .34, 298, 112, 364, 163, 409, 111, 1),
        child(.23, 254, 127, 6, .49, 351, 107, 352, 91, 376, 69)
      ]
    },
    {
      id: "cargo", name: "Cargo build",
      workers: [["rustc", 30], ["clang", 8], ["lld", 2], ["build.rs", 1], ["cc", .7], ["sccache", .3]],
      fork: .79, end: [331, 84], handles: [250, 153, 329, 179],
      layout: [[49, 251], [134, 226], [208, 255], [302, 190], [396, 272]],
      canopy: [
        [[-3, -10, 8], [5, -12, 9], [10, -3, 9], [2, 1, 6]],
        [[-8, -6, 9], [0, -12, 11], [9, -7, 11], [18, -1, 7], [3, 3, 7]],
        [[-8, -6, 9], [2, -8, 10], [13, -4, 8], [4, 3, 7]],
        [[-6, -7, 10], [4, -10, 11], [13, -2, 8], [-9, 1, 7]],
        [[-9, -8, 9], [1, -10, 10], [10, -3, 7], [-1, 2, 6]],
        [[-13, -3, 8], [-6, -10, 9], [4, -8, 8], [10, -1, 7]]
      ],
      children: [
        child(.43, 309, 98, -1, 0, 277, 118, 150, 158, 152, 55),
        child(.59, 373, 84, 0, .14, 292, 120, 360, 126, 331, 59),
        child(.23, 269, 158, 0, .37, 165, 139, 95, 155, 36, 110),
        child(.48, 372, 112, 2, .55, 88, 126, 105, 112, 85, 82),
        child(.69, 343, 128, 0, .39, 234, 104, 264, 90, 237, 42),
        child(.28, 307, 132, 1, .49, 339, 111, 387, 136, 410, 100)
      ]
    },
    {
      id: "backup", name: "Backup",
      workers: [["rsync", 3], ["ssh", 1], ["zstd", 1]],
      fork: .555, end: [395, 156], handles: [269, 204, 355, 252],
      layout: [[51, 225], [132, 260], [208, 231], [289, 267], [365, 194]],
      canopy: [
        [[-19, -4, 8], [-12, -12, 10], [0, -11, 13], [10, -5, 11], [21, -3, 8], [9, 2, 7], [-6, 3, 7]],
        [[-18, -1, 8], [-12, -9, 11], [-3, -14, 11], [9, -10, 11], [14, -1, 9], [5, 4, 7]],
        [[-23, -1, 8], [-15, -7, 11], [-4, -11, 12], [11, -8, 12], [20, -2, 9], [12, 3, 6], [-3, 2, 9]]
      ],
      children: [
        child(.47, 348, 181, -1, 0, 335, 109, 191, 166, 181, 56),
        child(.60, 403, 218, 0, .16, 328, 128, 383, 107, 353, 54),
        child(.23, 338, 261, 0, .45, 179, 129, 117, 165, 51, 99)
      ]
    }
  ];

  const origin = [224, 348];
  const tau = 2 * Math.PI;
  const clamp = t => Math.max(0, Math.min(t, 1));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t));
  let selected = 2;
  let expanded = -1;
  const paused = new Set();
  const held = new Set();
  let showAll = false;
  let inspected = -1;
  let previewWorker = -1;
  let keyboardWorker = -1;
  let aim = -1;
  let keyboard = -1;
  let releaseTimer = 0;
  let visible = true;
  let frame = 0;
  let last = 0;
  let width = 0;
  let height = 0;
  let knotScale = 1;

  function noise(index) {
    const x = Math.sin(index * 91.17 + 27.54) * 71891;
    return x - Math.floor(x);
  }

  function junction(seed, count) {
    const dots = [[0, 0]];
    const links = new Path2D();
    const grains = new Path2D();

    for (let i = 1; i < count; i++) {
      const index = seed * 111 + i;
      const angle = i * 2.39996 + seed + noise(index) * .55;
      const r = Math.sqrt(i / count) * (7 + 4 * noise(index + 86));
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      const radius = .53 + 1.34 * noise(index + 671) ** 2;
      let nearest = dots[0];
      let distance = r;

      for (const dot of dots) {
        const gap = Math.hypot(x - dot[0], y - dot[1]);
        if (gap >= distance) continue;

        distance = gap;
        nearest = dot;
      }

      links.moveTo(x * .13, y * .13);
      links.lineTo(x, y);
      links.lineTo(...nearest);
      grains.moveTo(x + radius, y);
      grains.arc(x, y, radius, 0, tau);
      dots.push([x, y]);
    }

    return { dots, links, grains };
  }

  // Build the foliage once. Each fine fork ends in a handful of angled marks
  // so the crown has broken edges and the same pattern on every frame.
  function makeFoliage(seed, sprays) {
    const twigs = new Path2D();
    const tones = [new Path2D(), new Path2D(), new Path2D()];
    let index = seed * 197;
    const random = () => noise(++index);

    for (const [x, y, r] of sprays) {
      const bend = x * .31 + random() * 3 - 1.5;
      twigs.moveTo(0, 0);
      twigs.quadraticCurveTo(bend, y * .83, x, y);

      for (let sprig = 0; sprig < 8; sprig++) {
        const angle = (sprig + random() * .55) * tau / 8;
        const length = r * (.32 + random() * .45);
        const tx = x + Math.cos(angle) * length;
        const ty = y + Math.sin(angle) * length * .77;
        twigs.moveTo(x * .82, y * .82);
        twigs.quadraticCurveTo(x, ty + 2, tx, ty);

        for (let j = 0; j < 10; j++) {
          const a = j * 2.39996 + angle;
          const distance = r * (.1 + random() * .5);
          const px = tx + Math.cos(a) * distance;
          const py = ty + Math.sin(a) * distance * .8;
          const value = random() + (y - py) / r * .26;
          const layer = tones[value < .47 ? 0 : value < .86 ? 1 : 2];
          const size = .38 + random() ** 2 * 1.18;
          const turn = Math.atan2(py - ty - 1.8, px - tx + x * .12);
          layer.moveTo(px + Math.cos(turn) * size, py + Math.sin(turn) * size);
          layer.ellipse(px, py, size, .28 + size * .17, turn, 0, tau);
        }
      }
    }

    return { twigs, tones, sprays };
  }

  function drawFoliage(branch, tip, x, y, amount, scale, light, tint) {
    if (amount < .005 || !design.foliage) return;

    const { twigs, tones, sprays } = tip.foliage;
    const { lift, wave } = branch;
    const { elapsed } = tip;
    const breeze = motion.matches ? 0 : Math.sin(elapsed * .88 + tip.seed) * .027;
    const flare = lift * Math.sin(Math.PI * clamp((wave - .54) / .46));
    const size = scale * (1 + .045 * lift + .04 * flare + .06 * tip.focus);
    const brightness = amount * design.foliage / 100 * (1 + .61 * tip.focus);
    ink.save();
    ink.translate(x, y);
    ink.scale(size, size);
    ink.rotate(breeze);
    ink.globalCompositeOperation = "source-over";
    ink.strokeStyle = tint;
    ink.lineWidth = .48;
    ink.globalAlpha = clamp(brightness * .53);
    ink.stroke(twigs);
    ink.fillStyle = tint;
    ink.globalAlpha = clamp(brightness * .26);
    ink.fill(tones[0]);
    ink.globalAlpha = clamp(brightness * .66);
    ink.fill(tones[1]);
    ink.fillStyle = light > .5 ? "#ffe2ae" : "#e6e1fa";
    ink.globalAlpha = clamp(brightness * (.77 + .21 * flare));
    ink.fill(tones[2]);
    ink.restore();

    for (const [dx, dy] of sprays) branch.targets.push([x + dx * size, y + dy * size]);
  }

  const rootKnot = junction(53, 42);
  const trunk = [...origin, 259, 296, 182, 239, 220, 182];
  const compressed = [...origin, 235, 322, 211, 304, 223, 278];
  const trunkCount = 19;
  const branches = processes.map((process, i) => {
    const stem = [...sample(trunk, process.fork), ...process.handles, ...process.end];
    const base = {
      dots: Array.from({ length: trunkCount }, () => [0, 0]),
      strands: [], reach: 1, anchor: 1, parent: null, cable: []
    };
    const tips = process.children.map(({ from, budX, budY, limb, route, split, path }, n) => {
      const [worker, share] = process.workers[n];
      const label = document.createElement("span");
      label.className = "grove-tip";
      label.setAttribute("aria-hidden", "true");
      label.textContent = worker;
      field.append(label);

      const seed = (i + 1) * 53 + n * 11;
      return {
        from, seed, path, route, split, start: 0, depth: 0,
        entry: 1, arrival: 1.68 + .17 * noise(seed + 47),
        foliage: makeFoliage(seed, process.canopy[n]),
        slot: .16 + .72 * (n + .5) / process.children.length, side: n % 2 ? 1 : -1,
        budX, budY, limb, shoot: [], knot: junction(seed, n < 2 ? 32 : 19),
        key: process.id + "/" + worker, share, main: n < 2,
        strands: [], reach: 0, anchor: 0, parent: null, cable: [], sweep: 1,
        activity: 1, playback: 1, elapsed: 0, focus: 0, dim: 0,
        joint: junction(seed + 4, 11), delay: .19 + .08 * (1 - from),
        label, labelX: 0, labelY: 0, opacity: 0
      };
    });

    for (const tip of tips) {
      const previous = tips[tip.route];
      if (!previous) continue;

      tip.start = mix(previous.start, 1, tip.split);
      tip.entry = mix(previous.entry, previous.arrival, tip.split);
      tip.depth = previous.depth + 1;
    }

    return {
      stem, tips, knot: junction(i + 1, 38), x: process.end[0], y: process.end[1],
      base, strands: [], reach: 1, anchor: 1, parent: base, cable: stem, trace: 0,
      progress: 0, rate: 0, front: 0, feed: Number(i === selected),
      elapsed: 0, playback: 1, activity: 1, lift: 0,
      hover: 0, dim: 0, wave: 1, targets: [], pulse: 1
    };
  });

  // Trace one continuous route. The fork is a position on the trunk.
  // Reach runs from the fork (0) to the process (1) and through its crown (2).
  const gold = { arm: selected, fork: processes[selected].fork, reach: 2 };

  function advanceGold(dt, instant) {
    const target = processes[selected].fork;

    if (instant) {
      gold.arm = selected;
      gold.fork = target;
      gold.reach = 2;
      return false;
    }

    if (gold.arm === selected && gold.reach === 2) return false;

    // Ease near the leaves and carry any distance left over through each
    // junction. A second click redirects the same front from its current spot.
    const speed = 4.68 * (1 - .48 * ease((gold.reach - 1.62) / .38));
    let step = speed * dt / design.transfer;

    if (gold.arm !== selected) {
      const inward = Math.min(step, gold.reach);
      gold.reach -= inward;
      step -= inward;

      if (gold.reach > 0) return true;

      const gap = target - gold.fork;

      if (Math.abs(gap) > step) {
        gold.arm = -1;
        gold.fork += step * Math.sign(gap);
        return true;
      }

      step -= Math.abs(gap);
      gold.fork = target;
      gold.arm = selected;
    }

    if (gold.reach < 1 && gold.reach + step >= 1) branches[selected].pulse = 0;
    gold.reach = Math.min(2, gold.reach + step);

    return gold.reach < 2;
  }

  let detailIndex = -1;
  let detailTime = 1;
  let previousTotal = 0;
  let previousOther = 0;
  let total = 0;
  let other = 0;

  function percent(value) {
    return Math.round(value * 10) / 10 + "%";
  }

  function workerFocus() {
    if (previewWorker >= 0) return previewWorker;
    if (keyboardWorker >= 0) return keyboardWorker;

    return inspected;
  }

  function highlightWorker() {
    const target = workerFocus();

    rows.forEach(({ row, inspect }, i) => {
      row.toggleAttribute("data-focused", i === target);
      inspect.setAttribute("aria-pressed", String(i === inspected));
    });

    request();
  }

  function clearWorkerPreview() {
    if (previewWorker < 0) return;

    previewWorker = -1;
    highlightWorker();
  }

  function inspectWorker(i) {
    inspected = inspected === i ? -1 : i;

    if (inspected >= 0 && expanded !== selected) {
      expanded = selected;
      readout();
    }

    highlightWorker();
  }

  function toggleWorker(i) {
    if (paused.has(processes[selected].id)) return;

    const tip = branches[selected].tips[i];
    if (held.has(tip.key)) held.delete(tip.key);
    else held.add(tip.key);

    readout();
    request();
  }

  function makeRow(i) {
    const row = workerTemplate.content.firstElementChild.cloneNode(true);
    const label = row.querySelector("[data-child]");
    const value = row.querySelector("[data-share]");
    const inspect = row.querySelector(".grove-inspect");
    const hold = row.querySelector("[data-toggle-worker]");
    const meter = row.querySelector(".grove-meter");
    row.dataset.worker = String(i);
    value.textContent = "0%";
    const container = i < 2 ? list : extra;
    container.append(row);

    row.addEventListener("pointerenter", event => {
      if (event.pointerType === "touch") return;

      if (aim >= 0 || keyboard >= 0) point(-1);
      previewWorker = i;
      highlightWorker();
    });

    row.addEventListener("pointerleave", () => {
      if (previewWorker === i) clearWorkerPreview();
    });

    row.addEventListener("focusin", event => {
      if (!event.target.matches(":focus-visible")) return;

      keyboardWorker = i;
      highlightWorker();
    });

    row.addEventListener("focusout", event => {
      if (row.contains(event.relatedTarget)) return;

      keyboardWorker = -1;
      highlightWorker();
    });

    inspect.addEventListener("click", () => inspectWorker(i));
    hold.addEventListener("click", () => toggleWorker(i));

    return { row, label, value, inspect, hold, meter, from: 0, reading: 0 };
  }

  const rows = Array.from({ length: Math.max(...branches.map(branch => branch.tips.length)) }, (_, i) => makeRow(i));

  // Measure in rows so a pointer or density change keeps the same reveal.
  // Only the region below the disclosure changes height.
  const fold = { visible: 0, from: 0, to: 0, progress: 1, duration: 0, owner: -1 };

  function setDisclosure(count) {
    const target = showAll ? count : 0;
    if (target === fold.to) return;

    fold.from = fold.visible;
    fold.to = target;
    fold.progress = 0;
    if (showAll) fold.owner = selected;

    fold.duration = design.reveal * Math.min(1.25, .52 + .08 * Math.abs(target - fold.from));
    if (fold.owner !== selected) fold.duration = Math.min(fold.duration, 250);

    if (!showAll && extra.contains(document.activeElement)) {
      disclosure.focus({ preventScroll: true });
    }

    extra.inert = !showAll;
    extra.hidden = false;
    extra.removeAttribute("data-open");
    disclosure.setAttribute("aria-expanded", String(showAll));
  }

  function advanceDisclosure(dt, instant) {
    if (fold.progress === 1) return false;

    fold.progress = instant ? 1 : clamp(fold.progress + dt / fold.duration);
    fold.visible = mix(fold.from, fold.to, ease(fold.progress));
    const feather = Math.min(.7, Math.abs(Math.max(fold.from, fold.to) - fold.visible));
    extra.style.setProperty("--reveal", String(fold.visible));
    extra.style.setProperty("--feather", String(feather));
    extra.style.opacity = fold.owner === selected ? "1" : String(1 - ease(fold.progress / .56));
    disclosure.toggleAttribute("data-connected", fold.visible > 0);
    disclosure.style.setProperty("--opened", String(ease(fold.visible)));

    // Keep outgoing rows mounted until they have passed the clipping edge.
    // Changing direction reuses the same positions and opacities.
    for (let i = 2; i < rows.length; i++) {
      const { row } = rows[i];
      if (row.hidden) continue;

      const depth = fold.visible - (i - 2);
      row.style.opacity = String(ease((depth - .08) / .92));
      row.inert = depth < .999;
    }

    if (fold.progress < 1) return true;

    extra.hidden = !showAll;
    extra.toggleAttribute("data-open", showAll);
    return false;
  }

  function labelText(element, text, delay = 0) {
    if (element.textContent === text) return;

    element.textContent = text;
    if (motion.matches || !width) return;

    for (const animation of element.getAnimations()) animation.cancel();

    element.animate([
      { opacity: .25, transform: "translateY(3px)" },
      { opacity: 1, transform: "translateY(0)" }
    ], { delay, duration: 250, fill: "backwards", easing: "cubic-bezier(.2,.7,.25,1)" });
  }

  function updateMeter(element, value, reading, precise) {
    const text = percent(precise ? reading : Math.round(reading));

    if (value.textContent !== text) value.textContent = text;
    element.style.setProperty("--usage", reading.toFixed(2) + "%");
    element.style.setProperty("--min-ink", (1.6 * ease(reading / .1)).toFixed(2) + "px");
  }

  function advanceDetails(dt, instant) {
    const tips = branches[selected].tips;
    detailTime = instant ? 1 : clamp(detailTime + dt / design.details);
    const progress = ease(detailTime);
    let sum = 0;
    let rest = 0;

    for (const [i, tip] of tips.entries()) {
      const item = rows[i];
      const goal = tip.share * tip.activity;
      const reading = mix(item.from, goal, progress);
      sum += goal;
      if (i >= 2) rest += goal;

      if (i >= 2 && !showAll) continue;

      if (item.reading !== reading || instant) {
        item.reading = reading;
        updateMeter(item.meter, item.value, reading, !Number.isInteger(tip.share));
      }
    }

    const nextTotal = mix(previousTotal, sum, progress);
    const nextOther = mix(previousOther, rest, progress);

    if (nextTotal !== total || instant) {
      total = nextTotal;
      const settled = progress === 1 && tips.every(tip => tip.activity === 0 || tip.activity === 1);
      const text = percent(settled ? total : Math.round(total));
      if (totalValue.textContent !== text) totalValue.textContent = text;
    }

    if (nextOther !== other || instant) {
      other = nextOther;
      updateMeter(summaryMeter, summaryValue, other, progress === 1);
    }

    return detailTime < 1;
  }

  function readout() {
    const process = processes[selected];
    const { tips } = branches[selected];
    const stopped = paused.has(process.id);
    const allHeld = tips.every(tip => held.has(tip.key));
    const changed = detailIndex !== selected;

    if (changed) {
      detailIndex = selected;
      detailTime = 0;
      previousTotal = total;
      previousOther = other;
      showAll = false;
      inspected = -1;
      previewWorker = -1;
      keyboardWorker = -1;
      labelText(totalLabel, process.name);
    }

    const resume = stopped || allHeld;
    actionText.textContent = resume ? "Resume group" : "Pause group";
    action.toggleAttribute("data-paused", resume);
    action.setAttribute("aria-label", (resume ? "Resume " : "Pause ") + process.name + " and its children");
    let totalCPU = 0;
    let heldCount = 0;

    rows.forEach((item, i) => {
      const tip = tips[i];

      if (changed) item.from = item.reading;

      if (!tip) {
        if (showAll) item.row.hidden = true;
        return;
      }

      const name = tip.label.textContent;
      const inactive = stopped || held.has(tip.key);
      const load = inactive ? 0 : tip.share;
      totalCPU += load;
      if (inactive) heldCount++;

      tip.label.toggleAttribute("data-stopped", inactive);
      if (i >= 2 && !showAll) return;

      item.row.hidden = false;
      item.row.toggleAttribute("data-last", i === tips.length - 1);
      if (i < 2 && changed) labelText(item.label, name, i * 32);
      if (i >= 2 && item.label.textContent !== name) item.label.textContent = name;

      item.row.toggleAttribute("data-stopped", inactive);
      item.inspect.setAttribute("aria-label", "Locate " + name + " in tree, " + (inactive ? "paused" : percent(load) + " CPU"));
      item.hold.disabled = stopped;
      item.hold.textContent = stopped ? "Paused" : held.has(tip.key) ? "Resume" : "Pause";
      item.hold.setAttribute("aria-label", item.hold.textContent + " " + name);
      item.hold.toggleAttribute("data-paused", !stopped && inactive);
    });

    const restCount = tips.length - 2;
    const caption = restCount + " more";
    summaryLabel.textContent = showAll ? "Show fewer" : caption;
    disclosure.setAttribute("aria-label", (showAll ? "Hide " : "Show ") + restCount + " more child processes");
    setDisclosure(restCount);
    highlightWorker();

    const summary = process.name + ", " + percent(totalCPU) + " CPU, " + heldCount + " of " + tips.length + " paused.";
    if (status.textContent !== summary) status.textContent = summary;

    buttons.forEach((button, i) => {
      const process = processes[i];
      const stopped = paused.has(process.id) || branches[i].tips.every(tip => held.has(tip.key));
      button.setAttribute("aria-pressed", String(i === selected));
      button.setAttribute("aria-expanded", String(i === expanded));
      button.setAttribute("aria-label", button.textContent + ", " + process.children.length + " children" + (stopped ? ", paused" : ""));
      button.toggleAttribute("data-paused", stopped);
    });
  }

  function dot(x, y, radius, alpha) {
    if (alpha < .002) return;

    ink.globalAlpha = clamp(alpha);
    ink.beginPath();
    ink.arc(x, y, radius, 0, tau);
    ink.fill();
  }

  function glow(x, y, radius, alpha) {
    const gradient = ink.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, design.accent + "98");
    gradient.addColorStop(.28, design.accent + "40");
    gradient.addColorStop(1, design.accent + "00");
    ink.save();
    ink.fillStyle = gradient;
    ink.globalAlpha = clamp(alpha);
    ink.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ink.restore();
  }

  function circle(x, y, radius) {
    ink.beginPath();
    ink.ellipse(x, y, radius / knotScale, radius * knotScale, 0, 0, tau);
  }

  function drawKnot(model, x, y, size, tint, power, light) {
    if (power < .003) return;

    ink.save();
    ink.translate(x, y);
    ink.scale(size / knotScale, size * knotScale);
    ink.globalCompositeOperation = "source-over";
    ink.fillStyle = "#010102";
    dot(0, 0, 6.9, .56 * power);
    ink.strokeStyle = ink.fillStyle = tint;
    ink.lineWidth = .59;
    ink.globalAlpha = clamp(.68 * power);
    ink.stroke(model.links);
    ink.globalAlpha = clamp(power * .94);
    ink.fill(model.grains);
    ink.fillStyle = light > .5 ? "#fff3d0" : "#faf8ff";
    dot(0, 0, 2.48 + light * .24, power);
    ink.restore();
  }

  function cubic(a, b, c, d, t) {
    const k = 1 - t;
    return k * k * k * a + 3 * k * t * (k * b + t * c) + t * t * t * d;
  }

  function sample(path, t) {
    return [
      cubic(path[0], path[2], path[4], path[6], t),
      cubic(path[1], path[3], path[5], path[7], t)
    ];
  }

  // Trim the centerline before distributing the filaments. The ends stay
  // attached to the moving knot even when an opening is reversed midway.
  function prefix(path, t) {
    if (t >= 1) return path;

    const [x, y, a, b, c, d, u, v] = path;
    const qx = mix(x, a, t), qy = mix(y, b, t);

    return [x, y, qx, qy, mix(qx, mix(a, c, t), t), mix(qy, mix(b, d, t), t),
      cubic(x, a, c, u, t), cubic(y, b, d, v, t)];
  }

  const fibers = Array.from({ length: 193 }, (_, i) => ({
    phase: i * 2.399963,
    lift: noise(i + 78) * 2 - 1,
    swing: noise(i + 155) * 2 - 1,
    grit: noise(i + 392) - .5,
    weight: .32 + .44 * noise(i + 934),
    opacity: .10 + .22 * noise(i + 233) ** 1.3,
    rate: .065 + .104 * noise(i + 177)
  }));

  // Use distance along the same moving curves for the stroke, its grains,
  // and the knot at its end. Branches away from the front stay a solid tint.
  function lightBand(branch, start, end, front = branch.front, share = 1) {
    const head = front - start;
    const span = Math.max(.001, end - start);
    const cool = branch.hover;
    const warm = Math.max(cool, (1 - branch.dim * .85) * share);
    const light = mix(cool, warm, ease((head - span + .14) / .28));
    const stagger = .27 * ease((2 - branch.front) / .27);
    const moving = head > -.28 && head < span + .28 && share > 0 && stagger > 0;
    const shine = moving ? share * branch.activity * (1 - branch.dim) : 0;

    return { head, span, cool, warm, light, tint: color(light), moving, shine, stagger };
  }

  function grainColor(band, t, edge = band.head) {
    const amount = ease((edge - t * band.span + .14) / .28);

    return color(mix(band.cool, band.warm, amount));
  }

  function filament(path, band, fiber, power, weight, pale, glint) {
    let stroke = pale ? (band.light > .49 ? "#ffdfaa" : "#f2efff") : band.tint;
    let spark = 0;
    let at = 0;

    if (band.moving) {
      // Stagger individual strands so their ends comb through each other.
      const { head, span, warm, cool, shine } = band;
      const edge = head + fiber.grit * band.stagger;
      const left = clamp((edge - .14) / span);
      const right = clamp((edge + .14) / span);

      if (left < right) {
        const [x, y] = sample(path, left);
        const [u, v] = sample(path, right);
        const gradient = ink.createLinearGradient(x, y, u, v);
        gradient.addColorStop(0, grainColor(band, left, edge));
        gradient.addColorStop(1, grainColor(band, right, edge));
        stroke = gradient;
        at = clamp(edge / span);
        spark = shine * ease(Math.min(at, 1 - at) * 6);

        if (spark > 0) {
          const fraction = (at - left) / (right - left);
          gradient.addColorStop(fraction, color(mix((warm + cool) * .5, 1, spark)));
        }
      } else {
        stroke = color(left === 1 ? warm : cool);
      }
    }

    ink.strokeStyle = stroke;
    ink.globalAlpha = clamp(power);
    ink.lineWidth = weight * design.weight;
    ink.beginPath();
    ink.moveTo(path[0], path[1]);
    ink.bezierCurveTo(path[2], path[3], path[4], path[5], path[6], path[7]);
    ink.stroke();

    if (!glint || spark < .01) return;

    const [x, y] = sample(path, at);
    const alpha = clamp(power * 4.5) * spark;
    ink.fillStyle = design.accent;
    dot(x, y, 2.3, alpha * .23);
    ink.fillStyle = "#fff0cb";
    dot(x, y, .68 + fiber.weight * .8, alpha);
  }

  function illuminate(path, head, power) {
    if (head <= 0 || head >= 1 || power < .01) return;

    const brightness = power * Math.sin(Math.PI * head);
    const [x, y] = sample(path, head);
    const [u, v] = sample(path, clamp(head - .06));
    ink.lineWidth = .85;
    ink.globalAlpha = clamp(.71 * brightness);
    ink.strokeStyle = "#ffe3a9";
    ink.beginPath();
    ink.moveTo(u, v);
    ink.lineTo(x, y);
    ink.stroke();
    ink.fillStyle = "#fff5d4";
    dot(x, y, 1.14, brightness);
  }

  function bundle(branch, cable, start, end, spread, count, seed, power, main, band, clock = branch) {
    clock.strands.length = 0;
    if (power < .004) return;

    const [x, y, a, b, c, d, u, v] = cable;
    const length = Math.max(1, Math.hypot(u - x, v - y));
    const nx = (y - v) / length, ny = (u - x) / length;
    const { lift, wave } = branch;
    const { elapsed, activity } = clock;
    const { light, tint } = band;
    const across = spread * Math.min(1, length / 83) * (1 + .13 * lift);
    const flow = design.drifting && !motion.matches && activity > 0;
    const head = main ? (wave - .23) / .45 : (wave - .55) / .45;
    const glowInk = light > .49 ? "#ffdfaa" : "#f2efff";
    const path = cable.slice();
    const gain = power * Math.sqrt(50 / Math.max(28, count));
    const tipScale = (main ? .77 : .53) * .47;

    if (band.shine > 0 && !main) {
      const at = clamp(band.head / band.span);
      const amount = Math.sin(at * Math.PI) * band.shine * power;
      glow(...sample(cable, at), 16, amount * .61);
    }

    for (let j = 0; j < count; j++) {
      const fiber = fibers[(j * 17 + seed) % fibers.length];
      const source = start.dots[(j * 5 + seed) % start.dots.length];
      const dest = end.dots[(j * 7 + seed) % end.dots.length];
      const phase = fiber.phase + elapsed * .82;
      const rank = j / count;
      const belt = Math.sin(rank * tau + seed) * .69;
      const bow = across * (belt + .46 * fiber.lift + .095 * Math.cos(phase));
      const curl = across * (-belt * .78 + .58 * fiber.swing + .115 * Math.sin(phase));
      const slip = across * fiber.grit * .58;
      path[2] = a + nx * bow - ny * slip;
      path[3] = b + ny * bow + nx * slip;
      path[4] = c + nx * curl + ny * slip;
      path[5] = d + ny * curl - nx * slip;
      path[0] = x + source[0] * (main ? 1 : .32);
      path[1] = y + source[1] * (main ? 1 : .32);
      path[6] = u + dest[0] * tipScale;
      path[7] = v + dest[1] * tipScale;
      if (branch.trace && (count <= 12 || j % 2 === 0)) clock.strands.push(path.slice());

      filament(path, band, fiber, gain * fiber.opacity, fiber.weight + light * .095, j % 9 === 0, !main && j % 3 === 1);

      if (j % 4 === 2 && flow) {
        const t = (elapsed * fiber.rate + fiber.phase) % 1;
        const [px, py] = sample(path, t);
        ink.fillStyle = band.moving ? grainColor(band, t) : (j % 3 ? tint : glowInk);
        dot(px, py, .56 + .61 * fiber.weight, gain * activity * Math.sin(t * Math.PI) ** 2 * .8);
      }

      if (j % 5 === 3) illuminate(path, head + .12 * fiber.grit, lift * power);

      if (j % 6 === 1 && length > 34) {
        for (let m = 1; m < 22; m++) {
          const t = (m + fiber.grit) / 22;
          const [px, py] = sample(path, t);
          const drift = Math.sin(m * 19 + phase * .37) * 3;
          ink.fillStyle = band.moving ? grainColor(band, t) : tint;
          dot(px + nx * drift, py + ny * drift, .37 + .21 * Math.cos(m * 6.91), .53 * gain);
        }
      }
    }

    const steps = Math.max(8, Math.ceil(length / 6));

    for (let j = main ? 3 : 0; j <= steps; j++) {
      const t = j / steps;
      const [px, py] = sample(cable, t);
      branch.targets.push([px, py]);
      const range = across * (.65 - 1.43 * t) * Math.sin(t * Math.PI);
      branch.targets.push([px + nx * range, py + ny * range], [px - nx * range, py - ny * range]);
    }
  }

  // All five sets of threads start in one trunk. A filament leaves at its
  // own point on the cross-section, so there is no seam at a branching point.
  function drawTrunk(spine, opening) {
    const width = mix(47, 28, opening);
    const front = gold.fork + gold.reach;

    for (const [i, branch] of branches.entries()) {
      const t = processes[i].fork;
      const [sx, sy] = sample(spine, t);
      const { elapsed, activity, lift, wave, base, stem } = branch;
      const band = lightBand(branch, 0, t, front, ease(branch.feed));
      const light = mix(branch.hover, band.warm, ease(front / t));
      const strength = branch.strength * brightnessAt(branch, 0);
      stem[0] = sx;
      stem[1] = sy;
      base.strands.length = 0;
      if (branch.trace) base.cable = prefix(spine, t);

      for (let j = 0; j < trunkCount; j++) {
        const id = i + j * branches.length;
        const fiber = fibers[id];
        const contact = rootKnot.dots[id % rootKnot.dots.length];
        const phase = fiber.phase + elapsed * .82;
        const lane = .48 * (i - 2) + .73 * fiber.lift;
        const a = spine[2] + width * (lane * .56 + .18 * Math.sin(phase));
        const b = spine[3] + width * .4 * fiber.grit;
        const c = spine[4] + width * (.45 * fiber.swing + .25 * lane + .1 * Math.cos(phase));
        const d = spine[5] + width * .24 * fiber.grit;
        const path = prefix([...origin, a, b, c, d, spine[6] + contact[0] * .67, spine[7] + contact[1] * .67], t);
        base.dots[j][0] = path[6] - sx;
        base.dots[j][1] = path[7] - sy;
        path[0] += contact[0] * .88;
        path[1] += contact[1] * .88;
        if (branch.trace && j % 2 === 0) base.strands.push(path);

        filament(path, band, fiber, strength * fiber.opacity * (.78 + .68 * light), fiber.weight + .13 * light, false, false);

        if (j % 3 === 0) illuminate(path, wave / .32 + .15 * fiber.grit, lift);
        if (design.drifting && !motion.matches && activity > 0 && j % 4 === 1) {
          const at = (elapsed * fiber.rate + fiber.phase) % 1;
          const [x, y] = sample(path, at);
          ink.fillStyle = band.moving ? grainColor(band, at) : band.tint;
          dot(x, y, .76, strength * activity * Math.sin(at * Math.PI));
        }
      }
    }
  }

  // Remember where the light has been on the tree, never its screen
  // coordinates. As the two branches fold, the trailing threads bend too.
  const trail = [];

  function drawTransfer(spine, dt, instant) {
    if (instant) trail.length = 0;
    if (instant || (!trail.length && gold.reach >= 1)) return;

    const step = dt / design.transfer;
    const trunkLight = branches.reduce((sum, b) => sum + b.feed * b.activity * (1 - b.dim), 0);

    for (const point of trail) point.age += step;
    while (trail.length && trail.at(-1).age > .18) trail.pop();

    if (step > 0 && (gold.reach < 1 || trail[0]?.reach < 1)) {
      trail.unshift({ ...gold, reach: Math.min(1, gold.reach), age: 0 });
    }

    if (!trail.length) return;

    for (const point of trail) {
      const branch = branches[point.arm];
      const inkLevel = branch ? branch.activity * (1 - branch.dim) : trunkLight;
      const [x, y] = branch ? sample(branch.stem, point.reach) : sample(spine, point.fork);
      point.x = x;
      point.y = y;
      point.power = ease((1 - point.reach) / .19) * inkLevel;
    }

    const lead = trail[0];
    glow(lead.x, lead.y, 21, lead.power * ease(1 - lead.age / .13));
    ink.strokeStyle = design.accent;

    for (let i = 0; i < 8; i++) {
      const fiber = fibers[i * 13];
      const delay = .011 * i;
      const length = .058 + .04 * fiber.weight;
      let next = 0;
      let lastX, lastY;

      // Interpolate by elapsed time so dropped frames don't bunch the beads.
      for (let j = 0; j <= 7; j++) {
        const age = delay + length * j / 7;

        while (next < trail.length && trail[next].age < age) next++;
        if (next === trail.length) break;

        const b = trail[next];
        const a = next > 0 ? trail[next - 1] : b;
        const t = next > 0 ? (age - a.age) / (b.age - a.age) : 0;
        const x = mix(a.x, b.x, t), y = mix(a.y, b.y, t);
        const wave = Math.sin(fiber.phase + x * .046 + y * .062);
        const px = x + 3.7 * fiber.lift + 1.8 * wave;
        const py = y + 3.9 * fiber.swing - 1.6 * wave;
        const power = mix(a.power, b.power, t) * (1 - j / 8);

        if (j === 0) {
          ink.fillStyle = design.accent;
          dot(px, py, 2.5, .19 * power);
          ink.fillStyle = "#fff2d2";
          dot(px, py, .64 + fiber.weight, power);
        } else {
          ink.globalAlpha = clamp(power * .82);
          ink.lineWidth = (.52 + fiber.weight * .77) * (1 - j * .085);
          ink.beginPath();
          ink.moveTo(lastX, lastY);
          ink.lineTo(px, py);
          ink.stroke();
        }

        lastX = px;
        lastY = py;
      }
    }
  }

  function foldedShoot(branch, tip, gather, opening) {
    const parent = branch.tips[tip.limb];
    const path = parent ? parent.shoot : branch.stem;
    const t = mix(tip.from, 1, gather);
    const [sx, sy] = sample(path, t);
    const [tx, ty] = sample(path, t + .28 * (1 - t));
    const length = Math.max(.01, Math.hypot(tx - sx, ty - sy));
    const ux = (tx - sx) / length, uy = (ty - sy) / length;
    const extent = (1 - gather) * (1 + .032 * branch.lift);
    const wing = Math.sin(tip.seed * 7.31);
    const dx = (tip.budX - sx) * extent;
    const dy = (tip.budY - sy) * extent;
    const pull = Math.hypot(dx, dy) * .23;
    const bow = wing * pull * .55;
    const shoot = [
      sx, sy, sx + dx * .22 + ux * pull, sy + dy * .22 + uy * pull,
      sx + .72 * dx - uy * bow, sy + .64 * dy + ux * bow, sx + dx, sy + dy
    ];

    // The other processes keep their children spread along their own limb
    // as the crown opens, including when a branch has twelve children.
    if (opening > 0) {
      const arc = mix(tip.slot, 1, gather);
      const [x, y] = sample(branch.stem, arc);
      const [a, b] = sample(branch.stem, mix(arc * .63, 1, gather));
      const separation = tip.side * (7 + 6 * noise(tip.seed)) * extent;
      const offset = separation / Math.max(1, Math.hypot(x - a, y - b));
      const ex = x - (y - b) * offset, ey = y + (x - a) * offset;
      const folded = [a, b, mix(a, x, .48), mix(b, y, .48), mix(a, ex, .69), mix(b, ey, .69), ex, ey];

      for (let k = 0; k < 8; k++) shoot[k] = mix(shoot[k], folded[k], opening);
    }

    tip.shoot = shoot;
  }

  function color(amount) {
    const a = parseInt(design.thread.slice(1), 16);
    const b = parseInt(design.accent.slice(1), 16);
    const channel = shift => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, amount));

    return "rgb(" + channel(16) + "," + channel(8) + "," + channel(0) + ")";
  }

  function place(element, x, y) {
    const left = (x * width / 446).toFixed(2);
    const top = (y * height / 388).toFixed(2);
    element.style.transform = "translate3d(" + left + "px," + top + "px,0) translate(-50%,-50%)";
  }

  function drawStem(branch, i, opening) {
    const process = processes[i];
    const { stem, x, y, strength } = branch;
    const [a, b, c, d] = process.handles;
    const dx = x - stem[0];
    const rise = stem[1] - y;
    const outer = i === 0 || i === 4;
    const lift = outer ? clamp((rise - 70) / 32) : 0;
    stem[2] = mix(a, stem[0] + dx * (outer ? .35 + lift * .27 : .22), opening);
    stem[3] = mix(b, stem[1] - rise * (outer ? .63 - .49 * lift : .45), opening);
    stem[4] = mix(c, x - dx * (.15 - .18 * lift) + (i === 2 ? -10 : 0), opening);
    stem[5] = mix(d, y + rise * (.48 + lift * .32), opening);
    stem[6] = x;
    stem[7] = y;
    const spread = (14 + 2 * branch.emphasis) * (1 - opening * .21);
    const power = strength * brightnessAt(branch, .32) * (1 - .76 * branch.trace);
    bundle(branch, stem, branch.base, branch.knot, spread, 22, 23 * i, power, true, lightBand(branch, 0, 1));
  }

  function drawChildren(branch, opening) {
    const { progress, strength, hover, lift, tips } = branch;
    const growth = ease((progress - .215) / .775);

    for (const tip of tips) {
      const main = tip.main;
      const gather = ease(progress / tip.delay);
      const reach = clamp((growth - tip.start) / (1 - tip.start));
      const upstream = tips[tip.route];
      const threadLight = brightnessAt(tip, .5 + .21 * tip.start) * (1 - .78 * branch.trace);
      const foliageLight = brightnessAt(tip, .78 + .22 * tip.start) * (1 - .8 * tip.dim);

      // A shared length of thread grows once. The next bundle starts exactly
      // where the advancing tip crosses its fork, in either direction.
      if (upstream) {
        [tip.path[0], tip.path[1]] = sample(upstream.path, tip.split);
      } else {
        tip.path[0] = branch.x;
        tip.path[1] = branch.y;
      }

      let cable, size, power, band;

      if (progress < .27) foldedShoot(branch, tip, gather, opening);
      if (gather < 1 && reach === 0) {
        cable = tip.shoot;
        power = strength * (1 - gather) * (.91 + .19 * hover) * (1 - opening * .34);
        const spread = (main ? 24 : 19) * .49 * (1 - opening * .36);
        const count = main ? 12 : 6;
        const limb = tips[tip.limb];
        const slot = mix(tip.slot, 1, gather);
        tip.reach = 1;
        tip.parent = opening < .5 && limb ? limb : branch;
        tip.anchor = mix(mix(tip.from, 1, gather), mix(slot * .63, 1, gather), opening);
        const fork = limb ? mix(limb.from, limb.arrival, tip.from) : tip.from;
        band = lightBand(branch, mix(fork, tip.slot * .63, opening), tip.arrival);
        bundle(branch, cable, tip.joint, tip.knot, spread, count, tip.seed, power * .72 * threadLight, false, band, tip);
        size = (main ? .58 : .4) * (1 + .3 * lift) * (1 - opening * .15);
      } else {
        cable = prefix(tip.path, reach);
        tip.reach = reach;
        tip.parent = upstream || branch;
        tip.anchor = upstream ? tip.split : 1;
        power = strength * ease(reach / .12);
        size = (main ? .95 : .7) * (.68 + .32 * reach + .12 * lift);
        const room = Math.max(19, 38 - tip.depth * 5) * .72;
        const density = Math.round(Math.max(13, 42 - tip.depth * 9) * .74);
        const base = upstream ? tip.joint : branch.knot;
        band = lightBand(branch, tip.entry, mix(tip.entry, tip.arrival, reach));
        bundle(branch, cable, base, tip.knot, room, density, tip.seed, power * (main ? .98 : .79) * threadLight, false, band, tip);
      }

      tip.cable = cable;
      const px = cable[6], py = cable[7];
      const { tint, light } = band;
      const intensity = clamp(power * (1 + .4 * hover)) * foliageLight;
      const flare = Math.sin(Math.PI * reach);

      // Keep a smaller canopy on the resting limbs while one branch unfolds.
      const fullness = mix(1, .46, opening) * (1 - gather) + ease((reach - .46) / .54);
      const scale = (.25 + .75 * fullness) * mix(1, main ? .89 : 1.12, reach);
      if (tip.focus > .002) glow(px, py - 4, 28 * scale, tip.focus * intensity * .78);
      drawFoliage(branch, tip, px, py, intensity * fullness, scale, light, tint);

      if (light > .02 && intensity > .015) {
        glow(px, py, 5 + size * 15, intensity * (.27 + .52 * hover + .42 * flare) * light);
      }

      drawKnot(tip.knot, px, py, size, tint, intensity, light);
      tip.x = px;
      tip.y = py;

      if (tip.focus > .002 && power > .012) {
        ink.strokeStyle = design.accent;
        ink.lineWidth = 1;
        ink.globalAlpha = tip.focus * .57;
        circle(px, py, 8 + 4 * tip.focus);
        ink.stroke();
      }

      if (power > .012) branch.targets.push([px, py]);

      if (main || tip.focus || tip.opacity) {
        const show = main ? 1 - tip.dim : tip.focus;
        tip.opacity = show * ease((reach - .76) / .24) * (1 - .49 * branch.dim) * (.78 + .22 * tip.activity);
        if (tip.opacity < .002) tip.opacity = 0;
        tip.label.style.opacity = String(tip.opacity);
        if (tip.opacity <= 0) continue;

        const margin = (tip.label.textContent.length * 3.7 + 12) * 446 / width;
        tip.labelX = Math.max(margin, Math.min(px, 446 - margin));
        tip.labelY = py - 22;
        tip.label.style.setProperty("--grove-tip", tint);
        place(tip.label, tip.labelX, tip.labelY);
      }
    }
  }

  // Trace the live links backwards. During expansion each rendered curve is
  // already trimmed, so a fork at t on its original needs t / reach here.
  function workerPath(tip) {
    const legs = [];
    let part = tip;
    let end = 1;
    let distance = 0;

    while (part) {
      if (part.strands.length && part.reach > 0) {
        const stop = clamp(end / part.reach);
        const curve = prefix(part.cable, stop);
        let length = 0;
        let x = curve[0], y = curve[1];

        for (let k = 1; k <= 6; k++) {
          const [px, py] = sample(curve, k / 6);
          length += Math.hypot(px - x, py - y);
          x = px;
          y = py;
        }

        if (length > .1) {
          legs.push({ part, curve, stop, length });
          distance += length;
        }
      }

      end = part.anchor;
      part = part.parent;
    }

    return { legs, distance };
  }

  function drawWorkerPath(branch, tip) {
    const { legs, distance } = workerPath(tip);
    const power = tip.focus * (.54 + .46 * tip.activity);
    let head = distance * ease(tip.sweep);

    for (let i = legs.length - 1; i >= 0; i--) {
      const { part, curve, stop, length } = legs[i];
      const onTrunk = part === branch.base;
      const intensity = power * (onTrunk ? 1.25 : 1);
      const steps = Math.ceil(length / 11);

      for (let n = 0; n < steps; n++) {
        const [x, y] = sample(curve, (n + .5) / steps);
        glow(x, y, onTrunk ? 18 : 14, intensity * .115);
      }

      // Brighten the same individual fibers the tree just drew. A shared
      // strand stops exactly where the route turns into the next branch.
      const gain = intensity * Math.sqrt(10 / part.strands.length);

      for (const [j, strand] of part.strands.entries()) {
        const path = prefix(strand, stop);
        const fiber = fibers[(j * 11) % fibers.length];
        let x = path[6], y = path[7];

        if (stop < 1 && i > 0) {
          const next = legs[i - 1].curve;
          x = mix(x, next[0], .86);
          y = mix(y, next[1], .86);
        }

        ink.strokeStyle = j % 5 === 0 ? "#ffe8b7" : design.accent;
        ink.globalAlpha = clamp(gain * (.25 + fiber.opacity));
        ink.lineWidth = (.28 + .84 * fiber.weight) * design.weight;
        ink.beginPath();
        ink.moveTo(path[0], path[1]);
        ink.bezierCurveTo(path[2], path[3], path[4], path[5], x, y);
        ink.stroke();
      }

      if (stop < 1 && i > 0) {
        const [x, y] = legs[i - 1].curve;
        glow(x, y, 8, power * .41);
        ink.fillStyle = "#ffdf9f";
        dot(x, y, 1.24, power * .85);
      }

      if (tip.sweep < 1 && tip.activity > 0) {
        const flare = power * tip.activity * Math.sin(Math.PI * tip.sweep);

        for (let n = 0; n < 5; n++) {
          const t = (head - 5 * n) / length;
          if (t < 0 || t >= 1) continue;

          const [x, y] = sample(curve, t);
          if (!n) glow(x, y, 19, flare * .8);
          ink.fillStyle = "#fff1c9";
          dot(x, y, 1.5 - n * .2, flare * (1 - n * .18));
        }
      }

      head -= length;
    }
  }

  function drawParent(branch, i) {
    const { x, y, hover, light, activity, progress, pulse, tint, dim } = branch;
    const beyondFork = branch.trace * (1 - ease(progress / .25));
    const intensity = (1 - dim * .72) * (.55 + .45 * activity) * (1 - .6 * beyondFork);
    const target = buttons[i];
    const flip = ease((progress - .035) / .39);
    const label = target.firstElementChild;
    const clearance = ease(Math.abs(flip - .5) * 2);
    place(target, x, y - 11 + 22 * flip);
    target.style.opacity = String(1 - .45 * dim);
    const side = i < 2 ? -1 : 1;
    const margin = Math.min(x, 446 - x) * width / 446;
    const shift = Math.min(40, width * .105, margin - mix(28, 23, activity));
    const labelX = shift * side * flip - 3 * (1 - activity);
    label.style.transform = "translate(" + labelX.toFixed(2) + "px," + (30 * flip).toFixed(2) + "px)";
    label.style.opacity = String(.08 + .92 * clearance);

    if (light > .005) glow(x, y, 22 + 4 * hover, (.56 + .36 * hover) * light * intensity);

    if (pulse < 1 && activity > 0) {
      ink.strokeStyle = tint;
      ink.globalAlpha = .73 * (1 - pulse) ** 2 * activity;
      ink.lineWidth = .86;
      circle(x, y, 10 + 21 * ease(pulse));
      ink.stroke();
    }

    drawKnot(branch.knot, x, y, .91 + .15 * branch.emphasis + .17 * branch.lift, tint, intensity, light);
    branch.targets.push([x, y]);
  }

  function settle(value, target, dt, lag) {
    const next = mix(value, target, 1 - Math.exp(-dt / lag));
    return Math.abs(target - next) < .001 ? target : next;
  }

  // The same reversible fade travels out from the trunk on resume and
  // back from the leaves on pause. Keep enough ink to trace a stopped job.
  function brightnessAt(branch, distance) {
    const phase = (branch.playback - .31 * distance) / .69;
    return mix(.31, 1, ease(phase));
  }

  function advancePlayback(branch, running, dt, instant) {
    const previous = branch.activity;
    const step = dt / design.fade;
    branch.playback = instant ? running : clamp(branch.playback + (running ? step : -step));
    branch.activity = ease(branch.playback);

    // Integrate the local speed. The last thread bends and leaf angles stay
    // in place for any length of pause, including while other jobs run.
    if (!instant && design.drifting) {
      branch.elapsed += dt * (previous + branch.activity) / 2000;
    }
  }

  // Each branch keeps its progress when the next click interrupts a fold.
  // Blend the five poses so the parent never detaches from a moving child.
  function advance(dt, instant) {
    const transferring = advanceGold(dt, instant);
    const preview = aim >= 0 ? aim : keyboard;
    const browsingTree = preview >= 0 && previewWorker < 0;
    const worker = browsingTree ? -1 : workerFocus();
    const focus = worker >= 0 || (transferring && preview === selected) ? -1 : preview;
    const switchFeed = gold.arm === selected ||
      gold.reach + Math.max(0, gold.fork - processes[selected].fork) < .32;
    let moving = transferring;
    let sum = 0;

    for (const [i, branch] of branches.entries()) {
      const goal = Number(i === expanded);
      const active = Number(i === selected);
      const running = Number(!paused.has(processes[i].id) && branch.tips.some(tip => !held.has(tip.key)));
      const hover = Number(i === focus);
      const dim = Number(worker >= 0 ? !active : focus >= 0 && !hover);

      if (Boolean(hover) !== buttons[i].hasAttribute("data-lit")) {
        buttons[i].toggleAttribute("data-lit", Boolean(hover));
        if (hover && running && branch.hover < .5) branch.wave = 0;
      }

      if (instant) branch.feed = active;
      else if (switchFeed) branch.feed = clamp(branch.feed + (active ? dt : -dt) / 130);

      const distance = gold.reach + Math.abs(gold.fork - processes[i].fork);
      branch.front = gold.arm === i ? gold.reach : -distance;
      if (!active && !branch.feed && gold.arm !== i) branch.front = -1;

      advancePlayback(branch, running, dt, instant);
      branch.trace = 0;

      for (const [n, tip] of branch.tips.entries()) {
        const playing = Number(running && !held.has(tip.key));
        const spotlight = Number(i === selected && worker === n);
        const shaded = Number(i === selected && worker >= 0 && !spotlight);
        advancePlayback(tip, playing, dt, instant);
        if (spotlight && !tip.focus) tip.sweep = 0;
        tip.sweep = instant || !playing || !design.drifting ? 1 : clamp(tip.sweep + dt / 440);
        tip.focus = instant ? spotlight : settle(tip.focus, spotlight, dt, 82);
        tip.dim = instant ? shaded : settle(tip.dim, shaded, dt, 105);
        branch.trace += tip.focus;

        if (tip.playback !== playing || tip.focus !== spotlight || tip.dim !== shaded || tip.sweep < 1) moving = true;
      }

      branch.trace = clamp(branch.trace);
      branch.hover = instant ? hover : settle(branch.hover, hover, dt, hover ? 56 : 87);
      branch.lift = branch.hover * branch.activity;
      branch.dim = instant ? dim : settle(branch.dim, dim, dt, dim ? 92 : 76);
      branch.wave = instant ? 1 : clamp(branch.wave + dt / 615);
      branch.pulse = instant ? 1 : clamp(branch.pulse + dt / 520);

      if (instant) {
        branch.progress = goal;
        branch.rate = 0;
      } else if (branch.progress !== goal) {
        branch.rate = settle(branch.rate, goal ? 1 : -1.13, dt, 46);
        branch.progress = clamp(branch.progress + branch.rate * dt / design.duration);
        if (branch.progress === 0 || branch.progress === 1) branch.rate = 0;
      }

      if (branch.progress !== goal || branch.pulse < 1 || branch.feed !== active ||
          branch.playback !== running || branch.hover !== hover || branch.dim !== dim || branch.wave < 1) moving = true;
      sum += ease(branch.progress / .61);
    }

    if (advanceDetails(dt, instant)) moving = true;
    if (advanceDisclosure(dt, instant)) moving = true;

    for (const [i, branch] of branches.entries()) {
      const [x, y] = processes[i].end;
      branch.x = x;
      branch.y = y;
      branch.targets.length = 0;
      const warmth = ease((branch.front - .86) / .28);
      branch.light = Math.max(warmth * (1 - branch.dim * .85), branch.hover);
      branch.emphasis = mix(warmth, branch.light, branch.activity);
      branch.tint = color(branch.light);
      const energy = .8 + .28 * branch.light + .21 * branch.hover;
      const rest = 1 - .21 * clamp(sum) * (1 - branch.light);
      const level = 1 - branch.dim * (1 - design.quiet / 100);
      branch.strength = level * energy * rest;

      for (const [j, parent] of branches.entries()) {
        if (!parent.progress) continue;

        const weight = ease(parent.progress / .61) / Math.max(1, sum);
        const [tx, ty] = processes[j].layout[i];
        branch.x += (tx - x) * weight;
        branch.y += (ty - y) * weight;
      }
    }

    return { opening: clamp(sum), moving };
  }

  function request() {
    if (width && height && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function paint(dt, instant) {
    const { moving, opening } = advance(dt, instant);
    ink.setTransform(canvas.width / 446, 0, 0, canvas.height / 388, 0, 0);
    ink.clearRect(0, 0, 446, 388);
    ink.lineCap = "round";
    ink.globalCompositeOperation = "lighter";
    const spine = trunk.map((value, i) => mix(value, compressed[i], opening));
    drawTrunk(spine, opening);

    for (const [i, branch] of branches.entries()) {
      if (i !== selected) drawStem(branch, i, opening);
    }

    drawStem(branches[selected], selected, opening);
    drawTransfer(spine, dt, instant);

    for (const branch of branches) drawChildren(branch, opening);

    let rootLight = 0;

    for (const [i, branch] of branches.entries()) {
      if (branch.trace) {
        for (const tip of branch.tips) {
          if (tip.focus) drawWorkerPath(branch, tip);
        }

        rootLight = clamp(rootLight + branch.trace);
      }

      drawParent(branch, i);
    }

    if (rootLight) glow(...origin, 19, rootLight * .62);
    drawKnot(rootKnot, origin[0], origin[1], .88, color(rootLight), .96, rootLight);
    ink.globalAlpha = 1;
    return moving;
  }

  function tick(now) {
    frame = 0;
    if (!width || !height || document.hidden) return;

    const dt = last ? Math.min(44, Math.max(0, now - last)) : 16;
    last = now;
    const moving = paint(dt, motion.matches);
    const drifting = visible && design.drifting && branches.some(branch => branch.activity > 0);

    if (!motion.matches && (moving || drifting)) request();
    else last = 0;
  }

  function resize() {
    const box = field.getBoundingClientRect();
    const first = width === 0;
    width = box.width;
    height = box.height;
    if (!width || !height) return;

    // Keep the junctions round as the cables narrow on a phone.
    knotScale = Math.sqrt((width / 446) / (height / 388));
    const dpr = Math.min(4, Math.max(2, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    sky.width = canvas.width;
    sky.height = canvas.height;
    dust.setTransform(sky.width / width, 0, 0, sky.height / height, 0, 0);
    dust.fillStyle = "#b3afd6";

    for (let i = 0; i < width * height * .16; i++) {
      const size = .21 + .87 * noise(4 * i + 1) ** 3;
      dust.globalAlpha = .02 + .27 * noise(4 * i + 2) ** 3;
      dust.fillRect(noise(4 * i) * width, noise(4 * i + 3) * height, size, size);
    }

    paint(0, first || motion.matches);
    request();
  }

  function hit(event) {
    const box = field.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    let closest = event.pointerType === "touch" ? 19 : 12;
    let found = -1;

    for (const [i, branch] of branches.entries()) {
      for (const tip of branch.tips) {
        if (tip.opacity < .12 || !tip.label) continue;
        const dx = Math.abs(x - tip.labelX * width / 446);
        const dy = Math.abs(y - tip.labelY * height / 388);
        if (dx < tip.label.textContent.length * 3.6 + 6 && dy < 14) return i;
      }

      for (const [px, py] of branch.targets) {
        const distance = Math.hypot(x - px * width / 446, y - py * height / 388);
        if (distance >= closest) continue;

        closest = distance;
        found = i;
      }
    }

    return found;
  }

  function point(i) {
    clearTimeout(releaseTimer);
    releaseTimer = 0;
    if (aim === i && keyboard < 0) return;

    keyboard = -1;
    aim = i;
    canvas.classList.toggle("cursor-interaction", i >= 0);
    request();
  }

  function toggle(i) {
    if (aim >= 0) point(-1);
    inspected = -1;
    if (selected === i) branches[i].pulse = 0;
    selected = i;
    expanded = i === expanded ? -1 : i;
    readout();
    request();
  }

  buttons.forEach((button, i) => {
    button.addEventListener("click", () => toggle(i));
    button.addEventListener("focus", () => {
      if (!button.matches(":focus-visible")) return;

      point(-1);
      keyboard = i;
      request();
    });
    button.addEventListener("blur", () => {
      if (keyboard === i) keyboard = -1;
      request();
    });
  });

  field.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;

    clearWorkerPreview();
    const button = event.target.closest("[data-process]");
    const i = button ? buttons.indexOf(button) : hit(event);

    if (i < 0 && aim >= 0) {
      if (!releaseTimer) releaseTimer = setTimeout(() => point(-1), 65);
      return;
    }

    point(i);
  });
  field.addEventListener("pointerleave", () => {
    if (aim >= 0) point(-1);
  });
  field.addEventListener("pointerdown", event => {
    if (event.pointerType === "touch") point(-1);
  });
  panel.addEventListener("pointercancel", clearWorkerPreview);
  root.addEventListener("pointerleave", clearWorkerPreview);
  window.addEventListener("blur", () => {
    clearWorkerPreview();
    point(-1);
  });
  canvas.addEventListener("click", event => {
    if (expanded === selected) {
      const box = field.getBoundingClientRect();
      const pointerX = event.clientX - box.left;
      const pointerY = event.clientY - box.top;
      const tips = branches[selected].tips;
      let nearest = -1;
      let range = 16;

      for (const [n, tip] of tips.entries()) {
        const gap = Math.hypot(pointerX - tip.x * width / 446, pointerY - tip.y * height / 388);
        const onLabel = tip.opacity > .5 && Math.abs(pointerX - tip.labelX * width / 446) < tip.label.textContent.length * 3.7 + 6 &&
          Math.abs(pointerY - tip.labelY * height / 388) < 10;

        if (onLabel || gap < range) {
          nearest = n;
          range = gap;
        }

        if (onLabel) break;
      }

      if (nearest >= 0 && branches[selected].progress > .84) {
        point(-1);

        if (nearest >= 2 && !showAll) {
          showAll = true;
          readout();
        }

        inspectWorker(nearest);
        return;
      }
    }

    const i = hit(event);
    const match = i >= 0 ? i : expanded;
    if (match < 0) return;

    buttons[match].focus({ preventScroll: true });
    // A click on the foliage transfers focus for Escape and Tab, but the
    // pointer still owns the highlight until the next keyboard interaction.
    point(-1);
    toggle(match);
  });
  root.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    if (showAll && panel.contains(event.target)) {
      disclosure.click();
    } else if (inspected >= 0) {
      inspected = -1;
      keyboardWorker = -1;
      previewWorker = -1;
      highlightWorker();
    } else if (expanded >= 0) toggle(expanded);
  });

  disclosure.addEventListener("click", () => {
    showAll = !showAll;

    if (!showAll) {
      if (inspected >= 2) inspected = -1;
      if (previewWorker >= 2) previewWorker = -1;
      if (keyboardWorker >= 2) keyboardWorker = -1;
    }

    readout();
    request();
  });

  action.addEventListener("click", () => {
    const { id } = processes[selected];
    const { tips } = branches[selected];

    if (paused.has(id)) paused.delete(id);
    else if (tips.every(tip => held.has(tip.key))) {
      for (const tip of tips) held.delete(tip.key);
    } else paused.add(id);

    readout();
    request();
  });

  motion.addEventListener("change", request);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearWorkerPreview();
    else request();
  });
  new ResizeObserver(resize).observe(field);
  window.ChaldeaPreview?.watchPixelRatio(resize);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    request();
  }, { root: document }).observe(root);

  readout();
  resize();

  window.ChaldeaPreview?.connect(settings => {
    Object.assign(design, settings);
    root.style.setProperty("--grove-active", design.accent);
    root.style.setProperty("--grove-thread", design.thread);

    if (width && height) paint(0, motion.matches);

    request();
  });
})();
