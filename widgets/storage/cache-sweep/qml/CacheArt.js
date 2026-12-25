// SPDX-License-Identifier: 0BSD
.pragma library

const oldest = 90;
const dayExtent = 90;
const groups = [
    { name: 'Builds', color: '#ffa879', pale: '#ffdd9d' },
    { name: 'Browser', color: '#b098ff', pale: '#e3c8ff' },
    { name: 'Thumbnails', color: '#69b9fc', pale: '#90f1ff' }
];

const gray = [
    '#181c24', '#222732', '#2c3140', '#363d4c', '#464e60', '#566074',
    '#646f84', '#778296', '#8b94a9', '#a1a9bc', '#b3b9ca'
];

const palettes = [
    ['#2d181e', '#4a2323', '#793827', '#a95130', '#ce6033', '#e77c46',
     '#ff995e', '#ffac73', '#ffc589', '#ffdc9d', '#fff0c5'],
    ['#191431', '#29204d', '#3c2d72', '#513888', '#6b50b2', '#8364cf',
     '#9679ed', '#ad96ff', '#c8afff', '#ddc9ff', '#f1e6ff'],
    ['#0e192e', '#102948', '#183765', '#1d5089', '#2169b1', '#2d84cf',
     '#4ea8f0', '#68bfff', '#79dbff', '#90efff', '#ccfaff']
];

const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function clamp(value, low = 0, high = 1) {
    return Math.max(low, Math.min(high, value));
}

function category(index) {
    return groups[index];
}

function smooth(value) {
    const unit = clamp(value);
    return unit * unit * (3 - 2 * unit);
}

function mix(from, to, fraction) {
    return from + (to - from) * fraction;
}

function noise(index) {
    const value = Math.sin(index * 74.7 + .2) * 51853.33;
    return value - Math.floor(value);
}

// Reserve the left half of the first age bucket for data older than 90 days.
function position(days) {
    return (oldest + .5 - days) / dayExtent;
}

function dayAt(position) {
    return clamp(oldest + .5 - position * dayExtent, 1, oldest);
}

function cumulative(groups) {
    return groups.map(group => {
        const bytes = new Array(oldest + 1);
        const files = new Array(oldest + 1);
        let totalBytes = 0;
        let totalFiles = 0;

        for (let day = oldest; day >= 1; day--) {
            totalBytes += group.bytes[day];
            totalFiles += group.files[day];
            bytes[day] = totalBytes;
            files[day] = totalFiles;
        }

        return { bytes, files };
    });
}

function selection(totals, position, visibility) {
    const age = dayAt(position);
    const first = Math.floor(age);
    const next = Math.ceil(age);
    const fraction = age - first;
    const amounts = [];
    let bytes = 0;
    let files = 0;

    for (const [index, group] of totals.entries()) {
        const amount = mix(group.bytes[first], group.bytes[next], fraction) * visibility[index];
        bytes += amount;
        files += Math.round(mix(group.files[first], group.files[next], fraction) * visibility[index]);
        amounts.push(amount);
    }

    return { amounts, bytes, files };
}

function density(group) {
    const hasBytes = group.bytes.slice(1).some(value => value > 0);
    const weights = hasBytes ? group.bytes : group.files;
    const values = new Array(oldest + 1).fill(0);

    for (let day = 1; day <= oldest; day++) {
        if (!weights[day]) continue;

        for (let neighbor = Math.max(1, day - 10); neighbor <= Math.min(oldest, day + 10); neighbor++) {
            const radius = (day - neighbor) / 3.1;
            values[neighbor] += weights[day] * Math.exp(-radius * radius);
        }
    }

    return { values, peak: Math.max(...values) };
}

function build(width, height, pitch, dither, depth, source) {
    const profiles = source.map(density);
    const maximum = Math.max(1, ...profiles.map(profile => profile.peak));
    const columns = [];
    const marks = [];
    const count = Math.ceil(width / pitch);

    for (let index = 0; index < count; index++) {
        const x = (index + .5) * pitch;
        const t = Math.min(1, x / width);
        const day = dayAt(t);
        const lower = Math.floor(day);
        const upper = Math.ceil(day);
        const thickness = profiles.map((profile, layer) => {
            if (!profile.peak) return 0;

            const weight = mix(profile.values[lower], profile.values[upper], day - lower) / profile.peak;
            const strength = .58 + .42 * Math.sqrt(profile.peak / maximum);
            const ripple = .94 + .036 * Math.sin(36 * t + layer) + .024 * Math.cos(94 * t + layer);
            return height * (.015 + .28 * Math.sqrt(weight) * strength * ripple) * depth / 100;
        });
        const low = height - thickness[2];
        const mid = low - thickness[1];
        const tops = [mid - thickness[0], mid, low];
        const rows = tops.map(y => Math.round((height - y) / pitch));
        rows.push(0);

        const column = { index, x, t, tops, rows, fall: [0, 0, 0], selection: 0, light: 0, wave: 0 };
        columns.push(column);

        for (let layer = 0; layer < thickness.length; layer++) {
            buildBand(marks, width, height, pitch, dither, column, layer, thickness[layer]);
        }
    }

    return { width, height, pitch, columns, marks };
}

