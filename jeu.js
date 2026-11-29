'use strict';
const $=s=>document.querySelector(s), canvas=$('canvas'), ctx=canvas.getContext('2d');
const ground=164, finish=1220, ledges=[[210,143,54],[426,132,65],[655,141,55],[880,134,78]];
const trail=[[100,148],[235,127],[345,148],[456,116],[570,148],[680,125],[792,148],[917,118],[1042,148],[1135,148]];
let mode='title', x=28, y=ground, vy=0, grounded=true, camera=0, facing=1, collected=new Set(), time=0, last=0, burst=[], sound=true, audio;
const held=new Map();
function tone(freq,duration=.12,delay=0){if(!sound||!audio)return;const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.11,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+duration)}
function unlock(){try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
function poly(points,c){ctx.fillStyle=c;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(Math.round(x),Math.round(y)):ctx.moveTo(Math.round(x),Math.round(y)));ctx.closePath();ctx.fill()}
function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(Math.round(x),Math.round(y),r,0,Math.PI*2);ctx.fill()}
function star(x,y,r,c){poly(Array.from({length:10},(_,i)=>[x+Math.sin(i*Math.PI/5)*r*(i%2?.45:1),y-Math.cos(i*Math.PI/5)*r*(i%2?.45:1)]),c)}
function gardenCastle(cx,base,scale){ctx.save();ctx.translate(Math.round(cx),base);ctx.scale(scale,scale);
function tower(x,y,w,h){rect(x,y,w,h,'#f1ac9d');rect(x+w-4,y,4,h,'#cc8498');rect(x-1,y-2,w+2,3,'#ffd7ab');poly([[x-4,y-2],[x+w/2,y-24],[x+w+4,y-2]],'#815283');poly([[x-4,y-2],[x+w/2,y-24],[x+w/2-2,y-2]],'#bc76a0');rect(x+w/2,y-34,1,11,'#ffdfac');poly([[x+w/2+1,y-34],[x+w/2+11,y-31],[x+w/2+1,y-28]],'#ffca72');rect(x+w/2-2,y+5,4,7,'#774d72')}
tower(-9,-43,19,43);rect(-23,-20,47,21,'#f8bfaa');for(let i=-22;i<23;i+=8)rect(i,-23,5,4,'#ffd5b6');tower(-31,-29,13,30);tower(18,-31,14,32);dot(1,-10,7,'#714765');rect(-6,-10,14,11,'#714765');ctx.restore()}
const sprite=['     y y y    ','     yyyyy    ','    bbbbbbb   ','   bbssssbb   ','   bbsssdss   ','   bbsrsssb   ','   bbbsssb    ','    ppwwp     ','   sppppps    ','    ppgpp     ','   lppwppp    ','  llppwwppp   ',' lllppwwwppp  ','llllppwwwwppp ','    bb  bb    '];
const colors={y:'#ffda66',b:'#623b48',s:'#ffcca5',d:'#36283b',r:'#ff9395',p:'#df689a',w:'#ffb4c3',l:'#a8578b',g:'#ffdf83'};
function princess(px,py,scale,dir){ctx.save();ctx.translate(Math.round(px),Math.round(py));ctx.scale(scale*dir,scale);sprite.forEach((row,j)=>[...row].forEach((c,i)=>{if(colors[c])rect(i-7,j-15,1,1,colors[c])}));ctx.restore()}
function hill(w,base,amp,speed,color){const pts=[[0,210]];for(let i=0;i<=w+3;i+=3){const n=i+camera*speed;pts.push([i,base+amp*Math.sin(n*.017)+amp*.4*Math.cos(n*.039)])}pts.push([w+3,210]);poly(pts,color)}
function tree(x,y,s){rect(x-1,y-10*s,3*s,10*s,'#684663');for(let k=0;k<3;k++){const top=y-(27-k*6)*s,wide=(6+k*2)*s;poly([[x,top],[x-wide,top+13*s],[x+wide,top+13*s]],k===0?'#7d729b':'#68648c')}}
function render(){
const h=200,w=Math.max(110,Math.round(h*canvas.clientWidth/canvas.clientHeight));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
const title=mode==='title';camera=title?0:Math.max(0,Math.min(finish+64-w,x-w*.35));
let sky=ctx.createLinearGradient(0,0,0,165);sky.addColorStop(0,'#40385e');sky.addColorStop(.48,'#99799b');sky.addColorStop(1,'#ffc596');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
for(let i=0;i<w/3;i++){const sx=((i*97+17-camera*.08)%w+w)%w,sy=(i*71+9)%105;if(i%7===0){rect(sx-1,sy,3,1,'#ffdfae');rect(sx,sy-1,1,3,'#ffdfae')}else rect(sx,sy,1,1,'#dbbbbf')}
const moon=w*.79;dot(moon,43,14,'#ffdf9e');dot(moon-4,41,2,'#f6cb90');dot(moon+3,48,3,'#f6cb90');
hill(w,117,12,.1,'#aa85a5');hill(w,133,10,.23,'#8b7999');for(let i=-1;i<w/23+2;i++){const tx=i*23-(camera*.35)%23;tree(tx,151+5*Math.sin(i),.7+(i%3)*.1)}hill(w,150,5,.5,'#77778c');
gardenCastle(title?w*.81:finish-camera,ground,title?Math.min(1.25,w/205):1);
rect(0,ground,w,36,'#694963');rect(0,ground,w,4,'#b8c780');rect(0,ground+4,w,3,'#84956c');rect(0,ground+7,w,2,'#956c73');
for(let i=Math.floor(camera/9);i<(w+camera)/9+1;i++){const tx=i*9-camera;if(i%4===0){rect(tx,160,1,5,'#719777');dot(tx,160,1.5,i%3?'#ffd08d':'#fa9ebb')}rect(tx,174+((i*11)%23),3,1,'#866479')}
if(title){princess(w*.61,ground,2.15,1);star(w*.66,134+Math.sin(time*2),4,'#ffe5a0');return}
for(const [lx,ly,width] of ledges){rect(lx-camera,ly,width,4,'#c0ce87');rect(lx-camera+2,ly+4,width-4,5,'#ad8182');rect(lx-camera+5,ly+9,width-10,2,'#86647a')}
trail.forEach(([sx,sy],i)=>{if(!collected.has(i)){star(sx-camera,sy+Math.sin(time*3+i)*1.2,5,'#99657b');star(sx-camera,sy-1+Math.sin(time*3+i)*1.2,4.5,'#ffe186')}});
for(const p of burst)star(p.x-camera,p.y,1.6,'#fff0b0');
princess(x-camera,y+(grounded&&held.size?Math.sin(time*25)*.6:0),1.45,facing)
}
function hud(){ $('#badge').textContent=collected.size+' / '+trail.length+' étoiles' }
function state(next){mode=next;held.clear();$('#panel').hidden=next==='play';$('.controls').hidden=next!=='play';$('#pause').hidden=next!=='play';if(next==='play')hud();
if(next==='pause'||next==='win'){const win=next==='win';$('h1').innerHTML=win?'Bravo, <i>princesse !</i>':'Petite <i>pause</i>';$('#caption').textContent=win?'Tu as rejoint le château avec '+collected.size+' étoile'+(collected.size===1?'':'s')+' !':'Le jardin t’attend.';$('#action').textContent=win?'↻ Rejouer':'▶ Continuer';$('#action').focus()}}
$('#action').onclick=()=>{unlock();if(mode!=='pause'){x=28;y=ground;vy=0;grounded=true;collected.clear();burst=[];facing=1}state('play');tone(523)};
$('#pause').onclick=()=>state('pause');$('#sound').onclick=()=>{unlock();sound=!sound;$('#sound').textContent=sound?'♫':'♩̸';$('#sound').setAttribute('aria-pressed',sound);$('#sound').setAttribute('aria-label',sound?'Couper le son':'Activer le son');tone(660)};
function jump(){if(mode==='play'&&grounded){grounded=false;vy=-153;tone(400,.1);tone(560,.13,.07)}}
for(const id of ['left','right','jump']){const b=$('#'+id);b.onpointerdown=e=>{if(mode!=='play')return;e.preventDefault();b.setPointerCapture(e.pointerId);if(id==='jump')jump();else held.set(e.pointerId,id)};b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>held.delete(e.pointerId);b.onclick=e=>{if(id==='jump'&&e.detail===0)jump()}}
onkeydown=e=>{if(mode!=='play')return;if(['ArrowLeft','ArrowRight','ArrowUp',' '].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft'||e.key==='ArrowRight')held.set(e.key,e.key==='ArrowLeft'?'left':'right');else if(!e.repeat)jump()}if(e.key==='Escape')state('pause')};onkeyup=e=>held.delete(e.key);
function autoPause(){if(mode==='play')state('pause')}onblur=autoPause;document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause()});
function update(dt){const dirs=[...held.values()],d=Number(dirs.includes('right'))-Number(dirs.includes('left'));if(d)facing=d;x=Math.max(8,Math.min(finish,x+d*77*dt));const prev=y;vy+=345*dt;y+=vy*dt;grounded=false;
for(const [lx,ly,width] of [...ledges,[0,ground,finish+80]])if(vy>=0&&prev<=ly+.01&&y>=ly&&x>=lx-3&&x<=lx+width+3){y=ly;vy=0;grounded=true;break}
trail.forEach(([sx,sy],i)=>{if(!collected.has(i)&&Math.abs(x-sx)<10&&Math.abs(y-11-sy)<15){collected.add(i);hud();tone(660);tone(880,.15,.09);for(let j=0;j<8;j++)burst.push({x:sx,y:sy,dx:Math.cos(j)*18,dy:Math.sin(j)*20-10,life:.45})}});
burst=burst.filter(p=>p.life>0);for(const p of burst){p.x+=p.dx*dt;p.y+=p.dy*dt;p.life-=dt}
if(x>=finish-3){state('win');[523,659,784,1046].forEach((f,i)=>tone(f,.27,i*.13))}}
function frame(ms){const dt=Math.min((ms-last)/1000,.04);last=ms;time+=dt;if(mode==='play')update(dt);render();requestAnimationFrame(frame)}requestAnimationFrame(frame);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
