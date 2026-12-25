// SPDX-License-Identifier: 0BSD
.pragma library

// The five branch positions and child crowns from the preview artboard.
const artwork = [
    {
        fork: 0.41, end: [43,152], handles: [182,205,71,247],
        layout: [[96,192],[162,267],[230,236],[311,260],[394,226]],
        children: [
            {"from":0.54,"bud":[83,112],"limb":-1,"route":-1,"split":0,"curve":[117,128,65,130,98,56],"sprays":[[-7,-7,9],[3,-11,10],[10,-4,8],[4,3,6]]},
            {"from":0.23,"bud":[54,243],"limb":-1,"route":0,"split":0.14,"curve":[156,110,268,155,280,56],"sprays":[[-9,-4,10],[-2,-9,11],[10,-6,10],[16,-1,7],[-14,2,6]]},
            {"from":0.48,"bud":[82,279],"limb":1,"route":0,"split":0.27,"curve":[67,128,39,153,32,117],"sprays":[[-10,-3,8],[-4,-9,11],[8,-7,10],[16,-2,8],[4,2,7]]},
            {"from":0.74,"bud":[28,221],"limb":1,"route":2,"split":0.52,"curve":[49,124,30,105,43,74],"sprays":[[-6,-7,8],[3,-8,8],[11,-2,6]]},
            {"from":0.76,"bud":[29,177],"limb":-1,"route":0,"split":0.52,"curve":[83,110,62,112,67,94],"sprays":[[-7,-2,7],[-2,-9,8],[7,-6,7]]},
            {"from":0.52,"bud":[107,158],"limb":0,"route":1,"split":0.25,"curve":[140,113,153,117,145,71],"sprays":[[-8,-3,7],[-1,-9,9],[8,-5,7]]},
            {"from":0.32,"bud":[133,189],"limb":-1,"route":1,"split":0.49,"curve":[196,98,155,89,184,36],"sprays":[[-12,-3,8],[-6,-10,9],[3,-8,10],[8,0,7]]},
            {"from":0.34,"bud":[132,266],"limb":1,"route":6,"split":0.41,"curve":[201,99,216,92,220,68],"sprays":[[-15,-5,8],[-6,-10,10],[4,-9,11],[12,-2,8],[-3,2,6]]},
            {"from":0.63,"bud":[36,201],"limb":-1,"route":1,"split":0.58,"curve":[264,112,313,140,358,79],"sprays":[[-7,-5,8],[2,-8,9],[12,-4,7]]},
            {"from":0.31,"bud":[75,155],"limb":0,"route":8,"split":0.62,"curve":[318,107,306,91,318,86],"sprays":[[-5,-11,8],[4,-6,9],[-8,-2,6]]},
            {"from":0.14,"bud":[166,214],"limb":-1,"route":8,"split":0.36,"curve":[307,131,361,152,392,116],"sprays":[[-8,-6,9],[0,-10,9],[8,-4,8],[15,1,5]]},
            {"from":0.72,"bud":[55,109],"limb":0,"route":10,"split":0.57,"curve":[358,151,386,154,413,150],"sprays":[[-10,-4,7],[-3,-9,9],[5,-4,8]]}
        ]
    },
    {
        fork: 0.68, end: [123,82], handles: [193,165,113,169],
        layout: [[47,274],[146,194],[234,255],[318,228],[397,255]],
        children: [
            {"from":0.51,"bud":[149,93],"limb":-1,"route":-1,"split":0,"curve":[130,133,86,126,115,54],"sprays":[[-7,-7,8],[-2,-13,10],[6,-5,9],[4,5,6]]},
            {"from":0.4,"bud":[118,129],"limb":-1,"route":0,"split":0.21,"curve":[185,111,265,151,277,57],"sprays":[[-10,-5,10],[0,-10,11],[9,-6,9],[5,2,7],[-14,1,6]]},
            {"from":0.7,"bud":[84,77],"limb":-1,"route":0,"split":0.44,"curve":[98,114,52,150,40,97],"sprays":[[-14,-4,7],[-5,-10,11],[5,-9,10],[14,-2,7],[-3,1,7]]},
            {"from":0.21,"bud":[164,147],"limb":-1,"route":1,"split":0.54,"curve":[282,125,353,160,396,103],"sprays":[[-14,-5,7],[-7,-11,9],[4,-9,11],[8,0,7],[-4,2,6]]}
        ]
    },
    {
        fork: 1, end: [229,46], handles: [246,126,199,106],
        layout: [[49,265],[123,231],[218,189],[328,217],[395,263]],
        children: [
            {"from":0.31,"bud":[182,54],"limb":-1,"route":-1,"split":0,"curve":[211,107,133,139,124,54],"sprays":[[-9,-8,10],[2,-13,11],[10,-6,9],[-13,-1,5],[3,7,6]]},
            {"from":0.44,"bud":[275,63],"limb":-1,"route":0,"split":0.19,"curve":[232,106,295,129,306,65],"sprays":[[-9,-10,10],[2,-13,13],[12,-7,9],[1,-3,9],[16,1,5],[-7,5,7]]},
            {"from":0.12,"bud":[195,115],"limb":-1,"route":0,"split":0.31,"curve":[148,143,69,164,33,102],"sprays":[[-12,-8,9],[-2,-12,10],[4,-6,7],[-8,-1,7],[12,4,6]]},
            {"from":0.33,"bud":[174,84],"limb":0,"route":2,"split":0.51,"curve":[88,117,103,98,70,77],"sprays":[[-4,-6,9],[6,-7,10],[13,-2,7],[21,5,6]]},
            {"from":0.64,"bud":[205,49],"limb":-1,"route":0,"split":0.56,"curve":[156,94,184,89,171,58],"sprays":[[-7,-6,8],[0,-8,9],[6,-1,6],[4,7,5]]},
            {"from":0.71,"bud":[251,52],"limb":-1,"route":1,"split":0.32,"curve":[246,90,211,81,222,33],"sprays":[[-3,-6,8],[3,-10,9],[10,-6,7],[-7,2,5]]},
            {"from":0.37,"bud":[276,97],"limb":1,"route":1,"split":0.34,"curve":[298,112,364,163,409,111],"sprays":[[-11,-5,8],[-1,-9,11],[10,-1,8],[4,2,7],[-18,-1,7],[-24,5,5]]},
            {"from":0.23,"bud":[254,127],"limb":-1,"route":6,"split":0.49,"curve":[351,107,352,91,376,69],"sprays":[[-7,-8,7],[4,-10,9],[10,-4,7]]}
        ]
    },
    {
        fork: 0.79, end: [331,84], handles: [250,153,329,179],
        layout: [[49,251],[134,226],[208,255],[302,190],[396,272]],
        children: [
            {"from":0.43,"bud":[309,98],"limb":-1,"route":-1,"split":0,"curve":[277,118,150,158,152,55],"sprays":[[-3,-10,8],[5,-12,9],[10,-3,9],[2,1,6]]},
            {"from":0.59,"bud":[373,84],"limb":-1,"route":0,"split":0.14,"curve":[292,120,360,126,331,59],"sprays":[[-8,-6,9],[0,-12,11],[9,-7,11],[18,-1,7],[3,3,7]]},
            {"from":0.23,"bud":[269,158],"limb":-1,"route":0,"split":0.37,"curve":[165,139,95,155,36,110],"sprays":[[-8,-6,9],[2,-8,10],[13,-4,8],[4,3,7]]},
            {"from":0.48,"bud":[372,112],"limb":-1,"route":2,"split":0.55,"curve":[88,126,105,112,85,82],"sprays":[[-6,-7,10],[4,-10,11],[13,-2,8],[-9,1,7]]},
            {"from":0.69,"bud":[343,128],"limb":-1,"route":0,"split":0.39,"curve":[234,104,264,90,237,42],"sprays":[[-9,-8,9],[1,-10,10],[10,-3,7],[-1,2,6]]},
            {"from":0.28,"bud":[307,132],"limb":-1,"route":1,"split":0.49,"curve":[339,111,387,136,410,100],"sprays":[[-13,-3,8],[-6,-10,9],[4,-8,8],[10,-1,7]]}
        ]
    },
    {
        fork: 0.555, end: [395,156], handles: [269,204,355,252],
        layout: [[51,225],[132,260],[208,231],[289,267],[365,194]],
        children: [
            {"from":0.47,"bud":[348,181],"limb":-1,"route":-1,"split":0,"curve":[335,109,191,166,181,56],"sprays":[[-19,-4,8],[-12,-12,10],[0,-11,13],[10,-5,11],[21,-3,8],[9,2,7],[-6,3,7]]},
            {"from":0.6,"bud":[403,218],"limb":-1,"route":0,"split":0.16,"curve":[328,128,383,107,353,54],"sprays":[[-18,-1,8],[-12,-9,11],[-3,-14,11],[9,-10,11],[14,-1,9],[5,4,7]]},
            {"from":0.23,"bud":[338,261],"limb":-1,"route":0,"split":0.45,"curve":[179,129,117,165,51,99],"sprays":[[-23,-1,8],[-15,-7,11],[-4,-11,12],[11,-8,12],[20,-2,9],[12,3,6],[-3,2,9]]}
        ]
    }
];

