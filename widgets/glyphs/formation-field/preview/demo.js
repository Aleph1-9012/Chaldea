// SPDX-License-Identifier: 0BSD
(() => {
    const root = document.getElementById('ts-glyph-study');

    if (!root)
        return;

    const screen = root.querySelector('.tr-screen');
    const canvas = root.querySelector('.tr-art');
    const context = canvas.getContext('2d');
    const pass = root.querySelector('#tr-study-pass');
    const status = root.querySelector('.tr-status');
    const unlock = root.querySelector('.tr-unlock');
    const state = { motion: true, duration: 100, red: 100 };
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    let count = 0, phase = 0, motion = null, frame = null;
    let composing = false, compositionEcho = false, previewTimer = null;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    function draw() {
        if (!context)
            return;

        context.setTransform(canvas.width / 252, 0, 0, canvas.height / 252, 0, 0);
        context.clearRect(0, 0, 252, 252);
        context.fillStyle = '#090909';
        context.fillRect(0, 0, 252, 252);
        context.save();
        context.beginPath();
        context.rect(0, 0, 252, 252);
        context.clip();
        context.lineCap = 'butt';
        context.lineJoin = 'miter';

        for (const mark of glyphMarks(phase, state.red)) {
            context.save();
            context.globalAlpha = mark.alpha;
            context.fillStyle = mark.c;
            context.strokeStyle = mark.c;

            if (mark.type === 'rect') {
                context.fillRect(mark.x, mark.y, mark.w, mark.h);
            } else if (mark.type === 'path') {
                context.beginPath();
                mark.points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
                context.lineWidth = mark.w;
                context.stroke();
            } else if (mark.type === 'text') {
                context.beginPath();
                context.rect(...mark.clip);
                context.clip();
                context.font = `500 ${mark.size}px "${mark.family}",sans-serif`;
                context.textAlign = 'center';
                context.textBaseline = 'alphabetic';
                context.fillText(mark.value, mark.x, mark.y);
            }

            context.restore();
        }

        context.restore();
        context.globalAlpha = 1;
    }

    function sample(now) {
        if (!motion)
            return 1;

        const t = clamp((now - motion.started) / motion.duration);
        phase = t === 1 ? motion.to : lerp(motion.from, motion.to, 1 - Math.pow(1 - t, 3));

        return t;
    }

    function tick(now) {
        frame = null;

        if (!root.isConnected) {
            motion = null;

            return;
        }

        const done = sample(now) === 1;
        draw();

        if (done)
            motion = null;
        else
            frame = requestAnimationFrame(tick);
    }

    function animate() {
        sample(performance.now());

        if (frame !== null)
            cancelAnimationFrame(frame);

        frame = null;
        motion = null;

        if (!state.motion || preference.matches || Math.abs(phase - count) < .00001) {
            phase = count;
            draw();

            return;
        }

        motion = { from: phase, to: count, started: performance.now(), duration: Math.min(700, state.duration * Math.max(1, Math.sqrt(Math.abs(count - phase)))) };
        frame = requestAnimationFrame(tick);
    }

    function restStatus() {
        status.textContent = count ? 'READY TO UNLOCK' : 'TYPE TO ACTIVATE';
    }

    function endPreview() {
        if (previewTimer !== null)
            clearTimeout(previewTimer);

        previewTimer = null;
        delete screen.dataset.unlock;
    }

    function consumeInput() {
        const length = Math.min(pass.value.length, 64);
        const start = Math.min(pass.selectionStart ?? length, length), end = Math.min(pass.selectionEnd ?? start, length);
        // Replace entered characters immediately. No storage, password-derived seed or network.
        pass.value = 'x'.repeat(length);
        pass.setSelectionRange(start, end);
        const changed = length !== count;
        count = length;
        endPreview();

        if (changed)
            animate();

        restStatus();
    }

    pass.addEventListener('compositionstart', () => {
        composing = true;
        compositionEcho = false;
    });

    pass.addEventListener('compositionend', () => {
        composing = false;
        consumeInput();
        compositionEcho = true;
    });

    pass.addEventListener('input', event => {
        if (composing || event.isComposing)
            return;

        if (compositionEcho) {
            compositionEcho = false;

            if (event.inputType === 'insertCompositionText' || event.inputType === 'insertFromComposition')
                return;
        }

        consumeInput();
    });

    pass.addEventListener('keydown', event => {
        if (event.key === 'Enter' && !event.isComposing && !composing) {
            event.preventDefault();
            unlock.click();
        }
    });

    unlock.addEventListener('click', () => {
        if (!count) {
            status.textContent = 'ENTER DUMMY TEXT FIRST';
            pass.focus();

            return;
        }

        endPreview();
        screen.dataset.unlock = 'true';
        status.textContent = 'PREVIEW ONLY';
        previewTimer = setTimeout(() => {
            delete screen.dataset.unlock;
            previewTimer = null;
            restStatus();
        }, 1100);
    });

    function render() {
        screen.dataset.motion = state.motion && !preference.matches ? 'on' : 'off';
        animate();
    }

    preference.addEventListener('change', render);
    window.ChaldeaPreview.watchCanvas(canvas, draw, 3);
    render();
    document.fonts.ready.then(draw);
    // First render does not depend on the optional design-control helper.
    window.ChaldeaPreview.connect(settings => {
        state.duration = settings.s0Duration;
        state.red = settings.s1Red;
        state.motion = settings.s2Motion;
        render();
    });
})();
