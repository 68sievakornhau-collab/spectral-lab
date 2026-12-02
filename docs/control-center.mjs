const $ = id => document.getElementById(id);
const root = document.documentElement;
const mode = $('motionMode');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let savedMode='balanced';
try { savedMode=localStorage.getItem('spectral-motion-mode')||'balanced'; } catch {}
if(!['ultra','balanced','performance'].includes(savedMode))savedMode='balanced';
mode.value=savedMode;
root.dataset.motionMode=savedMode;
mode.addEventListener('change',()=>{
  root.dataset.motionMode=mode.value;
  try{localStorage.setItem('spectral-motion-mode',mode.value)}catch{}
});

let audio=null, ambientOn=false;
try{ambientOn=localStorage.getItem('spectral-ambient-sound')==='1'}catch{}
function updateSoundLabel(){
  $('soundToggle').setAttribute('aria-pressed',String(ambientOn));
  $('soundToggle').textContent='Ambient sound · '+(ambientOn?'On':'Off');
}
function startAmbient(){
  const AudioContext=window.AudioContext||window.webkitAudioContext;
  if(!AudioContext)throw Error('เบราว์เซอร์นี้ไม่รองรับ Web Audio');
  if(!audio){
    const context=new AudioContext(), master=context.createGain(), filter=context.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=420;master.gain.value=0;filter.connect(master);master.connect(context.destination);
    for(const [frequency,level] of [[82.41,.55],[110,.35]]){const oscillator=context.createOscillator(),gain=context.createGain();oscillator.type='sine';oscillator.frequency.value=frequency;gain.gain.value=level;oscillator.connect(gain);gain.connect(filter);oscillator.start()}
    audio={context,master};
  }
  audio.context.resume().catch(()=>{});audio.master.gain.setTargetAtTime(.012,audio.context.currentTime,.35);
}
function stopAmbient(){if(audio)audio.master.gain.setTargetAtTime(0,audio.context.currentTime,.22)}
$('soundToggle').addEventListener('click',async()=>{
  ambientOn=!ambientOn;
  try{localStorage.setItem('spectral-ambient-sound',ambientOn?'1':'0')}catch{}
  updateSoundLabel();
  try{if(ambientOn)startAmbient();else stopAmbient()}
  catch(error){ambientOn=false;updateSoundLabel();$('soundToggle').title=error.message}
});
updateSoundLabel();
document.addEventListener('pointerdown',()=>{if(ambientOn&&(!audio||audio.context.state!=='running')){try{startAmbient()}catch{}}},{once:true});

$('fullscreenToggle').addEventListener('click',async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch(error){$('fullscreenToggle').title='Fullscreen unavailable: '+error.message}
});
document.addEventListener('fullscreenchange',()=>{$('fullscreenToggle').textContent=document.fullscreenElement?'Exit Fullscreen':'Fullscreen'});
const chartCard=document.querySelector('.chart-card');
$('plotFullscreen').addEventListener('click',async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await chartCard.requestFullscreen()}
  catch(error){$('plotFullscreen').title='Fullscreen unavailable: '+error.message}
});
document.addEventListener('fullscreenchange',()=>{$('plotFullscreen').textContent=document.fullscreenElement===chartCard?'Exit chart fullscreen':'Expand chart'});

const progress=$('scrollProgress');let pending=0;
function paintProgress(){pending=0;const range=document.documentElement.scrollHeight-innerHeight;progress.style.transform=`scaleX(${range>0?scrollY/range:0})`}
window.addEventListener('scroll',()=>{if(!pending)pending=requestAnimationFrame(paintProgress)},{passive:true});
window.addEventListener('resize',()=>{if(!pending)pending=requestAnimationFrame(paintProgress)},{passive:true});
paintProgress();

const presentation=$('presentationDialog');
const slides=[
  ['บทนำ','จากสีสู่สเปกตรัม','สำรวจความสัมพันธ์ระหว่างสีที่เห็นกับแสงที่สารละลายดูดกลืน',''],
  ['หลักการ','แสงที่ผ่านตัวอย่าง','เปรียบเทียบแสงที่ผ่านตัวอย่างกับแสงที่ผ่าน Blank',''],
  ['เตรียมอุปกรณ์','พร้อมก่อนวัด','ตรวจการจัดวางอุปกรณ์และตัวอย่างกับครู',''],
  ['สอบเทียบ','Dark และ Blank','เชื่อมต่อ Bluetooth จากนั้นวัด Dark และ Blank ตามลำดับ',''],
  ['วัดตัวอย่าง','วัดต่อเนื่อง 3 วินาที','วางตัวอย่างให้นิ่งจนการวัดเสร็จ',''],
  ['อ่านผล','λmax และ Amax','อ่านความยาวคลื่นและค่าการดูดกลืนที่ยอดของสเปกตรัมรวม','เมื่อแบบจำลองรองรับตัวอย่าง'],
  ['อภิปราย','เปรียบเทียบกับผลอ้างอิง','บันทึกผลในหน้า Experiment และอภิปรายกับครู','']
];
let slide=0;
function renderSlide(){
  const [eyebrow,title,body,evidence]=slides[slide];
  $('presentationCount').textContent=String(slide+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0');
  $('presentationEyebrow').textContent=eyebrow;$('presentationTitle').textContent=title;$('presentationBody').textContent=body;$('presentationEvidence').textContent=evidence;
  $('presentationPrevious').disabled=slide===0;$('presentationNext').textContent=slide===slides.length-1?'Finish':'Next →';
}
function moveSlide(step){slide=Math.max(0,Math.min(slides.length-1,slide+step));renderSlide()}
async function openPresentation(){
  slide=0;renderSlide();presentation.showModal();
  try{await presentation.requestFullscreen()}catch(error){$('presentationEvidence').textContent+=' · Fullscreen unavailable; presentation remains in a large dialog'}
  $('presentationNext').focus();
}
function closePresentation(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(presentation.open)presentation.close()}
$('presentationOpen').addEventListener('click',openPresentation);
$('presentationOpenBottom').addEventListener('click',openPresentation);
$('presentationClose').addEventListener('click',closePresentation);
$('presentationPrevious').addEventListener('click',()=>moveSlide(-1));
$('presentationNext').addEventListener('click',()=>slide===slides.length-1?closePresentation():moveSlide(1));
document.addEventListener('keydown',event=>{
  if(!presentation.open||event.altKey||event.ctrlKey||event.metaKey)return;
  if(event.key==='ArrowRight'){event.preventDefault();moveSlide(1)}
  if(event.key==='ArrowLeft'){event.preventDefault();moveSlide(-1)}
  if(event.key==='Escape'&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
});
presentation.addEventListener('close',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})});

const gallery=$('chemicalGrid');
gallery.addEventListener('pointermove',event=>{
  const visual=event.target.closest('.chemical-visual');
  if(!visual||event.pointerType!=='mouse'||reduced.matches||root.dataset.motionMode==='performance')return;
  const rect=visual.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
  visual.style.setProperty('--chem-tilt-x',`${-y*10}deg`);visual.style.setProperty('--chem-tilt-y',`${x*14}deg`);
  visual.style.setProperty('--chem-light-x',`${(x+.5)*100}%`);visual.style.setProperty('--chem-light-y',`${(y+.5)*100}%`);
},{passive:true});
gallery.addEventListener('pointerout',event=>{
  const visual=event.target.closest('.chemical-visual');
  if(visual&&!visual.contains(event.relatedTarget)){for(const key of ['--chem-tilt-x','--chem-tilt-y','--chem-light-x','--chem-light-y'])visual.style.removeProperty(key)}
});
