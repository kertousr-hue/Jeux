import {createRenderer} from './three-renderer.js';
'use strict';
const $=s=>document.querySelector(s),canvas=$('canvas');
let enhanced=null;try{if(!new URLSearchParams(location.search).has('simple'))enhanced=createRenderer(canvas)}catch(err){console.warn('Three.js indisponible',err)}
const gl=enhanced?null:canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});
function incompatible(){ $('h1').textContent='Le royaume attend…';$('#caption').textContent='Ouvre le jeu dans un navigateur avec la 3D activée.';$('#action').hidden=true }
try{start()}catch(err){console.error(err);$('#caption').textContent='Le jeu n’a pas pu démarrer. Recharge la page.';$('#action').textContent='↻ Réessayer';$('#action').onclick=()=>location.reload()}
function start(){
const vertex='attribute vec3 p,c; uniform vec3 eye,side,up,back;uniform vec2 lens;varying vec3 col;varying vec3 world;void main(){world=p;vec3 d=p-eye;float z=-dot(d,back);gl_Position=vec4(dot(d,side)*lens.x,dot(d,up)*lens.y,z*1.002-0.2002,z);col=mix(c,vec3(.84,.90,.80),smoothstep(33.,90.,z)*.76);}';
const fragment=`precision mediump float;
varying vec3 col;varying vec3 world;
float noise(vec2 p){vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
vec4 k=mod(cell.x*7.+cell.y*13.+vec4(0.,7.,13.,20.),61.);
vec4 v=fract(sin(k)*73.32);
return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
void main(){float grain=noise(world.xz*2.4)*.065+noise(world.xz*.5)*.09-.076;
gl_FragColor=vec4(col*(1.+grain),1.);}`;
function shader(kind,src){const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
let prog,pos,color,u;
const ctx=(gl||enhanced)?null:canvas.getContext('2d');
if(!gl&&!ctx&&!enhanced){incompatible();return}
if(gl){
prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error('Programme 3D');gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
pos=gl.getAttribLocation(prog,'p');color=gl.getAttribLocation(prog,'c');gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(color);
u=Object.fromEntries(['eye','side','up','back','lens'].map(k=>[k,gl.getUniformLocation(prog,k)]));
}
let mesh=[],origin=[0,0,0],angle=0;const palette=new Map();
function rgb(hex){if(!palette.has(hex))palette.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));return palette.get(hex)}
function tri(a,b,c,hex){const ab=b.map((v,i)=>v-a[i]),ac=c.map((v,i)=>v-a[i]),n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],len=Math.hypot(...n)||1;
const co=Math.cos(angle),si=Math.sin(angle),light=.82+.18*Math.abs(((-.55*co+.4*si)*n[0]+.74*n[1]+(-.55*si-.4*co)*n[2])/len),col=rgb(hex).map(v=>v*light);
for(const [x,y,z] of [a,b,c])mesh.push(origin[0]+x*co+z*si,origin[1]+y,origin[2]-x*si+z*co,...col)}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
function tube(x,y,z,low,high,h,col,sides=10,stretch=1){const ring=(i,r,yy)=>[x+Math.cos(i*2*Math.PI/sides)*r,yy,z+Math.sin(i*2*Math.PI/sides)*r*stretch];for(let i=0;i<sides;i++){const a=ring(i,low,y),b=ring(i+1,low,y),c=ring(i+1,high,y+h),d=ring(i,high,y+h);quad(a,b,c,d,col);if(high)tri(d,c,[x,y+h,z],col)}}
function box(x,y,z,w,h,d,col){const a=[x-w/2,y,z-d/2],b=[x+w/2,y,z-d/2],c=[x+w/2,y,z+d/2],e=[x-w/2,y,z+d/2],top=p=>[p[0],y+h,p[2]];for(const [i,j] of [[a,b],[b,c],[c,e],[e,a]])quad(i,j,top(j),top(i),col);quad(top(a),top(b),top(c),top(e),col)}
function gem(x,y,z,r,h,col){tube(x,y,z,r*.45,r,h*.48,col,7);tube(x,y+h*.48,z,r,r*.5,h*.38,col,7);tube(x,y+h*.86,z,r*.5,0,h*.14,col,7)}
// Rounded silhouettes used for foliage, clothing and animals.
function oval(x,y,z,rx,ry,rz,color,sides=8,rings=4){
  const point=(i,j)=>{
    const lat=Math.PI*(j/rings-.5),lon=2*Math.PI*i/sides;
    return [x+rx*Math.cos(lat)*Math.cos(lon),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(lon)];
  };
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
    if(j>0)tri(a,b,c,color);
    if(j<rings-1)tri(a,c,d,color);
  }
}
function model(make){
  const scene=mesh;mesh=[];make();const result=new Float32Array(mesh);mesh=scene;return result;
}
function place(body,x,y,z,yaw,size=1){
  const cs=Math.cos(yaw)*size,sn=Math.sin(yaw)*size;
  for(let i=0;i<body.length;i+=6){
    mesh.push(x+cs*body[i]+sn*body[i+2],y+size*body[i+1],z-sn*body[i]+cs*body[i+2],body[i+3],body[i+4],body[i+5]);
  }
}
function rabbit(){
  const fur='#d4ac8c',cream='#fff0dd';
  oval(0,.34,0,.25,.32,.40,fur);oval(0,.57,.26,.23,.23,.23,fur);
  for(const s of [-1,1]){
    oval(s*.105,.84,.24,.072,.25,.064,fur);oval(s*.105,.86,.29,.041,.17,.028,'#e6b3aa');
    oval(s*.18,.11,-.04,.13,.12,.23,fur);oval(s*.10,.10,.22,.08,.09,.15,cream);
    oval(s*.14,.61,.43,.034,.039,.028,'#30282b',6,3);
  }
  oval(0,.53,.475,.037,.025,.023,'#aa7c78');oval(0,.33,-.36,.14,.14,.14,cream);
}
function duck(){
  oval(0,.27,0,.29,.24,.46,'#aa876b');oval(0,.48,.28,.18,.23,.19,'#397567');
  for(const s of [-1,1]){oval(s*.235,.32,-.04,.09,.125,.295,'#796454');oval(s*.13,.53,.39,.034,.035,.031,'#282a29',6,3)}
  oval(0,.43,.49,.11,.044,.145,'#e4aa51');
}
function pony(){
  const coat='#fff2dd',mane='#e7d4b8';
  oval(0,.99,0,.37,.43,.72,coat);oval(0,1.30,.44,.25,.51,.27,coat);
  oval(0,1.65,.60,.245,.265,.35,coat);oval(0,1.56,.84,.205,.165,.20,'#d1a17f');
  for(const s of [-1,1]){
    oval(s*.14,1.91,.49,.07,.17,.075,coat);oval(s*.195,1.72,.74,.037,.051,.039,'#282828',6,3);
    for(const z of [-.42,.42]){tube(s*.235,.13,z,.076,.108,.68,coat,7);oval(s*.235,.112,z+.025,.10,.09,.13,'#584c49')}
  }
  for(let j=0;j<5;j++)oval(0,1.48+j*.08,.26+j*.045,.17,.15,.13,mane);
  oval(0,.83,-.68,.14,.38,.11,mane);oval(0,.57,-.73,.12,.22,.105,mane);oval(0,1.34,-.13,.37,.09,.38,'#a57bc4');oval(0,1.42,-.13,.28,.08,.28,'#d7ad62');
}
function resident(hat,dress,skin,hair){
  for(const s of [-1,1]){
    tube(s*.14,.12,0,.10,.11,.57,'#585f69',7);oval(s*.14,.12,.06,.13,.105,.18,'#705847');
    oval(s*.29,1.07,0,.13,.22,.14,dress);oval(s*.32,.85,.025,.085,.13,.09,skin);
  }
  tube(0,.64,0,.33,.27,.59,dress,12,.76);oval(0,1.45,0,.27,.31,.25,skin);
  oval(0,1.63,-.04,.28,.17,.27,hair);
  for(const s of [-1,1])oval(s*.10,1.48,.225,.028,.033,.023,'#43363b',6,3);
  oval(0,1.42,.247,.048,.052,.047,skin);
  if(hat){tube(0,1.68,0,.42,.42,.044,'#dfbd76',14);tube(0,1.71,0,.24,.19,.16,'#e6c881',12);tube(0,1.72,0,.246,.236,.043,'#91744e',12)}
  else{oval(0,1.65,-.24,.16,.16,.15,hair);box(0,.67,.236,.34,.46,.035,'#efe4c8')}
}
const models={rabbit:model(rabbit),duck:model(duck),pony:model(pony),
  gardener:model(()=>resident(true,'#5c8972','#bf9174','#584334')),
  baker:model(()=>resident(false,'#ac727f','#e5b997','#685244'))};