function buildBand(marks, width, height, pitch, dither, column, layer, span) {
    if (!span) return;

    const { index, t, tops, rows } = column;
    const top = tops[layer];
    const angle = 10 * t + 1.8 * layer;
    const near = .31 + .082 * Math.sin(angle) + .036 * Math.cos(27 * t + layer);
    const far = .65 + .113 * Math.sin(angle + .74) + .032 * Math.cos(19 * t + layer);
    const first = rows[layer] - 1;
    const bottom = rows[layer + 1] + Number(rows[layer + 1] > 0 && rows[layer] - rows[layer + 1] > 1);

    for (let row = first; row >= bottom; row--) {
        const seed = noise(index * 437 + row * 123 + layer);
        const grain = noise(row * 977 + index * 111 + layer + 17);
        const y = height - (row + .5) * pitch;
        const v = (y - top) / span;
        const beam = (at, spread) => Math.exp(-(((v - at) * span / spread) ** 2));
        const crest = Math.exp(-Math.max(0, (y - top) / pitch - .54) * .66);
        const gleam = .5 + .5 * Math.cos(angle * 1.94 - 9 * v);
        const inner = .62 * beam(near, 3.5) + .57 * beam(far, 3.2) + .35 * beam(far + .19, 1.7);
        const field = .13 + .14 * (1 - v) + .072 * (seed - .5) + .055 * gleam;
        const tone = mix(field + inner * smooth(span / 34) * (.76 + .24 * gleam), .82 + .12 * gleam + .06 * seed, crest);
        const threshold = (bayer[(row % 4) * 4 + index % 4] + .5) / 16;
        const level = clamp(Math.floor(tone * 10 + .65 * threshold + .35 * seed) / 10);
        const opacity = row === first ? 1 : mix(1 - dither / 100, 1, smooth((.19 + .91 * tone - threshold) / .26));
        const curl = Math.sin(19 * t + 1.24 * layer + 3 * v);
        const delay = .035 * layer + .04 * v + .085 * seed + .023 * (1 + curl);
        const rise = Math.min(y * .87, height * (.22 + .056 * layer) + .72 * (y - top)) + 18 * (grain - .5);
        const drift = Math.min(width * .25, 88, column.x * .82) * (.75 + .32 * grain) + 17 * curl - 14;
        const bend = 8 * curl + 10 * (grain - .5);
        const release = .16 * v + .18 * grain + .065 * (1 + curl);

        marks.push({ column, layer, y, level, opacity, delay, rise, drift, bend, release });
    }
}

function offset(column, layer, hiding, pitch) {
    let drop = 0;

    for (let lower = 2; lower > layer; lower--) {
        const delay = .26 + .04 * Math.sin(9 * column.t + lower);
        const fraction = smooth((hiding[lower] - delay) / (1 - delay));
        drop += pitch * (column.rows[lower] - column.rows[lower + 1]) * fraction;
    }

    return drop;
}

function hit(art, x, y, hiding, included) {
    if (!art || x < 0 || x >= art.width || y < 0 || y >= art.height) return -1;

    const column = art.columns[Math.floor(x / art.pitch)];

    for (let layer = 0; layer < groups.length; layer++) {
        if (!included[layer] || hiding[layer] > .5) continue;

        const row = Math.ceil((art.height - y + offset(column, layer, hiding, art.pitch)) / art.pitch) - 1;
        if (row >= column.rows[layer + 1] && row < column.rows[layer]) return layer;
    }

    return -1;
}

