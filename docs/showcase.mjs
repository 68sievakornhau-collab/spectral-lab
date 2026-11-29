import {snapshotsByDate} from './science.mjs';

const grid = document.getElementById('chemicalGrid');
const metrics = document.getElementById('researchMetrics');
const dialog = document.getElementById('chemicalDialog');
const number = value => Number(value).toLocaleString('en-US');
const cardVisibility = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.toggleAttribute('data-visible', entry.isIntersecting);
}, {rootMargin:'80px'}) : null;

function addFact(list, label, value) {
  const term = document.createElement('dt'); term.textContent = label;
  const detail = document.createElement('dd'); detail.textContent = value == null ? 'ไม่มีข้อมูลในฐานข้อมูล' : String(value);
  list.append(term, detail);
}

function showRecord(snapshot, substance) {
  document.getElementById('chemicalDialogTitle').textContent = substance.compound;
  const facts = document.getElementById('chemicalDialogFacts');
  facts.replaceChildren();
  addFact(facts, 'Snapshot ID', snapshot.id);
  addFact(facts, 'สร้างเมื่อ', snapshot.createdAt);
  addFact(facts, 'ชนิดอินพุต RGB', substance.rgbInputType || 'unknown');
  addFact(facts, 'แถวฝึกของสาร', Array.isArray(substance.rows) ? substance.rows.length : 0);
  addFact(facts, 'แถวต้นทางใน Snapshot', snapshot.sourceRows);
  if (substance.calibration && typeof substance.calibration === 'object') {
    for (const [key, value] of Object.entries(substance.calibration)) addFact(facts, 'Calibration · ' + key, value);
  }
  const models = document.getElementById('chemicalDialogModels');
  const rows = Array.isArray(substance.params) ? substance.params : [];
  models.replaceChildren(...rows.map(parameter => {
    const item = document.createElement('article');
    item.className = 'model-record';
    const title = document.createElement('strong'); title.textContent = parameter.key || 'Unknown parameter';
    const method = document.createElement('span');
    method.textContent = parameter.method || parameter.model?.type || 'model metadata unavailable';
    const coef = document.createElement('code');
    coef.textContent = parameter.method === 'Mean' ? `mean = ${parameter.mean}` :
      Array.isArray(parameter.model?.coef) ? [
        'coef = [' + parameter.model.coef.join(', ') + ']',
        'means = [' + (parameter.model.means || []).join(', ') + ']',
        'scales = [' + (parameter.model.scales || []).join(', ') + ']'
      ].join(' · ') :
      'ไม่มี coefficient ในรายการนี้';
    item.append(title, method, coef);
    return item;
  }));
  if (typeof substance.equation === 'string' && substance.equation) {
    const equation = document.createElement('p');
    equation.className = 'dialog-equation'; equation.textContent = substance.equation;
    models.append(equation);
  }
  dialog.showModal();
  requestAnimationFrame(() => drawRecordedRows(substance.rows ?? []));
}

function drawRecordedRows(rows) {
  const canvas = document.getElementById('chemicalRecordPlot');
  const points = rows.filter(row => Number.isFinite(row.lambdaMax) && Number.isFinite(row.absorbanceAtLambdaMax));
  const width = Math.max(280, canvas.clientWidth || 580), height = 230, ratio = devicePixelRatio || 1;
  canvas.width = width * ratio; canvas.height = height * ratio;
  const context = canvas.getContext?.('2d');
  if(!context){canvas.setAttribute('aria-label','Canvas 2D is unavailable; recorded values remain available in the model metadata');return}
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const left = 54, right = width - 18, top = 18, bottom = height - 38;
  context.strokeStyle = '#e1e4e7'; context.fillStyle = '#69727c'; context.lineWidth = 1;
  context.font = '11px system-ui'; context.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const y = top + (bottom - top) * i / 4;
    context.beginPath(); context.moveTo(left, y); context.lineTo(right, y); context.stroke();
  }
  if (!points.length) {
    context.textAlign = 'center'; context.fillText('ไม่มีคู่ λmax / absorbance ในฐานข้อมูล', width / 2, height / 2);
    return;
  }
  const minX = Math.min(350, ...points.map(point => point.lambdaMax));
  const maxX = Math.max(800, ...points.map(point => point.lambdaMax));
  const minY = Math.min(0, ...points.map(point => point.absorbanceAtLambdaMax));
  const maxY = Math.max(...points.map(point => point.absorbanceAtLambdaMax)) || 1;
  context.textAlign = 'right';
  for (let i = 0; i <= 4; i++) context.fillText((maxY - (maxY - minY) * i / 4).toPrecision(3), left - 7, top + (bottom - top) * i / 4 + 4);
  context.textAlign = 'center';
  context.fillText('λmax (nm)', (left + right) / 2, height - 7);
  for (const point of points) {
    const x = left + (point.lambdaMax - minX) / (maxX - minX || 1) * (right - left);
    const y = bottom - (point.absorbanceAtLambdaMax - minY) / (maxY - minY || 1) * (bottom - top);
    context.beginPath(); context.arc(x, y, 4.2, 0, Math.PI * 2);
    context.fillStyle = '#b18a50'; context.fill();
    context.strokeStyle = '#fff'; context.stroke();
  }
}