const wildlife=[
  ['rabbit',-2.6,7.4,.8,.46,1],['rabbit',-4.4,6.4,1.1,.37,2.9],
  ['duck',12.2,-5.2,1.25,.29,.5],['duck',14.4,-7,.9,.32,2.3]
];
const villagers=[
  {model:'gardener',x:-3.3,z:4.5,text:'Bonjour Lila ! Regarde les lapins !'},
  {model:'baker',x:2.3,z:-10.4,text:'Coucou Lila ! Bienvenue au château !'},
{model:'baker',x:-16,z:5,text:'Bienvenue au village des fleurs !'},
{model:'gardener',x:-19,z:7,text:'Regarde la jolie fontaine !'}
];
let lastVisitor=null;
const mount={x:4.6,z:4.8,yaw:0};let riding=false;
function rideAction(){if(mode!=='play'||insideCastle||player.y>.02)return;if(riding){riding=false;mount.x=player.x;mount.z=player.z;mount.yaw=player.angle;for(const [dx,dz] of [[1.1,0],[-1.1,0],[0,1.1],[0,-1.1]]){if(pass(player.x+dx,player.z+dz)){player.x+=dx;player.z+=dz;break}}tell('🐴 À bientôt, Neige !');}else if(Math.hypot(player.x-mount.x,player.z-mount.z)<2.4){riding=true;player.x=mount.x;player.z=mount.z;player.angle=mount.yaw;tell('🐴 En selle sur Neige !');beep(659)}rideUI()}
function rideUI(){const b=$('#ride');b.hidden=mode!=='play'||insideCastle||(!riding&&Math.hypot(player.x-mount.x,player.z-mount.z)>=2.4);b.textContent=riding?'🐴 Descendre':'🐴 Monter';}
function drawMount(){place(models.pony,riding?player.x:mount.x,riding?player.y:0,riding?player.z:mount.z,riding?player.angle:mount.yaw,1.25)}
function greet(){
  const near=villagers.find(v=>Math.hypot(v.x-player.x,v.z-player.z)<2.35);
  if(!near){lastVisitor=null;return}
  if(lastVisitor===near)return;
  lastVisitor=near;tell(near.text);beep(523);beep(659,.12);
}
function drawLife(clock){
  for(const [species,cx,cz,r,speed,phase] of wildlife){
    const a=clock*speed+phase,x=cx+r*Math.cos(a),z=cz+.60*r*Math.sin(a);
    const heading=Math.atan2(-Math.sin(a),.60*Math.cos(a));
    const bob=species==='rabbit'?.19*Math.max(0,Math.sin(clock*4+phase)):species==='duck'?.03*Math.sin(clock*2+phase):.036*Math.sin(clock*4+phase);
    tube(x,.061,z,species==='pony'?.63:.29,species==='pony'?.63:.29,.003,species==='duck'?'#70a9a5':'#87996a',10,.66);
    place(models[species],x,(species==='duck'?.077:0)+bob,z,heading);
  }
  for(const v of villagers){
    const yaw=Math.hypot(v.x-player.x,v.z-player.z)<5?Math.atan2(player.x-v.x,player.z-v.z):.25;
    place(models[v.model],v.x,.009*Math.sin(clock*2),v.z,yaw,1.15);
  }
}
function lamb(){
  for(const s of [-1,1])for(const z of [-.24,.23])tube(s*.16,.04,z,.056,.065,.31,'#765e53',6);
  oval(0,.50,0,.33,.30,.45,'#faf0d6');oval(0,.64,.37,.205,.21,.22,'#c7a68f');
  for(const s of [-1,1]){oval(s*.21,.68,.31,.12,.055,.066,'#d9bdaa');oval(s*.126,.69,.53,.03,.03,.024,'#3d3336')}
}
/* Obi Farm 3D — extracted and adapted for Lila's shared audio context.
MIT License

Copyright (c) 2026 Walker Kirkpatrick

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
function farmSound(kind){if(!sound||!audio)return;try{const fx=Object.create(FarmVoices.prototype);fx.ctx=audio;fx.enabled=true;fx[kind]()}catch(err){console.warn('Son animal indisponible',err)}}
class FarmVoices {
  _env(gain, peak, attack, decay, time) {
    const t = time || this.ctx.currentTime;
    gain.setValueAtTime(0, t);
    gain.linearRampToValueAtTime(peak, t + attack);
    gain.exponentialRampToValueAtTime(0.001, t + attack + decay);
  }

  bark() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(200, t + 0.12);
    this._env(gain.gain, 0.15, 0.01, 0.15, t);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  // ─── Cluck (chicken) ─────────────────────────────────────────────────
  cluck() {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const base = 600 + i * 50;
      osc.frequency.setValueAtTime(base, t + i * 0.08);
      osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + i * 0.08 + 0.05);
      this._env(gain.gain, 0.08, 0.005, 0.06, t + i * 0.08);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.08);
    }
  }

}
function dachshund(){
  const fur='#95593b';
  oval(0,.39,0,.235,.22,.50,fur);oval(0,.60,.38,.215,.235,.21,fur);
  oval(0,.56,.57,.115,.095,.19,'#ad7850');oval(0,.58,.73,.078,.065,.05,'#382c2b');
  for(const s of [-1,1]){
    oval(s*.195,.52,.35,.088,.20,.115,'#74432e');oval(s*.12,.67,.53,.034,.036,.03,'#302424');
    for(const z of [-.31,.28])oval(s*.14,.16,z,.065,.14,.085,fur);
  }
  oval(0,.48,-.47,.06,.18,.075,fur);
}
function hen(){
  oval(0,.37,0,.21,.23,.33,'#e2a46a');oval(0,.59,.17,.141,.17,.14,'#f3c691');
  oval(0,.77,.16,.061,.09,.09,'#c45d50');oval(0,.56,.32,.062,.045,.09,'#edb95d');
  for(const s of [-1,1]){oval(s*.104,.62,.25,.025,.028,.023,'#443532');tube(s*.08,.018,0,.024,.022,.20,'#ca9863',5)}
  oval(0,.48,-.26,.105,.17,.12,'#9f6851');
}
const farmModels={lamb:model(lamb),dog:model(dachshund),hen:model(hen)};
const pen={x:-7,z:10},flock=[[-3,8],[-6,5],[-9,7]].map(([x,z],i)=>({x,z,i,following:false,home:false,yaw:0}));
const dog={x:2.8,z:6,yaw:0};let dogMet=false,clockPhase=-1;
const hens=[[4,6],[5.5,5],[6.7,6.5]].map(([x,z],i)=>({cx:x,cz:z,x,z,i,yaw:0}));
function moveAnimal(a,x,z,speed,dt){
  const dx=x-a.x,dz=z-a.z,d=Math.hypot(dx,dz);if(d<.035)return;
  const step=Math.min(speed*dt,d);a.x+=step*dx/d;a.z+=step*dz/d;a.yaw=Math.atan2(dx,dz);
}
function activities(dt){
  for(const a of flock){
    if(a.home)continue;
    if(!a.following&&Math.hypot(player.x-a.x,player.z-a.z)<2.8){
      a.following=true;tell('🐑 Guide-moi vers le fanion doré !');beep(554);
    }
    if(!a.following)continue;
    const nearPen=Math.hypot(player.x-pen.x,player.z-pen.z)<2.7;
    const dest=nearPen?[pen.x+(a.i-1)*.55,pen.z]:[player.x+(a.i-1)*.65,player.z+.85];
    moveAnimal(a,...dest,4.7,dt);
    if(nearPen&&Math.hypot(a.x-dest[0],a.z-dest[1])<.14){
      a.home=true;const n=flock.filter(v=>v.home).length;tell(n===3?'🐑 Bravo ! Tous les agneaux sont rentrés !':'🐑 À la maison ! '+n+' / 3');beep(784);
    }
  }
  if(!dogMet&&Math.hypot(player.x-dog.x,player.z-dog.z)<2.25){dogMet=true;tell('🐕 Obi te suit !');farmSound('bark')}
  if(dogMet)moveAnimal(dog,player.x+.75,player.z+1.15,5.1,dt);
  for(const h of hens){
    const d=Math.hypot(h.x-dog.x,h.z-dog.z),away=d<1.9;
    if(away&&!h.startled)farmSound('cluck');h.startled=away;
    const a=t*.47+h.i*2,dx=away?(h.x-dog.x)/Math.max(.01,d)*1.6:Math.cos(a),dz=away?(h.z-dog.z)/Math.max(.01,d)*1.6:Math.sin(a);
    moveAnimal(h,h.cx+dx,h.cz+dz,away?1.85:.78,dt);
  }
}
function renderActivities(){
for(let i=0;i<6;i++){const a=t*2+i,x=-14+Math.cos(a)*.35,z=5+Math.sin(a)*.35,y=.35+((t*.8+i/6)%1)*.9;oval(x,y,z,.035,.065,.035,'#c6f4f3',5,3)}
for(let i=0;i<8;i++){const a=t*.65+i*2.4,x=-15+Math.cos(a)*2,z=-7+Math.sin(a)*2,y=1.2+.45*Math.sin(t+i),w=.16*Math.abs(Math.sin(t*10+i));tri([x,y,z],[x-w,y+.13,z],[x-w,y-.08,z],'#f4a8d7');tri([x,y,z],[x+w,y+.13,z],[x+w,y-.08,z],'#f9d88b')}

  for(const a of flock)place(farmModels.lamb,a.x,a.following&&!a.home?.027*Math.abs(Math.sin(t*8+a.i)):0,a.z,a.yaw);
  place(farmModels.dog,dog.x,.017*Math.abs(Math.sin(t*7)),dog.z,dog.yaw);
  for(const h of hens)place(farmModels.hen,h.x,.018*Math.abs(Math.sin(t*8+h.i)),h.z,h.yaw);
  for(let i=0;i<8;i++){
    const x=20.8+(i%3)*.68+.18*Math.sin(t+i),z=3+i*1.27;
    oval(x,.083,z,.07,.012,.58+.15*Math.sin(t+i),'#c3e4dd',6,2);
  }
  const phase=Math.round((1-Math.cos(t*Math.PI/85))*10);
  if(phase!==clockPhase){clockPhase=phase;canvas.style.filter='sepia('+(phase*.018)+') brightness('+(1-phase*.018)+')';}
}
function buildMeadowAndCoast(){
  // The enclosure has a wide opening facing the meadow.
  for(const x of [pen.x-1.65,pen.x+1.65]){
    for(const z of [pen.z-1.4,pen.z,pen.z+1.4])tube(x,0,z,.088,.075,.78,'#9f7657',6);
    for(const y of [.28,.56])box(x,y,pen.z,.08,.085,2.8,'#c99b6a');
  }
  for(const y of [.28,.56])box(pen.x,y,pen.z+1.4,3.3,.085,.08,'#c99b6a');
  tube(pen.x-1.65,0,pen.z-1.4,.065,.052,2.35,'#967153',7);
  tri([pen.x-1.65,2.34,pen.z-1.4],[pen.x-.65,2.11,pen.z-1.4],[pen.x-1.65,1.86,pen.z-1.4],'#ffcc60');
  tube(23,.021,8,5.6,5.6,.012,'#e9d5ac',32,1.62);tube(24.2,.04,8,4.95,4.95,.013,'#73b8bf',32,1.61);
  const lx=18.2,lz=11.2;tube(lx,0,lz,.80,.67,1.7,'#f6dfc2',12);tube(lx,1.7,lz,.67,.58,1.1,'#bf7363',12);
  tube(lx,2.8,lz,.58,.54,.6,'#f7e3c7',12);tube(lx,3.4,lz,.67,.67,.15,'#63777c',12);
  tube(lx,3.55,lz,.43,.43,.61,'#ffde88',10);tube(lx,4.16,lz,.65,0,.53,'#966558',12);
  obstacles.push([lx,lz,.82]);
}

const turf='#a9d68c',wood='#a2745d',pink='#c36b9b',cream='#ffe3bd',roof='#a36ab1';
let seed=441;function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
if(gl||enhanced)box(0,-.48,0,150,.46,150,turf);else for(let x=-64;x<64;x+=4)for(let z=-64;z<64;z+=4)quad([x,-.04,z],[x+4,-.04,z],[x+4,-.04,z+4],[x,-.04,z+4],turf);
function trail(x1,z1,x2,z2,r){const len=Math.hypot(x2-x1,z2-z1),dx=(z2-z1)*r/len,dz=(x1-x2)*r/len;quad([x1+dx,.011,z1+dz],[x2+dx,.011,z2+dz],[x2-dx,.011,z2-dz],[x1-dx,.011,z1-dz],'#f5d79d');tube(x2,.011,z2,r,r,.002,'#f5d79d',14)}
trail(0,21,0,-15,1.5);trail(0,5,-12,0,1.1);trail(-12,0,-16,-7,1.1);trail(0,3,10,-1,1.1);trail(10,-1,17,-7,1.1);
const obstacles=[];buildMeadowAndCoast();
const houseBounds=[];
function cottage(x,z,wall,roof){
box(x,0,z,3.2,2.4,3,wall);
const a=[x-1.85,2.4,z-1.8],b=[x+1.85,2.4,z-1.8],d=[x-1.85,2.4,z+1.8],e=[x+1.85,2.4,z+1.8],f=[x,3.8,z-1.8],g=[x,3.8,z+1.8];
quad(a,d,g,f,roof);quad(b,f,g,e,roof);tri(a,b,f,wall);tri(d,g,e,wall);
box(x,0,z+1.51,.85,1.65,.10,'#96654f');
for(const s of [-1,1]){box(x+s*1.04,1.05,z+1.52,.68,.77,.10,'#f8e2a8');box(x+s*1.04,1.1,z+1.59,.05,.67,.04,'#956b58');box(x+s*1.04,1.41,z+1.59,.57,.05,.04,'#956b58');box(x+s*1.04,.93,z+1.63,.88,.14,.28,'#a16c55');for(let j=0;j<3;j++)oval(x+s*1.04+(j-1)*.23,1.12,z+1.67,.11,.14,.11,'#eb85ab')}
box(x+.9,2.8,z-.7,.45,1,.48,'#b58c7b');houseBounds.push([x,z,1.9,1.8]);
}
cottage(-17,2,'#f4d2a0','#b57178');cottage(-18,10,'#e3cfeb','#8877b3');cottage(-11,-3,'#f0deba','#aa795a');
trail(-12,0,-17,5,1.15);trail(-17,5,-18,8,1.1);
for(const [x,z] of [[-15,5],[-10,1],[-20,6]]){tube(x,0,z,.10,.08,2.5,'#80634d',8);oval(x,2.5,z,.24,.31,.24,'#ffe4a0');}
tube(-14,.01,5,1.1,1.1,.12,'#b5aca2',16);tube(-14,.13,5,.95,.95,.08,'#7dc8cc',16);tube(-14,.18,5,.18,.18,.8,'#ded1be',12);tube(-14,.98,5,.5,.5,.12,'#ded1be',12);obstacles.push([-14,5,1.05]);
for(let i=0;i<6;i++)oval(19+i*.55,1.2+i*.27,-10-i*.65,1.25,1.8+i*.25,1.1,'#a0a9a0',9,5);
for(let i=0;i<5;i++)quad([20.2+i*.24,.13,-10-i*.52],[20.75+i*.24,.13,-10-i*.52],[20.75+i*.24,1.8+i*.43,-10-i*.52],[20.2+i*.24,1.8+i*.43,-10-i*.52],'#bcebf1');
obstacles.push([21,-12,1.6]);
function tower(x,z,r,h){tube(x,0,z,r,r,h,cream,12);tube(x,h-.35,z,r,r*1.13,.35,'#e9acaa',12);tube(x,h,z,r*1.36,0,r*2.1,roof,12);box(x,h+r*2.1,z,.065,.76,.065,wood);tri([x,h+r*2.1+.76,z],[x+.72,h+r*2.1+.56,z],[x,h+r*2.1+.37,z],'#ffc557');box(x,h-1.65,z+r*.965,.35,.75,.09,'#775c84');obstacles.push([x,z,r])}
box(0,0,-16,6.2,3.7,3.5,cream);box(0,0,-14.19,1.78,2.08,.1,'#6b465a');tube(0,1.85,-14.11,.7,.4,.42,'#926982',10,.08);for(let i=-3;i<=3;i++)box(i,3.68,-14.45,.57,.52,.5,cream);
tower(0,-17.2,1.9,6.2);tower(-3.4,-14.8,1.15,4.7);tower(3.4,-14.8,1.15,4.7);tower(-2.8,-18,1.05,4);tower(2.8,-18,1.05,4);
box(0,.024,-13.45,1.86,.018,1.48,'#ae6781');
tri([-.36,.052,-13.22],[.36,.052,-13.22],[0,.052,-13.81],'#ffe2a3');
for(const x of [-1.10,1.10]){box(x,0,-14.15,.16,2.3,.22,'#ddbb84');oval(x,2.47,-14.1,.14,.18,.14,'#ffe1a4')}
function tree(x,z,s,blossom){
  const leaves=blossom?['#d69aa6','#e9b3bc','#d79caa','#efc6ba']:['#668866','#80a276','#7d9970','#91ae79'];
  tube(x,.01,z,1.58*s,1.58*s,.004,'#8daa77',14,.70);
  tube(x,0,z,.33*s,.18*s,2.9*s,'#886d54',9);
  for(let j=0;j<7;j++){
    const a=j*2.4,off=j===6?0:1.04*s;
    oval(x+Math.cos(a)*off,(j===6?3.45:2.7+.22*Math.sin(j))*s,z+Math.sin(a)*off,1.22*s,(1.00+.18*Math.cos(j))*s,1.20*s,leaves[j%4],9,5);
  }
  obstacles.push([x,z,.42*s]);
}
for(const [x,z] of [[-12,-7],[-16,-12],[-18,-4],[-13,-13],[-20,-10],[12,7],[17,9],[-13,11],[6,-20],[-7,-20]])tree(x,z,1+rand()*.33,x<0);
tube(13,.012,-6,5.2,5.2,.015,'#8fbea1',32,.77);tube(13,.03,-6,4.8,4.8,.015,'#74ced1',32,.74);
for(let i=0;i<14;i++){const a=rand()*6.28,r=rand()*3.7,x=13+Math.cos(a)*r,z=-6+Math.sin(a)*r*.73;tube(x,.05,z,.27,.27,.025,'#83b885',8);if(i%3===0)gem(x,.09,z,.12,.16,'#ffbbce')}
for(let i=0;i<47;i++){const a=i*.46,r=29+rand()*9,x=Math.cos(a)*r,z=Math.sin(a)*r;gem(x,-1,z,4+rand()*3,4+rand()*7,i%3?'#86b89e':'#91bcac')}
for(let i=0;i<(gl?300:75);i++){const x=rand()*47-23.5,z=rand()*44-21;if(Math.abs(x)<2||Math.hypot(x-13,(z+6)/.75)<5.3)continue;const c=['#fff2a8','#ffb6c1','#c6a9e5'][i%3];tube(x,0,z,.035,.032,.25,'#72a475',4);gem(x,.20,z,.12,.13,c)}
// A reed bed, meadow grasses and stone courses give familiar scale to the landscape.
for(let i=0;i<80;i++){
  const a=rand()*6.28,x=13+4.8*Math.cos(a),z=-6+3.6*Math.sin(a);
  const h=.28+rand()*.52;
  tri([x-.045,.04,z],[x+.045,.04,z],[x+.10,h,z+.03],'#738658');
  if(i%5===0)oval(x+.085,h-.035,z+.03,.038,.11,.038,'#82694c',5,3);
}
for(let i=0;i<260;i++){
  const x=rand()*44-22,z=rand()*39-19;
  if(Math.abs(x)<1.7||Math.hypot(x-13,(z+6)/.75)<5.4)continue;
  for(let k=0;k<3;k++)tri([x+.075*k,.003,z],[x+.075*k+.035,.003,z],[x+.11*k-.04,.14+rand()*.15,z-.04],'#8fa96f');
}
for(let row=0;row<9;row++)for(let col=0;col<9;col++){
  const x=-2.58+col*.62+(row%2)*.29;
  if(Math.abs(x)<.91&&row<6)continue;
  box(x,.12+row*.39,-14.23,.55,.32,.07,['#e8cdb1','#ddc2aa','#efd7b9'][(row+col)%3]);
}
for(let i=0;i<36;i++){
  const a=i*2.4,r=4.65+.22*Math.sin(i);
  oval(13+r*Math.cos(a),.08,-6+r*.75*Math.sin(a),.23,.15,.19,i%2?'#a7a89a':'#b4ab98',6,3);
}
// Flat stones form a small route through the shallow pond.
for(let i=0;i<6;i++)tube(9+i*1.35,.05,-6+.7*Math.sin(i),.55,.48,.12,'#d3c5ad',8);
// The hall is built once, in its own coordinate system.
function buildThroneHall(){
  const stone='#ead8c7',trim='#e6bd70',velvet='#a74f76';
  for(let x=-6;x<6;x++)for(let z=-6;z<7;z++){
    const tile=(x+z)%2?'#d8c9c1':'#e9dcd1';
    quad([x,-.04,z],[x+1,-.04,z],[x+1,-.04,z+1],[x,-.04,z+1],tile);
  }
  box(0,-.025,.3,2.25,.035,12.7,trim);
  box(0,.011,.3,2.06,.008,12.65,velvet);
  box(0,0,-6.1,12.4,5.8,.25,stone);
  for(const side of [-1,1]){
    box(side*6,0,.15,.18,1.15,12.6,stone);
    box(side*6,1.15,.15,.26,.09,12.6,trim);
    for(const z of [-5.55,-1.5,2.5]){
      const x=side*5.45;
      tube(x,0,z,.43,.43,.22,'#bdab9d',10);
      tube(x,.22,z,.32,.26,3.50,'#f1e0cc',12);
      tube(x,3.72,z,.36,.41,.22,trim,12);
    }
  }
  for(const x of [-4.05,0,4.05]){
    box(x,1.3,-5.89,1.76,3.35,.13,trim);
    box(x,1.41,-5.78,1.55,3.12,.07,'#718aaf');
    for(const side of [-1,1]){
      const half=x+side*.37;
      quad([half-.33,2.90,-5.72],[half,4.29,-5.72],[half+.33,2.9,-5.72],[half,1.65,-5.72],side<0?'#abd6d5':'#c2a3c9');
    }
    box(x,1.41,-5.67,.085,3.13,.04,trim);
  }
  box(0,0,-4.55,3.7,.19,2.5,'#beada1');
  box(0,.19,-4.76,3.2,.19,2.02,'#e4cdb2');
  box(0,.38,-4.83,1.65,.58,1.12,trim);
  box(0,.94,-4.77,1.5,.19,1.03,velvet);
  box(0,.92,-5.28,1.72,1.63,.20,trim);
  box(0,1.09,-5.15,1.43,1.30,.08,velvet);
  for(const side of [-1,1]){
    box(side*.82,.88,-4.74,.16,.45,1.19,trim);
    oval(side*.82,1.33,-4.19,.12,.12,.12,'#f5d78d');
  }
  gem(0,2.53,-5.26,.22,.32,trim);
  // Two furnished royal alcoves, with clear access to the gem trail.
  box(-4.65,.02,.1,1.3,.35,2.1,'#d7ad72');box(-4.65,.37,.1,1.21,.23,1.95,'#f6d2e4');
  box(-4.65,.60,-.62,1.13,.14,.42,'#fff4e8');box(-4.65,.36,-1.03,1.38,1.25,.13,'#b17fbc');
  for(const x of [-5.27,-4.03])for(const z of [-.96,1.12])tube(x,0,z,.055,.045,2.45,trim,8);
  box(-4.65,2.43,.08,1.42,.09,2.2,'#b17fbc');
  box(4.65,0,2.0,1.18,.83,1.2,'#bd946e');box(4.65,.83,2,1.31,.10,1.34,'#f4e3c8');
  for(let i=0;i<3;i++){tube(4.32+i*.32,.94,2,.10,.08,.23,'#dca6ab',10);tube(4.32+i*.32,1.17,2,.12,.08,.035,trim,10)}
  tube(4.6,0,-1.5,.55,.42,.68,'#b89a7d',12);tube(4.6,.68,-1.5,.57,.57,.06,'#ebd7b4',12);
  for(let i=0;i<5;i++)gem(4.6+.25*Math.cos(i*1.26),.74,-1.5+.25*Math.sin(i*1.26),.12,.16,'#e1a261');
  for(const side of [-1,1]){box(side*5.86,2.1,-3.3,.06,1.7,.85,'#ad78ab');box(side*5.82,3.8,-3.3,.15,.07,1.03,trim)}

  // A green mat and a raised pair of lanterns mark the return to the garden.
  box(0,.022,5.58,2.42,.02,1.55,'#669d85');
  tri([-.50,.049,5.52],[.50,.049,5.52],[0,.049,6.09],'#fff0bb');
  box(0,.045,5.36,.26,.012,.40,'#fff0bb');
  for(const x of [-1.6,1.6]){
    tube(x,0,5.64,.20,.12,1.10,'#b89868',8);
    oval(x,1.28,5.64,.21,.25,.21,'#ffe7a3');
  }
}
let insideCastle=false;
const royalGems=[[-3.4,2.1],[3.4,.1],[-3.4,-3.3]];
let royalTaken=new Set();try{royalTaken=new Set(JSON.parse(localStorage.getItem('lila-royal-gems')||'[]').filter(i=>Number.isInteger(i)&&i>=0&&i<3))}catch{}
const queenModel=model(()=>resident(false,'#8e66bb','#e5b997','#685244'));
let metQueen=false;
function royalQuest(){
  if(!metQueen&&Math.hypot(player.x-3.5,player.z+3.8)<2){metQueen=true;tell(royalTaken.size===3?'👑 Merci Lila, tu as retrouvé mes bijoux !':'👑 Retrouve les trois bijoux du château !');beep(659)}
  royalGems.forEach(([x,z],i)=>{if(royalTaken.has(i)||Math.hypot(x-player.x,z-player.z)>1.05)return;royalTaken.add(i);try{localStorage.setItem('lila-royal-gems',JSON.stringify([...royalTaken]))}catch{}label();tell(royalTaken.size===3?'👑 Bravo Lila ! Les trois bijoux sont retrouvés !':'💎 Un bijou retrouvé ! '+royalTaken.size+' / 3');beep(660);beep(880,.12);if(royalTaken.size===3)beep(1046,.24)})
}
function drawRoyalQuest(){
  place(queenModel,3.5,0,-3.8,Math.atan2(player.x-3.5,player.z+3.8),1.22);
  for(const [i,[x,z]] of royalGems.entries()){if(royalTaken.has(i))continue;origin=[x,.65+.12*Math.sin(t*3+i),z];angle=t*1.6;gem(0,0,0,.32,.55,['#e85e9e','#72c9e8','#a986e2'][i]);origin=[0,0,0];angle=0}
}
function crossDoor(entering){
  if(riding){mount.x=player.x;mount.z=player.z;mount.yaw=player.angle;riding=false;}
  insideCastle=entering;
  player.x=0;player.z=entering?4.10:-12.25;
  player.angle=entering?Math.PI:0;player.y=0;player.vy=0;
  camX=player.x;camZ=player.z;
  canvas.style.filter='';
  clockPhase=-1;
  clearInput();moving=false;label();rideUI();
  tell(entering?'👑 Retrouve les trois bijoux du château !':'🌼 Le jardin du château');
  beep(entering?523:659);beep(entering?784:523,.12);
}
function hallPass(x,z){
  if(Math.abs(x)>5.52||z< -5.62||z>6.24)return false;
  if(Math.abs(x)<1.95&&z< -3.16)return false;
  if((x< -3.85&&z> -1.32&&z<1.46)||(x>3.78&&z>1.0&&z<3.0)||(Math.hypot(x-4.6,z+1.5)<.84))return false;
  return Math.abs(x)<5.02||[-5.55,-1.5,2.5].every(pillar=>Math.hypot(Math.abs(x)-5.45,z-pillar)>.57);
}

function upload(data,usage){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);return b}
const landscape=gl?upload(mesh,gl.STATIC_DRAW):null,worldCount=mesh.length/6,actors=gl?gl.createBuffer():null;
function faces(data){const out=[];for(let i=0;i<data.length;i+=18){const c=data.slice(i+3,i+6).map(v=>Math.round(v*255));const yMax=Math.max(data[i+1],data[i+7],data[i+13]);const layer=yMax<0?0:yMax<=.015?1:yMax<=.05?2:yMax<=.18?3:4;out.push({layer,v:[data.slice(i,i+3),data.slice(i+6,i+9),data.slice(i+12,i+15)],c:'rgb('+c.join(',')+')'})}return out}
if(enhanced)enhanced.setMesh('world',new Float32Array(mesh));
const staticFaces=(gl||enhanced)?null:faces(mesh);mesh=[];
buildThroneHall();
const hallCount=mesh.length/6, hallBuffer=gl?upload(mesh,gl.STATIC_DRAW):null;
if(enhanced)enhanced.setMesh('hall',new Float32Array(mesh));
const hallFaces=(gl||enhanced)?null:faces(mesh);mesh=[];
function paint(faces,eye,side,up,back,w,h){
const layers=[],f=h*.83;
for(const face of faces){const vs=face.v.map(([x,y,z])=>{x-=eye[0];y-=eye[1];z-=eye[2];return [x*side[0]+z*side[2],x*up[0]+y*up[1]+z*up[2],-(x*back[0]+y*back[1]+z*back[2])]});
if(vs.every(v=>v[2]<.2))continue;
let poly=vs;if(vs.some(v=>v[2]<.2)){poly=[];for(let i=0;i<3;i++){const a=vs[i],b=vs[(i+1)%3];if(a[2]>=.2)poly.push(a);if((a[2]>=.2)!==(b[2]>=.2)){const t=(.2-a[2])/(b[2]-a[2]);poly.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.2])}}}
const pts=poly.map(v=>[w/2+f*v[0]/v[2],h/2-f*v[1]/v[2]]);
if(pts.every(p=>p[0]<0)||pts.every(p=>p[0]>w)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>h))continue;
layers.push({pts,layer:face.layer,c:face.c,z:poly.reduce((n,v)=>n+v[2],0)/poly.length})}
layers.sort((a,b)=>a.layer-b.layer||b.z-a.z);ctx.clearRect(0,0,w,h);
for(const {pts,c} of layers){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)ctx.lineTo(...pts[i]);ctx.closePath();ctx.fill()}}

const locations=[[0,8],[0,-8],[-8,1],[-16,-7],[-13,9],[9,5],[13,-6],[17,-12],[6,-16],[-6,-17]];
let taken=new Set();try{taken=new Set(JSON.parse(localStorage.getItem('lila-stars-3d')||'[]').filter(i=>Number.isInteger(i)&&i>=0&&i<10))}catch{}
const player={x:0,z:11,y:0,vy:0,angle:Math.PI},keys=new Set();let mode='intro',t=0,last=0,moving=false,joy=[0,0],finger=null,sound=true,audio,noticeUntil=0,camX=0,camZ=11;
function beep(freq,delay=0){if(!sound||!audio)return;try{const o=audio.createOscillator(),g=audio.createGain(),s=audio.currentTime+delay;o.frequency.value=freq;g.gain.setValueAtTime(.09,s);g.gain.exponentialRampToValueAtTime(.001,s+.24);o.connect(g);g.connect(audio.destination);o.start(s);o.stop(s+.25)}catch(err){console.warn('Son indisponible',err)}}
function audioOn(){try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}}
function label(){ $('#info').textContent=insideCastle?'Château · 💎 '+royalTaken.size+' / 3':taken.size+' / 10 étoiles' }
function speak(msg){if(!sound||!('speechSynthesis' in window))return;try{const voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('fr')&&v.localService);if(!voice)return;speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(msg);u.voice=voice;u.lang='fr-FR';u.rate=.88;speechSynthesis.speak(u)}catch{}}
function tell(msg){speak(msg);$('#notice').textContent=msg;$('#notice').hidden=false;noticeUntil=t+3.3}
function clearInput(){keys.clear();joy=[0,0];finger=null;$('#knob').style.transform='translate(-50%,-50%)'}
function pause(){if(mode!=='play')return;document.documentElement.dataset.playing='false';clearInput();mode='pause';$('h1').innerHTML='Petite <i>pause</i>';$('#caption').textContent='Ton royaume t’attend.';$('#action').textContent='▶ Continuer';$('#panel').hidden=false;$('footer').hidden=true;$('#pause').hidden=true}
$('#action').onclick=()=>{audioOn();const first=mode==='intro';mode='play';$('#panel').hidden=true;$('footer').hidden=false;$('#pause').hidden=false;label();if(first)tell('Suis les étoiles et explore le royaume !');document.documentElement.dataset.playing='true'};$('#pause').onclick=pause;window.addEventListener('blur',()=>{clearInput()});document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('#sound').onclick=()=>{audioOn();sound=!sound;if(!sound&&'speechSynthesis' in window)speechSynthesis.cancel();$('#sound').textContent=sound?'♫':'♩̸';$('#sound').setAttribute('aria-pressed',sound);$('#sound').setAttribute('aria-label',sound?'Couper le son':'Activer le son');beep(590)};
$('#ride').onclick=rideAction;
function jump(){if(mode==='play'&&player.y<=.001&&player.vy<=0){player.vy=5.5;beep(420)}}$('#jump').addEventListener('pointerdown',()=>jump());$('#jump').addEventListener('click',()=>jump());
const stick=$('#stick');for(const b of document.querySelectorAll('[data-dir]')){const key=b.dataset.dir;let held=false,started=0,timer;const press=()=>{clearTimeout(timer);held=true;started=performance.now();keys.add(key)};const release=()=>{if(!held)return;held=false;clearTimeout(timer);timer=setTimeout(()=>{if(!held)keys.delete(key)},Math.max(0,180-(performance.now()-started)))};b.addEventListener('pointerdown',e=>{press();try{b.setPointerCapture(e.pointerId)}catch{}});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,release);b.addEventListener('click',()=>{if(!held&&!keys.has(key)){press();release()}});b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();press()}});b.addEventListener('keyup',release)}function track(e){const b=stick.getBoundingClientRect(),dx=e.clientX-b.left-b.width/2,dz=e.clientY-b.top-b.height/2,rad=b.width*.35,len=Math.max(rad,Math.hypot(dx,dz));joy=[dx/len,dz/len];$('#knob').style.transform='translate(-50%,-50%) translate('+joy[0]*rad+'px,'+joy[1]*rad+'px)'}
stick.onpointerdown=e=>{if(finger!==null)return;finger=e.pointerId;try{stick.setPointerCapture(finger)}catch{}track(e)};stick.onpointermove=e=>{if(e.pointerId===finger)track(e)};stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(e.pointerId===finger)clearInput()};window.addEventListener('pointerup',e=>{if(e.pointerId===finger)clearInput()});window.addEventListener('pointercancel',e=>{if(e.pointerId===finger)clearInput()});
const bindings={ArrowUp:[0,-1],z:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],q:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
window.onkeydown=e=>{if(mode!=='play')return;if(bindings[e.key]){e.preventDefault();keys.add(e.key)}if(e.code==='Space'){e.preventDefault();if(!e.repeat)jump()}if(e.key.toLowerCase()==='e'&&!e.repeat)rideAction();if(e.key==='Escape')pause()};window.onkeyup=e=>keys.delete(e.key);
function pass(x,z){if(insideCastle)return hallPass(x,z);return Math.abs(x)<23&&Math.abs(z)<21&&!(Math.abs(x)<3.3&&z< -14&&z> -18)&&!houseBounds.some(([a,b,w,d])=>Math.abs(x-a)<w+.32&&Math.abs(z-b)<d+.32)&&!obstacles.some(([a,b,r])=>Math.hypot(x-a,z-b)<r+.32)}
function update(dt){let [dx,dz]=joy;for(const key of keys){dx+=bindings[key][0];dz+=bindings[key][1]}const len=Math.max(1,Math.hypot(dx,dz));moving=Math.hypot(dx,dz)>.09;if(moving){player.angle=Math.atan2(dx,dz);const speed=riding?7.2:5.4;const nx=player.x+dx/len*speed*dt,nz=player.z+dz/len*speed*dt;if(pass(nx,player.z))player.x=nx;if(pass(player.x,nz))player.z=nz}player.vy-=13*dt;player.y=Math.max(0,player.y+player.vy*dt);if(!player.y)player.vy=0;
if(!insideCastle&&dz<0&&Math.abs(player.x)<.94&&player.z< -13.52&&player.z> -14.1){crossDoor(true);return}
if(insideCastle&&dz>0&&Math.abs(player.x)<1.20&&player.z>5.73){crossDoor(false);return}
if(!insideCastle){
locations.forEach(([x,z],i)=>{if(taken.has(i)||Math.hypot(x-player.x,z-player.z)>1.05)return;taken.add(i);try{localStorage.setItem('lila-stars-3d',JSON.stringify([...taken]))}catch{}label();beep(660);beep(880,.1);if(taken.size===10){tell('Bravo Lila ! Les dix étoiles brillent !');beep(1046,.2)}});
activities(dt);greet();}else royalQuest();
rideUI();updateGuide();const follow=1-Math.exp(-7*dt);camX+=(player.x-camX)*follow;camZ+=(player.z-camZ)*follow}
function updateGuide(){
const el=$('#guide');if(!el)return;
const list=insideCastle?royalGems:locations,found=insideCastle?royalTaken:taken;
const pending=list.filter((_,i)=>!found.has(i)).sort((a,b)=>Math.hypot(a[0]-player.x,a[1]-player.z)-Math.hypot(b[0]-player.x,b[1]-player.z));
if(!pending.length){el.textContent=insideCastle?'👑 Tous les bijoux !':'⭐ Toutes les étoiles !';return}
const [x,z]=pending[0],dx=x-player.x,dz=z-player.z;const arrows=['↑','↗','→','↘','↓','↙','←','↖'];const i=(Math.round(Math.atan2(dx,-dz)/(Math.PI/4))+8)%8;el.textContent=arrows[i]+' '+(insideCastle?'💎':'⭐');
}
function princess(){origin=[player.x,player.y+(riding?1.33:0)+(moving&&mode==='play'?.045*Math.abs(Math.sin(t*10)):0),player.z];angle=player.angle;
const satin='#eea5ba',gold='#ffdc94',hair='#513637',ruby='#ca487b';
for(const sign of [-1,1]){
  if(!riding)box(sign*.15,.05,sign*(moving?.08*Math.sin(t*10):0),.19,.26,.29,'#d5bc9e');
  gem(sign*.38,.75,0,.14,.40,'#f5c5a6');
  gem(sign*.34,1.02,0,.19,.31,satin);
}
tube(0,.22,0,.62,.21,.70,satin,16,.88);
tube(0,.245,0,.611,.605,.025,gold,16,.88);
tube(0,.89,0,.22,.29,.40,'#e5a1ac',12);
tube(0,.90,0,.24,.24,.05,gold,12);
for(let i=0;i<8;i++){
  const a=i*Math.PI/4, rim=[.60*Math.sin(a),.27,.53*Math.cos(a)];
  tri(rim,[.26*Math.sin(a-.075),.82,.23*Math.cos(a-.075)],[.26*Math.sin(a+.075),.82,.23*Math.cos(a+.075)],gold);
}
gem(0,1.07,.263,.059,.11,ruby);
oval(0,1.54,0,.35,.34,.32,'#f6c5a6',16,10);oval(0,1.76,-.10,.36,.25,.34,hair,16,8);oval(0,1.42,.303,.09,.028,.03,'#a95d68',10,5);
for(const side of [-1,1]){
  gem(side*.24,1.30,-.22,.20,.48,hair);
  box(side*.135,1.54,.331,.044,.05,.035,'#47383c');
  for(let i=0;i<12;i++){
    const ring=(j,r)=>[side*.145+r*Math.cos(j*Math.PI/6),1.575+r*.89*Math.sin(j*Math.PI/6),.37];
    quad(ring(i,.135),ring(i+1,.135),ring(i+1,.112),ring(i,.112),'#604555');
  }
  box(side*.266,1.565,.18,.022,.022,.35,'#604555');
}
box(0,1.575,.37,.065,.022,.018,'#604555');
tube(0,1.86,0,.31,.30,.065,gold,14);
for(let i=0;i<9;i++){
  const a=i*2*Math.PI/9, x=.285*Math.sin(a),z=.285*Math.cos(a);
  gem(x,1.91,z,.06,i===0?.22:.15,'#fff2ce');
}
gem(0,1.94,.285,.043,.09,ruby);
origin=[0,0,0];angle=0}
function drawStars(){locations.forEach(([x,z],i)=>{if(taken.has(i))return;origin=[x,1.13+.14*Math.sin(t*2+i),z];angle=.52*Math.sin(t*1.7+i);const ring=Array.from({length:10},(_,j)=>{const a=j*Math.PI/5,r=j%2?.23:.49;return [Math.sin(a)*r,Math.cos(a)*r,0]});ring.forEach((p,j)=>{tri(p,ring[(j+1)%10],[0,0,.16],j%2?'#ffce58':'#fff1a3');tri(p,ring[(j+1)%10],[0,0,-.16],'#ffdd70')})});origin=[0,0,0];angle=0}
function draw(buffer,count){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(color,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,count)}
function frame(now){try{const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(mode!=='pause')t+=dt;if(mode==='play')update(dt);if(t>noticeUntil)$('#notice').hidden=true;const dpr=Math.min(devicePixelRatio||1,1.6),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));if(!enhanced&&(canvas.width!==w||canvas.height!==h)){canvas.width=w;canvas.height=h}if(gl){gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
const intro=mode==='intro',eye=intro?[4+Math.sin(t*.1)*1.6,9,24]:[camX,6.2,camZ+8.6],target=intro?[0,1,-7]:[camX,1,camZ-1.5],v=eye.map((n,i)=>n-target[i]),back=v.map(n=>n/Math.hypot(...v)),len=Math.hypot(back[0],back[2]),side=[back[2]/len,0,-back[0]/len],up=[-back[1]*back[0]/len,len,-back[1]*back[2]/len];if(gl){for(const [k,a] of Object.entries({eye,back,side,up}))gl.uniform3fv(u[k],a);gl.uniform2f(u.lens,1.66*h/w,1.66);draw(insideCastle?hallBuffer:landscape,insideCastle?hallCount:worldCount)}
mesh=[];tube(player.x,.07,player.z,.47,.47,.007,'#789f7c',12,.72);princess();if(!insideCastle){drawStars();drawLife(t);drawMount();renderActivities();}else drawRoyalQuest();if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,actors);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh),gl.DYNAMIC_DRAW);draw(actors,mesh.length/6)}else if(enhanced){enhanced.setMesh('actors',new Float32Array(mesh),true);enhanced.render({eye,target,inside:insideCastle,width:canvas.clientWidth,height:canvas.clientHeight})}else paint((insideCastle?hallFaces:staticFaces).concat(faces(mesh)),eye,side,up,back,w,h);requestAnimationFrame(frame)}catch(err){console.error(err);if(enhanced){const url=new URL(location.href);url.searchParams.set('simple','1');location.replace(url.href)}else{ $('#caption').textContent='Erreur graphique : recharge le jeu.';$('#action').textContent='↻ Réessayer';$('#action').onclick=()=>location.reload();$('#panel').hidden=false;$('footer').hidden=true;$('#pause').hidden=true;mode='pause';}}}requestAnimationFrame(frame)
}
document.documentElement.dataset.gameReady='true';
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{});