const center = [224, 348];
const trunk = [...center, 259, 296, 182, 239, 220, 182];
const foldedTrunk = [...center, 235, 322, 211, 304, 223, 278];
const slots = [[], [2], [1, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4]];
const tau = Math.PI * 2;

function mix(a, b, t) {
    return a + (b - a) * t;
}

function clamp(t) {
    return Math.min(1, Math.max(0, t));
}

function ease(t) {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
}

function noise(i) {
    const value = Math.sin(i * 91.17 + 27.54) * 71891;

    return value - Math.floor(value);
}

function point(curve, t) {
    const s = 1 - t;
    const a = s ** 3;
    const b = 3 * s * s * t;
    const c = 3 * s * t * t;
    const d = t ** 3;

    return [a * curve[0] + b * curve[2] + c * curve[4] + d * curve[6],
            a * curve[1] + b * curve[3] + c * curve[5] + d * curve[7]];
}

function prefix(curve, t) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = curve;
    const a = [mix(ax, bx, t), mix(ay, by, t)];
    const b = [mix(bx, cx, t), mix(by, cy, t)];
    const c = [mix(cx, dx, t), mix(cy, dy, t)];

    return [ax, ay, ...a, mix(a[0], b[0], t), mix(a[1], b[1], t),
            mix(mix(a[0], b[0], t), mix(b[0], c[0], t), t),
            mix(mix(a[1], b[1], t), mix(b[1], c[1], t), t)];
}

