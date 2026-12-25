// SPDX-License-Identifier: 0BSD
.import "Plates.js" as Plates

function label(ctx, text, x, y, size, color, maxWidth, stretch) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, stretch || 1);
    ctx.font = Math.round(size) + "px monospace";
    ctx.fillStyle = color;
    let value = String(text).replace(/\s+/g, " ");

    if (maxWidth && ctx.measureText(value).width > maxWidth) {
        const limit = Math.max(1, Math.floor(maxWidth / ctx.measureText("M").width) - 1);
        value = value.slice(0, limit) + "…";
    }

    ctx.fillText(value, 0, 0);
    ctx.restore();
}

function outline(ctx) {
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(272, 0);
    ctx.lineTo(292, 20);
    ctx.lineTo(292, 178);
    ctx.quadraticCurveTo(292, 180, 290, 180);
    ctx.lineTo(2, 180);
    ctx.quadraticCurveTo(0, 180, 0, 178);
    ctx.lineTo(0, 2);
    ctx.quadraticCurveTo(0, 0, 2, 0);
    ctx.closePath();
}

function plate(ctx, pose, alpha, focus, ink, opacity) {
    ctx.save();
    const density = ctx.canvas.width / ctx.canvas.parent.width;
    ctx.setTransform(density * pose.a, density * pose.b, density * pose.c, density * pose.d,
        density * pose.x, density * pose.y);
    outline(ctx);
    ctx.globalAlpha = alpha * opacity;
    ctx.fillStyle = "#0d1018";
    ctx.fill();
    ctx.globalAlpha = alpha * focus * (opacity < .95 ? .085 : .025);
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.globalAlpha = alpha * .7;
    ctx.strokeStyle = "#838fae";
    ctx.lineWidth = 1.1 / Math.sqrt(pose.a * pose.d - pose.b * pose.c);
    ctx.stroke();
    ctx.globalAlpha = alpha * focus;
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.clip();
    ctx.globalAlpha = alpha;
}

function stamp(ctx, copy, x, y, ink) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.3;

    if (copy) {
        ctx.strokeRect(0, -12, 10, 10);
        ctx.fillStyle = "#11151e";
        ctx.fillRect(4, -8, 10, 10);
        ctx.strokeRect(4, -8, 10, 10);
    } else {
        ctx.strokeRect(1, -12, 11, 14);
        ctx.fillStyle = ink;
        ctx.fillRect(3, -7, 7, 1);
        ctx.fillRect(3, -4, 5, 1);
    }

    ctx.restore();
}

function terminal(ctx, model, layer, focus, alpha) {
    const item = layer.item;
    const top = layer.index === model.records.length - 1;
    const active = focus > .45;
    const ink = active ? model.ink : "#9aabc8";
    const text = active ? "#ffebce" : "#c6cede";
    ctx.globalAlpha = alpha * (top ? 1 : .08 + .92 * focus);

    if (top) {
        label(ctx, "❯", 16, 29, 14, ink, 0, 1.42);
        label(ctx, model.folder, 34, 29, 12, "#96a2bd", 105, 1.42);
        label(ctx, model.filename, 147, 29, 12, text, 112, 1.42);
        ctx.fillStyle = ink;
        ctx.fillRect(261, 14, 7, 15);
        ctx.globalAlpha = alpha * .32;

        for (let x = 17; x < 277; x += 5) ctx.fillRect(x, 42, 2.6, 1);
    }

    ctx.globalAlpha = alpha * (top ? 1 : .08 + .92 * focus);
    label(ctx, item.time, 16, 90, 23, text, 0, 1.42);
    label(ctx, item.date, 95, 90, 11, "#96a2bd", 68, 1.42);

    if (item.old) label(ctx, "− " + item.old, 16, 116, 12, "#ef9589", 140, 1.42);
    if (item.next) label(ctx, "+ " + item.next, 16, item.old ? 139 : 126, 12, "#afe4bb", 140, 1.42);

    ctx.fillStyle = ink;

    for (let i = 0; i < model.records.length; i++) {
        ctx.globalAlpha = alpha * (i === layer.index ? 1 : .32);
        ctx.fillRect(16 + i * 10, 161, 6, 5);
    }

    if (layer.hover > .08 && !top) {
        ctx.globalAlpha = alpha * layer.hover;
        label(ctx, (item.next || item.old), 87, 169, 11, ink, 141);
    } else {
        ctx.globalAlpha = alpha * .33;

        for (let x = 85; x < 228; x += 5) ctx.fillRect(x, 163, 1.4, 1.4);
    }

    ctx.globalAlpha = alpha;
    label(ctx, active || top ? "↗" : item.time, active || top ? 259 : 239, 169, 12, ink);
}

