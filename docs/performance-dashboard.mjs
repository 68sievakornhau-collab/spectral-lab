import {snapshotsByDate} from './science.mjs';

const selector = document.getElementById('performanceSubstance');
const canvas = document.getElementById('performancePlot');
const finite = Number.isFinite;
const format = value => finite(value) ? Number(value.toPrecision(6)).toString() : '—';
let dataByName = new Map(), active = null;

function kpi(label, value, detail) {
  const card = document.createElement('article'); card.className = 'performance-kpi';
  const title = document.createElement('span'); title.textContent = label;
  const number = document.createElement('strong'); number.textContent = value;
  const note = document.createElement('small'); note.textContent = detail;
  card.append(title, number, note); return card;
}

function draw(records) {
  const width = Math.max(320, canvas.clientWidth || 900), height = Math.max(330, 58 + records.length * 42), ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  canvas.style.height = height + 'px';
  const ctx = canvas.getContext?.('2d'); if(!ctx){canvas.setAttribute('aria-label','Canvas 2D is unavailable; performance values remain in the table');return} ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,width,height);
  const left = Math.min(155, Math.max(104, width * .22)), plotRight = width - 18;
  const split = (left + plotRight) / 2, upperTop = 38, lowerTop = 205, rowH = Math.min(26, 126 / Math.max(1, records.length));
  ctx.font = '11px system-ui'; ctx.fillStyle = '#414a54'; ctx.textAlign = 'left';
  ctx.fillText('Cross-validation R² · target-specific', left, 19);
  ctx.fillText('Cross-validation RMSE · target units differ', left, 187);
  ctx.strokeStyle = '#e0e4e8'; ctx.fillStyle = '#6a737d';
  const r2Min = Math.min(0, ...records.map(row => finite(row.cvR2) ? row.cvR2 : 0));
  const r2Max = Math.max(1, ...records.map(row => finite(row.cvR2) ? row.cvR2 : 0));
  const r2X = value => left + (value - r2Min) / (r2Max - r2Min || 1) * (plotRight - left);
  ctx.beginPath(); ctx.moveTo(r2X(0), upperTop); ctx.lineTo(r2X(0), upperTop + records.length * rowH); ctx.stroke();
  const rmseMax = Math.max(0, ...records.map(row => finite(row.cvRMSE) ? row.cvRMSE : 0)) || 1;
  records.forEach((row, index) => {
    const y = upperTop + index * rowH + 4;
    ctx.textAlign = 'right'; ctx.fillStyle = '#59636e'; ctx.fillText(row.key, left - 10, y + 9);
    if (finite(row.cvR2)) {
      const x0 = r2X(0), x1 = r2X(row.cvR2);
      ctx.fillStyle = row.cvR2 < 0 ? '#bd7c57' : '#557cab';
      ctx.fillRect(Math.min(x0,x1), y, Math.max(1,Math.abs(x1-x0)), 12);
      ctx.textAlign = 'left'; ctx.fillStyle = '#38414b'; ctx.fillText(format(row.cvR2), Math.max(left,x1)+4, y+10);
    }
    const y2 = lowerTop + index * rowH + 4;
    ctx.textAlign = 'right'; ctx.fillStyle = '#59636e'; ctx.fillText(row.key, left - 10, y2 + 9);
    if (finite(row.cvRMSE)) {
      const barWidth = (row.cvRMSE / rmseMax) * Math.max(2,plotRight-left-80);
      ctx.fillStyle = '#b18a50'; ctx.fillRect(left, y2, barWidth, 12);
      ctx.textAlign = 'left'; ctx.fillStyle = '#38414b'; ctx.fillText(format(row.cvRMSE), left + barWidth + 4, y2 + 10);
    }
  });
  ctx.strokeStyle = '#e0e4e8'; ctx.beginPath(); ctx.moveTo(left, upperTop + records.length*rowH + 3); ctx.lineTo(plotRight, upperTop + records.length*rowH + 3); ctx.stroke();
  canvas.setAttribute('aria-label', `${active?.compound || 'สาร'}: Cross-validation R² และ RMSE แยกตามพารามิเตอร์จากฐานข้อมูล`);
}