function connect(curve, offset) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = curve;
    const nx = dy - ay;
    const ny = ax - dx;
    const scale = offset / Math.max(1, Math.hypot(nx, ny));

    return [ax, ay, bx + nx * scale, by + ny * scale,
            cx - nx * scale * 0.8, cy - ny * scale * 0.8, dx, dy];
}

function strand(ctx, curve) {
    ctx.moveTo(curve[0], curve[1]);
    ctx.bezierCurveTo(curve[2], curve[3], curve[4], curve[5], curve[6], curve[7]);
}

function bundle(ctx, curve, tint, power, count, spread, seed, weight) {
    if (power <= 0.005) return;

    ctx.lineWidth = 0.52 * weight;
    ctx.strokeStyle = tint;
    ctx.globalAlpha = Math.min(0.52, power * 0.25);
    ctx.beginPath();

    for (let i = 0; i < count; i++) {
        strand(ctx, connect(curve, (noise(seed + i) - 0.5) * spread));
    }

    ctx.stroke();
    ctx.globalAlpha = clamp(power * 0.48);
    ctx.beginPath();
    strand(ctx, curve);
    ctx.stroke();
}

function sprinkle(ctx, x, y, radius) {
    ctx.moveTo(x + radius, y);
    ctx.arc(x, y, radius, 0, tau);
}

