/* Lab1 · interactive distribution models. CC BY-SA 4.0. */
(function () {
  'use strict';
  const S = window.LabStats;
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = value; };
  const model = document.body.dataset.model;
  const discrete = model === 'poisson';
  const gaussian = model === 'gaussiana';
  const exponential = model === 'esponenziale';
  const variable = discrete ? 'k' : gaussian ? 'x' : 'τ';
  const unit = discrete ? '' : gaussian ? ' m/s' : ' s';
  const inverseUnit = gaussian ? 's/m' : 's⁻¹';
  const MAX_SAMPLES = 100000;
  let parameter = Number($('parameter').value), values = [], timer = null;
  let sigma = gaussian ? Number($('sigma').value) : null;
  let distribution = [], sample = S.moments([]), selectedGap = 0;
  const eventFromInputs = () => ({type: $('eventType').value, a: Number($('eventA').value), b: Number($('eventB').value)});
  let event = eventFromInputs();
  const expectedMean = () => exponential ? 1 / parameter : parameter;
  const expectedVariance = () => discrete ? parameter : gaussian ? sigma ** 2 : 1 / parameter ** 2;
  const continuousEvent = (type, a, b) => gaussian ? S.normalEvent(parameter, sigma, type, a, b) : S.expEvent(parameter, type, a, b);
  const theoryEvent = () => discrete ? S.poissonEvent(parameter, event.type, event.a, event.b) : continuousEvent(event.type, event.a, event.b);
  const drawSample = () => discrete ? S.poissonSample(parameter) : gaussian ? S.normalSample(parameter, sigma) : S.expSample(parameter);
  const defaultBinWidth = () => gaussian ? sigma / 4 : 1 / parameter / 5;
  function matches(x) {
    if (event.type === 'exact') return x === event.a;
    if (event.type === 'le') return x <= event.a;
    if (event.type === 'ge') return x >= event.a;
    return x >= Math.min(event.a, event.b) && x <= Math.max(event.a, event.b);
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null; $('auto').setAttribute('aria-pressed', 'false'); text('auto', '▶ Automatico');
  }
  function reset() {stop(); values = []; selectedGap = 0; render();}
  function add(n) {
    const count = Math.min(n, MAX_SAMPLES - values.length);
    for (let i = 0; i < count; i++) values.push(drawSample());
    if (values.length >= MAX_SAMPLES) stop();
    render();
  }
  function setParameter(id, value) {
    const field = $(id), previous = id === 'sigma' ? sigma : parameter;
    if (!Number.isFinite(value)) {field.value = previous; return;}
    const clamped = S.clamp(value, Number(field.min), Number(field.max));
    const step = Number(field.step);
    const next = Number((Math.round(clamped / step) * step).toFixed(4));
    field.value = $(id + 'Range').value = next;
    if (next !== previous) {
      if (id === 'sigma') sigma = next;
      else parameter = next;
      if (exponential || id === 'sigma') $('binWidth').value = Number(defaultBinWidth().toPrecision(5));
      reset();
    } else render();
  }
  function readEvent() {
    for (const id of ['eventA', 'eventB']) {
      if ($(id).value === '' || !Number.isFinite(Number($(id).value))) {$(id).value = id === 'eventA' ? event.a : event.b;}
      let v = S.clamp(Number($(id).value), Number($(id).min), Number($(id).max));
      if (discrete) v = Math.round(v);
      $(id).value = v;
    }
    event = eventFromInputs();
    renderChart(); renderEvent();
  }
  function selectRange(a, b) {
    $('eventType').value = discrete ? 'exact' : 'between';
    $('eventA').value = Number(a.toPrecision(12));
    if (!discrete) $('eventB').value = Number(b.toPrecision(12));
    readEvent();
    if (!$('readout')) return;
    const hit = values.filter(matches).length;
    text('readout', discrete ? `k = ${a}: probabilità ${S.prob(theoryEvent())}; conteggi ${hit} su ${values.length}.` : `Intervallo da ${S.num(a)} a ${S.num(b)}${unit}: probabilità ${S.prob(theoryEvent())}; conteggi ${hit} su ${values.length}.`);
  }
  function interactiveRect(parent, attrs, label, action) {
    const el = S.svgEl(parent, 'rect', {...attrs, tabindex: 0, role: 'button', 'aria-label': label, style: 'cursor:pointer'});
    S.svgEl(el, 'title', {}, label);
    el.addEventListener('click', action);
    el.addEventListener('keydown', e => {if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); action();}});
    return el;
  }
  function drawPoisson() {
    const svg = $('plot'), maxObserved = values.reduce((a, b) => Math.max(a, b), 0);
    const kmax = Math.max(5, Math.ceil(parameter + 5 * Math.sqrt(parameter + 1) + 5), maxObserved);
    const counts = Array(kmax + 1).fill(0); for (const k of values) counts[k]++;
    distribution = counts.map((count, k) => ({k, p: S.poissonP(parameter, k), count, frequency: values.length ? count / values.length : null}));
    const ymax = Math.min(1, S.niceMax(Math.max(...distribution.map(d => Math.max(d.p, d.frequency || 0))) * 1.15));
    const f = S.axes(svg, {xmax: kmax, ymax, xLabel: 'Numero di eventi · k', yLabel: 'Probabilità / frequenza relativa', rightScale: values.length, percent: true, discrete: true});
    const width = (f.right - f.left) / (kmax + 1);
    for (const d of distribution) {
      const x = f.x(d.k), y = f.y(d.p);
      S.svgEl(svg, 'rect', {x: x - width * .43, y, width: width * .86, height: f.bottom - y, fill: '#2563c5', opacity: matches(d.k) ? .85 : .25});
      if (values.length) S.svgEl(svg, 'rect', {x: x - width * .13, y: f.y(d.frequency), width: Math.max(1, width * .26), height: f.bottom - f.y(d.frequency), fill: '#e7a34e'});
      interactiveRect(svg, {x: x - width * .49, y: f.top, width: width * .98, height: f.bottom - f.top, fill: 'transparent'}, `k ${d.k}; probabilità ${S.prob(d.p)}; conteggi ${d.count}. Seleziona.`, () => selectRange(d.k));
    }
    S.means(svg, f, parameter, sample.mean, $('showMean').checked, $('showSampleMean').checked);
    const tail = S.poissonSF(parameter, kmax + 1);
    text('tailNote', `Sono mostrati i conteggi da 0 a ${kmax}; P(k > ${kmax}) = ${S.prob(tail)}. Le probabilità non sono rinormalizzate. Tutti i dati simulati sono inclusi.`);
  }
  function drawContinuous() {
    const svg = $('plot');
    const radius = gaussian ? values.reduce((r, x) => Math.max(r, Math.abs(x - parameter)), 4 * sigma) : 0;
    const span = gaussian ? 2 * radius : values.reduce((max, x) => Math.max(max, x), 6 / parameter);
    const binWidth = $('binWidth');
    let requested = Number(binWidth.value);
    if (!(requested >= Number(binWidth.min) && requested <= Number(binWidth.max))) {
      requested = defaultBinWidth();
      binWidth.value = requested;
    }
    const width = Math.max(requested, span / 160);
    const halfBins = gaussian ? Math.min(80, Math.ceil(radius / width)) : 0;
    const xmin = gaussian ? parameter - halfBins * width : 0;
    const h = S.histogram(values, width, gaussian ? parameter + halfBins * width : span, xmin);
    distribution = h.counts.map((count, j) => {
      const a = xmin + j * width, b = xmin + (j + 1) * width;
      return {a, b, p: continuousEvent('between', a, b), count, density: values.length ? count / (values.length * width) : null};
    });
    const density = gaussian ? x => S.normalDensity((x - parameter) / sigma) / sigma : x => parameter * Math.exp(-parameter * x);
    const peak = density(gaussian ? parameter : 0);
    const ymax = S.niceMax(Math.max(peak, ...distribution.map(d => d.density || 0)) * 1.15);
    const f = S.axes(svg, {xmin, xmax: h.xmax, ymax, xLabel: gaussian ? 'Componente della velocità · x (m/s)' : 'Tempo fra eventi · τ (s)', yLabel: `Densità (${inverseUnit})`, rightScale: values.length * width});
    let lo = xmin, hi = h.xmax;
    if (event.type === 'le') hi = Math.min(hi, event.a);
    else if (event.type === 'ge') lo = Math.max(lo, event.a);
    else {lo = Math.max(lo, Math.min(event.a, event.b)); hi = Math.min(hi, Math.max(event.a, event.b));}
    const curve = (start, end, steps) => {
      // Include the peak even when a wide bin makes the plotted range large.
      const points = Array.from({length: steps + 1}, (_, i) => start + (end - start) * i / steps);
      if (gaussian) {
        for (let i = -40; i <= 40; i++) {
          const x = parameter + i * sigma / 10;
          if (start < x && x < end) points.push(x);
        }
        points.sort((a, b) => a - b);
      }
      return points.map(x => `${f.x(x)},${f.y(density(x))}`).join('L');
    };
    if (hi > lo) {
      const path = `M${f.x(lo)},${f.bottom}L${curve(lo, hi, 120)}L${f.x(hi)},${f.bottom}Z`;
      S.svgEl(svg, 'path', {d: path, fill: '#2563c5', opacity: .14});
    }
    for (const d of distribution) {
      const x = f.x(d.a), w = f.x(d.b) - x;
      if (values.length) S.svgEl(svg, 'rect', {x: x + .5, y: f.y(d.density), width: Math.max(.5, w - 1), height: f.bottom - f.y(d.density), fill: '#e7a34e', opacity: .85});
      interactiveRect(svg, {x, y: f.top, width: w, height: f.bottom - f.top, fill: 'transparent'}, `Da ${S.num(d.a)} a ${S.num(d.b)}${unit}; conteggi ${d.count}; probabilità ${S.prob(d.p)}. Seleziona.`, () => selectRange(d.a, d.b));
    }
    const path = 'M' + curve(xmin, h.xmax, 240);
    S.svgEl(svg, 'path', {d: path, stroke: '#2563c5', 'stroke-width': 2.5, fill: 'none', 'pointer-events': 'none'});
    S.means(svg, f, expectedMean(), sample.mean, $('showMean').checked, $('showSampleMean').checked, gaussian ? 'x̄' : 'τ̄', gaussian ? 'μ' : 'E[τ]');
    text('binNote', width > requested * (1 + 1e-10) ? `h effettivo = ${S.num(width)}${unit} (massimo 160 intervalli).` : `h = ${S.num(width)}${unit}`);
    const tail = continuousEvent('ge', h.xmax) + (gaussian ? continuousEvent('le', xmin) : 0);
    text('tailNote', `Probabilità teorica fuori dal grafico: ${S.prob(tail)}. Tutti i dati simulati sono inclusi nell’istogramma, la cui area totale è ${values.length ? '1' : 'non ancora definita'}.`);
  }
  function renderChart() {if (discrete) drawPoisson(); else drawContinuous(); renderTable();}
  function renderEvent() {
    $('eventBLabel').hidden = event.type !== 'between';
    let label;
    if (event.type === 'exact') label = `${variable} = ${S.num(event.a)}`;
    else if (event.type === 'le') label = `${variable} ≤ ${S.num(event.a)}${unit}`;
    else if (event.type === 'ge') label = `${variable} ≥ ${S.num(event.a)}${unit}`;
    else label = `${S.num(Math.min(event.a, event.b))}${unit} ≤ ${variable} ≤ ${S.num(Math.max(event.a, event.b))}${unit}`;
    text('eventLabel', label);
    text('eventTheory', S.pct(theoryEvent()));
    const hits = values.filter(matches).length;
    text('eventObserved', S.pct(values.length ? hits / values.length : null));
    text('eventDetail', values.length ? `${hits.toLocaleString('it-IT')} casi su ${values.length.toLocaleString('it-IT')}. Una frequenza nulla non implica una probabilità nulla.` : 'Simula dei dati per confrontare previsione e frequenza.');
  }
  function renderStats() {
    const units = unit, varianceUnits = gaussian ? ' (m/s)²' : unit ? unit + '²' : '';
    text('statM', values.length.toLocaleString('it-IT')); text('obsM', discrete ? 'conteggi raccolti' : gaussian ? 'molecole simulate' : 'intervalli completi');
    text('statMean', S.fmt(expectedMean()) + units); text('obsMean', 'Stima: ' + S.fmt(sample.mean) + (sample.mean === null ? '' : units));
    text('statVariance', S.fmt(expectedVariance()) + varianceUnits); text('obsVariance', 'Stima: ' + S.fmt(sample.variance) + (sample.variance === null ? '' : varianceUnits));
    text('statSd', S.fmt(Math.sqrt(expectedVariance())) + units); text('obsSd', 'Stima: ' + S.fmt(sample.sd) + (sample.sd === null ? '' : units));
    text('statSe', values.length ? S.fmt(Math.sqrt(expectedVariance() / values.length)) + units : '—'); text('obsSe', 'Stima: ' + S.fmt(sample.se) + (sample.se === null ? '' : units));
  }
  function renderLatest() {
    const latest = values.length ? values[values.length - 1] : null;
    text('lastValue', discrete ? (latest === null ? '—' : latest) : S.fmt(latest));
    if ($('dots')) {$('dots').replaceChildren(); $('dots').hidden = !discrete;}
    if (discrete && latest !== null) {
      for (let i = 0; i < Math.min(80, latest); i++) {const dot = document.createElement('span'); dot.className = 'count-dot'; $('dots').appendChild(dot);}
      if (latest > 80) {const extra = document.createElement('span'); extra.textContent = `+${latest - 80}`; $('dots').appendChild(extra);}
    }
    $('recent').replaceChildren();
    for (const x of values.slice(-12)) {const chip = document.createElement('span'); chip.textContent = discrete ? x : S.fmt(x) + unit; $('recent').appendChild(chip);}
    text('recentNote', values.length ? `Ultime ${Math.min(12, values.length)} osservazioni, in ordine di generazione. Le statistiche usano l’intero campione.` : 'Il campione è ancora vuoto.');
  }
  function renderTimeline() {
    const svg = $('timelinePlot'); svg.replaceChildren();
    if (!values.length) {S.svgEl(svg, 'text', {x: 40, y: 90, fill: '#5d7084', 'font-size': 16}, 'Simula un intervallo per vedere gli eventi.'); text('timelineReadout', 'Ogni distanza sulla linea è un tempo di attesa τ.'); return;}
    const gaps = values.slice(0, 6), times = [0]; for (const gap of gaps) times.push(times[times.length - 1] + gap);
    selectedGap = Math.min(selectedGap, gaps.length - 1);
    const max = times[times.length - 1] || 1, x = t => 45 + t / max * 650;
    for (let i = 0; i < gaps.length; i++) {
      const left = x(times[i]), right = x(times[i + 1]);
      S.svgEl(svg, 'rect', {x: left, y: 65, width: Math.max(1, right - left), height: 53, fill: i === selectedGap ? '#edf3fd' : '#f6f8fb'});
      const label = `τ${i + 1} = ${S.fmt(gaps[i])} s`;
      if (right - left > 62) S.svgEl(svg, 'text', {x: (left + right) / 2, y: 47, 'text-anchor': 'middle', fill: '#2563c5', 'font-size': 13}, label);
      interactiveRect(svg, {x: left, y: 28, width: Math.max(2, right - left), height: 96, fill: 'transparent'}, label, () => {selectedGap = i; renderTimeline();});
    }
    S.svgEl(svg, 'line', {x1: 45, x2: 715, y1: 91, y2: 91, stroke: '#5d7084', 'stroke-width': 2, 'pointer-events': 'none'});
    let lastLabelX = -100;
    for (let i = 0; i < times.length; i++) {
      const pos = x(times[i]);
      const dot = S.svgEl(svg, 'circle', {cx: pos, cy: 91, r: 5, fill: '#2563c5', 'pointer-events': 'none'});
      S.svgEl(dot, 'title', {}, `Evento ${i}, t = ${S.fmt(times[i])} s`);
      if (pos - lastLabelX > 65 || i === 0) {
        S.svgEl(svg, 'text', {x: pos, y: 144, 'text-anchor': 'middle', fill: '#5d7084', 'font-size': 13}, `t${i}: ${S.fmt(times[i], 2)} s`); lastLabelX = pos;
      }
    }
    text('timelineReadout', `Intervallo ${selectedGap + 1}: τ = ${S.fmt(gaps[selectedGap])} s, dall’evento al tempo ${S.fmt(times[selectedGap])} s a quello al tempo ${S.fmt(times[selectedGap + 1])} s. Seleziona un intervallo per leggerne la durata.`);
  }
  function survivalFraction(sorted, t) { // Strict P(X > t), using an upper bound search.
    let lo = 0, hi = sorted.length;
    while (lo < hi) {const mid = (lo + hi) >>> 1; if (sorted[mid] <= t) lo = mid + 1; else hi = mid;}
    return sorted.length ? (sorted.length - lo) / sorted.length : null;
  }
  function renderMemory() {
    if (!$('memoryPanel').open) return;
    const age = Number($('age').value), future = Number($('future').value);
    const rest = S.residual(values, age), moments = S.moments(rest);
    const hits = rest.filter(x => x > future).length;
    text('memoryTheory', S.pct(Math.exp(-parameter * future)));
    text('memoryObserved', S.pct(rest.length ? hits / rest.length : null));
    text('memoryDetail', `Restano ${rest.length.toLocaleString('it-IT')} tempi su ${values.length.toLocaleString('it-IT')} con τ > ${S.num(age)} s. Media residua: ${S.fmt(moments.mean)}${rest.length ? ' s' : ''}; previsione: ${S.fmt(1 / parameter)} s. ${rest.length ? hits.toLocaleString('it-IT') + ' di questi superano l’ulteriore attesa t.' : 'Nessun dato soddisfa la condizione: la frequenza non è definita.'}`);
    const svg = $('survivalPlot'), xmax = 5 / parameter;
    const f = S.axes(svg, {xmax, ymax: 1, xLabel: 'Ulteriore tempo di attesa · t (s)', yLabel: 'Probabilità di superare t', percent: true});
    const curves = [{color: '#2563c5', evaluate: t => Math.exp(-parameter * t)}];
    for (const [data, color] of [[values, '#bd640b'], [rest, '#8b3fa1']]) {
      if (!data.length) continue;
      const sorted = [...data].sort((a, b) => a - b);
      curves.push({color, evaluate: t => survivalFraction(sorted, t), empirical: true});
    }
    for (const curve of curves) {
      let path = '';
      for (let i = 0; i <= 200; i++) {const t = xmax * i / 200; path += `${i ? (curve.empirical ? 'H' + f.x(t) + 'V' : 'L' + f.x(t) + ',') : 'M' + f.x(t) + ','}${f.y(curve.evaluate(t))}`;}
      S.svgEl(svg, 'path', {d: path, fill: 'none', stroke: curve.color, 'stroke-width': curve.empirical ? 1.8 : 2.5, 'stroke-dasharray': curve.color === '#8b3fa1' ? '5 3' : 'none'});
    }
  }
  function renderTable() {
    if (!$('dataPanel').open) return;
    const labels = discrete ? ['k', 'Probabilità teorica', 'Conteggi', 'Frequenza relativa'] : [`Intervallo (${unit.trim()})`, 'Probabilità teorica nell’intervallo', 'Conteggi', `Densità osservata (${inverseUnit})`];
    $('tableHead').replaceChildren(); $('tableBody').replaceChildren();
    const head = document.createElement('tr'); for (const label of labels) {const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; head.appendChild(th);} $('tableHead').appendChild(head);
    text('tableCaption', discrete ? 'Valori rappresentati nel grafico; la coda teorica è indicata sotto il grafico.' : 'Intervalli chiusi a sinistra e aperti a destra; l’ultimo include l’estremo destro. Tutti i dati simulati sono inclusi.');
    for (const d of distribution) {
      const row = document.createElement('tr');
      const cells = discrete ? [d.k, S.prob(d.p), d.count, S.pct(d.frequency)] : [`${S.num(d.a)}–${S.num(d.b)}`, S.prob(d.p), d.count, d.density === null ? '—' : S.num(d.density)];
      for (const value of cells) {const td = document.createElement('td'); td.textContent = value; row.appendChild(td);} $('tableBody').appendChild(row);
    }
  }
  function render() {
    sample = S.moments(values);
    const full = values.length >= MAX_SAMPLES;
    document.querySelectorAll('[data-add]').forEach(button => {button.disabled = full;});
    $('auto').disabled = full; $('exportSamples').disabled = !values.length;
    text('status', full ? 'Raggiunto il limite di 100.000 osservazioni. Puoi esportare il campione o azzerarlo.' : values.length ? `M = ${values.length.toLocaleString('it-IT')} osservazioni indipendenti${timer === null ? '.' : ' · simulazione automatica in corso.'}` : 'Nessun dato simulato: il grafico mostra la previsione teorica.');
    if (!gaussian) text('modelContext', discrete ? `Media e varianza teoriche: ${S.num(parameter)}. Deviazione standard: ${S.fmt(Math.sqrt(parameter))}.` : `Attesa media teorica: 1/λ = ${S.fmt(1 / parameter)} s.`);
    document.querySelectorAll('[data-preset]').forEach(button => button.setAttribute('aria-pressed', String(Math.abs(Number(button.dataset.preset) - parameter) < 1e-10)));
    renderChart(); renderEvent(); renderStats(); renderLatest();
    if (exponential) {renderTimeline(); renderMemory();}
  }
  document.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => add(Number(button.dataset.add))));
  document.querySelectorAll('[data-preset]').forEach(button => button.addEventListener('click', () => setParameter('parameter', Number(button.dataset.preset))));
  for (const id of gaussian ? ['parameter', 'sigma'] : ['parameter']) {
    $(id).addEventListener('change', () => setParameter(id, $(id).valueAsNumber));
    $(id + 'Range').addEventListener('input', () => setParameter(id, $(id + 'Range').valueAsNumber));
  }
  document.querySelectorAll('[data-sigma-band]').forEach(button => button.addEventListener('click', () => {
    const halfWidth = Number(button.dataset.sigmaBand) * sigma;
    selectRange(parameter - halfWidth, parameter + halfWidth);
  }));
  $('reset').addEventListener('click', reset);
  $('auto').addEventListener('click', () => {
    if (timer !== null) stop();
    else {timer = setInterval(() => add(25), 200); text('auto', '❚❚ Pausa'); $('auto').setAttribute('aria-pressed', 'true');}
    render();
  });
  addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {if (document.hidden) {stop(); render();}});
  for (const id of ['eventType', 'eventA', 'eventB']) $(id).addEventListener('change', readEvent);
  for (const id of ['showMean', 'showSampleMean']) $(id).addEventListener('change', renderChart);
  $('dataPanel').addEventListener('toggle', renderTable);
  if (!discrete) $('binWidth').addEventListener('change', renderChart);
  if (exponential) {
    $('memoryPanel').addEventListener('toggle', renderMemory);
    for (const id of ['age', 'future']) $(id).addEventListener('change', () => {let value = Number($(id).value); if (!Number.isFinite(value)) value = 0; $(id).value = S.clamp(value, 0, 1000); renderMemory();});
  }
  $('exportSamples').addEventListener('click', () => {
    const headers = gaussian ? ['mu_m_per_s', 'sigma_m_per_s', 'x_m_per_s'] : discrete ? ['mu', 'k'] : ['lambda_per_s', 'tau_s'];
    const parameters = gaussian ? [parameter, sigma] : [parameter];
    S.csv(model + '-campione.csv', [['osservazione', ...headers], ...values.map((v, i) => [i + 1, ...parameters, v])]);
  });
  $('exportDistribution').addEventListener('click', () => {
    if (discrete) {
      S.csv('poisson-distribuzione.csv', [['mu', 'M', 'k', 'probabilita', 'conteggi', 'frequenza'],
        ...distribution.map(d => [parameter, values.length, d.k, d.p, d.count, d.frequency ?? ''])]);
      return;
    }
    const parameters = gaussian ? [parameter, sigma] : [parameter];
    const headers = gaussian ? ['mu_m_per_s', 'sigma_m_per_s', 'M', 'a_m_per_s', 'b_m_per_s', 'probabilita_intervallo', 'conteggi', 'densita_s_per_m']
      : ['lambda_per_s', 'M', 'a_s', 'b_s', 'probabilita_intervallo', 'conteggi', 'densita_per_s'];
    S.csv(model + '-distribuzione.csv', [headers, ...distribution.map(d => [...parameters, values.length, d.a, d.b, d.p, d.count, d.density ?? ''])]);
  });
  render(); S.embed();
})();