function stamp(ctx, x, y, palette, grade, alpha, size) {
    if (alpha < .008) return;

    const tone = clamp(grade);
    ctx.fillStyle = palette[Math.round(tone * 10)];
    ctx.globalAlpha = clamp(alpha * (.76 + .24 * tone));
    ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

function paint(ctx, art, width, height, state) {
    ctx.reset();
    ctx.fillStyle = '#080a0e';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#10141a';

    const pitch = art?.pitch ?? state.pixelSize;

    for (let x = pitch / 2; x < width; x += 2 * pitch) {
        for (let y = height - pitch / 2; y >= 0; y -= 2 * pitch) ctx.fillRect(x, y, 1, 1);
    }

    if (!art) return;

    const cutoff = state.cut * width;
    const travel = .60 * clamp(cutoff / (28 * pitch));
    const clock = state.phase + .18 * (state.phase - smooth(state.phase));
    const glow = clamp(state.glow * width, 4.5, width - 4.5);
    const radius = clamp(width * .043, 13, 20);

    for (const column of art.columns) {
        const gap = cutoff - column.x;
        const inside = column.x <= cutoff || state.cut >= position(1);
        const start = travel * clamp(column.x / Math.max(pitch, cutoff));
        column.selection = state.cut >= position(1) ? 1 : mix(smooth(.5 + gap / pitch), Number(inside), smooth(state.phase / .10));
        column.wave = inside ? clamp((clock - start) / (1 - travel)) : 0;
        column.light = state.glow < 0 ? 0 : Math.exp(-(((column.x - glow) / radius) ** 2)) * .62;

        for (let layer = 0; layer < groups.length; layer++) {
            column.fall[layer] = offset(column, layer, state.hiding, pitch);
        }
    }

    for (const mark of art.marks) paintMark(ctx, mark, pitch, state);

    if (state.phase < .22) {
        const x = clamp(Math.floor(cutoff) + .5, 4.5, width - 4.5);
        ctx.fillStyle = state.cutoffColor;
        ctx.globalAlpha = 1 - smooth(state.phase / .22);
        ctx.fillRect(x - .5, 7, 1, height - 7);
        ctx.fillRect(x - 4, height - 3, 8, 3);
        ctx.beginPath();
        ctx.moveTo(x - 4.5, 0);
        ctx.lineTo(x + 4.5, 0);
        ctx.lineTo(x + 4.5, 7);
        ctx.lineTo(x, 12);
        ctx.lineTo(x - 4.5, 7);
        ctx.closePath();
        ctx.fill();

        if (state.showDots) {
            const column = art.columns[Math.min(art.columns.length - 1, Math.floor(x / pitch))];

            for (let layer = 0; layer < groups.length; layer++) {
                if (state.hiding[layer] > .5 || column.rows[layer] === column.rows[layer + 1]) continue;

                const y = column.tops[layer] + column.fall[layer];
                dot(ctx, x, y, 4.2, '#080a0e');
                dot(ctx, x, y, 2.4, groups[layer].pale);
            }
        }
    }

    ctx.globalAlpha = 1;
}

function dot(ctx, x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
}

function paintMark(ctx, mark, pitch, state) {
    const { column, layer, level } = mark;
    const disappearing = state.hiding[layer];

    if (disappearing >= 1) return;

    const scatter = smooth((disappearing - mark.release) / .50);
    const progress = column.wave;
    const energy = column.selection;
    const dim = state.attention !== layer && state.attention >= 0 ? .26 : 1;
    let x = column.x + mark.bend * .58 * scatter;
    let y = mark.y + column.fall[layer] - (5 + 7 * mark.release + 6 * level) * scatter;
    let alpha = mark.opacity * dim * (1 - scatter);
    let size = pitch * (1 - .48 * scatter);
    let light = level + .17 * scatter + .18 * column.light;

    if (progress > mark.delay) {
        const p = (progress - mark.delay) / (1 - mark.delay);
        const lift = smooth(p);
        const curl = 4 * lift * (1 - lift);
        const loose = smooth(p / .28);
        const vanish = smooth((p - .44) / .56);

        if (state.swept && state.actionLight > 0) {
            stamp(ctx, x, y, palettes[layer], level, alpha * lift * .30 * state.actionLight, size);
        }

        if (progress >= 1) return;

        x += mark.bend * curl - mark.drift * p * lift;
        y -= mark.rise * lift + mark.bend * curl;
        alpha *= (1 - vanish) * (1 - .34 * loose * (1 - level));
        size *= 1 - .28 * loose - .21 * vanish;
        light += .20 * loose + .11 * curl;
    }

    const highlight = Number(state.attention === layer) * .75;
    const preview = state.swept ? 0 : state.actionLight * energy;
    stamp(ctx, x, y, gray, level, alpha * (.43 + .15 * state.phase) * (1 - energy) * (1 - highlight), size);
    stamp(ctx, x, y, palettes[layer], light + .21 * preview, alpha * Math.max(energy, highlight, column.light), size);
}
