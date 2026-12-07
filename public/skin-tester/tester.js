'use strict';
const $ = id => document.getElementById(id);
const scene = $('scene'), ctx = scene.getContext('2d');
const sheet = $('sheet'), sc = sheet.getContext('2d');
const FRAME = 32, WIDTH = 96, HEIGHT = 128;
// Order in the supplied character.png: down, left, right, up.
const rows = {down:0,left:1,right:2,up:3};
const names = {down:'Спереду',left:'Ліворуч',right:'Праворуч',up:'Ззаду'};
const layers = {body:null,clothes:null,hat:null};
const versions = {body:0,clothes:0,hat:0};
const defaults = {body:'../skins/character.png',clothes:'../skins/kai_military_uniform_v2.png',hat:'../skins/kai_military_beret.png'};
const keys = new Map();
const keyDirs = {KeyW:'up',ArrowUp:'up',KeyA:'left',ArrowLeft:'left',KeyS:'down',ArrowDown:'down',KeyD:'right',ArrowRight:'right'};
let dir='down', x=scene.width/2, y=scene.height/2, last=0, elapsed=0, wasWalking=false;
function status(kind,msg,error=false){const e=$(kind+'Status');e.textContent=msg;e.className='status '+(error?'error':'ok');}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Не вдалося відкрити PNG'));img.src=src;});}
async function loadLayer(kind,file){
 const token=++versions[kind]; let url; const source=defaults[kind];
 try{
  if(file){const signature=new Uint8Array(await file.slice(0,8).arrayBuffer());if(signature.join(',')!=='137,80,78,71,13,10,26,10')throw new Error('Потрібен справжній PNG-файл');url=URL.createObjectURL(file);}
  const img=await loadImage(url||source);
  if(token!==versions[kind])return;
  if(img.naturalWidth!==WIDTH||img.naturalHeight!==HEIGHT)throw new Error(`Розмір ${img.naturalWidth}×${img.naturalHeight}; очікується 96×128`);
  const test=document.createElement('canvas');test.width=WIDTH;test.height=HEIGHT;const tc=test.getContext('2d');tc.drawImage(img,0,0);const pixels=tc.getImageData(0,0,WIDTH,HEIGHT).data;let transparent=false;
  for(let i=3;i<pixels.length;i+=4)if(pixels[i]===0){transparent=true;break;}
  if(!transparent)throw new Error('Не знайдено повністю прозорих пікселів');
  layers[kind]=img;status(kind,`${file?file.name:source.split('/').pop()} · 96×128 · прозорість є`);drawSheet(); return true;
 }catch(e){if(token===versions[kind])status(kind,e.message+(layers[kind]?' — попередній шар збережено.':''),true);}finally{if(url)URL.revokeObjectURL(url);}
}
function visible(){return [ $('showBody').checked?layers.body:null,$('showClothes').checked?layers.clothes:null,$('showHat').checked?layers.hat:null].filter(Boolean);}
function drawSheet(){sc.clearRect(0,0,WIDTH,HEIGHT);sc.imageSmoothingEnabled=false;for(const img of visible())sc.drawImage(img,0,0);}
function reset(){x=scene.width/2;y=scene.height/2;dir='down';elapsed=0;keys.clear();}
function restore(){$('clothesPreset').value='v2';defaults.clothes='../skins/kai_military_uniform_v2.png';$('showHat').checked=true;for(const kind of Object.keys(layers)){$(kind+'File').value='';loadLayer(kind);}}
for(const kind of Object.keys(layers))$(kind+'File').addEventListener('change',async e=>{if(e.target.files[0]){const ok=await loadLayer(kind,e.target.files[0]);if(ok&&kind==='clothes')$('clothesPreset').value='custom';}});
$('clothesPreset').addEventListener('change',()=>{defaults.clothes=$('clothesPreset').value==='v1'?'../skins/kai_military_uniform.png':'../skins/kai_military_uniform_v2.png';$('clothesFile').value='';loadLayer('clothes');});
for(const id of ['showBody','showClothes','showHat'])$(id).addEventListener('change',drawSheet);
$('fps').addEventListener('input',()=>{$('fpsValue').value=$('fps').value;});
$('reset').addEventListener('click',reset);$('defaults').addEventListener('click',restore);
for(const b of document.querySelectorAll('[data-dir]'))b.addEventListener('click',()=>{dir=b.dataset.dir;elapsed=0;scene.focus();});
window.addEventListener('keydown',e=>{if(!keyDirs[e.code]||e.ctrlKey||e.altKey||e.metaKey||/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName))return;e.preventDefault();if(!keys.has(e.code))keys.set(e.code,keyDirs[e.code]);});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>keys.clear());
function tick(now){
 const dt=last?Math.min((now-last)/1000,.05):0;last=now;
 const moving=keys.size>0;const walking=moving||$('animate').checked;
 if(moving){dir=Array.from(keys.values()).at(-1);const speed=90; if(dir==='up')y-=speed*dt;if(dir==='down')y+=speed*dt;if(dir==='left')x-=speed*dt;if(dir==='right')x+=speed*dt;}
 if(walking){if(!wasWalking)elapsed=0;elapsed+=dt;}else elapsed=0;wasWalking=walking;
 const col=walking?[0,1,2,1][Math.floor(elapsed*Number($('fps').value))%4]:1;
 const size=FRAME*Number($('zoom').value);x=Math.max(size/2,Math.min(scene.width-size/2,x));y=Math.max(size/2,Math.min(scene.height-size/2,y));
 ctx.clearRect(0,0,scene.width,scene.height);ctx.imageSmoothingEnabled=false;
 ctx.fillStyle='#ffffff0b';for(let gx=0;gx<scene.width;gx+=32)for(let gy=0;gy<scene.height;gy+=32)if((gx/32+gy/32)%2===0)ctx.fillRect(gx,gy,32,32);
 for(const img of visible())ctx.drawImage(img,col*FRAME,rows[dir]*FRAME,FRAME,FRAME,Math.round(x-size/2),Math.round(y-size/2),size,size);
 const info=`${names[dir]} · кадр ${col+1}/3 · ${walking?'хід':'стоїть'}`;if($('info').textContent!==info)$('info').textContent=info;
 requestAnimationFrame(tick);
}
restore();requestAnimationFrame(tick);
