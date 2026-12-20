// SPDX-License-Identifier: 0BSD
const tau = 2 * Math.PI;
const clamp = (number, low, high) => Math.max(low, Math.min(number, high));
const mix = (a, b, amount) => a + (b - a) * amount;
const smooth = (x) => x * x * (3 - 2 * x);

function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;

    return seed / 4294967296;
  };
}

function resizeDust(canvas, seed) {
  const { width, height } = canvas.getBoundingClientRect();

  if (!width || !height) return;

  const density = window.ChaldeaPreview.pixelRatio(width, height);
  const pixelWidth = Math.max(1092, Math.round(width * density));
  const pixelHeight = Math.max(1134, Math.round(height * density));

  if (canvas.width === pixelWidth && canvas.height === pixelHeight) return;

  const random = randomSource(seed);
  const ctx = canvas.getContext('2d');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  ctx.setTransform(pixelWidth / 728, 0, 0, pixelHeight / 756, 0, 0);
  ctx.fillStyle = '#010103';
  ctx.fillRect(0, 0, 728, 756);

  for (let group = 0; group < 3; group++) {
    const total = [26300, 10800, 6800][group];

    for (let index = 0; index < total; index++) {
      let x = random() * 728;
      let y = random() * 756;

      if (group) {
        const radius = Math.pow(random(), 0.7);
        const angle = random() * tau;
        x = (group === 1 ? 376 : 571) + Math.cos(angle) * radius * (group === 1 ? 350 : 289);
        y = (group === 1 ? 649 : 89) + Math.sin(angle) * radius * (group === 1 ? 163 : 276) - x * 0.073;
      }

      const size = 0.44 + random() ** 2 * 1.93;
      ctx.fillStyle = 'rgba(188,184,219,' + (0.038 + random() ** 2 * 0.26) + ')';
      ctx.fillRect(x, y, size, size);
    }
  }
}

function connectGraph({ field, canvas, dust, dustSeed, design, resize, drawSoon }) {
  field.addEventListener('contextmenu', (event) => {
    if (event.target.closest('input')) return;

    event.preventDefault();
    field.classList.toggle('shows-controls');
  });
  field.addEventListener('keydown', (event) => {
    if (event.key !== ' ' || event.target !== field) return;

    event.preventDefault();
    field.classList.toggle('shows-controls');
  });

  function resizeGraph() {
    resize();
    resizeDust(dust, dustSeed);
  }

  resizeGraph();
  new ResizeObserver(resizeGraph).observe(field);
  window.ChaldeaPreview.watchPixelRatio(resizeGraph);

  window.ChaldeaPreview.connect((settings) => {
    Object.assign(design, settings);
    // Opacity stops at one. Increase luminance for the last part of the range.
    dust.style.opacity = String(Math.min(1, design.grain / 100));
    dust.style.filter = design.grain > 100 ? 'brightness(' + design.grain + '%)' : 'none';
    canvas.style.filter = design.strength === 100 ? 'none' : 'brightness(' + design.strength + '%)';
    drawSoon();
  });
}