document.getElementById('chemicalDialogClose').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

function metric(label, value, note) {
  const item = document.createElement('div');
  item.className = 'research-metric';
  const big = document.createElement('strong');
  big.textContent = value;
  const title = document.createElement('span');
  title.textContent = label;
  const foot = document.createElement('small');
  foot.textContent = note;
  item.append(big, title, foot);
  return item;
}

function render(data) {
  try {
    const snapshots = snapshotsByDate(data);
    const latest = new Map();
    for (const snapshot of snapshots) {
      for (const substance of snapshot.substances) {
        if (!latest.has(substance.compound)) latest.set(substance.compound, {snapshot, substance});
      }
    }
    const entries = [...latest.values()];
    if (!entries.length) throw new Error('ไม่พบรายการสารใน Snapshot');
    grid.replaceChildren(...entries.map(({snapshot, substance}, index) => {
      const card = document.createElement('article');
      card.className = 'chemical-card';
      card.style.setProperty('--chemical-hue', ['28', '215', '273', '158'][index % 4]);
      const visual = document.createElement('div');
      visual.className = 'chemical-visual';
      visual.setAttribute('aria-hidden', 'true');
      visual.innerHTML = '<span class="chemical-orbit"></span><svg viewBox="0 0 120 150" focusable="false"><path d="M44 17h32v15l11 13v74q0 10-10 10H43q-10 0-10-10V45l11-13z"/><path class="chemical-liquid" d="M37 76q22-8 46 0v43q0 7-7 7H44q-7 0-7-7z"/><path class="chemical-glint" d="M45 50v50m30-48v31"/><rect x="44" y="10" width="32" height="12" rx="3"/></svg><span class="visual-label">REFERENCE<br>COLLECTION</span>';
      const body = document.createElement('div');
      body.className = 'chemical-body';
      const eyebrow = document.createElement('p');
      eyebrow.className = 'chemical-index';
      eyebrow.textContent = `REFERENCE ${String(index + 1).padStart(2, '0')}`;
      const title = document.createElement('h3');
      title.textContent = substance.compound;
      const status = document.createElement('span');
      const inputType = substance.rgbInputType || 'unknown';
      const compatible = inputType === 'raw-counts';
      status.className = compatible ? 'model-status model-ready' : 'model-status model-review';
      status.textContent = compatible ? 'Raw Counts model recorded' : 'ตรวจสอบชนิด RGB ก่อนทำนาย';
      const facts = document.createElement('dl');
      facts.className = 'chemical-facts';
      const rows = [
        ['รายการฝึก', number(Array.isArray(substance.rows) ? substance.rows.length : 0)],
        ['Gaussian keys', number(Array.isArray(substance.params) ? substance.params.length : 0)],
        ['อัปเดตล่าสุด', new Intl.DateTimeFormat('th-TH', {dateStyle: 'medium'}).format(new Date(snapshot.createdAt))]
      ];
      for (const [key, value] of rows) {
        const term = document.createElement('dt'); term.textContent = key;
        const detail = document.createElement('dd'); detail.textContent = value;
        facts.append(term, detail);
      }
      const link = document.createElement('a');
      link.href = '#sensorCard';
      link.className = 'chemical-link';
      link.textContent = 'ดูข้อมูลใน Simulation';
      const detail = document.createElement('button');
      detail.className = 'chemical-detail'; detail.type = 'button';
      detail.textContent = 'รายละเอียดแบบจำลอง';
      detail.addEventListener('click', () => showRecord(snapshot, substance));
      body.append(eyebrow, title, status, facts, detail, link);
      card.append(visual, body);
      if(cardVisibility)cardVisibility.observe(card);else card.setAttribute('data-visible','');
      return card;
    }));
    const latestRows = entries.reduce((sum, entry) => sum + (Array.isArray(entry.substance.rows) ? entry.substance.rows.length : 0), 0);
    const verified = entries.filter(entry => entry.substance.rgbInputType === 'raw-counts').length;
    metrics.replaceChildren(
      metric('Snapshots', number(snapshots.length), 'ชุดข้อมูลจริงที่อ่านได้'),
      metric('ชนิดสาร', number(entries.length), 'รายการล่าสุดต่อชนิดสาร'),
      metric('แถวอ้างอิง', number(latestRows), 'รวมจากรายการสารล่าสุด'),
      metric('Raw Counts', `${verified} / ${entries.length}`, 'ระบุชนิดอินพุตชัดเจน')
    );
  } catch (error) {
    const message = document.createElement('p');
    message.className = 'library-error';
    message.textContent = `อ่านคลังสารไม่ได้: ${error.message}`;
    grid.replaceChildren(message);
    metrics.replaceChildren();
  }
}

fetch('simulation-databases.json')
  .then(response => { if (!response.ok) throw new Error(`HTTP ${response.status}`); return response.json(); })
  .then(data => render(data))
  .catch(error => {
    grid.replaceChildren(Object.assign(document.createElement('p'), {
      className: 'library-error', textContent: `โหลดฐานข้อมูลจริงไม่สำเร็จ: ${error.message}`
    }));
    metrics.replaceChildren();
  });