// The hit regions use exactly the same transforms as the drawn plates.
function localPoint(pose, x, y) {
    const det = pose.a * pose.d - pose.b * pose.c;
    const u = ((x - pose.x) * pose.d - (y - pose.y) * pose.c) / det;
    const v = ((y - pose.y) * pose.a - (x - pose.x) * pose.b) / det;

    if (u < 0 || u > 292 || v < 0 || v > 180 || u - v > 272) return null;

    return { x: u, y: v };
}

function hit(model, x, y) {
    const view = model.geometry;
    if (!view || !model.records.length) return "";

    if (!model.opened) {
        for (let i = view.poses.length - 1; i >= 0; i--) {
            const pose = view.poses[i];

            if (localPoint(pose, x, y)) return "plate" + i;
            if (model.over === "plate" + i && localPoint(pose.rest, x, y)) return model.over;
        }

        return "";
    }

    const pt = localPoint(view.front, x, y);

    if (!pt) {
        if (model.copied >= 0 && view.rear && (localPoint(view.rear, x, y) || localPoint(view.rear.rest, x, y))) return "rear";

        return "";
    }

    if (pt.y < 40) {
        if (pt.x <= 106) return "back";
        if (pt.x >= 154) return "action";
    }

    if (pt.x >= 176 && pt.x <= 279) {
        if (pt.y >= 136 && pt.y <= 166) {
            const fraction = Plates.clamp((pt.x - 179) / 96);

            return "mark" + Math.min(model.records.length - 1, Math.floor(fraction * model.records.length));
        }

        if (pt.y > 44 && pt.y < 136) return "digits";
    }

    return "";
}

function rearPlate(ctx, model, pose) {
    const gap = 1 - pose.overlap;
    const lift = model.lift * gap;
    const tuck = model.tuck;
    const push = model.peek * (1 - pose.split);
    const shiftX = pose.dx * gap * (1 - .46 * tuck) + model.width * .023 * push;
    const shiftY = pose.dy * gap * (1 - .32 * tuck) + model.height * .044 * push;
    const pullX = model.width * (pose.compact ? .012 : .02) * lift;
    const pullY = model.height * (pose.compact ? .015 : .03) * lift;
    const x = pose.x + shiftX;
    const y = pose.y - shiftY;
    const rear = { x: x + pullX, y: y - pullY, a: pose.a, b: pose.b, c: pose.c, d: pose.d };
    rear.rest = { x, y, a: pose.a, b: pose.b, c: pose.c, d: pose.d };
    const showingOriginal = model.exchange >= .5;
    const index = showingOriginal ? model.original : model.copyInk;
    const item = model.records[index] || model.records[model.selected];
    const alpha = Plates.ease(pose.split * 3 + push);
    plate(ctx, rear, alpha, lift, model.ink, 1);

    if (!pose.compact) {
        ctx.globalAlpha = alpha * (.78 + .22 * lift);
        Plates.numeral(ctx, item.index, model.ink, 1);
    }

    ctx.scale(1 / pose.a, 1 / pose.d);
    const left = pose.plateWidth * .06;
    const center = (shiftY + pullY) / 2;
    ctx.globalAlpha = alpha * Plates.ease((pose.split - .45) / .4) * Plates.ease((gap - .3) / .55);

    if (pose.compact) {
        ctx.save();
        ctx.translate(pose.plateWidth - 35, center);
        ctx.scale(.31, .31);
        ctx.translate(-226, -96);
        Plates.numeral(ctx, item.index, model.ink, 1);
        ctx.restore();
    }

    stamp(ctx, !showingOriginal, left, center + 5, model.ink);
    label(ctx, model.filename + " · " + item.time, left + 23, center + 5, Math.min(14, Math.max(11, model.width * .023)), "#d0d5df", pose.plateWidth - left - 92);

    if (push > .1) {
        ctx.fillStyle = model.ink;

        for (let i = 0; i < model.records.length; i++) {
            ctx.globalAlpha = alpha * push * (i === model.selected ? 1 : .3);
            ctx.fillRect(left + i * 10, center - 1.5, 6, 3);
        }
    }

    ctx.restore();

    return rear;
}

