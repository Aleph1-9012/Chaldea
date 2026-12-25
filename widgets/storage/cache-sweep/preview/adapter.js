// SPDX-License-Identifier: 0BSD
(() => {
  'use strict';

  const root = document.getElementById('cs-sweep');
  const preview = window.ChaldeaPreview;
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha:false });
  const profile = canvas.parentElement;
  const rail = root.querySelector('#cs-age');
  const days = root.querySelector('.sw-age');
  const total = root.querySelector('.sw-total');
  const caption = root.querySelector('.sw-caption');
  const directory = root.querySelector('.sw-directory span');
  const shortcuts = root.querySelectorAll('[data-age]');
  const categoryList = root.querySelector('.sw-layers');
  const go = root.querySelector('.sw-go');
  const goLabel = go.querySelector('span');
  const pathIcon = go.querySelector('path');
  const sweepIcon = pathIcon.getAttribute('d');
  const message = root.querySelector('.sw-summary');
  const announcement = root.querySelector('.sw-announcement');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let settings = {
    pixelSize: 2,
    dither: 72,
    ridgeHeight: 104,
    cutoffColor: '#ffca84',
    sweepDuration: 1800,
    categoryDuration: 640
  };

  const layers = [
    { name:'Builds', path:'ccache', color:'#ffa879', pale:'#ffdd9d', size:786, files:4930 },
    { name:'Browser', path:'chromium', color:'#b098ff', pale:'#e3c8ff', size:426, files:13570 },
    { name:'Thumbnails', path:'thumbnails', color:'#69b9fc', pale:'#90f1ff', size:158, files:6211 }
  ];

  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ageLabel = value => value === 1 ? '1 day' : value + ' days';
  const number = new Intl.NumberFormat('en-US');
  const position = days => (90 - days) / 89;

  function random(i) {
    const t = Math.sin(i * 74.7 + .2) * 51853.33;
    return t - Math.floor(t);
  }

  const included = [true, true, true];
  let age = 30;
  let focus = -1;
  let keyboardLayer = -1;
  let pointerLayer = -1;
  let leaveTimer = 0;
  let chartPoint = null;
  let pointer = null;
  let cursor = position(age);
  let lead = cursor;
  let cut = cursor;
  let glide = null;
  let dayPreview = null;
  let actionPreview = false;
  let sweepLight = 0;
  let undoLight = 0;
  let trail = cut;
  let pressed = 0;
  let scrubLight = 0;
  let phase = 0;
  let velocity = 0;
  let cleared = false;
  let width = 0;
  let height = 0;
  let frame = 0;
  let last = 0;
  let grid;
  let ratio = 1;
  let pitch = settings.pixelSize;
  let marks = [];
  let columns = [];
  let stackChanged = true;

  const totals = layers.map(() => ({
    size:0, files:0, selectedPixels:0, visiblePixels:0,
    hidden:0, rate:0, focus:0, dim:0, light:0, opacity:1
  }));

  // Each band represents a distribution of file modification ages.
  function ridge(j, t) {
    const hill = (at, span) => Math.exp(-(((t - at) / span) ** 2));
    const ripple = Math.sin(36*t + j*.71) + .51*Math.cos(64*t + j*3.4) + .28*Math.sin(112*t + j);

    if (j === 0) return .065 + .128*hill(.12,.095) + .255*hill(.335,.117) + .073*hill(.65,.115) + .18*hill(.92,.075) + .012*ripple;
    if (j === 1) return .093 + .069*hill(.26,.18) + .183*hill(.49,.10) + .125*hill(.79,.145) + .013*ripple;

    return .077 + .082*hill(.17,.102) + .128*hill(.34,.13) + .15*hill(.66,.135) + .042*hill(.98,.14) + .009*ripple;
  }

  for (const [index, layer] of layers.entries()) {
    const daily = [0];

    for (let i = 0; i < 89; i++) {
      daily.push(daily[i] + ridge(index, (i + .5) / 89));
    }

    layer.profile = daily.map(value => value / daily[89]);
  }

  function highlight(requested) {
    const index = included[requested] ? requested : -1;
    clearTimeout(leaveTimer);
    leaveTimer = 0;

    if (focus === index) return;

    focus = index;
    directory.textContent = index < 0 ? '~/.cache' : '~/.cache/' + layers[index].path;

    for (const [i, entry] of buttons.entries()) {
      entry.button.toggleAttribute('data-lit', i === index);
    }

    schedule();
  }

  function pointTo(index, crossingGap = false) {
    pointerLayer = index;

    // Bridge narrow gaps between waves or buttons without flashing all three.
    if (crossingGap && focus >= 0 && !reduced.matches) {
      if (!leaveTimer) leaveTimer = setTimeout(() => highlight(keyboardLayer), 56);

      return;
    }

    highlight(index < 0 ? keyboardLayer : index);
  }

  const buttons = layers.map((layer, i) => {
    const button = document.createElement('button');
    const title = document.createElement('span');
    const mark = document.createElement('i');
    const size = document.createElement('small');
    button.type = 'button';
    button.className = 'sw-layer';
    button.style.setProperty('--sw-ink', layer.color);
    mark.setAttribute('aria-hidden', 'true');
    title.append(mark, layer.name);
    button.append(title, size);
    categoryList.append(button);

    button.addEventListener('click', () => {
      included[i] = !included[i];

      if (focus === i || pointerLayer === i || keyboardLayer === i) highlight(i);

      refresh();
      announce();
    });

    button.addEventListener('pointerenter', event => {
      if (button.disabled || event.pointerType === 'touch') return;

      pointTo(i);
    });

    button.addEventListener('pointerleave', event => {
      if (pointerLayer !== i) return;

      pointTo(-1, event.relatedTarget === button.parentElement);
    });

    button.addEventListener('focus', () => {
      if (!button.matches(':focus-visible')) return;

      keyboardLayer = i;
      highlight(i);
    });

    button.addEventListener('blur', () => {
      if (keyboardLayer !== i) return;

      keyboardLayer = -1;
      highlight(pointerLayer);
    });

    return { button, size };
  });

  function setText(element, text) {
    if (element.textContent !== text) element.textContent = text;
  }

  function selection() {
    let size = 0;
    let files = 0;

    for (const item of totals) {
      size += item.size;
      files += item.files;
    }

    return { size, files };
  }

  function announce() {
    const { size, files } = selection();
    const status = cleared ? ' in the sweep preview' : ' selected';
    setText(announcement, number.format(files) + ' files' + status + ', ' + (size / 100).toFixed(2) + ' GB.');
  }

  function refresh(instant = false) {
    const locked = cleared || phase > 0;

    if (locked) dayPreview = null;

    rail.value = String(age);
    rail.disabled = locked;
    rail.setAttribute('aria-valuetext', 'Last modified more than ' + ageLabel(age) + ' ago');

    for (const button of shortcuts) {
      button.disabled = locked;
      button.setAttribute('aria-pressed', String(Number(button.dataset.age) === age));
      button.setAttribute('aria-label', 'Older than ' + ageLabel(Number(button.dataset.age)));
    }

    for (const [i, layer] of layers.entries()) {
      const portion = included[i] ? layer.profile[90 - age] : 0;
      const item = totals[i];
      item.size = Math.round(layer.size * portion);
      item.files = Math.round(layer.files * portion);

      if (instant || reduced.matches) {
        item.hidden = Number(!included[i]);
        item.rate = 0;
        stackChanged = true;
      }

      const { button } = buttons[i];
      button.setAttribute('aria-pressed', String(included[i]));
      button.disabled = locked;
      const label = layer.name + ', ' + (item.size / 100).toFixed(2) + ' GB, ' + number.format(item.files) + ' files';
      button.setAttribute('aria-label', label);
    }

    go.disabled = selection().files === 0;

    if (instant || go.disabled) actionPreview = false;

    root.toggleAttribute('data-cleared', cleared);
    setText(goLabel, cleared ? 'Undo' : 'Preview sweep');
    pathIcon.setAttribute('d', cleared ? 'M7 4 2 9l5 5M3 9h9a5 5 0 0 1 0 10' : sweepIcon);
    schedule();
  }

  function readout() {
    // Sample between days at the same position as the moving cutoff.
    // Use the exact whole-day index at rest, including both endpoints.
    const day = cut === position(age) ? 90 - age : cut * 89;
    const left = Math.floor(day);
    const right = Math.min(89, left + 1);
    const selected = selection();
    let size = 0;
    let files = 0;

    for (const [i, item] of totals.entries()) {
      const layer = layers[i];
      const visible = item.selectedPixels > 0 ? item.visiblePixels / item.selectedPixels : 1 - item.hidden;
      const portion = visible * lerp(layer.profile[left], layer.profile[right], day - left);
      const amount = Math.round(layer.size * portion);

      size += amount;
      files += Math.round(layer.files * portion);
      setText(buttons[i].size, (amount / 100).toFixed(2) + ' GB');
    }

    setText(days, ageLabel(Math.round(90 - day)));
    total.toggleAttribute('data-wide', Math.max(size, selected.size) >= 1000);
    setText(total, (size / 100).toFixed(2));
    setText(caption, phase === 1 ? 'in preview' : 'reclaimable');

    if (phase > 0 && phase < 1) {
      setText(message, cleared ? 'Sweeping…' : 'Restoring…');
    } else if (!files && !selected.files) {
      setText(message, included.some(Boolean) ? 'No files that old' : 'Select a category');
    } else {
      const noun = files === 1 ? ' file' : ' files';
      setText(message, number.format(files) + noun + (cleared ? ' swept' : ' selected'));
    }
  }

  const grey = [
    '#181c24', '#222732', '#2c3140', '#363d4c', '#464e60', '#566074',
    '#646f84', '#778296', '#8b94a9', '#a1a9bc', '#b3b9ca'
  ];

  const palettes = [
    ['#2d181e','#4a2323','#793827','#a95130','#ce6033','#e77c46',
     '#ff995e','#ffac73','#ffc589','#ffdc9d','#fff0c5'],
    ['#191431','#29204d','#3c2d72','#513888','#6b50b2','#8364cf',
     '#9679ed','#ad96ff','#c8afff','#ddc9ff','#f1e6ff'],
    ['#0e192e','#102948','#183765','#1d5089','#2169b1','#2d84cf',
     '#4ea8f0','#68bfff','#79dbff','#90efff','#ccfaff']
  ];

  const sweepInks = palettes.map(inks => [...inks.slice(2), inks[10], '#ffffff']);

  function build() {
    const bounds = profile.getBoundingClientRect();

    if (!bounds.width || !bounds.height) return;

    ratio = preview?.pixelRatio(bounds.width, bounds.height) ?? Math.max(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    width = canvas.width / ratio;
    height = canvas.height / ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = false;

    const step = Math.max(1, Math.round(settings.pixelSize * ratio));
    pitch = step / ratio;
    marks = [];
    columns = [];
    grid = document.createElement('canvas');
    grid.width = canvas.width;
    grid.height = canvas.height;
    const g = grid.getContext('2d');
    g.fillStyle = '#080a0e';
    g.fillRect(0, 0, grid.width, grid.height);
    g.fillStyle = '#10141a';

    const origin = Math.floor(step / 2);

    for (let px = origin; px < grid.width; px += 2*step) {
      for (let py = grid.height-origin; py >= 0; py -= 2*step) {
        g.fillRect(px, py, 1, 1);
      }
    }

    const scale = .99 * settings.ridgeHeight / 100;
    const count = Math.ceil(width / pitch);

    for (let i = 0; i < count; i++) {
      const x = (i + .5) * pitch;
      const t = Math.min(1, x / width);
      const thickness = layers.map((_, j) => height * ridge(j, t) * scale);
      const low = height - thickness[2];
      const mid = low - thickness[1];
      const tops = [mid - thickness[0], mid, low];
      // Keep the original rows intact. The same offsets drive the art and hit testing.
      const rows = tops.map(y => Math.round((height - y) / pitch));
      rows.push(0);

      const column = { x, t, rows, tops, fall:[0,0,0], wave:0, selected:0, glint:0, light:0, preview:0 };
      columns.push(column);

      for (let j = 0; j < layers.length; j++) {
        buildBand(column, i, j, thickness[j]);
      }
    }

    stackChanged = true;
    redraw();
  }

  // Anchor the dither to the artwork so it stays still during a drag.
  const bayer = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5
  ];

  function buildBand(column, index, layer, span) {
    const top = column.tops[layer];
    const t = column.t;
    const a = 10*t + 1.8*layer;
    const first = column.rows[layer];
    const last = column.rows[layer+1];
    const near = .31 + .082*Math.sin(a) + .036*Math.cos(27*t + layer);
    const far = .65 + .113*Math.sin(a+.74) + .032*Math.cos(19*t + layer);
    const spanWeight = smooth(span/34);

    // Leave one dark pixel row between neighboring waves.
    const bottom = last > 0 ? last + 1 : last;

    for (let row = first-1; row >= bottom; row--) {
      const seed = random(index*437 + row*123 + layer);
      const y = height - (row+.5)*pitch;
      const d = (y-top)/pitch;
      const v = (y-top)/span;
      const beam = (at, spread) => Math.exp(-(((v-at)*span/spread)**2));
      const crest = Math.exp(-Math.max(0,d-.54)*.66);
      const gleam = .5 + .5*Math.cos(a*1.94 - 9*v);
      const inner = .62*beam(near,3.5) + .57*beam(far,3.2) + .35*beam(far+.19,1.7);
      const light = .13 + .14*(1-v) + .072*(seed-.5) + .055*gleam;
      const field = light + inner*spanWeight*(.76+.24*gleam);
      const tone = lerp(field, .82+.12*gleam+.06*seed, crest);
      const threshold = (bayer[(row%4)*4 + index%4]+.5)/16;
      const fill = .08 + .91*tone;
      const level = clamp(Math.floor(tone*10 + .65*threshold + .35*seed)/10);
      const fade = row === first-1 ? 1 : lerp(1 - settings.dither/100, 1, smooth((fill-threshold+.11)/.26));

      // Neighbors follow the same curl. Each pixel keeps its own release
      // time and trajectory, so reversing never needs a new random sample.
      const grain = random(row*977 + index*111 + layer + 17);
      const curl = Math.sin(19*t + 1.24*layer + 3*v);
      const delay = .035*layer + .04*v + .085*seed + .023*(1+curl);
      const rise = Math.min(y*.87, height*(.22 + .056*layer) + .72*(y-top)) + 18*(grain-.5);
      const drift = Math.min(88, column.x*.82) * (.75 + .32*grain) + 17*curl - 14;
      const bend = 8*curl + 10*(grain-.5);
      const release = .16*v + .18*grain + .065*(1+curl);

      marks.push({ column, layer, y, level, fade, delay, rise, drift, bend, release, grain });
    }
  }

  function schedule() {
    if (width && height && !frame && !document.hidden) frame = requestAnimationFrame(paint);
  }

  function settle(value, target, dt, time, tolerance = .001) {
    if (reduced.matches || Math.abs(value - target) <= tolerance) return target;

    return lerp(value, target, 1 - Math.exp(-dt / time));
  }

  function advanceCut(dt, target) {
    trail = settle(trail, cut, dt, 85);

    if (!glide) {
      const follow = pointer !== null ? 10 : 34;
      lead = settle(lead, target, dt, follow, .000005);
      cut = settle(cut, lead, dt, follow, .000005);
      return;
    }

    glide.elapsed += dt;

    if (reduced.matches || glide.elapsed >= glide.duration) {
      lead = cut = target;
      glide = null;
      return;
    }

    // A cubic with an incoming tangent and zero speed at the destination.
    const t = glide.elapsed / glide.duration;
    const progress = smooth(t) + glide.tangent * t * (1-t)**2;
    const previous = cut;
    lead = cut = lerp(glide.from, target, progress);

    if (dt > 0) glide.speed = (cut - previous) / dt;
  }

  function advance(dt) {
    const target = pointer !== null ? cursor : position(age);
    advanceCut(dt, target);

    const showCutoff = focus < 0 && (chartPoint !== null || rail.matches(':focus-visible'));
    const edge = Number((pointer !== null || glide || showCutoff) && !rail.disabled);
    pressed = settle(pressed, edge, dt, 65);
    let moving = glide !== null || pressed !== edge || trail !== cut || lead !== target || cut !== target;
    const preview = Number(actionPreview && !cleared);
    sweepLight = settle(sweepLight, preview, dt, preview ? 93 : 108, .005);

    if (sweepLight !== preview) moving = true;

    // On click, let each returning pixel replace its own preview.
    if (cleared) {
      const hint = Number(actionPreview);
      undoLight = settle(undoLight, hint, dt, hint ? 104 : 112, .005);

      if (undoLight !== hint) moving = true;
    }

    const attention = focus < 0 ? 0 : smooth((.92 - totals[focus].hidden)/.55);

    for (const [i, item] of totals.entries()) {
      const active = focus === i ? attention : 0;
      const quiet = focus === i ? 0 : attention;
      const targetHidden = Number(!included[i]);

      if (item.hidden !== targetHidden) {
        const direction = targetHidden ? 1 : -1;
        const atRest = item.hidden === 0 || item.hidden === 1;
        item.rate = atRest ? direction : settle(item.rate, direction, dt, 40);
        item.hidden = reduced.matches ? targetHidden : clamp(item.hidden + item.rate * dt / settings.categoryDuration);
        stackChanged = true;
      }

      item.focus = settle(item.focus, active, dt, active ? 78 : 103, .01);
      item.dim = settle(item.dim, quiet, dt, quiet ? 108 : 88, .01);
      item.light = smooth(item.focus);
      item.opacity = 1 - .76*smooth(item.dim);
      item.selectedPixels = 0;
      item.visiblePixels = 0;

      if (item.hidden !== targetHidden || item.focus !== active || item.dim !== quiet) moving = true;
    }

    const destination = Number(cleared);

    if (phase === destination) {
      velocity = 0;
    } else {
      // Reverse through the current frame, easing the change of direction.
      const direction = cleared ? 1 : -1;
      velocity = phase === 0 || phase === 1 ? direction : settle(velocity, direction, dt, 50);
      phase = reduced.matches ? destination : clamp(phase + velocity * dt / settings.sweepDuration);

      if (phase === destination) {
        velocity = 0;
        refresh();
        announce();
      } else {
        moving = true;
      }
    }

    if (phase === 0) undoLight = 0;

    return moving;
  }

  // Let the crest break up before lowering the waves supported by this band.
  // Each column drops by the removed thickness, preserving the remaining art.
  function stackWaves() {
    for (const column of columns) {
      let drop = 0;

      for (let i = layers.length - 1; i >= 0; i--) {
        column.fall[i] = drop;
        const progress = totals[i].hidden;

        if (progress === 0 || i === 0) continue;

        const delay = .26 + .04*Math.sin(9*column.t + i);
        const fraction = smooth((progress-delay)/(1-delay));
        const separator = Number(i === layers.length - 1);
        drop += pitch * (column.rows[i] - column.rows[i+1] + separator) * fraction;
      }
    }

    stackChanged = false;

    if (chartPoint && !rail.disabled) locateWave();
  }

  function pixelLight(distance, radius) {
    const d = (distance / radius) ** 2;

    return .68*Math.exp(-d) + .32*Math.exp(-6*d);
  }

  // A short selection allows more of the timeline for the pixels to lift.
  function profileMotion(dt, previousCut) {
    const boundary = position(age);
    const lastSelected = boundary === 1 ? columns.length - 1 : Math.floor(boundary * width / pitch - .5);
    const travel = .60 * clamp(lastSelected / 28);
    const clock = phase + .18*(phase-smooth(phase));
    const previewStrength = smooth(sweepLight);
    const speed = Math.min(1, Math.abs(cut - trail) * 11);
    const wake = Math.min(34, 9 + speed * 25);
    const scrubbing = (pointer !== null || glide !== null) && !rail.disabled;
    const travelPx = (cut - previousCut) * width;
    const radius = clamp(width*.043, 13, 20);
    const loss = dt / (scrubbing ? 105 : 75) + Math.abs(travelPx)/42;
    const decay = reduced.matches ? 0 : Math.exp(-loss);
    scrubLight = scrubbing ? settle(scrubLight, 1, dt, 34, .005) : 0;
    let fading = scrubbing && scrubLight < 1;

    // Preview only the light. The selected pixels, counters and needle still use cut.
    let previewX = 0;
    let previewLight = 0;

    if (dayPreview) {
      dayPreview.strength = settle(dayPreview.strength, 1, dt, 73, .005);
      previewX = clamp(position(dayPreview.day) * width, 4.5, width - 4.5);
      previewLight = .92 * smooth(dayPreview.strength);
      if (dayPreview.strength < 1) fading = true;
    }

    for (const [index, column] of columns.entries()) {
      const gap = (cut - column.t) * width;
      const inside = index <= lastSelected;
      const mask = cut === 0 || cut === 1 ? cut : smooth(.5 + gap / pitch);
      const start = travel * index / Math.max(1,lastSelected);
      const wave = inside ? clamp((clock - start) / (1-travel)) : 0;
      const glint = smooth(wave/.12) * (1-smooth((wave-.12)/.20));

      column.selected = lerp(mask, Number(inside), smooth(phase/.10));
      // Use the sweep's exact last column, independent of the scrubber's fading trail.
      column.preview = inside ? previewStrength : 0;
      column.glint = pressed * Math.exp(-((gap / wake) ** 2)) + .55*glint;
      column.wave = wave;

      // Drags and shortcuts light every column crossed between frames.
      // Each column fades independently on reversal.
      let light = 0;

      if (scrubbing) {
        const spot = pixelLight(gap, radius);
        const elapsed = travelPx ? gap / travelPx : -1;
        const passed = !reduced.matches && elapsed >= 0 && elapsed <= 1 ? Math.exp(-elapsed*loss) : 0;
        light = scrubLight * (.74 + .26*speed) * Math.max(spot, passed);
      }

      if (dayPreview) {
        const preview = previewLight * pixelLight(column.x - previewX, radius * 1.15);
        light = Math.max(light, preview);
      }

      const remaining = column.light * decay;

      if (remaining > light + .002) {
        light = remaining;
        fading = true;
      }

      column.light = light;
    }

    return fading;
  }

  function dot(x, y, r, color, alpha) {
    if (alpha < .008 || r <= .01) return;

    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function stamp(x, y, inks, light, alpha, side) {
    if (alpha < .005) return;

    const tone = clamp(light);
    ctx.fillStyle = inks[Math.round(tone*(inks.length-1))];
    ctx.globalAlpha = alpha * (.76 + .24*tone);
    ctx.fillRect(x-side/2, y-side/2, side, side);
  }

  function paintMark(mark, undoOpacity) {
    const { column, layer, level, fade } = mark;
    const item = totals[layer];

    if (item.hidden === 1) return;

    const progress = included[layer] ? column.wave : 0;
    const energy = column.selected;
    const scatter = item.hidden > mark.release ? smooth((item.hidden - mark.release)/.50) : 0;

    // Count only the dissolve, independent of hover, dither and sweep preview.
    if (item.hidden > 0) {
      item.selectedPixels += energy;
      item.visiblePixels += energy * (1 - scatter);
    }

    if (scatter === 1 || (progress >= 1 && !undoOpacity)) return;

    let x = column.x;
    let y = mark.y + column.fall[layer];
    let alpha = fade * item.opacity;
    let size = pitch;
    let brightness = level + .22*column.glint*(.45+.55*level);

    if (scatter > 0) {
      x += mark.bend * .58 * scatter;
      y -= (5 + 7*mark.release + 6*level) * scatter;
      alpha *= 1 - scatter;
      size *= 1 - .48*scatter;
      brightness += .17 * scatter;
    }

    if (progress > mark.delay) {
      const p = (progress - mark.delay)/(1-mark.delay);
      const lift = smooth(p);
      const curl = 4*lift*(1-lift);
      const loosen = smooth(p/.28);
      const vanish = smooth((p-.44)/.56);

      // Use the original position, palette and dither, only where the sweep
      // has lifted a pixel. The preview never changes the selection.
      if (undoOpacity > 0) {
        stamp(x, y, palettes[layer], level, alpha * undoOpacity * lift, size);
      }

      if (progress >= 1) return;

      x += mark.bend*curl - mark.drift*p*lift;
      y -= mark.rise*lift + mark.bend*curl;
      alpha *= (1 - vanish) * (1 - .34*loosen*(1-level));
      size *= 1 - .28*loosen - .21*vanish;
      brightness += .20*loosen + .11*curl;
    }

    stamp(x,y,grey,level,alpha*(.43+.15*phase)*(1-energy)*(1-item.light),size);
    stamp(x,y,palettes[layer],brightness,alpha*energy,size);

    if (included[layer] && column.preview > 0) {
      const strength = column.preview * (.67 + .21*mark.grain);
      stamp(x,y,sweepInks[layer],level,alpha*strength,size);
    }

    if (column.light > .005) {
      const intensity = column.light * (.77 + .23*energy) * (.72 + .28*mark.grain);
      const highlight = .32 + .7*level + .25*mark.grain;
      stamp(x,y,palettes[layer],highlight,alpha*intensity,size);
    }

    // Trace the same pixels beyond the cutoff, leaving the selected portion brighter.
    if (item.light > 0) {
      const light = item.light * (.72 + .28*energy);
      stamp(x,y,palettes[layer],level + .18,alpha*light,size);
    }
  }

  function drawNeedle() {
    const line = Math.max(1, Math.round(ratio)) / ratio;
    const center = clamp(cut*width, 4.5, width-4.5);
    const x = Math.round((center - line/2)*ratio)/ratio + line/2;
    const ink = settings.cutoffColor;

    ctx.globalAlpha = 1 - smooth(phase / .22);
    ctx.fillStyle = ink;
    ctx.fillRect(x-line/2, 9, line, height-12);
    ctx.fillRect(x-4, height-3, 8, 3);
    ctx.beginPath();
    ctx.moveTo(x-4.5, 0);
    ctx.lineTo(x+4.5, 0);
    ctx.lineTo(x+4.5, 7);
    ctx.lineTo(x, 12);
    ctx.lineTo(x-4.5, 7);
    ctx.fill();

    if (pressed > .01) {
      const column = columns[Math.min(columns.length-1, Math.floor(cut * columns.length))];

      for (let i = 0; i < layers.length; i++) {
        if (!included[i]) continue;

        const y = column.tops[i] + column.fall[i];
        const strength = pressed * (1 - smooth(totals[i].hidden/.6));
        dot(x, y, 4.2, '#080a0e', .87 * strength);
        dot(x, y, 2.4, layers[i].pale, strength);
      }
    }
  }

  function redraw() {
    if (!width || !height) return;

    cancelAnimationFrame(frame);
    paint(performance.now());
  }

  function paint(now) {
    frame = 0;
    const dt = last ? clamp(now - last, 0, 44) : 16;
    const previousCut = cut;
    const moving = advance(dt);

    if (stackChanged) stackWaves();

    const fading = profileMotion(dt, previousCut);
    last = moving || fading ? now : 0;
    ctx.globalAlpha = 1;
    ctx.drawImage(grid, 0, 0, width, height);

    const undoOpacity = .30 * smooth(undoLight);

    for (const mark of marks) paintMark(mark, undoOpacity);
    if (phase < .22) drawNeedle();

    ctx.globalAlpha = 1;
    readout();

    if (moving || fading) schedule();
  }

  function leaveChart() {
    chartPoint = null;
    pointTo(-1);
    schedule();
  }

  function locateWave() {
    const bounds = rail.getBoundingClientRect();
    const x = (chartPoint.x - bounds.left) / bounds.width;
    const y = (chartPoint.y - bounds.top) / bounds.height;

    if (x < 0 || x >= 1 || y < 0 || y >= 1) {
      leaveChart();
      return;
    }

    // Match the rows used by buildBand, even on dim or dithered pixels.
    const column = columns[Math.floor(x * width / pitch)];

    for (let i = 0; i < layers.length; i++) {
      if (!included[i] || totals[i].hidden > .5) continue;

      const row = Math.ceil(((1 - y) * height + column.fall[i]) / pitch) - 1;
      const bottom = column.rows[i+1];

      if (row < bottom || row >= column.rows[i]) continue;

      if (bottom > 0 && row === bottom) pointTo(-1, true);
      else pointTo(i);

      return;
    }

    pointTo(-1);
  }

  function hoverChart(event) {
    if (rail.disabled || pointer !== null || !event.isPrimary || event.pointerType === 'touch' || !columns.length) return;

    if (!chartPoint) schedule();
    chartPoint = { x:event.clientX, y:event.clientY };
    locateWave();
  }

  function scrub(event) {
    const bounds = rail.getBoundingClientRect();
    cursor = clamp((event.clientX - bounds.left) / bounds.width);
    const next = Math.round(90 - 89 * cursor);

    if (age !== next) {
      age = next;
      refresh();
    }

    schedule();
  }

  rail.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || rail.disabled) return;

    event.preventDefault();
    glide = null;
    dayPreview = null;
    pointer = event.pointerId;
    chartPoint = null;
    pointerLayer = -1;
    highlight(-1);

    if (document.activeElement === rail) rail.blur();
    rail.setPointerCapture(pointer);
    scrub(event);
  });

  rail.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) scrub(event);
    else hoverChart(event);
  });

  function endScrub(event) {
    if (pointer !== event.pointerId) return;

    pointer = null;

    if (event.type === 'pointerup') hoverChart(event);

    schedule();
    announce();
  }

  rail.addEventListener('pointerup', endScrub);
  rail.addEventListener('lostpointercapture', endScrub);

  rail.addEventListener('input', () => {
    glide = null;
    age = rail.valueAsNumber;
    refresh();
  });

  rail.addEventListener('change', announce);

  rail.addEventListener('pointerenter', hoverChart);
  rail.addEventListener('pointerleave', leaveChart);

  rail.addEventListener('focus', schedule);
  rail.addEventListener('blur', schedule);

  function chooseDay(next) {
    dayPreview = null;

    if (pointer !== null || (glide && age === next)) return;

    const distance = position(next) - cut;
    const speed = glide?.speed ?? 0;
    glide = null;

    if (distance !== 0 && !reduced.matches) {
      const duration = 200 + 440 * Math.sqrt(Math.abs(distance));
      // Retain forward momentum when retargeting, without overshooting a nearer day.
      const tangent = clamp(speed * duration / distance, 0, 2);
      glide = { from:cut, duration, elapsed:0, tangent, speed };
    }

    age = next;
    refresh();
    announce();
  }

  for (const button of shortcuts) {
    const day = Number(button.dataset.age);

    function preview() {
      if (button.disabled || pointer !== null || dayPreview?.day === day) return;

      dayPreview = { day, strength:0 };
      schedule();
    }

    function leave() {
      if (dayPreview?.day !== day) return;

      dayPreview = null;
      schedule();
    }

    button.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'touch' && event.isPrimary) preview();
    });
    button.addEventListener('pointerleave', leave);
    button.addEventListener('pointercancel', leave);
    button.addEventListener('focus', () => {
      if (button.matches(':focus-visible')) preview();
    });
    button.addEventListener('blur', leave);
    button.addEventListener('click', () => chooseDay(day));
  }

  function previewAction(active) {
    if (active && (go.disabled || (!cleared && phase > 0) || pointer !== null)) return;
    if (actionPreview === active) return;

    actionPreview = active;

    if (active) {
      dayPreview = null;
      highlight(-1);
    }

    schedule();
  }

  go.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch' && event.isPrimary) previewAction(true);
  });
  go.addEventListener('pointerleave', () => previewAction(false));
  go.addEventListener('pointercancel', () => previewAction(false));
  go.addEventListener('focus', () => {
    if (go.matches(':focus-visible')) previewAction(true);
  });
  go.addEventListener('blur', () => previewAction(false));

  go.addEventListener('click', () => {
    actionPreview = false;
    cleared = !cleared;
    glide = null;
    chartPoint = null;
    pointerLayer = keyboardLayer = -1;
    highlight(-1);
    refresh();
  });

  // Updating the readout can reflow the compact footer. Finish observer
  // delivery before measuring and painting the next size.
  let resizeFrame = 0;

  function requestResize() {
    if (resizeFrame) return;

    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      build();
    });
  }

  new ResizeObserver(requestResize).observe(profile);
  preview?.watchPixelRatio(requestResize);

  reduced.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    } else {
      schedule();
    }
  });

  refresh(true);
  build();

  preview?.connect(next => {
    const rebuild = settings.pixelSize !== next.pixelSize
      || settings.dither !== next.dither
      || settings.ridgeHeight !== next.ridgeHeight;

    settings = next;
    root.style.setProperty('--sw-focus', settings.cutoffColor);

    if (rebuild) build();
    else redraw();
  });
})();
