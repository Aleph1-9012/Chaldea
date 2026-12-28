// SPDX-License-Identifier: 0BSD

function carve(moving = -1) {
    const faces = [];
    const parts = [];

    function partAt(i, j, k) {
        const x = Math.abs(i + .5), y = Math.abs(j + .5), z = Math.abs(k + .5);

        if (moving === 0 && x < 3 && y < 2 && z < 1) return j < 0 ? 0 : 1;
        if (moving === 1 && y < 3 && z < 2 && x < 1) return k < 0 ? 2 : 3;
        if (moving === 2 && z < 3 && x < 2 && y < 1) return i < 0 ? 4 : 5;

        if (x < 3 && y < 2 && z < 1 && (x >= 2 || x >= 1 && y >= 1)) return j < 0 ? 0 : 1;
        if (y < 3 && z < 2 && x < 1 && (y >= 2 || y >= 1 && z >= 1)) return k < 0 ? 2 : 3;
        if (z < 3 && x < 2 && y < 1 && (z >= 2 || z >= 1 && x >= 1)) return i < 0 ? 4 : 5;

        return -1;
    }

    for (let i = -3; i < 3; i++) {
        for (let j = -3; j < 3; j++) {
            for (let k = -3; k < 3; k++) {
                const bar = partAt(i, j, k);

                if (bar >= 0) parts.push({bar, pos: [i, j, k]});
            }
        }
    }

    for (const {bar, pos} of parts) {
        const has = (axis, amount, second = 0, extra = 0) => {
            const other = pos.slice();
            other[axis] += amount;
            other[second] += extra;

            return partAt(...other) === bar;
        };

        for (const axis of [0, 1, 2]) {
            for (const side of [-1, 1]) {
                if (has(axis, side)) continue;

                const a = (axis + 1) % 3, b = (axis + 2) % 3;
                const center = pos.map(i => i * .5 + .25);
                center[axis] += .25 * side;
                const edge = (dim, value) => !has(dim, value) || has(dim, value, axis, side);
                const outline = [edge(b, -1), edge(a, 1), edge(b, 1), edge(a, -1)];
                faces.push({bar, axis, side, a, b, center, outline});
            }
        }
    }

    return faces;
}

const facets = [carve(), carve(0), carve(1), carve(2)];

function joinery(g, angle, axisNumber, extension) {
    const offsets = [0, 0, 0];
    offsets[axisNumber] = extension * 1.4;
    const size = 48.4 - 7.2 * extension;

    const y = angle * Math.PI / 180, e = 31.5 * Math.PI / 180;
    const basis = [
        [Math.sin(y), Math.cos(y) * Math.sin(e), Math.cos(y) * Math.cos(e)],
        [-Math.cos(y), Math.sin(y) * Math.sin(e), Math.sin(y) * Math.cos(e)], [0, -Math.cos(e), Math.sin(e)]
    ];
    const visibleFaces = [];

    const reach = Math.max(...offsets.map(Math.abs));
    const axis = reach < .06 ? -1 : offsets.findIndex(x => Math.abs(x) === reach);

    for (const f of facets[axis + 1]) {
        if (basis[f.axis][2] * f.side <= .001) continue;

        const p = f.center.slice();
        p[f.bar >> 1] += offsets[f.bar >> 1] * [1, -1, 1, -1, -1, 1][f.bar];
        const proj = n => p[0] * basis[0][n] + p[1] * basis[1][n] + p[2] * basis[2][n];
        visibleFaces.push({f, x: proj(0), y: proj(1), depth: proj(2)});
    }

    visibleFaces.sort((a, b) => a.depth - b.depth);
    g.save();
    g.translate(707, 392);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const colors = ['#e8e6e5', '#dedbda', '#f2eff0'];

    for (const {f, x, y} of visibleFaces) {
        const a = basis[f.a], b = basis[f.b];
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(
            ([u, v]) => [size * (x + .25 * (a[0] * u + b[0] * v)), size * (y + .25 * (a[1] * u + b[1] * v))]);
        g.beginPath();
        corners.forEach(p => g.lineTo(...p));
        g.closePath();
        g.fillStyle = colors[f.axis];
        g.strokeStyle = g.fillStyle;
        g.lineWidth = .86;
        g.stroke();
        g.fill();
        g.strokeStyle = '#211e20';
        g.lineWidth = 1.65;
        g.beginPath();
        f.outline.forEach((edge, i) => {
            if (!edge) return;

            g.moveTo(...corners[i]);
            g.lineTo(...corners[(i + 1) % 4]);
        });
        g.stroke();
    }

    g.restore();
}
