// SPDX-License-Identifier: 0BSD
// Capacity and history use the same dot geometry in HTML Canvas and Qt Quick Canvas.
var scanDurationMs = 1400;

function scanSample(progress, used, total) {
  const t = Math.max(0, Math.min(1, progress));
  const eased = t * t * (3 - 2 * t);
  const filled = used / total;
  // Spend the first half of the pass reading color, even on a mostly empty disk.
  const tail = Math.max(0, 2 * eased - 1);
  const edge = used === 0 ? eased : filled * eased + (1 - filled) * tail * tail;

  return {edge, used: Math.min(used, total * edge)};
}

function capacityStops(values, capacity) {
  const stops = [0];
  let used = 0;

  for (const value of values) {
    used += Math.max(0, value);
    stops.push(Math.min(1, used / capacity));
  }

  stops.push(1);
  return stops;
}

function capacityIndexAt(stops, fraction) {
  const position = Math.max(0, Math.min(1 - Number.EPSILON, fraction));

  for (let end = 1; end < stops.length; end++) {
    if (position < stops[end]) return end - 1;
  }

  return -1;
}

var capacityPalette = ["#8ab9ff", "#79dfb5", "#f0a5c6", "#b6a0f8", "#74d3e1", "#ffbf72"];
var availableInk = "#8899a8";

function capacityDetail(scope, labels, index) {
  const folder = index >= 0 && index < labels.length - 1;
  const prefix = folder ? scope + (scope === "/" ? "" : "/") : "";
  const name = labels[index] ?? "Available";
  const ink = index < labels.length ? capacityPalette[index] : availableInk;
  const ambiguous = name === "Available" || name === labels[labels.length - 1];

  return {prefix, name, ink, folder, legend: folder && ambiguous ? name + "/" : name};
}

// Keep a subpixel folder locatable from its legend without inflating the data.
function capacityMarker(stops, index, width) {
  const start = (stops[index] ?? 0) * width;
  const end = (stops[index + 1] ?? 1) * width;
  const span = Math.min(width, Math.max(6, end - start));
  const left = Math.max(0, Math.min(width - span, (start + end - span) / 2));

  return {left, span};
}

function paintDetailIcon(ctx, width, height, xScale, yScale, detail, pinned) {
  ctx.setTransform(width * xScale / 16, 0, 0, height * yScale / 16, 0, 0);
  ctx.clearRect(0, 0, 16, 16);
  ctx.lineWidth = 1.25;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = detail.ink;
  ctx.beginPath();

  if (pinned) {
    ctx.moveTo(2, 14);
    ctx.lineTo(6, 10);
    ctx.moveTo(3, 7);
    ctx.lineTo(7, 6);
    ctx.lineTo(10, 2);
    ctx.lineTo(14, 6);
    ctx.lineTo(10, 9);
    ctx.lineTo(9, 13);
    ctx.closePath();
  } else if (detail.folder) {
    ctx.moveTo(1.5, 3.5);
    ctx.lineTo(6, 3.5);
    ctx.lineTo(8, 5.5);
    ctx.lineTo(14.5, 5.5);
    ctx.lineTo(14.5, 12.5);
    ctx.lineTo(1.5, 12.5);
    ctx.closePath();
  } else {
    ctx.rect(1.5, 4, 13, 8);
    ctx.moveTo(4.5, 9);
    ctx.lineTo(5, 9);
    ctx.moveTo(8.5, 9);
    ctx.lineTo(11.5, 9);
  }

  ctx.stroke();
}

var thresholds = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

