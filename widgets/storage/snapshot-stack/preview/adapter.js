// SPDX-License-Identifier: 0BSD
(() => {
  const root = document.getElementById("snapshot-stack");
  const stack = root.querySelector(".stack");
  const canvas = root.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const browse = root.querySelector(".browse");
  const slider = browse.querySelector("input");
  const inspect = root.querySelector(".open");
  const restored = root.querySelector(".restored");
  const proof = root.querySelector(".proof");
  const digitsArea = proof.querySelector(".versions");
  const timeline = proof.querySelector(".timeline");
  const back = root.querySelector(".back");
  const action = root.querySelector(".restore");
  const label = action.querySelector("span");
  const feedback = root.querySelector(".feedback");
  const status = root.querySelector(".reader");
  const time = root.querySelector(".time");
  const scope = root.querySelector(".scope");
  const diff = root.querySelector(".diff");
  const [removed, added] = root.querySelectorAll("code");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let style;
  const resolution = Math.min(5, Math.max(3, Math.ceil(devicePixelRatio * 1.15)));

  const versions = [
    { time: "09:12", section: "general", old: "", next: "gaps_out = 12" },
    { time: "10:40", section: "general", old: "border_size = 2", next: "border_size = 1" },
    { time: "11:18", section: "decoration", old: "rounding = 8", next: "rounding = 12" },
    { time: "12:52", section: "shadow", old: "range = 20", next: "range = 16" },
    { time: "14:26", section: "general", old: "gaps_out = 12", next: "gaps_out = 16" },
    { time: "15:08", section: "input", old: "follow_mouse = 0", next: "follow_mouse = 1" }
  ];

  const last = versions.length - 1;
  const page = new Path2D("M2 0 H272 L292 20 V178 Q292 180 290 180 H2 Q0 180 0 178 V2 Q0 0 2 0Z");
  const mono = '"JetBrains Mono","Liberation Mono",Consolas,monospace';

  const layers = versions.map((item, index) => ({
    item,
    index,
    focus: { value: Number(index === 0), velocity: 0 },
    above: { value: Number(index > 0), velocity: 0 },
    hover: 0,
    markLight: 0,
    restX: 0, restY: 0,
    x: 0, y: 0
  }));

  let selected = 0;
  let displayed = null;
  let versionPreview = null;
  let copied = null;
  const duplicate = { index: null, value: 0, velocity: 0 };
  const exchange = { position: 0, copyFront: false, original: null, followPointer: false };
  const copyLift = { value: 0, velocity: 0 };
  const copyPreview = { value: 0, velocity: 0 };
  const undoPreview = { value: 0, velocity: 0 };
  let activePreview = null;
  let hovered = -1;
  let emphasis = 0;
  let drag = null;
  let scrub = null;
  const marker = { value: 0, velocity: 0 };
  let opened = false;
  let progress = 0;
  let direction = 0;
  let width = 0;
  let height = 0;
  let scale = 1;
  let detailWidth = 0;
  let detailHeight = 0;
  let frame = 0;
  let previous = 0;
  let released = false;
  let transition = null;
  let minusHeight = 0;

  const lines = [time, scope, removed, added].map(node => {
    const outgoing = document.createElement("span");
    outgoing.className = node.className;
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.hidden = true;
    node.after(outgoing);

    return { node, outgoing, offset: 0, exit: 0 };
  });

  function moveText(node, offset, visibility) {
    node.style.transform = offset ? "translateY(" + offset * .45 + "em)" : "";
    node.style.opacity = visibility * (1 - offset * offset);
  }

  function setHeight(amount) {
    minusHeight = amount;
    diff.style.setProperty("--minus-height", 1.5 * amount + "em");
  }

  function finishChange() {
    transition = null;
    setHeight(Number(Boolean(versions[displayed].old)));

    for (const line of lines) {
      line.offset = 0;
      line.exit = 0;
      line.outgoing.hidden = true;
      line.outgoing.textContent = "";
      line.node.style.removeProperty("transform");
      line.node.style.removeProperty("opacity");
    }
  }

  function drawChange(now) {
    const change = transition;
    const t = clamp((now - change.start) / change.duration);

    if (t === 1 || reduce.matches) {
      finishChange();

      return;
    }

    // Only changing cells move. Reverse the row sweep for the previous snapshot.
    const { cells, from, to, step, spread } = change;

    for (let i = 0; i < cells.length; i++) {
      if (from[i] === to[i]) continue;

      const row = Math.floor(i / 9) / 14;
      const delay = (step > 0 ? 1 - row : row) * spread;
      cells[i] = mix(from[i], to[i], ease((t - delay) / (1 - spread)));
    }

    const space = mix(change.height, Number(Boolean(versions[displayed].old)), ease((t - .07) / .82));
    setHeight(space);

    // Stagger the rows so one line stays legible as its neighbor changes.
    const stagger = spread * 1.55;

    for (const [i, line] of lines.entries()) {
      const row = i / (lines.length - 1);
      const delay = (step > 0 ? 1 - row : row) * stagger;
      const phase = clamp((t - delay) / (1 - stagger));
      const visibility = line.node === removed ? ease((space - .46) / .54) : 1;
      const handoff = line.outgoing.hidden ? 0 : .45 * (1 - Math.abs(line.depart));
      line.offset = mix(line.start, 0, ease((phase - handoff) / (1 - handoff)));
      moveText(line.node, line.offset, visibility);

      if (!line.outgoing.hidden) {
        const exit = Math.sign(line.depart) || -step;
        line.exit = mix(line.depart, exit, ease(phase / (handoff + .11)));
        moveText(line.outgoing, line.exit, visibility);
      }
    }
  }

  function beginChange(previousIndex, values, preview) {
    const step = Math.sign(displayed - previousIndex);
    const from = transition?.cells ?? digits[previousIndex + 1];

    // On a quick reversal, continue from the line currently visible in each row.
    for (const [i, line] of lines.entries()) {
      const { node, outgoing } = line;
      const value = values[i];
      const keepOld = !outgoing.hidden && Math.abs(line.exit) < Math.abs(line.offset);
      const visible = keepOld ? outgoing.textContent : node.textContent;
      const offset = keepOld ? line.exit : line.offset;
      outgoing.hidden = !visible || visible === value;
      outgoing.textContent = outgoing.hidden ? "" : visible;
      node.textContent = value;
      node.hidden = !value;
      line.start = visible === value ? offset : step;
      line.depart = offset;
    }

    const start = performance.now();

    const scrubbing = scrub || timeline.matches(":active");
    const duration = scrubbing ? .48 : (transition ? .75 : 1);

    transition = {
      start, step, from, cells: from.slice(), to: digits[displayed + 1], height: minusHeight,
      duration: style.change * (preview ? .58 : duration),
      spread: transition ? .08 : .26
    };

    drawChange(start);
  }

  function drawTimeline(opacity) {
    if (!opacity) return;

    const position = marker.value * last;
    ctx.save();
    ctx.fillStyle = style.ink;

    for (let i = 0; i <= last; i++) {
      const x = 187 + i * 16;
      const light = ease(layers[i].markLight);
      const base = .25 + .18 * ease(1 - Math.abs(position - i));
      ctx.globalAlpha = opacity * mix(base, .9, light);
      ctx.fillRect(x - 5.5 - .5 * light, 148 - 1.5 * light, 11 + light, 1.6 + .5 * light);

      if (duplicate.index === i) {
        ctx.globalAlpha = opacity * ease(duplicate.value) * .9;
        ctx.fillRect(x - 1.5, 153, 3, 3);
      }
    }

    ctx.globalAlpha = opacity;
    ctx.fillRect(187 + position * 16 - 5.5, 147, 11, 3);
    ctx.restore();
  }

  function labelText(g, value, x, y, size, color, weight = 600) {
    g.save();
    g.translate(x, y);
    // Keep the stems parallel to the plate's short edge. The plate supplies all the skew.
    g.scale(1, 1.42);
    g.font = weight + " " + size + "px " + mono;
    g.fillStyle = color;
    g.fillText(value, 0, 0);
    g.restore();
  }

  function texture(top = 0) {
    const image = document.createElement("canvas");
    image.width = W * resolution;
    image.height = (H - top) * resolution;
    const g = image.getContext("2d");
    g.scale(resolution, resolution);
    g.translate(0, -top);

    return g;
  }

  function terminal(layer, lit) {
    const g = texture();
    const { index, item } = layer;
    const accent = lit ? style.ink : "#94a6c6";
    const fg = lit ? "#ffebce" : "#c6cede";
    const muted = lit ? "#c1ac94" : "#96a2bd";

    if (index === last) {
      g.fillStyle = accent;
      g.globalAlpha = .34;

      for (let x = 17; x < W - 15; x += 5) g.fillRect(x, 42, 2.6, 1);

      g.globalAlpha = 1;
      g.lineWidth = 2;
      g.strokeStyle = accent;
      g.stroke(new Path2D("M17 15 L24 22 17 29"));
      labelText(g, "~/.config/hypr/", 34, 29, 12.5, muted, 500);
      labelText(g, "hyprland.conf", 147, 29, 12.5, fg);
      g.fillStyle = accent;
      g.fillRect(249, 14, 7, 15);
    }

    labelText(g, item.time, 16, 90, 23, fg);
    labelText(g, "Nov 18", 95, 90, 11.5, muted);

    if (item.old) labelText(g, "− " + item.old, 16, 116, 12.5, lit ? "#ef9589" : "#ab98a8");

    labelText(g, "+ " + item.next, 16, item.old ? 139 : 126, 12.5, lit ? "#afe4bb" : "#adc6c3");

    numeral(g, index, accent, 0);

    return g.canvas;
  }

  function edge(layer, mode) {
    const g = texture(150);
    const color = mode === "idle" ? "#abb4c6" : style.ink;
    g.fillStyle = color;

    for (let i = 0; i <= last; i++) {
      g.globalAlpha = layer.index === i ? 1 : .32;
      g.fillRect(16 + 10 * i, 161, 6.1, 5.4);
    }

    if (mode === "peek" && layer.index !== last) {
      const { old, next } = layer.item;
      const change = old ? old + " → " + next.split(" = ")[1] : "+ " + next;
      g.globalAlpha = 1;
      labelText(g, change, 87, 169, 11.5, color);
    } else {
      g.globalAlpha = .33;

      for (let x = 85; x < 228; x += 5) g.fillRect(x, 163, 1.4, 1.4);
    }

    g.globalAlpha = 1;

    if (mode !== "active" && layer.index !== last) {
      labelText(g, layer.item.time, 239, 169, 11.5, color);
    } else {
      g.strokeStyle = color;
      g.lineWidth = 1.5;
      g.stroke(new Path2D("M261 169 272 158 M262 158 H272 V168"));
    }

    return g.canvas;
  }

  function rebuild() {
    root.style.setProperty("--ink", style.ink);

    for (const layer of layers) {
      layer.dark = terminal(layer, false);
      layer.lit = terminal(layer, true);
      layer.indexBar = edge(layer, "idle");
      layer.litBar = edge(layer, "active");
      layer.peek = edge(layer, "peek");
    }
  }

  // Change the rear inscription only while the two surfaces coincide.
  function paintRear(matrix, pair, amount, hint) {
    const { dx, dy, compact, gap } = pair;
    const originalBehind = exchange.position >= .5;
    const index = originalBehind ? exchange.original : (duplicate.index ?? selected);
    const item = versions[index];
    const exposed = new Path2D();
    exposed.rect(0, 0, width, height);
    exposed.addPath(page, matrix);

    ctx.save();
    ctx.clip(exposed, "evenodd");

    // Use only the free margin for a preview, keeping the original and its controls still.
    const peekX = Math.min(detailWidth * .058, (width - detailWidth) * .34);
    const peekY = Math.min(18, (height - detailHeight) * .34);
    const tuck = ease(undoPreview.value);
    const retained = 1 - (compact ? .30 : .34) * tuck;

    // Keep the copy at its paired size as the original expands to cover it.
    if (tuck > 0) {
      const extraWidth = Math.max(0, matrix.a * W - pair.width) * tuck;
      const extraHeight = Math.max(0, matrix.d * H - pair.height) * tuck;
      matrix.a -= extraWidth / W;
      matrix.d -= extraHeight / H;
      matrix.f += extraHeight;
    }

    const lift = ease(copyLift.value) * amount * gap;
    const pullX = width * (compact ? .012 : .02) * lift;
    const pullY = height * (compact ? .015 : .03) * lift;
    const offsetX = dx * gap * (1 - .46 * tuck) + peekX * hint;
    const offsetY = dy * gap * retained + peekY * hint;
    const header = ease((gap - .26) / .56);
    const inset = W * matrix.a * .06;
    const center = (compact ? 21 : height * .078) * retained * gap + pullY / 2;

    // Include the resting edges so the moving plate never slips away from the pointer.
    if (!restored.hidden) {
      const labelLeft = pullX + inset - 8;
      const labelTop = center - 14;
      restored.style.opacity = header;
      restored.style.left = matrix.e + offsetX + labelLeft + "px";
      restored.style.top = matrix.f - offsetY - pullY + labelTop + "px";
      restored.style.setProperty("--sheet-left", -labelLeft + "px");
      restored.style.setProperty("--sheet-top", -labelTop + "px");
      restored.style.setProperty("--sheet-width", matrix.a * W + pullX + "px");
      restored.style.setProperty("--sheet-height", matrix.d * H + pullY + "px");
    }

    ctx.translate(offsetX + pullX, -offsetY - pullY);
    ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
    ctx.globalAlpha *= ease(amount * 3 + hint);
    ctx.fillStyle = "#11151e";
    ctx.fill(page);
    ctx.strokeStyle = "#97a5c2";
    ctx.lineWidth = 1.05 / Math.sqrt(matrix.a * matrix.d - matrix.b * matrix.c);
    ctx.stroke(page);

    if (lift > 0) {
      ctx.save();
      ctx.globalAlpha *= lift;
      ctx.strokeStyle = style.ink;
      ctx.stroke(page);
      ctx.globalAlpha *= .027;
      ctx.fillStyle = style.ink;
      ctx.fill(page);
      ctx.restore();
    }

    ctx.clip(page);

    if (!compact) {
      ctx.save();
      ctx.globalAlpha *= mix(.78, 1, lift);
      numeral(ctx, index, style.ink, 1);
      ctx.restore();
    }

    // Keep the copy label readable while the exposed strip grows.
    ctx.scale(1 / matrix.a, 1 / matrix.d);

    // Match the stack's version marks until the copy header has room to appear.
    if (hint > 0 && amount < .5) {
      ctx.save();
      ctx.fillStyle = style.ink;
      const strength = ctx.globalAlpha * ease((hint - .32) / .58) * (1 - ease(amount * 2));

      for (let i = 0; i <= last; i++) {
        ctx.globalAlpha = strength * (i === index ? 1 : .27);
        ctx.fillRect(inset + i * 10, Math.round(peekY / 2) - 2, 6, 4);
      }

      ctx.restore();
    }

    ctx.globalAlpha *= ease((amount - .46) / .36) * header;

    if (compact) {
      ctx.save();
      ctx.translate(W * matrix.a - 35, center);
      ctx.scale(.31, .31);
      ctx.translate(-226, -96);
      numeral(ctx, index, style.ink, 1);
      ctx.restore();
    }

    ctx.translate(inset, center);
    ctx.lineWidth = 1.35;
    ctx.lineJoin = "round";
    ctx.strokeStyle = style.ink;
    ctx.stroke(new Path2D(originalBehind
      ? "M2-7H10L14-3V7H2ZM10-7V-3H14M5 0H11M5 3H9"
      : "M1 3V-7H11V-3M5-3H15V7H5ZM1 3H5"));
    ctx.font = "500 " + Math.max(11, Math.min(14, width * .023)) + "px " + mono;
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#d0d5df";
    ctx.fillText("hyprland.conf · " + item.time, 25, 1);
    ctx.restore();
  }

  function paintLayer(layer, phase) {
    const focus = mix(ease(layer.focus.value), 1, ease((phase - .32) / .42));
    const tint = 1 - (1 - focus) ** 1.5;
    const peek = ease(layer.hover);
    const light = clamp(tint + peek * .94);
    const fade = clamp(ease(emphasis) - peek) * style.fade / 100;

    const { turn, split, compact, dx, dy, pairedWidth, pairedHeight, plateWidth, plateHeight,
      left, top, overlap, x, y, a, b, c, d } = pose(layer, phase, width, height, scale,
        detailWidth, detailHeight, duplicate.value, exchange.position);
    const face = layer.index === last ? 1 : mix(.06 + .12 * peek, 1, ease(focus * 1.65));
    const full = ease((phase - .34) / .32);
    const alpha = ctx.globalAlpha;
    const brightness = alpha * (1 - fade);

    if (layer.index === selected) {
      const hint = ease(copyPreview.value) * ease((phase - .78) / .22) * (1 - split);
      restored.hidden = !opened || copied === null || duplicate.index !== copied || split < .78;

      if (split > 0 || hint > 0) {
        const pair = { dx, dy, compact, width: pairedWidth, height: pairedHeight, gap: 1 - overlap };
        paintRear(new DOMMatrix([a, b, c, d, x, y]), pair, split, hint);
      }

      // Give the controls and diff the same transform as the canvas plate.
      const matrix = [a * W / plateWidth, b * W / plateWidth, c * H / plateHeight, d * H / plateHeight, x - left, y - top];
      const opacity = ease((phase - .415) / .365);
      proof.style.setProperty("--split", split);
      proof.style.setProperty("--copy-front", ease((exchange.position - .36) / .28) * split);
      proof.style.width = plateWidth + "px";
      proof.style.height = plateHeight + "px";
      proof.style.left = left + "px";
      proof.style.top = top + "px";
      const moving = (phase > 0 && phase < 1) || (exchange.position > 0 && exchange.position < 1);
      proof.style.transform = moving ? "matrix(" + matrix.join(",") + ")" : "none";
      proof.style.opacity = opacity;
      diff.style.opacity = ease((phase - .61) / .24);
      proof.style.pointerEvents = opened && opacity > .6 ? "auto" : "none";
    }

    ctx.save();
    ctx.transform(a, b, c, d, x, y);
    ctx.globalAlpha = alpha * mix(style.opacity / 100, .96, full);
    ctx.fillStyle = "#0d1018";
    ctx.fill(page);

    // Dim the surface without making the text on lower plates show through it.
    if (fade > 0) {
      ctx.globalAlpha = alpha * fade * .71;
      ctx.fillStyle = "#000";
      ctx.fill(page);
    }

    if (light > 0) {
      ctx.globalAlpha = brightness * light * (.092 + .068 * peek - .065 * full);
      ctx.fillStyle = style.ink;
      ctx.fill(page);
    }

    // Composite the text separately so transitions never double the pane's opacity.
    function ink(image, amount) {
      if (amount <= .001) return;

      ctx.globalAlpha = brightness * amount * (1 - full);
      const h = image.height / resolution;
      ctx.drawImage(image, 0, H - h, W, h);
    }

    if (phase > .28) {
      // The title gives way first. Keep the change readable until the diff arrives.
      const titleOut = ease((phase - .28) / .21);
      const changeOut = ease((phase - .48) / .19);

      function textStrip(y, w, h, amount, shift = 0) {
        if (!amount) return;

        ctx.globalAlpha = brightness * amount;
        ctx.drawImage(layer.lit, 0, y * resolution, w * resolution, h * resolution, 0, y + shift, w, h);
      }

      textStrip(0, W, 50, 1 - titleOut, -10 * titleOut);
      textStrip(50, 162, 45, 1 - titleOut, -10 * titleOut);
      textStrip(95, 162, 55, 1 - changeOut);

      // One matrix of pixels changes pitch as the plate turns.
      ctx.globalAlpha = alpha;
      numeral(ctx, displayed, style.ink, turn, transition?.cells);
      drawTimeline(alpha * ease((phase - .78) / .22));
    } else {
      ink(layer.dark, face * (1 - light));
      ink(layer.lit, face * light);
    }

    // Keep the timestamp and the inspection arrow from printing over one another.
    const edgeOpacity = 1 - ease(focus / .55);
    ink(layer.indexBar, edgeOpacity * (1 - peek));
    ink(layer.peek, edgeOpacity * peek);
    ink(layer.litBar, ease((focus - .45) / .55));

    ctx.globalAlpha = brightness * (.48 + light * .44);
    ctx.lineWidth = (1.05 + .43 * peek) / Math.sqrt(a * d - b * c);
    ctx.strokeStyle = "#838fae";
    ctx.stroke(page);

    if (light > 0) {
      ctx.globalAlpha = brightness * light;
      ctx.strokeStyle = style.ink;
      ctx.stroke(page);
    }

    ctx.restore();
  }

  function draw() {
    if (!width || !height) return;

    layout(layers, width, height, scale, style);
    ctx.clearRect(0, 0, width, height);
    const retreat = ease(progress / .4);
    const rest = 1 - ease(progress / .49);

    for (const layer of layers) {
      if (layer.index === selected) {
        paintLayer(layer, progress);
      } else if (rest > 0) {
        const away = layer.index > selected ? -1 : 1;
        ctx.save();
        ctx.globalAlpha = rest;
        ctx.translate(width / 2 + 36 * scale * retreat, height / 2 + away * 27 * scale * retreat);
        ctx.scale(1 - .1 * retreat, 1 - .1 * retreat);
        ctx.translate(-width / 2, -height / 2);
        paintLayer(layer, 0);
        ctx.restore();
      }
    }

    proof.hidden = !opened && progress === 0;
    browse.style.pointerEvents = progress > 0 ? "none" : "auto";
  }

  function resize() {
    const bounds = stack.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;

    if (!width || !height) return;

    const ratio = Math.min(4, Math.max(2.5, window.devicePixelRatio || 1));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    scale = Math.min(width / 610, height / Math.max(355, 253 + last * style.pitch));
    detailWidth = Math.min(width * .934, height * 1.43);
    detailHeight = Math.max(202, detailWidth * H / W);
    draw();
  }

  function hit(event) {
    const bounds = stack.getBoundingClientRect();

    function contains(left, top) {
      const x = (event.clientX - bounds.left - left) / scale;
      const y = (event.clientY - bounds.top - top) / scale;
      const u = (depth * x + skew * y) / det;
      const v = (y - tilt * x) / det;

      return ctx.isPointInPath(page, u * canvas.width / width, v * canvas.height / height);
    }

    for (let i = last; i >= 0; i--) {
      const layer = layers[i];

      if (contains(layer.x, layer.y)) return i;

      // The original edge remains interactive while the preview moves away from the pointer.
      if (i === hovered && contains(layer.restX, layer.restY)) return i;
    }

    return -1;
  }

  function place(axis, value) {
    axis.value = value;
    axis.velocity = 0;
  }

  // A critically damped slide keeps its velocity when another selection interrupts it.
  function glide(axis, goal, dt, response) {
    const offset = axis.value - goal;

    if (reduce.matches || (Math.abs(offset) < .008 && Math.abs(axis.velocity * response) < .008)) {
      place(axis, goal);

      return false;
    }

    const decay = Math.exp(-dt / response);
    const travel = (axis.velocity + offset / response) * dt;
    axis.value = clamp(goal + (offset + travel) * decay);
    axis.velocity = (axis.velocity - travel / response) * decay;

    return true;
  }

  function tick(now) {
    frame = 0;
    const elapsed = Math.max(0, now - previous);
    previous = now;
    let moving = false;

    function settle(value, target, duration) {
      if (reduce.matches || Math.abs(value - target) < .001) return target;

      moving = true;

      return target + (value - target) * Math.exp(-Math.min(48, elapsed) / duration);
    }

    // One timeline runs in either direction. Reversals start at the current pose.
    const target = Number(opened);

    if (reduce.matches) progress = target;

    if (progress !== target) {
      const sign = opened ? 1 : -1;
      direction = direction === 0 ? sign : mix(sign, direction, Math.exp(-elapsed / 25));
      progress = clamp(progress + direction * elapsed / style.duration);
      moving = progress !== target;
    }

    if (progress === target) direction = 0;

    const destination = Number(exchange.copyFront);

    if (exchange.position !== destination) {
      const step = elapsed / 600 * (style.copySpeed / 100);
      exchange.position = reduce.matches ? destination : clamp(exchange.position + (destination ? step : -step));

      if (exchange.position !== destination) moving = true;
      if (exchange.position === 0 && !exchange.copyFront) exchange.original = null;
    }

    const copyTarget = copied !== null && duplicate.index === copied;

    if (glide(duplicate, Number(copyTarget), elapsed * style.copySpeed / 100, 100)) {
      moving = true;
    } else if (!copyTarget) {
      duplicate.index = copied;

      if (copied !== null) moving = true;
    }

    // A click continues the preview until the slide reaches its destination.
    function advancePreview(axis, committing, destination) {
      if (duplicate.value === destination) {
        place(axis, 0);

        return;
      }

      const held = activePreview === axis || (committing && axis.value > 0);

      if (glide(axis, Number(held), elapsed, 72)) moving = true;
    }

    advancePreview(copyPreview, copyTarget, 1);
    advancePreview(undoPreview, !copyTarget, 0);

    const markerTarget = (scrub?.position ?? selected) / last;

    if (glide(marker, markerTarget, elapsed, scrub ? 22 : 48)) moving = true;

    const preview = exchange.position === destination ? versionPreview : null;
    const liftingCopy = preview?.source === restored;

    if (glide(copyLift, Number(liftingCopy), elapsed, 74)) moving = true;

    // Both preview targets light the corresponding mark before changing the ink.
    for (const layer of layers) {
      const lit = layer.index === preview?.index;
      layer.markLight = settle(layer.markLight, Number(lit), lit ? 74 : 98);
    }

    if (preview && layers[preview.index].markLight >= .5) {
      showVersion(preview.index, true);
    }

    if (transition) {
      drawChange(now);

      if (transition) moving = true;
    }

    emphasis = settle(emphasis, Number(hovered >= 0), 105);
    const dt = elapsed * style.speed / 100 * (released ? 1.75 : 1);

    for (const layer of layers) {
      const incoming = layer.index === selected;

      if (!drag?.moving) {
        // The return leads, the gap moves, then the new plate finishes sliding out.
        if (glide(layer.focus, Number(incoming), dt, incoming ? 112 : 76)) moving = true;
        if (glide(layer.above, Number(layer.index > selected), dt, 94)) moving = true;
      }

      if (incoming && opened && progress < .4) continue;

      // A clicked edge is already partway out. Hand that distance to the slide.
      if (incoming && layer.focus.value < 1 && !drag && hovered !== layer.index) {
        layer.hover = Math.min(layer.hover, 1 - ease(layer.focus.value));
      } else {
        layer.hover = settle(layer.hover, Number(hovered === layer.index), 98);
      }
    }

    draw();

    if (moving) frame = requestAnimationFrame(tick);
    else released = false;
  }

  function animate() {
    if (frame) return;

    previous = performance.now();

    if (reduce.matches) tick(previous);
    else frame = requestAnimationFrame(tick);
  }

  // Only the visible details change on hover. The controls still refer to selected.
  function showVersion(index, preview = false) {
    if (displayed === index) return;

    const previousIndex = displayed;
    displayed = index;
    const item = versions[index];
    const values = [item.time, item.section + " {", item.old ? "− " + item.old : "", "+ " + item.next];

    if (previousIndex !== null && opened && progress >= .65 && !reduce.matches) {
      beginChange(previousIndex, values, preview);

      return;
    }

    for (const [i, line] of lines.entries()) {
      line.node.textContent = values[i];
      line.node.hidden = !values[i];
    }

    finishChange();
  }

  function rearVersion() {
    return exchange.copyFront ? exchange.original : copied;
  }

  function update() {
    const item = versions[selected];
    const description = "Version " + (selected + 1) + ", Nov 18 at " + item.time + ", " + item.next;
    inspect.setAttribute("aria-label", "Inspect " + description);
    slider.setAttribute("aria-valuetext", description);
    slider.value = String(selected);
    timeline.setAttribute("aria-valuetext", description + (copied === selected ? ", restored copy" : ""));
    timeline.value = String(selected);
    status.textContent = description;

    if (!versionPreview) showVersion(selected);

    if (copied !== null) {
      const rear = rearVersion();
      const name = exchange.copyFront ? "Return to snapshot " : "Select restored snapshot ";
      restored.setAttribute("aria-label", name + (rear + 1) + " at " + versions[rear].time);
    }

    label.textContent = copied === null ? "Restore a copy" : "Undo";
    feedback.textContent = copied === null ? "" : "Sample copy · " + versions[copied].time;
    proof.hidden = !opened && progress === 0;
    proof.inert = !opened;
    browse.hidden = opened;
  }

  function inspectPage(show, keyboard = true) {
    opened = show;
    exchange.followPointer = false;
    versionPreview = null;
    activePreview = null;
    hover(-1);
    update();
    animate();

    if (keyboard) {
      const next = opened ? back : inspect;
      next.focus({ preventScroll: true });
    }

  }

  function choose(index, fromRear = false) {
    if (index === selected && !versionPreview && !fromRear) return;

    exchange.followPointer = false;

    if (fromRear) {
      if (!exchange.copyFront) exchange.original = selected;

      exchange.copyFront = !exchange.copyFront;
    } else if (index !== selected) {
      exchange.copyFront = false;
    }

    versionPreview = null;
    released = false;
    selected = index;
    hover(-1);
    update();
    animate();
  }

  function hover(index) {
    if (index === hovered) return;

    hovered = index;
    browse.classList.toggle("cursor-interaction", index === selected);
    animate();
  }

  browse.addEventListener("pointerdown", event => {
    if (drag || !event.isPrimary || event.button !== 0) return;

    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, initial: selected, hit: hit(event), moving: false, horizontal: false };
    browse.setPointerCapture(event.pointerId);
  });

  browse.addEventListener("pointermove", event => {
    if (!drag) {
      if (event.pointerType === "mouse") hover(hit(event));

      return;
    }

    if (drag.id !== event.pointerId) return;

    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;

    if (!drag.moving) {
      if (Math.hypot(dx, dy) < 4) return;

      drag.horizontal = Math.abs(dx) >= Math.abs(dy);
      drag.moving = true;
      drag.origin = layers.map(layer => ({ focus: layer.focus.value, above: layer.above.value }));
      hover(-1);
    }

    const delta = drag.horizontal ? dx / (width / 7) : -dy / (height / 8);
    const position = Math.min(last, Math.max(0, drag.initial + delta));
    // Blend out any unfinished slide over the first step of a new drag.
    const carry = 1 - clamp(Math.abs(delta));

    for (const layer of layers) {
      const start = drag.origin[layer.index];
      const focus = clamp(1 - Math.abs(layer.index - position));
      const above = clamp(layer.index - position);
      place(layer.focus, focus + carry * (start.focus - Number(layer.index === drag.initial)));
      place(layer.above, above + carry * (start.above - Number(layer.index > drag.initial)));
    }

    choose(Math.round(position));
    animate();
  });

  function release(event) {
    if (drag?.id !== event.pointerId) return;

    const { initial, hit, moving } = drag;
    drag = null;

    if (event.type === "pointercancel") {
      choose(initial);
    } else if (!moving && hit >= 0) {
      if (selected === hit) {
        inspectPage(true, false);

        return;
      }

      choose(hit);
    }

    released = moving;
    animate();
  }

  browse.addEventListener("pointerup", release);
  browse.addEventListener("lostpointercapture", release);
  browse.addEventListener("pointercancel", release);
  browse.addEventListener("pointerleave", () => hover(-1));

  // Drag from anywhere on the digits without jumping to the point of contact.
  digitsArea.addEventListener("pointerdown", event => {
    if (event.target !== digitsArea || !event.isPrimary || event.button !== 0 || scrub) return;

    scrub = {
      id: event.pointerId, x: event.clientX, initial: selected, position: selected,
      stride: Math.max(32, proof.clientWidth * .12)
    };

    digitsArea.setPointerCapture(event.pointerId);
  });

  digitsArea.addEventListener("pointermove", event => {
    if (scrub?.id !== event.pointerId) return;

    const steps = (event.clientX - scrub.x) / scrub.stride;
    scrub.position = Math.max(0, Math.min(last, scrub.initial + steps));
    choose(Math.round(scrub.position));
    animate();
  });

  function endScrub(cancelled) {
    if (!scrub) return;

    const { initial } = scrub;
    scrub = null;

    if (cancelled) choose(initial);

    animate();
  }

  function releaseNumber(event) {
    if (event.pointerId === scrub?.id) endScrub(event.type !== "pointerup");
  }

  digitsArea.addEventListener("pointerup", releaseNumber);
  digitsArea.addEventListener("pointercancel", releaseNumber);
  digitsArea.addEventListener("lostpointercapture", releaseNumber);

  function previewVersion(source, index) {
    if (!opened || index === null || scrub) return;
    if (versionPreview?.source === source && versionPreview.index === index) return;

    activePreview = null;
    versionPreview = { source, index };
    animate();
  }

  function clearVersionPreview() {
    if (!versionPreview) return;

    versionPreview = null;
    showVersion(selected, true);
    animate();
  }

  function canPreview(event) {
    return event.isPrimary && !event.buttons && (event.pointerType === "mouse" || event.pointerType === "pen");
  }

  for (const source of [timeline, restored]) {
    for (const type of ["pointerleave", "pointercancel", "blur"]) {
      source.addEventListener(type, () => {
        if (versionPreview?.source === source) clearVersionPreview();
      });
    }
  }

  // A plate can arrive under a resting cursor. Only follow it if the user
  // moved after the click, so a swap cannot immediately preview its reverse.
  stack.addEventListener("pointermove", event => {
    exchange.followPointer = exchange.position !== Number(exchange.copyFront) && canPreview(event);
  });

  restored.addEventListener("pointerenter", event => {
    if (exchange.followPointer && canPreview(event)) previewVersion(restored, rearVersion());
  });

  restored.addEventListener("pointermove", event => {
    if (canPreview(event)) previewVersion(restored, rearVersion());
  });

  restored.addEventListener("focus", () => {
    if (restored.matches(":focus-visible")) previewVersion(restored, rearVersion());
  });

  restored.addEventListener("click", () => {
    if (copied === null) return;

    choose(rearVersion(), true);
  });

  timeline.addEventListener("pointermove", event => {
    if (!canPreview(event)) return;

    const bounds = timeline.getBoundingClientRect();
    const fraction = clamp((event.clientX - bounds.left) / bounds.width);
    const index = Math.min(last, Math.floor(fraction * versions.length));
    previewVersion(timeline, index);
  });

  timeline.addEventListener("input", () => choose(timeline.valueAsNumber));

  window.addEventListener("blur", () => {
    endScrub(true);
    clearVersionPreview();
    hover(-1);
    previewCopy(false);
  });
  inspect.addEventListener("click", () => inspectPage(true));
  back.addEventListener("click", event => inspectPage(false, event.detail === 0));
  slider.addEventListener("input", () => choose(slider.valueAsNumber));
  document.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || drag || scrub) return;
    if (event.target !== document.body && !stack.contains(event.target)) return;

    if (opened && event.key === "Escape") {
      inspectPage(false);

      return;
    }

    if (!opened && event.key === "Enter") {
      event.preventDefault();
      inspectPage(true);

      return;
    }

    const keys = { j: -1, k: 1, ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -last, End: last };

    if (!Object.hasOwn(keys, event.key)) return;

    event.preventDefault();
    choose(Math.max(0, Math.min(last, selected + keys[event.key])));
  });

  function previewCopy(active) {
    if (active && (!opened || (copied === null && duplicate.value > 0))) return;

    if (active) clearVersionPreview();

    const target = copied === null ? copyPreview : undoPreview;
    const next = active ? target : null;

    if (activePreview === next) return;

    activePreview = next;
    animate();
  }

  // A returning plate can pass under a stationary pointer. Wait for actual movement.
  action.addEventListener("pointermove", event => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") previewCopy(true);
  });

  action.addEventListener("pointerleave", () => previewCopy(false));
  action.addEventListener("pointercancel", () => previewCopy(false));
  action.addEventListener("focus", () => {
    if (action.matches(":focus-visible")) previewCopy(true);
  });

  action.addEventListener("blur", () => previewCopy(false));
  action.addEventListener("click", () => {
    activePreview = null;
    versionPreview = null;
    exchange.followPointer = false;

    if (exchange.copyFront) {
      selected = exchange.original;
      exchange.copyFront = false;
    }

    copied = copied === null ? selected : null;

    // Keep the departing ink until the duplicate is tucked fully behind the source.
    if (!duplicate.value || reduce.matches) duplicate.index = copied;

    update();
    animate();
  });

  window.ChaldeaPreview.connect(settings => {
    const first = !style;
    const recolor = first || style.ink !== settings.ink;
    style = settings;

    if (first) {
      update();
      new ResizeObserver(resize).observe(stack);
    }

    if (recolor) rebuild();

    resize();
  });
})();
