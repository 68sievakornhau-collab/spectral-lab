const $ = id => document.getElementById(id);
const intro = $('cinematicIntro');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let introTimer = 0;
function closeIntro() {
  clearTimeout(introTimer);
  intro.classList.add('intro-exit');
  try { sessionStorage.setItem('spectral-intro-played','1'); } catch {}
  setTimeout(() => { intro.hidden = true; intro.setAttribute('aria-hidden','true'); }, reduced.matches ? 0 : 420);
}
let seen = false;
try { seen = sessionStorage.getItem('spectral-intro-played') === '1'; } catch {}
if (seen || reduced.matches) { intro.hidden = true; intro.setAttribute('aria-hidden','true'); }
else { intro.hidden=false;intro.removeAttribute('aria-hidden');introTimer = setTimeout(closeIntro,3000); }
$('introSkip').addEventListener('click',closeIntro);
reduced.addEventListener('change', () => { if(reduced.matches) closeIntro(); });

const stageNames = [
  'LED emits light · conceptual animation',
  'Light passes through a cuvette · conceptual animation',
  'RGB sensor receives the transmitted light · conceptual animation',
  'ESP32-C3 relays data over Bluetooth to the website · conceptual animation',
  'A compatible regression model estimates Gaussian parameters · conceptual animation',
  'The model reconstructs an absorption spectrum · conceptual animation'
];
let opticalStage=0, opticalTimer=0;
function setOpticalStage(value) {
  opticalStage=(value+stageNames.length)%stageNames.length;
  $('opticalBench').dataset.stage=String(opticalStage);
  $('opticalStatus').textContent=stageNames[opticalStage];
}
function stopOptical() {
  clearInterval(opticalTimer);opticalTimer=0;
  $('opticalPause').disabled=true;$('opticalPause').textContent='Pause';
  $('opticalBench').dataset.playback='paused';
}
$('opticalPlay').addEventListener('click',()=>{
  stopOptical(); setOpticalStage(0); $('opticalPause').disabled=false;
  $('opticalBench').dataset.playback='playing';
  opticalTimer=setInterval(()=>setOpticalStage(opticalStage+1),1350);
});
$('opticalPause').addEventListener('click',()=>{
  if(opticalTimer){clearInterval(opticalTimer);opticalTimer=0;$('opticalPause').textContent='Resume';$('opticalBench').dataset.playback='paused'}
  else {opticalTimer=setInterval(()=>setOpticalStage(opticalStage+1),1350);$('opticalPause').textContent='Pause';$('opticalBench').dataset.playback='playing'}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopOptical()});
const opticalBench=$('opticalBench');
opticalBench.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse'||reduced.matches||document.documentElement.dataset.motionMode==='performance')return;
  const rect=opticalBench.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
  opticalBench.style.setProperty('--stage-x',`${x*5}px`);opticalBench.style.setProperty('--stage-y',`${y*3}px`);
},{passive:true});
opticalBench.addEventListener('pointerleave',()=>{opticalBench.style.removeProperty('--stage-x');opticalBench.style.removeProperty('--stage-y')});
if('IntersectionObserver'in window)new IntersectionObserver(entries=>{
  const visible=entries[0].isIntersecting;opticalBench.toggleAttribute('data-visible',visible);
  if(!visible&&opticalTimer)stopOptical();
}).observe(opticalBench);
else opticalBench.setAttribute('data-visible','');

const plot=$('playgroundPlot');
const sliders=['H1','Mu1','Sigma1','H2','Mu2','Sigma2'];
function values(){return Object.fromEntries(sliders.map(key=>[key,Number($('play'+key).value)]))}
function drawPlayground(){
  const {H1,Mu1,Sigma1,H2,Mu2,Sigma2}=values();
  $('outH1').textContent=H1.toFixed(2);$('outMu1').textContent=Mu1.toFixed(0)+' nm';$('outSigma1').textContent=Sigma1.toFixed(0)+' nm';
  $('outH2').textContent=H2.toFixed(2);$('outMu2').textContent=Mu2.toFixed(0)+' nm';$('outSigma2').textContent=Sigma2.toFixed(0)+' nm';
  $('playgroundEquation').textContent=`A(λ) = ${H1.toFixed(2)}e^[−(λ−${Mu1.toFixed(0)})²/(2·${Sigma1.toFixed(0)}²)] + ${H2.toFixed(2)}e^[−(λ−${Mu2.toFixed(0)})²/(2·${Sigma2.toFixed(0)}²)]`;
  if(!plot.isConnected||!playgroundVisible)return;
  const width=Math.max(280,plot.clientWidth||700),height=310,ratio=devicePixelRatio||1;
  plot.width=Math.round(width*ratio);plot.height=Math.round(height*ratio);plot.style.height=height+'px';
  const ctx=plot.getContext?.('2d');if(!ctx){plot.setAttribute('aria-label','Canvas 2D is unavailable; slider values and equation remain available');return}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
  const left=51,right=width-15,top=18,bottom=height-36,max=Math.max(1,H1,H2)*1.15;
  ctx.strokeStyle='#e3e6e9';ctx.fillStyle='#737b84';ctx.font='10px system-ui';ctx.textAlign='right';
  for(let i=0;i<=4;i++){const y=top+(bottom-top)*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();ctx.fillText((max*(1-i/4)).toFixed(2),left-6,y+3)}
  const x=nm=>left+(nm-350)/450*(right-left),y=abs=>bottom-abs/max*(bottom-top);
  const peak=(H,mu,sigma,nm)=>H*Math.exp(-.5*((nm-mu)/sigma)**2);
  for(const [name,color,fn] of [['Peak 1','#c54c70',nm=>peak(H1,Mu1,Sigma1,nm)],['Peak 2','#397db8',nm=>peak(H2,Mu2,Sigma2,nm)],['Total','#394650',nm=>peak(H1,Mu1,Sigma1,nm)+peak(H2,Mu2,Sigma2,nm)]]){
    ctx.strokeStyle=color;ctx.lineWidth=name==='Total'?2.8:1.8;ctx.beginPath();
    for(let i=0;i<=450;i++){const nm=350+i;ctx[i?'lineTo':'moveTo'](x(nm),y(fn(nm)))}ctx.stroke();
  }
  ctx.fillStyle='#6c747d';ctx.textAlign='center';ctx.fillText('Wavelength (nm)',(left+right)/2,height-7);
}
for(const key of sliders) $('play'+key).addEventListener('input',drawPlayground);
let playgroundVisible=true;
if('IntersectionObserver'in window){playgroundVisible=false;new IntersectionObserver(entries=>{playgroundVisible=entries[0].isIntersecting;if(playgroundVisible)drawPlayground()},{rootMargin:'120px'}).observe(plot)}
if('ResizeObserver'in window)new ResizeObserver(()=>{if(playgroundVisible)drawPlayground()}).observe(plot);
else window.addEventListener('resize',()=>{if(playgroundVisible)drawPlayground()},{passive:true});
drawPlayground();