function details(ctx, model, item, pose, alpha) {
    const w = pose.plateWidth;
    const h = pose.plateHeight;
    const left = w * .065;
    const size = Math.max(11, Math.min(15, w * .033));
    const ty = Math.max(24, .125 * h);
    ctx.save();
    ctx.scale(292 / w, 180 / h);
    ctx.globalAlpha = alpha;
    label(ctx, "← Stack", left, ty, size, "#eeeeee");
    const action = model.copied >= 0 ? "↶ Undo" : "↶ Restore a copy";
    label(ctx, action, w * .93 - action.length * size * .61, ty, size, model.ink);
    const max = w * .51;
    const baseline = h * .304;
    const spacing = size * 1.45;
    const note = newItem => {
        label(ctx, newItem.date + " · " + newItem.time, left, baseline, size, "#b9bcc6", max);
        label(ctx, "line " + newItem.line + " {", left, h * .58, size, "#98b5da", max);
        let y = h * .58 + spacing;

        if (newItem.old) {
            label(ctx, "− " + newItem.old, left, y, size, "#f3998a", max);
            y += spacing;
        }
        if (newItem.next) label(ctx, "+ " + newItem.next, left, y, size, "#a1e2b0", max);

        label(ctx, "} ▮", left, y + spacing, size, "#98b5da");
    };

    const before = model.records[model.fromIndex];

    if (before && model.morph < 1) {
        ctx.save();
        ctx.globalAlpha = alpha * (1 - Plates.ease(model.morph * 1.6));
        ctx.translate(0, -model.morph * 7);
        note(before);
        ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = alpha * Plates.ease((model.morph - .15) / .85);
    ctx.translate(0, (1 - model.morph) * 6);
    note(item);
    ctx.restore();
    label(ctx, "❯ " + model.filename, left, h * .435, Math.max(15, Math.min(26, w * .055)), "#f1eeea", max);

    if (model.exchange > .4) {
        ctx.globalAlpha = alpha * Plates.ease((model.exchange - .4) / .2);
        stamp(ctx, true, left + size * 9.4, baseline - 1, model.ink);
    }

    ctx.restore();
    const interval = 96 / model.records.length;
    ctx.fillStyle = model.ink;

    for (let i = 0; i < model.records.length; i++) {
        const x = 179 + (i + .5) * interval;
        const light = model.layers[i].mark;
        ctx.globalAlpha = alpha * (.25 + .65 * light);
        ctx.fillRect(x - 5.5, 148 - light * 1.5, 11, 1.6 + light * .5);
        if (i === model.copied) {
            ctx.globalAlpha = alpha;
            ctx.fillRect(x - 1.5, 153, 3, 3);
        }
    }

    ctx.globalAlpha = alpha;
    ctx.fillRect(179 + (model.marker + .5) * interval - 5.5, 147, 11, 3);
}

function draw(ctx, model) {
    const w = model.width;
    const h = model.height;
    const layers = model.layers;
    const last = layers.length - 1;
    const scale = Math.min(w / 610, h / Math.max(355, 253 + last * model.pitch));
    const detailWidth = Math.min(w * .934, h * 1.43);
    const detailHeight = Math.max(202, detailWidth * 180 / 292);
    const geometry = { poses: [], front: null, rear: null };
    Plates.layout(layers, w, h, scale, model);

    for (const layer of layers) {
        const selected = layer.index === model.selected;
        const phase = selected ? model.opening : 0;
        const alpha = selected ? 1 : 1 - Plates.ease(model.opening / .49);
        const pose = Plates.pose(layer, phase, w, h, scale, detailWidth, detailHeight, model.split, model.exchange);
        pose.rest = {x: layer.restX, y: layer.restY, a: scale, b: .294 * scale, c: -.82 * scale, d: .45 * scale};
        geometry.poses.push(pose);

        if (alpha < .001) continue;

        if (selected) {
            geometry.front = pose;
            if (pose.split > 0 || model.peek > 0) geometry.rear = rearPlate(ctx, model, pose);
        }

        const focus = Plates.mix(Plates.ease(layer.focus.value), 1, Plates.ease((phase - .32) / .42));
        const peek = Plates.ease(layer.hover);
        const light = Math.min(1, focus + peek);
        const ink = light > .3 ? model.ink : "#94a6c6";
        const fade = 1 - model.emphasis * (1 - peek) * model.fade / 100;
        const full = Plates.ease((phase - .34) / .32);
        const visible = alpha * Plates.mix(fade, 1, full);
        plate(ctx, pose, visible, light, model.ink, Plates.mix(model.paneOpacity / 100, 1, full));
        if (full < 1) terminal(ctx, model, layer, light, visible * (1 - full));

        const item = full > 0 ? model.records[model.displayed] : layer.item;
        const inkAlpha = layer.index === last ? 1 : .08 + .92 * light;
        ctx.globalAlpha = visible * Plates.mix(inkAlpha, 1, full);
        const cells = full > 0 && model.morph < 1 ? Plates.blendCells(model.fromIndex, model.displayed, model.morph) : null;
        Plates.numeral(ctx, item.index, ink, pose.turn, cells);

        if (phase > .48) details(ctx, model, item, pose, Plates.ease((phase - .48) / .44));

        ctx.restore();
    }

    return geometry;
}