function knot(ctx, x, y, tint, size, intensity, seed, glow) {
    if (intensity <= 0.005) return;

    if (glow > 0.01) {
        const radius = 19 * size;
        const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
        light.addColorStop(0, tint);
        light.addColorStop(1, "transparent");
        ctx.fillStyle = light;
        ctx.globalAlpha = clamp(glow * 0.64);
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    ctx.strokeStyle = tint;
    ctx.fillStyle = tint;
    ctx.lineWidth = 0.36;
    ctx.globalAlpha = clamp(intensity * 0.32);
    ctx.beginPath();

    for (let i = 0; i < 30; i++) {
        const angle = i * 2.39996 + seed;
        const radius = (2 + 9 * Math.sqrt(noise(seed + i * 2))) * size;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    }

    ctx.stroke();
    ctx.globalAlpha = clamp(intensity * 0.88);
    ctx.beginPath();

    for (let i = 0; i < 30; i++) {
        const angle = i * 2.39996 + seed;
        const radius = (2 + 9 * Math.sqrt(noise(seed + i * 2))) * size;
        sprinkle(ctx, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius,
                  (0.34 + 0.72 * noise(seed + i * 2 + 1)) * size + 0.18);
    }

    ctx.fill();
}

function foliage(ctx, x, y, sprays, tint, size, intensity, seed) {
    if (intensity <= 0.008) return;

    ctx.strokeStyle = tint;
    ctx.fillStyle = tint;
    ctx.lineWidth = 0.38;
    ctx.globalAlpha = clamp(intensity * 0.52);
    ctx.beginPath();

    for (const [sx, sy] of sprays) {
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + sx * size * 0.33, y + sy * size * 0.8,
                             x + sx * size, y + sy * size);
    }

    ctx.stroke();
    ctx.globalAlpha = clamp(intensity * 0.63);
    ctx.beginPath();

    for (const [sx, sy, radius] of sprays) {
        seed += 47;

        for (let i = 0; i < 36; i++) {
            const angle = i * 2.39996 + seed;
            const spread = radius * size * Math.sqrt(noise(seed + i)) * 0.83;
            sprinkle(ctx, x + sx * size + Math.cos(angle) * spread,
                      y + sy * size + Math.sin(angle) * spread * 0.7,
                      0.2 + 0.54 * noise(seed * 2 + i) ** 2);
        }
    }

    ctx.fill();
}

function paintNoise(ctx, width, height) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#b3afd6";

    for (let i = 0; i < width * height * 0.14; i++) {
        const size = 0.2 + 0.84 * noise(i * 4 + 1) ** 3;
        ctx.globalAlpha = 0.02 + 0.25 * noise(i * 4 + 2) ** 3;
        ctx.fillRect(noise(i * 4) * width, noise(i * 4 + 3) * height, size, size);
    }
}

function approach(now, target, amount) {
    return now < target ? Math.min(target, now + amount) : Math.max(target, now - amount);
}

