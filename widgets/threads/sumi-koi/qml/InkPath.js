// SPDX-License-Identifier: 0BSD
// Qt Quick Canvas has one current path. Keep the reusable contours as SVG
// and record moving joints as commands until the engine strokes or fills.
function Path(source) {
    this.svg = source instanceof Path ? source.svg : source;
    this.ops = source instanceof Path ? source.ops.slice() : [];
}

Path.prototype.moveTo = function(x, y) { this.ops.push(["moveTo", x, y]); };
Path.prototype.lineTo = function(x, y) { this.ops.push(["lineTo", x, y]); };
Path.prototype.closePath = function() { this.ops.push(["closePath"]); };
Path.prototype.quadraticCurveTo = function(x, y, u, v) { this.ops.push(["quadraticCurveTo", x, y, u, v]); };
Path.prototype.bezierCurveTo = function(x, y, u, v, a, b) { this.ops.push(["bezierCurveTo", x, y, u, v, a, b]); };
Path.prototype.arc = function(x, y, r, start, end) { this.ops.push(["arc", x, y, r, start, end, false]); };

Path.prototype.ellipse = function(x, y, rx, ry, angle, start, end) {
    if (end - start >= Math.PI * 2 && !angle) {
        this.ops.push(["ellipse", x - rx, y - ry, 2 * rx, 2 * ry]);
        return;
    }

    // The short loose fibres around the yarn are tilted elliptical arcs.
    for (let i = 0; i <= 16; i++) {
        const t = start + (end - start) * i / 16;
        const dx = rx * Math.cos(t);
        const dy = ry * Math.sin(t);
        this.ops.push([i ? "lineTo" : "moveTo",
            x + dx * Math.cos(angle) - dy * Math.sin(angle),
            y + dx * Math.sin(angle) + dy * Math.cos(angle)]);
    }
};

Path.prototype.trace = function(ctx) {
    ctx.beginPath();
    if (this.svg) ctx.path = this.svg;

    for (const op of this.ops) ctx[op[0]].apply(ctx, op.slice(1));
};