function render() {
  const item = dataByName.get(selector.value);
  if (!item) return;
  active = item;
  const params = item.substance.params || [];
  const records = params.map(parameter => ({key:parameter.key, cvR2:parameter.cvR2, cvRMSE:parameter.cvRMSE,
    r2:parameter.r2, rmse:parameter.rmse, method:parameter.method || parameter.model?.type || '—'}));
  const valid = records.filter(row => finite(row.cvR2) || finite(row.cvRMSE));
  const negative = valid.filter(row => finite(row.cvR2) && row.cvR2 < 0).length;
  document.getElementById('performanceKpis').replaceChildren(
    kpi('พารามิเตอร์ที่มี CV', `${valid.length} / ${records.length}`, 'นับจากค่าที่บันทึกจริง'),
    kpi('CV R² ต่ำกว่า 0', String(negative), 'โมเดลทำได้แย่กว่าค่าเฉลี่ยใน fold ที่ประเมิน'),
    kpi('Overall R² / RMSE', 'ไม่มีค่า', 'ไม่มี overall reference metric ใน JSON'),
    kpi('RGB input metadata', item.substance.rgbInputType || 'unknown', 'ต้องระบุหน่วยก่อนใช้กับ Raw Counts')
  );
  draw(records);
  const table = document.getElementById('performanceTable');
  const content = document.createElement('table');
  content.innerHTML = '<thead><tr><th>Target parameter</th><th>Model</th><th>CV R²</th><th>CV RMSE</th><th>Train R²</th><th>Train RMSE</th></tr></thead>';
  const body = document.createElement('tbody');
  for (const row of records) {
    const tr = document.createElement('tr');
    for (const value of [row.key,row.method,format(row.cvR2),format(row.cvRMSE),format(row.r2),format(row.rmse)]) {
      const td = document.createElement('td'); td.textContent = value; tr.append(td);
    }
    body.append(tr);
  }
  content.append(body); table.replaceChildren(content);
  document.getElementById('performanceCaption').textContent = `${item.snapshot.id} · ${item.compound} · CV by Gaussian target`;
}

fetch('simulation-databases.json').then(response => {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}).then(json => {
  const snapshots = snapshotsByDate(json), latest = new Map();
  for (const snapshot of snapshots) for (const substance of snapshot.substances) {
    if (!latest.has(substance.compound)) latest.set(substance.compound,{compound:substance.compound,snapshot,substance});
  }
  dataByName = latest;
  selector.replaceChildren(...[...latest.keys()].sort().map(name => new Option(name,name)));
  render();
}).catch(error => {
  document.getElementById('performanceKpis').textContent = 'ไม่สามารถโหลดเมตริกจากฐานข้อมูลจริง: ' + error.message;
});

selector.addEventListener('change', render);
canvas.addEventListener('pointermove',event=>{
  if(!active)return;
  const rows=active.substance.params||[],height=canvas.clientHeight,rowH=Math.min(26,126/Math.max(1,rows.length));
  const y=event.offsetY,upper=Math.floor((y-42)/rowH),lower=Math.floor((y-209)/rowH);
  const index=y>=205?lower:upper,parameter=rows[index];
  if(parameter)canvas.title=`${parameter.key} · CV R² ${format(parameter.cvR2)} · CV RMSE ${format(parameter.cvRMSE)} · ${parameter.method||parameter.model?.type||'—'}`;
});
canvas.addEventListener('pointerleave',()=>{canvas.title=''});
if('ResizeObserver'in window)new ResizeObserver(() => { if (active) draw(active.substance.params || []); }).observe(canvas);
else window.addEventListener('resize',()=>{if(active)draw(active.substance.params||[])},{passive:true});