function grainAt(column, row) {
  let bits = Math.imul(column + 467, 374761393) ^ Math.imul(row + 61, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296;
}

// Only the ink changes at a folder boundary, so the folds remain continuous.
function paintCapacity(ctx, width, height, xScale, yScale, stops) {
  const spacing = Math.max(2.95, Math.min(3.25, width / 120));
  const columns = Math.max(1, Math.round(width / spacing));
  const pitch = width / columns;
  const rows = Math.max(1, Math.round(height / pitch));

  function pinprick(x, y) {
    ctx.fillRect(Math.floor(x * xScale) / xScale, Math.floor(y * yScale) / yScale,
      Math.max(1, Math.round(xScale)) / xScale, Math.max(1, Math.round(yScale)) / yScale);
  }

  ctx.setTransform(xScale, 0, 0, yScale, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#07090d";
  ctx.fillRect(0, 0, width, height);

  for (let index = 0; index < stops.length - 1; index++) {
    const free = index === stops.length - 2;
    const span = (stops[index + 1] - stops[index]) * width;
    if (span <= 0) continue;

    const inset = Math.min(.65, span * .12);
    const left = stops[index] * width + (index ? inset : 0);
    const right = stops[index + 1] * width - (free ? 0 : inset);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, right - left, height);
    ctx.clip();
    ctx.fillStyle = free ? availableInk : capacityPalette[index];
    ctx.globalAlpha = free ? .025 : span < pitch ? .55 : .105;
    ctx.fillRect(left, 0, right - left, height);

    for (let column = Math.floor(left / pitch); column < Math.ceil(right / pitch); column++) {
      const x = (column + .5) * pitch;
      const phase = x / width * Math.PI * 2;
      const ridge = .42 + .20 * Math.sin(phase * 1.84 - .9) + .068 * Math.cos(phase * 3.32);
      const fold = .59 + .21 * Math.cos(phase * 2.48 - .44) - .055 * Math.sin(phase * 4.5);

      for (let row = 0; row < rows; row++) {
        const depth = (row + .5) / rows;
        const y = depth * height;
        const grain = grainAt(column, row);

        if (free) {
          ctx.globalAlpha = .16 + .2 * grain;
          pinprick(x, y);
          continue;
        }

        const warp = Math.sin(phase * 1.4 + depth * 4.3);
        const crestDistance = depth - ridge + .1 * warp;
        const foldDistance = depth - fold + .08 * Math.sin(2 * phase - depth * 5);
        const ripple = Math.cos(68 * crestDistance + 2.4 * Math.sin(phase * 3.4 + depth * 7.1));
        const first = Math.exp(-Math.abs(crestDistance) * 5.2) * (.72 + .47 * ripple);
        const second = Math.exp(-Math.abs(foldDistance) * 7.1) * (.49 + .36 * Math.sin(51 * foldDistance + 4 * warp));
        const density = .115 + first + second + .17 * grain + .07 * Math.sin(phase * 2.6 + depth * 13);
        const threshold = (thresholds[(column & 3) + (row & 3) * 4] + .5) / 16;

        if (density < threshold) {
          ctx.globalAlpha = .13 + .27 * grain;
          pinprick(x, y);
        } else {
          const radius = pitch * Math.min(.46, .19 + .21 * density + .075 * grain);
          ctx.globalAlpha = Math.min(1, .36 + .58 * density + .2 * grain);
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }
}

function historyTransition(reading, target) {
  if (!Number.isFinite(reading?.used) || !Number.isFinite(target?.used)) return null;

  return {reading, target, remaining: 180};
}

// Advance the same clock across successive days. Using the fraction of time
// left gives a cubic ease-out and keeps fast, frame-by-frame drags moving.
function advanceHistory(transition, elapsed) {
  const {reading, target, remaining} = transition;

  if (elapsed >= remaining) return null;

  const weight = 1 - Math.pow(1 - Math.max(0, elapsed) / remaining, 3);

  function blend(previous, next) {
    if (!Number.isFinite(previous) || !Number.isFinite(next)) return next;

    return previous + (next - previous) * weight;
  }

  return {
    reading: {
      used: blend(reading.used, target.used),
      total: blend(reading.total, target.total),
      values: target.values.map((value, index) => blend(reading.values[index], value))
    },
    target,
    remaining: remaining - Math.max(0, elapsed)
  };
}

function paintHistory(ctx, width, height, scaleX, scaleY, records, bandCount, maxBand) {
  const dayWidth = width / records.length;
  const bandHeight = height / bandCount;
  const rows = Math.max(1, Math.round((bandHeight - 4) / 2.65));
  const columns = Math.max(2, Math.round(dayWidth / 2.65));
  const pitch = dayWidth / columns;
  const spacing = Math.min((bandHeight - 4) / rows, pitch);

  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#090b0f";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#d9e3ef";

  for (let band = 0; band < bandCount; band++) {
    const top = band * bandHeight + 2;

    for (let day = 0; day < records.length; day++) {
      const value = records[day]?.[band];

      if (!(value > 0) || maxBand <= 0) continue;

      // Each day owns whole columns. The folds continue across days, but
      // only the actual reading controls the breadth and light of the ribbon.
      const light = Math.sqrt(Math.min(1, value / maxBand));
      const breadth = .085 + .30 * light;

      for (let step = 0; step < columns; step++) {
        const column = day * columns + step;
        const x = (column + .5) * pitch;
        const phase = x / width * Math.PI * 2;
        const ridge = .5 + .105 * Math.sin(phase * 1.7 + band * 1.2) + .04 * Math.sin(phase * 3.5 - band);
        const fold = .53 + .19 * Math.cos(phase * 1.25 - band * 1.7);

        for (let row = 0; row < rows; row++) {
          const depth = (row + .5) / rows;
          const y = top + depth * (bandHeight - 4);
          const grain = grainAt(column, row + band * rows);
          const distance = (depth - ridge) / breadth;
          const second = (depth - fold) / breadth;
          const ripple = .5 + .5 * Math.cos(35 * (depth - ridge) + 2 * Math.sin(phase * 2 + depth * 4));
          const crest = Math.exp(-distance * distance) * (.38 + .64 * ripple);
          const weave = Math.exp(-second * second * 4) * .47;
          const ink = (.16 + .84 * light) * (.08 + crest + weave + .22 * grain);
          const threshold = (thresholds[(column & 3) + (row & 3) * 4] + .5) / 16;

          if (ink < threshold) {
            ctx.globalAlpha = .08 + .28 * ink + .09 * grain;
            ctx.fillRect(Math.floor(x * scaleX) / scaleX, Math.floor(y * scaleY) / scaleY, 1, 1);
          } else {
            const radius = spacing * Math.min(.44, .18 + .21 * ink + .07 * grain);
            ctx.globalAlpha = Math.min(1, .19 + .68 * ink + .14 * grain);
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  ctx.globalAlpha = 1;
}
