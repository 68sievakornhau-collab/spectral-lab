const canvas = document.getElementById('liveRgbTrend');
const data = [];
let connected = false;
let packetCount = 0;

function draw() {
  const width = Math.max(220, canvas.clientWidth || 520), height = 126, ratio = devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); canvas.style.height = height + 'px';
  const ctx = canvas.getContext?.('2d'); if(!ctx)return; ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,width,height);
  const left = 38, right = width - 9, top = 9, bottom = height - 24;
  ctx.strokeStyle = '#e4e7ea'; ctx.fillStyle = '#747d87'; ctx.font = '10px system-ui'; ctx.textAlign = 'right';
  const high = Math.max(1,...data.flatMap(frame => [frame.R,frame.G,frame.B]));
  for (let i=0;i<=3;i++) { const y=top+(bottom-top)*i/3; ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillText(Math.round(high*(1-i/3)).toLocaleString(),left-5,y+3); }
  ctx.textAlign='center';ctx.fillText('Recent sensor packets', (left+right)/2, height-5);
  for (const [key,color] of [['R','#c45168'],['G','#288b67'],['B','#367aba']]) {
    if (data.length < 2) continue;
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();
    data.forEach((frame,index)=>{const x=left+index*(right-left)/(Math.max(1,data.length-1));const y=bottom-frame[key]/high*(bottom-top);ctx[index?'lineTo':'moveTo'](x,y)});
    ctx.stroke();
  }
  if (!data.length) { ctx.textAlign='center';ctx.fillStyle='#7b838d';ctx.fillText(connected?'รอแพ็กเก็ต RGB จากอุปกรณ์':'กราฟจะแสดงเมื่อได้รับแพ็กเก็ตจริง',(left+right)/2,height/2); }
}

document.addEventListener('spectral:rgb-frame', event => {
  const frame = event.detail;
  if (![frame.R,frame.G,frame.B].every(Number.isFinite)) return;
  connected=true;packetCount++;data.push(frame);if(data.length>60)data.shift();
  document.getElementById('livePacketCount').textContent=String(packetCount);
  draw();
});
document.addEventListener('spectral:connection-state', event => {
  connected=event.detail.state!=='disconnected';
  if(!connected||event.detail.state==='waiting'){
    data.length=0;packetCount=0;document.getElementById('livePacketCount').textContent='0';
  }
  draw();
});
if ('ResizeObserver' in window) new ResizeObserver(draw).observe(canvas);
else window.addEventListener('resize',draw,{passive:true});
draw();
