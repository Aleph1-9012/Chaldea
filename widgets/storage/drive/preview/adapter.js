// SPDX-License-Identifier: 0BSD
(() => {
  const root = document.getElementById('chaldea-storage-study');
  const capacityCanvas = root.querySelector('.cs-capacity');
  const segments = root.querySelector('.cs-segments');
  const marker = root.querySelector('.cs-marker');
  const detailIcon = root.querySelector('.cs-detail-icon');
  const detailPath = root.querySelector('.cs-path');
  const historyCanvas = root.querySelector('.cs-history');
  const dayInput = root.querySelector('#cs-storage-day');
  const driveSelect = root.querySelector('select');
  let openingView = 'Capacity';
  const legend = root.querySelector('.cs-legend');
  const bandLabels = root.querySelector('.cs-hist-labels');
  const presentPanel = root.querySelector('.cs-present');
  const historyPanel = root.querySelector('.cs-past');
  const viewButtons = root.querySelectorAll('[data-view]');
  const scanButton = root.querySelector('.cs-rescan');
  const scanLabel = root.querySelector('[data-scan-label]');
  const scanLayer = root.querySelector('.cs-scan');
  const scanGrid = scanLayer.querySelector('canvas');
  const usedValue = root.querySelector('[data-used]');
  const delta = root.querySelector('[data-delta]');
  const announcement = root.querySelector('[data-status]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const number = new Intl.NumberFormat('en', {maximumFractionDigits:1});
  const fixedNumber = new Intl.NumberFormat('en', {minimumFractionDigits:1, maximumFractionDigits:1});
  const dateFormat = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', timeZone:'UTC'});
  const start = Date.UTC(2026,9,20);
  const dateLabel = day => dateFormat.format(new Date(start + day * 86400000));
  const sum = values => values.reduce((total, value) => total + value,0);
  const amount = value => number.format(value) + ' GB';

  const samples = {
    home: {
      mount:'/home', capacity:512,
      groups:['Projects','Games','Media','Downloads','Cache','Other'],
      snapshots:[
        [0,  [58.4, 48.2, 69.5, 19.3,  3.2, 17.2]],
        [6,  [60.1, 48.2, 70.1, 21.3, 12.4, 17.4]],
        [8,  [61.9, 74.2, 70.1, 21.4, 14.9, 17.4]],
        [13, [70.5, 74.2, 71.6, 45.6, 21.2, 17.9]],
        [17, [74.2, 74.2, 71.6, 48.3, 26.7, 18.1]],
        [18, [75.9, 74.2, 71.6, 17.4,  6.4, 18.1]],
        [23, [81.2, 74.2, 71.6, 26.8, 15.3, 18.2]],
        [29, [92.6, 74.2, 71.9, 32.8, 28.5, 18.4]]
      ]
    },
    archive: {
      mount:'/mnt/archive', capacity:1000,
      groups:['Backups','Photos','Video','Disk images','Projects','Other'],
      snapshots:[
        [0,  [135, 140, 96, 24, 17.2, 8.3]],
        [6,  [135, 148, 96, 24, 17.2, 8.4]],
        [7,  [208, 148, 96, 24, 17.2, 8.4]],
        [15, [208, 157, 97, 28, 19.4, 8.5]],
        [16, [282, 157, 97, 28, 19.4, 8.5]],
        [24, [282, 160,132, 28, 26.7, 9.3]],
        [25, [355, 160,132, 28, 26.7, 9.3]],
        [29, [355, 162,138, 33, 27.4, 9.5]]
      ]
    }
  };

  function dailySamples(keyframes) {
    let next = 1;
    return Array.from({length:30}, (_, day) => {
      while (keyframes[next][0] < day) next++;
      const [fromDay, from] = keyframes[next - 1];
      const [toDay, to] = keyframes[next];
      const fraction = (day - fromDay) / (toDay - fromDay);
      return from.map((value,index) => Math.round((value + (to[index] - value) * fraction) * 10) / 10);
    });
  }

  let drive = samples.home;
  let records = dailySamples(drive.snapshots);
  let stops = [];
  let view = 'capacity';
  let day = 29;
  let pinned = -1;
  let hovered = -1;
  let keyboardGroup = -1;
  let historyFrame = null;
  let historyMotion = null;
  let reading = null;
  let scanFrame = null;
  let labelTimer = 0;

  function draw(canvas, painter, ...args) {
    const {width, height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = window.ChaldeaPreview.pixelRatio(width, height);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    painter(canvas.getContext('2d'), width, height, pixelWidth / width, pixelHeight / height, ...args);
  }

  function updateCapacitySelection() {
    const latest = records[29];
    const preview = hovered >= 0 ? hovered : keyboardGroup;
    const active = preview >= 0 ? preview : pinned;
    const inspect = active >= 0 ? active : latest.length;
    const available = drive.capacity - sum(latest);
    const detail = capacityDetail(drive.mount, drive.groups, inspect);
    const value = latest[inspect] ?? available;
    const percent = number.format(value / drive.capacity * 100) + '%';

    root.querySelector('[data-detail-prefix]').textContent = detail.prefix;
    root.querySelector('[data-detail-name]').textContent = detail.name;
    detailPath.title = detail.prefix + detail.name;
    root.querySelector('[data-detail-size]').textContent = amount(value);
    root.querySelector('[data-detail-share]').textContent = percent;
    draw(detailIcon, paintDetailIcon, detail, pinned === inspect);

    if (active >= 0) {
      const bounds = capacityMarker(stops, inspect, capacityCanvas.clientWidth);
      marker.style.left = bounds.left + 'px';
      marker.style.width = bounds.span + 'px';
      marker.style.backgroundColor = detail.ink;
    }

    marker.toggleAttribute('data-visible', active >= 0);
    segments.toggleAttribute('data-inspecting', active >= 0);

    for (let index = 0; index < segments.children.length; index++) {
      const segment = segments.children[index];
      segment.toggleAttribute('data-lit', index === active);
      segment.toggleAttribute('data-pinned', index === pinned);
      const button = legend.children[index];
      if (button) {
        button.setAttribute('aria-pressed', String(index === pinned));
        button.toggleAttribute('data-lit', index === active);
      }
    }
  }

  function renderCapacity() {
    const used = sum(records[29]);
    draw(capacityCanvas, paintCapacity, stops);
    if (!scanLayer.hidden) draw(scanGrid, paintCapacity, [0, 1]);
    capacityCanvas.setAttribute('aria-label', amount(used) + ' used and ' + amount(drive.capacity - used) + ' available.');
    updateCapacitySelection();
  }

  function displayHistory(sample) {
    reading = sample;
    usedValue.textContent = fixedNumber.format(sample.used);
    const change = Math.round((sample.used - sum(records[0])) * 10) / 10;
    delta.textContent = (change < 0 ? '−' : '+') + fixedNumber.format(Math.abs(change)) + ' GB';

    for (const [index, value] of sample.values.entries()) {
      bandLabels.children[index].lastElementChild.textContent = fixedNumber.format(value) + ' GB';
    }
  }

  function stopHistory() {
    if (historyFrame !== null) cancelAnimationFrame(historyFrame);

    historyFrame = null;
    historyMotion = null;
  }

  function writeHistoryReading(animate = false) {
    const values = records[day];
    const target = {used: sum(values), total: drive.capacity, values};
    const date = dateLabel(day);
    root.querySelector('[data-date]').textContent = date;
    dayInput.valueAsNumber = day;
    dayInput.setAttribute('aria-valuetext', date + ', ' + amount(target.used) + ' used');

    if (!animate || !reading || reduceMotion.matches || document.hidden) {
      stopHistory();
      displayHistory(target);
      return;
    }

    historyMotion = historyTransition(reading, target);

    if (historyFrame !== null) return;

    let previous = performance.now();

    function advance(now) {
      const destination = historyMotion.target;
      historyMotion = advanceHistory(historyMotion, now - previous);
      previous = now;
      displayHistory(historyMotion?.reading ?? destination);
      historyFrame = historyMotion ? requestAnimationFrame(advance) : null;
    }

    historyFrame = requestAnimationFrame(advance);
  }

  function renderHistory() {
    historyPanel.style.setProperty('--cs-hairline', 1 / devicePixelRatio + 'px');
    draw(historyCanvas, paintHistory, records, drive.groups.length, Math.max(...records.flat()));
  }

  function moveHistoryCursor(fraction) {
    historyPanel.style.setProperty('--cs-position', fraction * 100 + '%');
    const nextDay = Math.min(records.length - 1, Math.floor(fraction * records.length));

    if (day !== nextDay) {
      day = nextDay;
      if (view === 'history') writeHistoryReading(true);
    }
  }

  function centerHistoryDay(index) {
    moveHistoryCursor((index + 0.5) / records.length);
  }

  function resetScan() {
    if (scanFrame !== null) cancelAnimationFrame(scanFrame);
    scanFrame = null;
    scanLayer.hidden = true;
    delete usedValue.parentElement.dataset.target;
    scanLabel.textContent = 'Rescan';
    scanButton.setAttribute('aria-disabled','false');
    announcement.textContent = '';
    clearTimeout(labelTimer);
  }

  function renderView() {
    const history = view === 'history';
    presentPanel.hidden = history;
    historyPanel.hidden = !history;
    scanButton.hidden = history;
    root.querySelector('[data-caption]').textContent = history ? 'Sample history' : 'Sample drive';
    for (const button of viewButtons) button.setAttribute('aria-pressed',String(button.dataset.view === view));
    if (history) {
      hovered = -1;
      keyboardGroup = -1;
      writeHistoryReading();
      renderHistory();
    } else {
      stopHistory();
      if (scanLayer.hidden) usedValue.textContent = number.format(sum(records[29]));
      renderCapacity();
    }
  }

  function togglePin(index, event) {
    pinned = pinned === index ? -1 : index;

    if (event.pointerType === 'touch') {
      hovered = -1;
      keyboardGroup = -1;
    }

    updateCapacitySelection();
  }

  function hoverGroup(index) {
    if (index === hovered) return;

    hovered = index;
    updateCapacitySelection();
  }

  function chooseDrive() {
    drive = samples[driveSelect.value];
    records = dailySamples(drive.snapshots);
    stops = capacityStops(records[29], drive.capacity);
    pinned = -1;
    hovered = -1;
    keyboardGroup = -1;
    resetScan();
    legend.replaceChildren();
    bandLabels.replaceChildren();
    segments.replaceChildren();
    for (let index = 0; index < stops.length - 1; index++) {
      const segment = document.createElement('span');
      segment.style.left = 100 * stops[index] + '%';
      segment.style.right = 100 * (1 - stops[index + 1]) + '%';
      segment.style.setProperty('--ink', index === drive.groups.length ? availableInk : capacityPalette[index]);
      segments.append(segment);
    }
    root.querySelector('[data-mount]').textContent = drive.mount;
    root.querySelector('[data-denominator]').textContent = 'used of ' + amount(drive.capacity);
    for (const [index,group] of drive.groups.entries()) {
      const button = document.createElement('button');
      const swatch = document.createElement('i');
      const label = document.createElement('span');
      const size = document.createElement('span');
      button.type = 'button';
      const detail = capacityDetail(drive.mount, drive.groups, index);
      label.textContent = detail.legend;
      swatch.setAttribute('aria-hidden','true');
      swatch.style.setProperty('--ink', capacityPalette[index]);
      button.title = detail.prefix + group;
      button.setAttribute('aria-label', button.title + ', ' + amount(records[29][index]) + ', '
        + number.format(records[29][index] / drive.capacity * 100) + '% of drive');
      label.className = 'cs-group-name';
      size.className = 'cs-group-size';
      size.textContent = amount(records[29][index]);
      button.append(swatch,label,size);
      button.addEventListener('click', event => togglePin(index, event));
      button.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'touch') hoverGroup(index);
      });
      button.addEventListener('focus', () => {
        if (!button.matches(':focus-visible')) return;

        keyboardGroup = index;
        hovered = -1;
        updateCapacitySelection();
      });
      button.addEventListener('blur', () => {
        if (keyboardGroup !== index) return;

        keyboardGroup = -1;
        updateCapacitySelection();
      });
      legend.append(button);
      const row = document.createElement('div');
      const value = document.createElement('small');
      row.append(document.createTextNode(group),value);
      bandLabels.append(row);
    }
    centerHistoryDay(records.length - 1);
    renderView();
  }

  function fractionAt(element,clientX) {
    const bounds = element.getBoundingClientRect();
    return Math.max(0,Math.min(1,(clientX - bounds.left) / bounds.width));
  }

  function groupAt(event) {
    return capacityIndexAt(stops, fractionAt(capacityCanvas, event.clientX));
  }

  capacityCanvas.addEventListener('pointermove',event => {
    if (event.pointerType !== 'touch') hoverGroup(groupAt(event));
  });
  capacityCanvas.addEventListener('pointerleave', () => hoverGroup(-1));
  legend.addEventListener('pointerleave', () => hoverGroup(-1));
  capacityCanvas.addEventListener('click', event => {
    capacityCanvas.focus({preventScroll:true});
    togglePin(groupAt(event), event);
  });
  root.addEventListener('keydown',event => {
    if (event.key !== 'Escape' || view !== 'capacity') return;
    pinned = -1;
    hovered = -1;
    keyboardGroup = -1;
    updateCapacitySelection();
  });
  for (const button of viewButtons) {
    button.addEventListener('click',() => {
      if (view === button.dataset.view) return;
      view = button.dataset.view;
      resetScan();
      hovered = -1;
      renderView();
    });
  }
  dayInput.addEventListener('input',() => {
    centerHistoryDay(dayInput.valueAsNumber);
  });
  function scrub(event) {
    moveHistoryCursor(fractionAt(dayInput, event.clientX));
  }
  dayInput.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    dayInput.focus({preventScroll:true});
    dayInput.setPointerCapture(event.pointerId);
    scrub(event);
  });
  function scrubCapturedPointer(event) {
    if (event.isPrimary && dayInput.hasPointerCapture(event.pointerId)) scrub(event);
  }
  dayInput.addEventListener('pointermove', scrubCapturedPointer);
  dayInput.addEventListener('pointerup', scrubCapturedPointer);
  function finishScan() {
    resetScan();
    usedValue.textContent = number.format(sum(records[29]));
    scanLabel.textContent = 'Scanned';
    announcement.textContent = 'Sample scan complete. ' + amount(sum(records[29])) + ' used.';
    labelTimer = setTimeout(() => {scanLabel.textContent = 'Rescan';},1600);
  }
  scanButton.addEventListener('click', () => {
    if (!scanLayer.hidden) return;

    resetScan();
    if (reduceMotion.matches || document.hidden) {
      finishScan();
      return;
    }

    const used = sum(records[29]);
    const started = performance.now();
    announcement.textContent = 'Scanning sample drive.';
    scanButton.setAttribute('aria-disabled','true');
    scanLabel.textContent = 'Scanning';
    usedValue.parentElement.dataset.target = fixedNumber.format(used);
    scanLayer.hidden = false;
    draw(scanGrid, paintCapacity, [0, 1]);

    function advance(now) {
      const progress = (now - started) / scanDurationMs;
      if (progress >= 1) {
        finishScan();
        return;
      }

      const sample = scanSample(progress, used, drive.capacity);
      scanLayer.style.setProperty('--cs-front', sample.edge * 100 + '%');
      const reading = fixedNumber.format(sample.used);
      if (usedValue.textContent !== reading) usedValue.textContent = reading;
      scanFrame = requestAnimationFrame(advance);
    }

    advance(started);
  });
  function settleMotion() {
    if (!reduceMotion.matches && !document.hidden) return;

    if (historyFrame !== null) writeHistoryReading();
    if (!scanLayer.hidden) finishScan();
  }

  reduceMotion.addEventListener('change', settleMotion);
  document.addEventListener('visibilitychange', settleMotion);
  driveSelect.addEventListener('change',chooseDrive);
  function resize() {
    if (view === 'history') renderHistory();
    else renderCapacity();
  }

  new ResizeObserver(resize).observe(root.querySelector('.cs-storage'));
  window.ChaldeaPreview.watchPixelRatio(resize);
  chooseDrive();


  window.ChaldeaPreview.connect(settings => {
    root.querySelector('h2').textContent = settings.title;
    root.style.setProperty('--storage-width', settings.widgetWidth + 'px');
    root.querySelector('.cs-storage').style.setProperty('--cs-blue', settings.historyColor);
    document.body.dataset.previewWidth = String(settings.widgetWidth + 10);
    if (openingView !== settings.openingView) {
      openingView = settings.openingView;
      view = openingView.toLowerCase();
      resetScan();
    }
    renderView();
  });
})();