function layout(groups, state, dt, options) {
    const branches = groups.map((group, index) => {
        const slot = slots[groups.length][index];
        const previous = state.find(item => item.key === group.key);
        const opened = Number(options.open === group.key);
        const hot = options.hover === group.key;
        const active = options.selected === group.key;
        const background = Boolean(options.hover && !hot);
        const running = group.workers.some(worker => !worker.paused);
        const workers = group.workers.map(worker => {
            const former = previous?.workers.find(item => item.key === worker.key);

            return {
                key: worker.key,
                name: worker.name,
                paused: worker.paused,
                focus: approach(former?.focus ?? 0, Number(options.focus === worker.key), dt / 180),
                activity: approach(former?.activity ?? Number(!worker.paused), Number(!worker.paused), dt / options.fade)
            };
        });

        return {
            slot, key: group.key, workers,
            progress: approach(previous?.progress ?? opened, opened, dt / options.duration),
            lit: approach(previous?.lit ?? Number(active), Number(active || hot), dt / options.transfer),
            dim: approach(previous?.dim ?? 0, Number(background), dt / 220),
            activity: approach(previous?.activity ?? Number(running), Number(running), dt / options.fade)
        };
    });
    const openAmount = clamp(branches.reduce((sum, branch) => sum + ease(branch.progress / 0.75), 0));
    const spine = trunk.map((value, index) => mix(value, foldedTrunk[index], openAmount));

    for (const branch of branches) {
        const drawing = artwork[branch.slot];
        let x = drawing.end[0];
        let y = drawing.end[1];

        for (const opener of branches) {
            const destination = artwork[opener.slot].layout[branch.slot];
            const weight = ease(opener.progress / 0.75) / Math.max(1, openAmount);
            x += (destination[0] - drawing.end[0]) * weight;
            y += (destination[1] - drawing.end[1]) * weight;
        }

        const [ax, ay] = point(spine, drawing.fork);
        const [bx, by, cx, cy] = drawing.handles;
        branch.stem = [ax, ay, mix(bx, mix(ax, x, 0.28), openAmount),
                       mix(by, mix(ay, y, 0.46), openAmount),
                       mix(cx, x - 0.13 * (x - ax), openAmount),
                       mix(cy, mix(y, ay, 0.49), openAmount), x, y];
        branch.x = x;
        branch.y = y;
        const growth = ease((branch.progress - 0.21) / 0.79);

        for (const [i, tip] of branch.workers.entries()) {
            const sketch = drawing.children[i % drawing.children.length];
            const extra = i >= drawing.children.length;
            const parent = extra ? null : branch.workers[sketch.route];
            const reach = clamp((growth - (parent?.delay ?? 0)) / (1 - (parent?.delay ?? 0)));
            const origin = parent ? point(parent.path, sketch.split) : [x, y];
            const [u, v, w, z, ex, ey] = sketch.curve;
            tip.delay = (parent?.delay ?? 0) + (parent ? sketch.split * 0.33 : 0.08);
            const add = extra ? 20 + Math.floor(i / drawing.children.length) * 11 : 0;
            tip.path = [...origin, u + add, v + add, w + add, z + add, Math.min(421, ex + add), Math.min(155, ey + add)];
            tip.reach = reach;
            tip.gather = ease(branch.progress / 0.24);
            tip.parent = parent;
            tip.split = sketch.split;
            tip.sprays = sketch.sprays;

            if (tip.gather < 1) {
                const amount = 1 - tip.gather;
                const t = mix(sketch.from, 1, tip.gather);
                const start = point(branch.stem, t);
                const rest = point(branch.stem, 0.22 + i * 0.65 / branch.workers.length);
                const spread = i % 2 ? 12 : -12;
                const fx = mix(sketch.bud[0], rest[0] + spread, openAmount);
                const fy = mix(sketch.bud[1], rest[1] - 5, openAmount);
                tip.x = mix(start[0], fx, amount);
                tip.y = mix(start[1], fy, amount);
                tip.cable = [...start, mix(start[0], tip.x, 0.4), start[1] - 9 * amount,
                             mix(start[0], tip.x, 0.7), tip.y + 13 * amount, tip.x, tip.y];
            } else {
                tip.cable = prefix(tip.path, tip.reach);
                tip.x = tip.cable[6];
                tip.y = tip.cable[7];
            }
        }
    }

    return { branches, spine };
}

function pulse(ctx, curve, fraction, tint, strength) {
    if (strength <= 0.02) return;

    ctx.strokeStyle = tint;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = clamp(strength);
    ctx.beginPath();

    for (let i = 0; i < 8; i++) {
        const t = clamp(fraction - i * 0.015);
        const [x, y] = point(curve, t);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }

    ctx.stroke();
}

function draw(ctx, width, height, scene, options) {
    ctx.reset();
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.scale(width / 446, height / 388);
    ctx.lineCap = "round";
    const time = options.time;
    const selected = scene.branches.find(branch => branch.key === options.selected);
    const moving = options.drifting && time > 0;
    bundle(ctx, scene.spine, options.thread, 0.8, 18, 27, 12, options.weight);

    if (selected) {
        const fork = artwork[selected.slot].fork;
        bundle(ctx, prefix(scene.spine, fork), options.accent,
               0.59 * selected.activity, 9, 13, 12, options.weight);

        if (moving) pulse(ctx, prefix(scene.spine, fork), time % 1, options.accent, selected.activity * 0.65);
    }

    for (const branch of scene.branches) {
        const tint = branch.lit > 0.36 ? options.accent : options.thread;
        const power = (1 - branch.dim * (1 - options.quiet / 100)) * (0.36 + 0.64 * branch.activity);
        const seed = branch.slot * 41;
        bundle(ctx, branch.stem, options.thread, power * (1 - 0.64 * branch.lit), 18, 22, seed, options.weight);
        bundle(ctx, branch.stem, options.accent, power * branch.lit, 10, 14, seed, options.weight);

        if (moving) {
            pulse(ctx, branch.stem, (time + branch.slot * 0.15) % 1, tint,
                  power * (0.27 + 0.4 * branch.lit) * branch.activity);
        }

        for (const [i, tip] of branch.workers.entries()) {
            const unfolding = tip.gather >= 1;
            const show = unfolding ? ease(tip.reach * 5) : (1 - tip.gather) * (1 - 0.39 * ease(branch.progress));
            const active = (0.33 + 0.67 * tip.activity) * power * show;
            const tint = tip.focus > 0.08 || branch.lit > 0.47 ? options.accent : options.thread;
            const size = (i < 2 ? 0.7 : 0.51) * (unfolding ? 1 + 0.38 * tip.reach : 0.86);
            const foliageLevel = options.foliage / 100 * active * (1 + 0.85 * tip.focus);
            bundle(ctx, tip.cable, tint, active, i < 2 ? 15 : 7, 20, seed + i * 19, options.weight);
            foliage(ctx, tip.x, tip.y, tip.sprays, tint, size, foliageLevel, seed + i * 23);
            knot(ctx, tip.x, tip.y, tint, size, active, seed + i * 13, tip.focus * active + 0.28 * branch.lit * active);

            if (tip.focus > 0 && tip.reach > 0) {
                const light = tip.focus * ease(tip.reach * 3);
                bundle(ctx, tip.cable, options.accent, light * 1.5, 12, 18, seed, options.weight);
                let tail = tip;

                while (tail.parent) {
                    bundle(ctx, prefix(tail.parent.path, tail.split), options.accent,
                           light * 1.35, 10, 15, seed, options.weight);
                    tail = tail.parent;
                }

                bundle(ctx, branch.stem, options.accent, light * 1.3, 12, 17, seed, options.weight);
                bundle(ctx, prefix(scene.spine, artwork[branch.slot].fork), options.accent,
                       light * 1.4, 12, 16, seed, options.weight);
                ctx.strokeStyle = options.accent;
                ctx.globalAlpha = light * 0.59;
                ctx.lineWidth = 0.85;
                ctx.beginPath();
                ctx.arc(tip.x, tip.y, 10, 0, tau);
                ctx.stroke();
            }
        }

        knot(ctx, branch.x, branch.y, tint, 0.98, power, seed, 0.46 * branch.lit * power);
    }

    knot(ctx, center[0], center[1], selected ? options.accent : options.thread, 0.95, 0.93, 53, selected ? 0.32 : 0);
    ctx.restore();
}
