'use strict';
/* ════════════════════════════════════════════
   与童年相约 · 动画 — script.js v3（竖向运镜版）
   九幕站台沿纵轴排布，站间距 = φ×屏高；相机匀速上移，
   画面如瀑布向上滑动，新的一幕自下方推入。
   每幕 3 秒的快节奏；到达站台时触发特效：
   光圈扩散 + 粒子迸溅 + 镜头震动 + 流星增亮。
   全片不可暂停，循环放映。
   ════════════════════════════════════════════ */
const cv=document.getElementById('sky');
const ctx=cv.getContext('2d');
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const PHI=1.6180339887;
let W=0,H=0,DPR=1,t=0,last=0;

/* ── 场景天幕参数表 ── */
const SCENES={
  ink:     {bg0:'#060a1c',bg1:'#0e1736',stars:1.0, clouds:2,fireflies:0,  motes:0,  bats:0,dragons:0,sun:0,   meteors:0,   h1:.5, h2:.85,trees:0,  milky:.3,  dust:1, mist:.35,snow:0, birds:0},
  sand:    {bg0:'#0d1a3d',bg1:'#213a6e',stars:.2, clouds:3,fireflies:0,  motes:0,  bats:0,dragons:2,sun:1,   meteors:0,   h1:.6, h2:1,  trees:0,  milky:0,   dust:1, mist:0,  snow:1, birds:0},
  stream:  {bg0:'#0c1836',bg1:'#1d3260',stars:.25,clouds:2,fireflies:0,  motes:0,  bats:0,dragons:3,sun:.7,  meteors:0,   h1:.7, h2:1,  trees:1,  milky:0,   dust:1, mist:.15,snow:0, birds:.4},
  bag:     {bg0:'#070b1e',bg1:'#0f1833',stars:.5, clouds:0,fireflies:0,  motes:30, bats:0,dragons:0,sun:0,   meteors:0,   h1:.15,h2:.3, trees:0,  milky:.2,  dust:1, mist:0,  snow:0, birds:0},
  sieve:   {bg0:'#080d22',bg1:'#142044',stars:.75,clouds:0,fireflies:3,  motes:16, bats:0,dragons:0,sun:0,   meteors:0,   h1:.2, h2:.4, trees:0,  milky:.35, dust:1, mist:0,  snow:0, birds:.3},
  street:  {bg0:'#0a1028',bg1:'#16224a',stars:.6, clouds:0,fireflies:2,  motes:8,  bats:0,dragons:0,sun:0,   meteors:.15, h1:.25,h2:.45,trees:0,  milky:.35, dust:1, mist:0,  snow:0, birds:0},
  mountain:{bg0:'#091028',bg1:'#17274e',stars:.4, clouds:4,fireflies:0,  motes:0,  bats:0,dragons:8,sun:.35, meteors:0,   h1:1,  h2:1,  trees:.6, milky:.2,  dust:1, mist:1,  snow:0, birds:.6},
  night:   {bg0:'#05081a',bg1:'#0b1232',stars:1.2,clouds:0,fireflies:26, motes:0,  bats:4,dragons:0,sun:0,   meteors:1,   h1:.35,h2:.55,trees:0,  milky:1,   dust:1, mist:.1, snow:0, birds:1.4},
  ending:  {bg0:'#060a1c',bg1:'#0d1532',stars:1.0,clouds:0,fireflies:10, motes:0,  bats:1,dragons:0,sun:0,   meteors:.25, h1:.45,h2:.7, trees:0,  milky:.5,  dust:1, mist:.25,snow:0, birds:.8}
};

/* ── 时间轴：每幕 3 秒 ── */
const SCENE_DUR=3;
const TL=[['ink'],['sand'],['stream'],['bag'],['sieve'],['street'],['mountain'],['night'],['ending']];
const DUR=TL.map(()=>SCENE_DUR);
const TOTAL=DUR.reduce((a,b)=>a+b,0);
const OFFSETS={};
{ let acc=0; for(let i=0;i<TL.length;i++){ OFFSETS[TL[i][0]]=acc; acc+=DUR[i]; } }
const CENTER=TL.map((d,i)=>OFFSETS[d[0]]+DUR[i]/2);
const S_IDS=TL.map(d=>d[0]);
const LASTI=TL.length-1;
const NUMKEYS=Object.keys(SCENES.ink).filter(k=>k!=='bg0'&&k!=='bg1');
const DIR=TL.map((_,i)=>i%2?-1:1);
const RGBS={};
for(const k in SCENES) RGBS[k]={b0:hex2rgb(SCENES[k].bg0),b1:hex2rgb(SCENES[k].bg1)};
let tl=0,cur='ink';
const DT={x:0,v:0};

/* 黄金分割锚点（与 style.css 一致） */
const ANCH={
  ink:[.50,.44], sand:[.608,.40], stream:[.382,.58], bag:[.50,.42],
  sieve:[.605,.58], street:[.382,.48], mountain:[.605,.52],
  night:[.382,.50], ending:[.50,.56]
};

/* 定位参数 ?t=秒 ?s=场景id */
(function(){
  const q=new URLSearchParams(location.search);
  let seek=null;
  if(q.has('t')){ const v=parseFloat(q.get('t')); if(!isNaN(v)) seek=v; }
  else if(q.has('s')&&OFFSETS[q.get('s')]!==undefined){ seek=OFFSETS[q.get('s')]+0.01; }
  if(seek!==null) tl=Math.max(0,Math.min(seek,TOTAL-0.05));
})();

function hex2rgb(h){ const n=parseInt(h.slice(1),16); return [(n>>16)&255,(n>>8)&255,n&255]; }

function paramAt(tt){
  if(tt<=CENTER[0]) return snapParams(0);
  if(tt>=CENTER[LASTI]) return snapParams(LASTI);
  let j=0; while(j<LASTI-1&&tt>CENTER[j+1]) j++;
  let u=(tt-CENTER[j])/(CENTER[j+1]-CENTER[j]);
  u=u*u*(3-2*u);
  const A=SCENES[S_IDS[j]],B=SCENES[S_IDS[j+1]];
  const ra=RGBS[S_IDS[j]],rb=RGBS[S_IDS[j+1]];
  const n={}; for(const k of NUMKEYS) n[k]=A[k]+(B[k]-A[k])*u;
  return {n,
    b0:[ra.b0[0]+(rb.b0[0]-ra.b0[0])*u,ra.b0[1]+(rb.b0[1]-ra.b0[1])*u,ra.b0[2]+(rb.b0[2]-ra.b0[2])*u],
    b1:[ra.b1[0]+(rb.b1[0]-ra.b1[0])*u,ra.b1[1]+(rb.b1[1]-ra.b1[1])*u,ra.b1[2]+(rb.b1[2]-ra.b1[2])*u]};
}
function snapParams(i){
  const S=SCENES[S_IDS[i]]; const n={};
  for(const k of NUMKEYS) n[k]=S[k];
  return {n,b0:RGBS[S_IDS[i]].b0.slice(),b1:RGBS[S_IDS[i]].b1.slice()};
}
function nearestId(tt){
  let bi=0,bd=1e9;
  for(let i=0;i<=LASTI;i++){ const d=Math.abs(tt-CENTER[i]); if(d<bd){bd=d;bi=i;} }
  return S_IDS[bi];
}

/* 缓动中的可见值 */
const vis={};
for(const k of NUMKEYS) vis[k]=SCENES.ink[k];
vis.bg0=hex2rgb(SCENES.ink.bg0); vis.bg1=hex2rgb(SCENES.ink.bg1);

/* ── 粒子池 ── */
let stars=[],bandStars=[],clouds=[],fireflies=[],motes=[],bats=[],meteors=[],dragons=[];
let dust=[],grass=[],mistB=[],snow=[],birds=[];
let hills1=[],hills2=[];
const sun={rot:0};
let pmx=0,pmy=0,tmx=0,tmy=0;

function rand(a,b){ return a+Math.random()*(b-a); }
function rr(n){ return Math.round(n); }

function resize(){
  DPR=Math.min(window.devicePixelRatio||1,2);
  W=window.innerWidth; H=window.innerHeight;
  cv.width=rr(W*DPR); cv.height=rr(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  initSky();
}
function initSky(){
  stars=[];
  const n=rr(W*H/8200);
  for(let i=0;i<n;i++) stars.push({x:Math.random()*W,y:Math.random()*H*0.82,
    r:Math.random()<0.08?1.6:Math.random()*1.05+0.3,
    sp:rand(0.4,1.8),ph:Math.random()*Math.PI*2,big:Math.random()<0.07});
  bandStars=[];
  for(let i=0;i<110;i++){
    const p=i/110,bx=p*W*1.1-W*0.05,by=H*0.95-p*H*0.88;
    const a=Math.atan2(-H*0.88,W*1.1),jx=rand(-1,1)*rand(18,64),jy=rand(-1,1)*rand(18,64);
    bandStars.push({x:bx+Math.cos(a+Math.PI/2)*jx,y:by+Math.sin(a+Math.PI/2)*jy,r:rand(.3,.85),sp:rand(.6,2),ph:Math.random()*Math.PI*2});
  }
  hills1=genHills(0.90,42,86,2.2);
  hills2=genHills(0.80,60,120,3.2);
  grass=[];
  for(let i=0;i<150;i++) grass.push({x:Math.random()*W,h:rand(14,64),ph:Math.random()*Math.PI*2});
  grass.sort((a,b)=>a.h-b.h);
  mistB=[];
  for(let i=0;i<3;i++) mistB.push({y:rand(H*.3,H*.62),h:rand(28,64),s:rand(.6,1.3),vx:rand(6,14),x:-rand(0,W)});
}
function genHills(base,ampMin,ampMax,step){
  const pts=[];
  for(let x=0;x<=W+step;x+=step) pts.push({x,y:base*H-rand(ampMin,ampMax)*0.25*H});
  return pts;
}
function approach(arr,want,spawn){
  while(arr.length<want&&arr.length<420) arr.push(spawn());
  while(arr.length>want) arr.pop();
}
const spawnCloud =()=>({x:Math.random()*W,y:rand(H*0.06,H*0.5),s:rand(.7,1.6),vx:rand(4,10),seed:Math.random()*Math.PI*2});
const spawnFirefly=()=>({x:Math.random()*W,y:rand(H*0.15,H*0.9),vx:rand(-12,12),vy:rand(-12,12),ph:Math.random()*Math.PI*2,sp:rand(.8,2.2),seed:Math.random()*10,px:0,py:0});
const spawnMote  =()=>({x:Math.random()*W,y:Math.random()*H,vy:rand(6,16),ph:Math.random()*Math.PI*2});
const spawnBat   =()=>({x:Math.random()*W,y:rand(H*0.1,H*0.5),vx:rand(-30,30)||20,vy:rand(-14,14),ph:Math.random()*Math.PI*2});
const spawnDragon=()=>({x:Math.random()*W,y:rand(H*0.2,H*0.7),vx:rand(-26,26),vy:rand(-10,10),ph:Math.random()*Math.PI*2});
const spawnDust  =()=>({x:Math.random()*W,y:Math.random()*H,vy:rand(3,9),ph:Math.random()*Math.PI*2,r:rand(.6,1.5)});
const spawnSnow  =()=>({x:Math.random()*W,y:Math.random()*H,vy:rand(18,44),r:rand(1,2.6),sw:rand(.6,1.6),ph:Math.random()*Math.PI*2});
const spawnBird  =()=>({x:Math.random()*W,y:rand(H*0.22,H*0.55),vx:-rand(12,24),ph:Math.random()*Math.PI*2});

/* ════════════════ 绘制 ════════════════ */
function drawMilky(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha=a*0.05;
  ctx.strokeStyle='rgba(190,210,255,.9)'; ctx.lineWidth=W*0.3; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(-W*0.1,H*1.02); ctx.lineTo(W*1.1,-H*0.02); ctx.stroke();
  ctx.globalAlpha=a;
  for(const s of bandStars){
    const tw=.4+.6*Math.abs(Math.sin(t*s.sp+s.ph));
    ctx.globalAlpha=a*tw*.8; ctx.fillStyle='#cfe0ff';
    ctx.beginPath(); ctx.arc(s.x+pmx*8,s.y+pmy*5,s.r,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawStars(a){
  if(a<=0.02) return;
  ctx.save(); ctx.translate(pmx*6,pmy*4);
  for(const s of stars){
    const tw=.45+.55*Math.abs(Math.sin(t*(s.sp+fxGlow*2)+s.ph));
    ctx.globalAlpha=a*tw; ctx.fillStyle=s.big?'#ffe9b0':'#dfe8ff';
    ctx.beginPath(); ctx.arc(s.x,s.y,s.r,0,7); ctx.fill();
    if(s.big){ ctx.globalAlpha=a*tw*.7; ctx.strokeStyle='#ffe9b0'; ctx.lineWidth=.6;
      ctx.beginPath(); ctx.moveTo(s.x-4,s.y); ctx.lineTo(s.x+4,s.y);
      ctx.moveTo(s.x,s.y-4); ctx.lineTo(s.x,s.y+4); ctx.stroke(); }
  }
  ctx.restore();
}
function drawHills(a1,a2){
  if(a1<=0.015&&a2<=0.015) return;
  const off1=(-pmx*14)%W, off2=(-pmx*9)%W;
  ctx.save();
  if(a2>0.015){ ctx.globalAlpha=a2; ctx.fillStyle='rgba(96,120,190,.11)';
    for(const dx of[-off2,W-off2]){ ctx.beginPath(); ctx.moveTo(dx,H);
      for(const p of hills1) ctx.lineTo(dx+p.x,p.y); ctx.lineTo(dx+W,H); ctx.closePath(); ctx.fill(); } }
  if(a1>0.015){ ctx.globalAlpha=a1; ctx.fillStyle='rgba(26,36,74,.32)';
    for(const dx of[-off1,W-off1]){ ctx.beginPath(); ctx.moveTo(dx,H);
      for(const p of hills2) ctx.lineTo(dx+p.x,p.y); ctx.lineTo(dx+W,H); ctx.closePath(); ctx.fill(); } }
  ctx.restore();
}
function drawMist(a){
  if(a<=0.015) return;
  ctx.save(); ctx.globalAlpha=a*.55;
  for(const m of mistB){
    m.x+=m.vx*0.016*(RM?0:1); if(m.x>W+320)m.x=-320;
    const cx=m.x+130*m.s;
    const g=ctx.createLinearGradient(m.x,0,m.x+260*m.s,0);
    g.addColorStop(0,'rgba(190,205,235,0)'); g.addColorStop(.5,'rgba(190,205,235,.055)'); g.addColorStop(1,'rgba(190,205,235,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(cx,m.y,130*m.s,m.h,0,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawTrees(a){
  if(a<=0.02) return;
  const tx=W*0.085,ty=H*0.86;   /* 角落远景树，避开站台主体锚点 */
  const g=ctx.createRadialGradient(tx,ty-36,6,tx,ty-36,140);
  g.addColorStop(0,`rgba(255,205,130,${.10*a})`); g.addColorStop(1,'rgba(255,205,130,0)');
  ctx.save(); ctx.globalAlpha=a;
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(tx,ty-36,140,0,7); ctx.fill();
  ctx.fillStyle='rgba(13,19,42,.95)'; ctx.strokeStyle='rgba(13,19,42,.95)'; ctx.lineCap='round';
  ctx.lineWidth=5.4; ctx.beginPath(); ctx.moveTo(tx,ty+4); ctx.quadraticCurveTo(tx+5,ty-44,tx-2,ty-70); ctx.stroke();
  ctx.lineWidth=3.6; ctx.beginPath(); ctx.moveTo(tx-2,ty-60); ctx.quadraticCurveTo(tx+16,ty-64,tx+26,ty-58); ctx.stroke();
  for(let i=0;i<3;i++){ const fy=ty-78-i*27,s=24-i*4;
    ctx.beginPath(); ctx.arc(tx+(i%2?12:-6),fy,s,0,7); ctx.arc(tx-(i%2?8:3),fy-8,s-5,0,7); ctx.fill(); }
  const sway=Math.sin(t*1.2)*1.4;
  ctx.strokeStyle='rgba(240,201,138,.9)'; ctx.fillStyle='rgba(240,201,138,.9)';
  ctx.beginPath(); ctx.arc(tx+25+sway,ty-72,4,0,7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(tx+22+sway,ty-59,4.6,5.8,0,0,7); ctx.fill();
  ctx.lineWidth=2.2; ctx.beginPath();
  ctx.moveTo(tx+20+sway,ty-54); ctx.lineTo(tx+17+sway,ty-41);
  ctx.moveTo(tx+24+sway,ty-54); ctx.lineTo(tx+28+sway,ty-42); ctx.stroke();
  ctx.restore();
}
function drawSun(a){
  if(a<=0.02) return;
  const x=W*0.8,y=H*0.15,R=32;
  sun.rot+=0.004*(RM?0:1);
  ctx.save(); ctx.globalAlpha=a;
  const hz=ctx.createRadialGradient(x,y,10,x,y,R*3);
  hz.addColorStop(0,'rgba(255,215,120,.3)'); hz.addColorStop(1,'rgba(255,215,120,0)');
  ctx.fillStyle=hz; ctx.beginPath(); ctx.arc(x,y,R*3,0,7); ctx.fill();
  ctx.save(); ctx.translate(x,y); ctx.rotate(sun.rot);
  ctx.strokeStyle='rgba(255,214,120,.72)'; ctx.lineWidth=3; ctx.lineCap='round';
  for(let i=0;i<10;i++){ const ang=i*Math.PI/5;
    const ext=R+13+Math.sin(t*2+i)*2;
    ctx.beginPath(); ctx.moveTo(Math.cos(ang)*R,Math.sin(ang)*R);
    ctx.lineTo(Math.cos(ang)*ext,Math.sin(ang)*ext); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle='#ffd97a'; ctx.beginPath(); ctx.arc(x,y,R,0,7); ctx.fill();
  ctx.strokeStyle='#c98f2e'; ctx.lineWidth=2.4; ctx.beginPath(); ctx.arc(x,y,R-1.5,0,7); ctx.stroke();
  ctx.restore();
}
function drawClouds(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha=a;
  for(const c of clouds){
    c.x+=c.vx*0.016*(RM?0:1); if(c.x>W+160)c.x=-160;
    c.y-=6*0.016*(RM?0:1); if(c.y<-120)c.y=H+100;   /* 云随竖向运镜缓缓上流 */
    const cx=c.x+pmx*9,wob=Math.sin(t*0.5+c.seed)*4;
    ctx.fillStyle='rgba(224,232,255,.11)';
    ctx.beginPath();
    ctx.arc(cx,c.y+wob,46*c.s,0,7); ctx.arc(cx+38*c.s,c.y-12*c.s+wob,34*c.s,0,7);
    ctx.arc(cx+80*c.s,c.y+wob,42*c.s,0,7); ctx.arc(cx+40*c.s,c.y+14*c.s+wob,40*c.s,0,7);
    ctx.fill();
    ctx.fillStyle='rgba(240,246,255,.05)';
    ctx.beginPath(); ctx.arc(cx+14*c.s,c.y-6*c.s+wob,22*c.s,0,7); ctx.arc(cx+52*c.s,c.y-10*c.s+wob,18*c.s,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawDragons(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha=a;
  for(const d of dragons){
    d.x+=d.vx*0.016*(RM?0:1); d.y+=(d.vy-14)*0.016*(RM?0:1);
    if(d.x<-40)d.x=W+30; if(d.x>W+40)d.x=-30;
    if(d.y<-40)d.y=H+20; if(d.y>H+40)d.y=-20;
    const flap=Math.sin(t*10+d.ph);
    ctx.save(); ctx.translate(d.x,d.y);
    ctx.rotate(Math.atan2(d.vy||1,Math.abs(d.vx)||2)*.5);
    ctx.strokeStyle='rgba(168,230,184,.9)'; ctx.lineWidth=1.6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-9,0); ctx.lineTo(10,0); ctx.stroke();
    ctx.fillStyle='rgba(160,235,180,.35)';
    ctx.beginPath(); ctx.ellipse(-2,-3,6.2,2.8*Math.abs(flap)+.6,-.35,0,7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3.4,-3,6.2,2.8*Math.abs(flap)+.6,.35,0,7); ctx.fill();
    ctx.fillStyle='rgba(168,230,184,.9)'; ctx.beginPath(); ctx.arc(10.5,0,1.4,0,7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawSnow(a){
  if(a<=0.01) return;
  ctx.save();
  for(const f of snow){
    f.y+=f.vy*0.016*(RM?0:1); f.x+=Math.sin(t*f.sw+f.ph)*.5;
    if(f.y>H+6)f.y=-6; if(f.x<-6)f.x=W+5; if(f.x>W+6)f.x=-5;
    ctx.globalAlpha=a*(.3+.4*Math.abs(Math.sin(t*.8+f.ph)));
    ctx.fillStyle='#eef4ff';
    ctx.beginPath(); ctx.arc(f.x,f.y,f.r,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawBirds(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha=a;
  ctx.strokeStyle='rgba(200,214,240,.62)'; ctx.lineCap='round'; ctx.lineWidth=1.5;
  for(const b of birds){
    b.x+=b.vx*0.016*(RM?0:1);
    b.y+=Math.sin(t*.9+b.ph)*.22;
    if(b.x<-30){b.x=W+25;b.y=rand(H*0.22,H*0.55);}
    const w=Math.sin(t*7+b.ph);
    ctx.beginPath();
    ctx.moveTo(b.x-6,b.y-w*3);
    ctx.quadraticCurveTo(b.x-2,b.y-1,b.x,b.y);
    ctx.quadraticCurveTo(b.x+2,b.y-1,b.x+6,b.y-w*3);
    ctx.stroke();
  }
  ctx.restore();
}
function drawFireflies(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha=a;
  ctx.globalCompositeOperation='lighter';
  for(const f of fireflies){
    f.px=f.x; f.py=f.y;
    f.x+=(f.vx+Math.sin(t*0.9+f.seed)*14)*0.016*(RM?0:1);
    f.y+=(f.vy+Math.cos(t*0.7+f.seed*2)*14)*0.016*(RM?0:1);
    if(f.x<-30)f.x=W+20; if(f.x>W+30)f.x=-20;
    if(f.y<-30)f.y=H+20; if(f.y>H+30)f.y=-20;
    const glow=.5+.5*Math.sin(t*f.sp*2.4+f.ph);
    const Rr=7+glow*7;
    if(glow>.55){ ctx.strokeStyle=`rgba(255,200,90,${.22*glow})`; ctx.lineWidth=1.4; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(f.px,f.py); ctx.lineTo(f.x,f.y); ctx.stroke(); }
    const g=ctx.createRadialGradient(f.x,f.y,0.5,f.x,f.y,Rr);
    g.addColorStop(0,`rgba(255,240,180,${.85*glow+.15})`);
    g.addColorStop(.4,`rgba(255,200,90,${.4*glow})`);
    g.addColorStop(1,'rgba(255,190,80,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(f.x,f.y,Rr,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawMotes(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='#ffd98a';
  for(const m of motes){
    m.y+=m.vy*0.016*(RM?0:1); if(m.y>H+10)m.y=-10;
    m.x+=Math.sin(t*0.8+m.ph)*0.12*(RM?0:1);
    ctx.globalAlpha=a*(.12+.18*Math.abs(Math.sin(t*1.4+m.ph)));
    ctx.beginPath(); ctx.arc(m.x,m.y,1.1,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawDust(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='#ffe9c8';
  for(const m of dust){
    m.y-=m.vy*0.016*(RM?0:1); if(m.y<-10)m.y=H+10;
    m.x+=(Math.sin(t*0.5+m.ph)*0.4+pmx*2)*0.016*(RM?0:1);
    ctx.globalAlpha=a*(.05+.07*Math.abs(Math.sin(t*.9+m.ph)));
    ctx.beginPath(); ctx.arc(m.x,m.y,m.r,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawBats(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha=a;
  for(const b of bats){
    b.x+=b.vx*0.016*(RM?0:1);
    b.y+=(b.vy+Math.sin(t*1.3+b.ph)*16)*0.016*(RM?0:1);
    if(Math.random()<0.004){b.vx=rand(-34,34);b.vy=rand(-16,16);}
    if(b.x<-30)b.x=W+20; if(b.x>W+30)b.x=-20;
    if(b.y<-30)b.y=H+20; if(b.y>H+30)b.y=-20;
    const w=Math.sin(t*15+b.ph);
    ctx.fillStyle='rgba(16,20,38,.92)';
    ctx.beginPath();
    ctx.moveTo(b.x-8,b.y);
    ctx.quadraticCurveTo(b.x-6,b.y-7*w,b.x-3,b.y-1);
    ctx.quadraticCurveTo(b.x-1,b.y-6*w,b.x+1,b.y);
    ctx.quadraticCurveTo(b.x+3,b.y-6*w,b.x+5,b.y-1);
    ctx.quadraticCurveTo(b.x+8,b.y-7*w,b.x+10,b.y);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x+3.4,b.y-1.4,1.3,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawMeteors(a){
  if(a<=0.01) return;
  if(Math.random()<a*0.02*(1+fxGlow*1.6)*(RM?0:1)&&meteors.length<4){
    meteors.push({x:rand(W*0.2,W*0.9),y:rand(0,H*0.25),vx:rand(-250,-130),vy:rand(90,170),life:1});
  }
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(let i=meteors.length-1;i>=0;i--){
    const m=meteors[i];
    m.x+=m.vx*0.016*(RM?0:1); m.y+=m.vy*0.016*(RM?0:1); m.life-=0.008;
    if(m.life<=0||m.y>H+20){meteors.splice(i,1);continue;}
    const g=ctx.createLinearGradient(m.x,m.y,m.x-m.vx*0.06,m.y-m.vy*0.06);
    g.addColorStop(0,`rgba(255,244,200,${0.9*m.life})`); g.addColorStop(1,'rgba(255,244,200,0)');
    ctx.strokeStyle=g; ctx.lineWidth=1.6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(m.x,m.y); ctx.lineTo(m.x-m.vx*0.06,m.y-m.vy*0.06); ctx.stroke();
  }
  ctx.restore();
}

/* ── 到达特效：光圈 / 迸溅粒子 ── */
let fxGlow=0, shake=0;
const fxBursts=[], fxRings=[];
const FX_PAL=['#ffd97a','#ff8a7a','#8fd694','#7ec8ff','#ffb3c6','#b9a6ff'];
function fireArrival(px,py){
  for(const r of fxRings) fxRings.push===undefined;
  fxRings.push({x:px,y:py,r:8,a:.55});
  for(let i=0;i<16;i++){
    const ang=rand(0,Math.PI*2), sp=rand(60,220);
    fxBursts.push({x:px,y:py,vx:Math.cos(ang)*sp,vy:Math.sin(ang)*sp-60,
      life:rand(.5,.9),c:FX_PAL[Math.floor(rand(0,FX_PAL.length))],r:rand(1.4,3)});
  }
  shake=RM?0:0.75; fxGlow=1;
  sparkle();
}
function drawFx(dt){
  ctx.save(); ctx.globalCompositeOperation='lighter';
  for(let i=fxRings.length-1;i>=0;i--){
    const r=fxRings[i];
    r.r+=340*dt; r.a-=dt*1.35;
    if(r.a<=0){fxRings.splice(i,1);continue;}
    ctx.globalAlpha=r.a; ctx.strokeStyle='#ffe9b0'; ctx.lineWidth=2.2;
    ctx.beginPath(); ctx.arc(r.x,r.y,r.r,0,7); ctx.stroke();
  }
  for(let i=fxBursts.length-1;i>=0;i--){
    const p=fxBursts[i];
    p.vy+=420*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt*1.25;
    if(p.life<=0){fxBursts.splice(i,1);continue;}
    ctx.globalAlpha=Math.min(1,p.life*1.6); ctx.fillStyle=p.c;
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,7); ctx.fill();
  }
  ctx.restore();
}

/* 鹭鸶：骑在终章站台上，随相机一起被推移（竖向） */
const egret={ox:0,oy:0,state:'perched',phase:0,alpha:1,vx:0,vy:0,tufts:[-1.6,2.2,-2.4,1.8,-1.2]};
let egretFled=false;
let endDx=0,endSway=0,endPres=0;
function drawEgret(){
  if(egret.state==='perched'&&endPres<=0.03) return;
  const x=W*0.22+endSway*0.4+egret.ox;   /* 左下田埂，避开天使主体 */
  const y=H*0.80+endDx+egret.oy;
  ctx.save(); ctx.globalAlpha=egret.alpha;
  ctx.fillStyle='rgba(15,23,50,.8)';
  ctx.beginPath(); ctx.ellipse(x,y+2,52,9,0,0,7); ctx.fill();
  ctx.strokeStyle='rgba(126,180,150,.5)'; ctx.lineWidth=1.6; ctx.lineCap='round';
  for(let i=-2;i<=2;i++){
    const gx=x+i*18+egret.tufts[i+2];
    ctx.beginPath(); ctx.moveTo(gx,y+2);
    ctx.quadraticCurveTo(gx-3+Math.sin(egret.phase+i)*1.5,y-8,gx+2,y-14); ctx.stroke();
  }
  if(egret.state==='perched'){
    egret.phase+=0.02*(RM?0:1);
    const bob=Math.sin(egret.phase)*2.2;
    ctx.strokeStyle='rgba(240,242,250,.92)'; ctx.lineWidth=2.2; ctx.lineJoin='round';
    ctx.beginPath(); ctx.moveTo(x-5,y); ctx.lineTo(x-7,y+13); ctx.lineTo(x-3,y+24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+5,y); ctx.lineTo(x+7,y+12); ctx.lineTo(x+4,y+24); ctx.stroke();
    ctx.fillStyle='rgba(244,246,252,.94)';
    ctx.beginPath(); ctx.ellipse(x,y-16,14,9.5,-0.12,0,7); ctx.fill();
    ctx.strokeStyle='rgba(244,246,252,.9)';
    ctx.beginPath(); ctx.moveTo(x-12,y-17); ctx.quadraticCurveTo(x-22,y-20,x-19,y-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-11,y-12); ctx.quadraticCurveTo(x-19,y-14,x-17,y-5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+9,y-22);
    ctx.quadraticCurveTo(x+21,y-32+bob,x+15,y-46+bob); ctx.stroke();
    ctx.beginPath(); ctx.arc(x+14,y-48+bob,4.2,0,7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x+18,y-48+bob); ctx.lineTo(x+26,y-46+bob); ctx.stroke();
    ctx.fillStyle='rgba(20,26,48,1)';
    ctx.beginPath(); ctx.arc(x+15.4,y-49.4+bob,.9,0,7); ctx.fill();
    ctx.globalAlpha=egret.alpha*.14; ctx.fillStyle='#dfe8ff';
    ctx.beginPath(); ctx.ellipse(x+4,y+26,22,3,0,0,7); ctx.fill();
  } else {
    egret.ox+=egret.vx*0.016; egret.oy+=egret.vy*0.016;
    egret.vy-=.32; egret.alpha-=.011;
    const bx=x+egret.ox,by=y+egret.oy;
    const w=Math.sin(t*24);
    ctx.strokeStyle=`rgba(244,246,252,${egret.alpha})`; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(bx-4,by-8);
    ctx.quadraticCurveTo(bx-7,by-20*w,bx,by-15);
    ctx.quadraticCurveTo(bx+9,by-26*w,bx+7,by-9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx+11,by-16);
    ctx.quadraticCurveTo(bx+18,by-30*w,bx+24,by-20);
    ctx.quadraticCurveTo(bx+16,by-10,bx+13,by-13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx-2,by); ctx.lineTo(bx-3,by+14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx+5,by); ctx.lineTo(bx+6,by+13); ctx.stroke();
    if(egret.alpha<=0.03) egret.state='gone';
  }
  ctx.restore();
}
function resetEgret(){ egret.ox=0; egret.oy=0; egret.state='perched'; egret.alpha=1; egret.vx=0; egret.vy=0; egretFled=false; }
function fleeEgret(){ if(egret.state!=='perched')return; egret.state='flee'; egret.vx=rand(130,200); egret.vy=-70; pluck(); }

function drawGrass(){
  ctx.save();
  ctx.fillStyle='rgba(4,7,18,.88)';
  ctx.beginPath(); ctx.moveTo(0,H);
  for(const g of grass){
    const sw=Math.sin(t*1.1+g.ph)*3+pmx*2;
    ctx.quadraticCurveTo(g.x+sw*.4,H-g.h*.6,g.x+sw,H-g.h);
    ctx.lineTo(g.x+sw+1,H);
  }
  ctx.lineTo(W,H); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ════════════════ 声音引擎 ════════════════ */
let AC=null,masterG=null,audioOn=false,audioInit=false,soundSeen=false;
const SND_TGT={
  ink:{wind:.45,water:0,cicada:0,chirp:0,sparkle:.25,pluck:.1},
  sand:{wind:.3,water:0,cicada:.75,chirp:0,sparkle:0,pluck:.08},
  stream:{wind:.35,water:.8,cicada:.5,chirp:0,sparkle:0,pluck:.1},
  bag:{wind:.4,water:0,cicada:.15,chirp:.1,sparkle:0,pluck:.06},
  sieve:{wind:.35,water:0,cicada:.05,chirp:.15,sparkle:.15,pluck:.08},
  street:{wind:.35,water:0,cicada:.05,chirp:.1,sparkle:.1,pluck:.06},
  mountain:{wind:.8,water:0,cicada:.3,chirp:.08,sparkle:0,pluck:.08},
  night:{wind:.5,water:0,cicada:.05,chirp:.8,sparkle:.5,pluck:.12},
  ending:{wind:.45,water:0,cicada:0,chirp:.5,sparkle:.4,pluck:.18}
};
const SND_CUR={wind:0,water:0,cicada:0,chirp:0,sparkle:0,pluck:0};
const sndBtn=document.getElementById('sndBtn');

function initAudio(){
  if(audioInit) return; audioInit=true;
  const ACtor=window.AudioContext||window.webkitAudioContext;
  if(!ACtor) return;
  AC=new ACtor();
  masterG=AC.createGain(); masterG.gain.value=0; masterG.connect(AC.destination);
  const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate);
  const nd=nb.getChannelData(0);
  for(let i=0;i<nd.length;i++) nd[i]=Math.random()*2-1;
  const wsrc=AC.createBufferSource(); wsrc.buffer=nb; wsrc.loop=true;
  const wlp=AC.createBiquadFilter(); wlp.type='lowpass'; wlp.frequency.value=520; wlp.Q.value=.55;
  const wg=AC.createGain(); wg.gain.value=0;
  const wlfo=AC.createOscillator(); wlfo.frequency.value=.11;
  const wlfoG=AC.createGain(); wlfoG.gain.value=220;
  wlfo.connect(wlfoG); wlfoG.connect(wlp.frequency); wlfo.start();
  wsrc.connect(wlp); wlp.connect(wg); wg.connect(masterG); wsrc.start();
  const wasrc=AC.createBufferSource(); wasrc.buffer=nb; wasrc.loop=true;
  const wbp=AC.createBiquadFilter(); wbp.type='bandpass'; wbp.frequency.value=760; wbp.Q.value=1.1;
  const wag=AC.createGain(); wag.gain.value=0;
  const walfo=AC.createOscillator(); walfo.frequency.value=.19;
  const walfoG=AC.createGain(); walfoG.gain.value=.05;
  walfo.connect(walfoG); walfoG.connect(wag.gain); walfo.start();
  wasrc.connect(wbp); wbp.connect(wag); wag.connect(masterG); wasrc.start();
  const cg=AC.createGain(); cg.gain.value=0;
  const cbp=AC.createBiquadFilter(); cbp.type='lowpass'; cbp.frequency.value=5600; cbp.Q.value=.8;
  cg.connect(cbp); cbp.connect(masterG);
  const c1=AC.createOscillator(); c1.type='sawtooth'; c1.frequency.value=5200;
  const c2=AC.createOscillator(); c2.type='sawtooth'; c2.frequency.value=6100;
  const cog=AC.createGain(); cog.gain.value=.05;
  c1.connect(cog); c2.connect(cog); cog.connect(cg);
  const cam=AC.createOscillator(); cam.frequency.value=27;
  const camG=AC.createGain(); camG.gain.value=.038;
  cam.connect(camG); camG.connect(cog.gain); cam.start();
  c1.start(); c2.start();
}
function chirp(){
  if(!AC||masterG.gain.value<=0.001) return;
  const o=AC.createOscillator(); o.type='sine'; o.frequency.value=rand(3800,4700);
  const g=AC.createGain(); g.gain.setValueAtTime(0,AC.currentTime);
  g.gain.linearRampToValueAtTime(.02,AC.currentTime+.008);
  g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.07);
  o.connect(g); g.connect(masterG); o.start(); o.stop(AC.currentTime+.09);
}
function sparkle(){
  if(!AC||masterG.gain.value<=0.001) return;
  const o=AC.createOscillator(); o.type='sine'; o.frequency.value=rand(900,1700);
  const g=AC.createGain(); g.gain.setValueAtTime(0,AC.currentTime);
  g.gain.linearRampToValueAtTime(.02,AC.currentTime+.01);
  g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+.5);
  o.connect(g); g.connect(masterG); o.start(); o.stop(AC.currentTime+.55);
}
const PENTA=[523.25,587.33,659.25,783.99,880.0,1046.5];
function pluck(){
  if(!AC||masterG.gain.value<=0.001) return;
  const f=PENTA[Math.floor(Math.random()*PENTA.length)];
  const o=AC.createOscillator(); o.type='sine'; o.frequency.value=f;
  const o2=AC.createOscillator(); o2.type='sine'; o2.frequency.value=f*2;
  const g=AC.createGain(); g.gain.setValueAtTime(0,AC.currentTime);
  g.gain.linearRampToValueAtTime(.022,AC.currentTime+.015);
  g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+1.6);
  const g2=AC.createGain(); g2.gain.value=.18;
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(masterG);
  o.start(); o2.start(); o.stop(AC.currentTime+1.7); o2.stop(AC.currentTime+1.7);
}
let sndTimer=0;
function updateAudio(dt){
  if(!AC) return;
  const tgt=SND_TGT[cur]||SND_TGT.ink;
  for(const k in SND_CUR) SND_CUR[k]+=(tgt[k]-SND_CUR[k])*0.06;
  SND.wind.gain.value=SND_CUR.wind*0.16;
  SND.water.gain.value=SND_CUR.water*0.2;
  SND.cicada.gain.value=SND_CUR.cicada*0.06;
  sndTimer+=dt;
  if(sndTimer>.18){ sndTimer=0;
    if(Math.random()<SND_CUR.chirp*.16) chirp();
    if(Math.random()<SND_CUR.sparkle*.12) sparkle();
    if(Math.random()<SND_CUR.pluck*.12) pluck(); }
}
function setSound(on){
  if(!AC) return;
  audioOn=on;
  const g=masterG.gain;
  g.cancelScheduledValues(AC.currentTime);
  g.setTargetAtTime(on?0.4:0,AC.currentTime,.35);
  sndBtn.classList.toggle('on',on);
  sndBtn.textContent=on?'🔊':'🔇';
  if(on){ if(AC.state==='suspended') AC.resume(); } else AC.suspend();
}
function kickAudio(){
  if(!AC) initAudio();
  if(AC&&AC.state==='suspended'&&audioOn) AC.resume();
  if(!soundSeen){ soundSeen=true; setSound(true); }
}
sndBtn.addEventListener('click',()=>{ if(!AC) initAudio();
  if(!audioOn&&AC&&AC.state==='suspended') AC.resume(); setSound(!audioOn); });
['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,kickAudio,{passive:true}));

/* ══════════ 竖向传送带：站台元素与在场弹簧 ══════════ */
const S_EL={},S_SQ=[],S_SHOWN=[];
document.querySelectorAll('.scene').forEach(el=>{
  S_EL[el.dataset.scene]=el; S_SQ.push({x:0,v:0,dx:0,sway:0}); S_SHOWN.push(false);
});
function setShown(i,on){
  if(S_SHOWN[i]===on) return;
  S_SHOWN[i]=on;
  const el=S_EL[S_IDS[i]];
  if(on){
    el.querySelectorAll('.rv').forEach(r=>r.classList.remove('in'));
    void el.offsetWidth;
    el.classList.add('play');
    el.querySelectorAll('.rv').forEach(r=>r.classList.add('in'));
  }else{
    el.classList.remove('play');
    el.querySelectorAll('.rv').forEach(r=>r.classList.remove('in'));
  }
}

/* ── 导轨 ── */
const rail=document.getElementById('rail');
const railBtns={};
TL.forEach(([id])=>{
  const b=document.createElement('button');
  b.className='rail-item';
  b.setAttribute('aria-label','章节 '+id);
  b.addEventListener('click',()=>{ tl=OFFSETS[id]+0.01; });
  rail.appendChild(b); railBtns[id]=b;
});

/* ── 控制（无暂停） ── */
const btnRestart=document.getElementById('btnRestart');
const bar=document.getElementById('progress');
btnRestart.addEventListener('click',()=>{ tl=0; });

/* 时间→站台纵向坐标：分段线性 */
function worldY(tt){
  if(tt<=CENTER[0]) return 0;
  if(tt>=CENTER[LASTI]){
    const u=(tt-CENTER[LASTI])/Math.max(0.001,TOTAL-CENTER[LASTI]);
    return LASTI*H*PHI+u*0.5*H*PHI;
  }
  let j=0; while(j<LASTI-1&&tt>CENTER[j+1]) j++;
  const u=(tt-CENTER[j])/(CENTER[j+1]-CENTER[j]);
  return (j+u)*H*PHI;
}

/* ══════════ 主循环 ══════════ */
let smoothVel=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min((now-last)/1000,0.05)||0.016; last=now;

  tl+=dt;
  if(tl>=TOTAL){ tl-=TOTAL; DT.x-=TOTAL; }

  /* 时间轴弹簧（跳幕滑行） */
  if(RM){ DT.x=tl; DT.v=0; }
  else{
    DT.v=(DT.v+(tl-DT.x)*0.09)*0.78;
    if(Math.abs(tl-DT.x)>2.5){ DT.x=tl; DT.v=0; } else DT.x+=DT.v;
    if(DT.x<0){ DT.x=0; DT.v=0; } if(DT.x>TOTAL){ DT.x=TOTAL; DT.v=0; }
  }
  smoothVel+=(((DT.x-(frame._pd||DT.x))/dt)-smoothVel)*0.12;
  frame._pd=DT.x;

  cur=nearestId(DT.x);

  const pt=paramAt(DT.x);
  for(const k of NUMKEYS) vis[k]+=(pt.n[k]-vis[k])*0.11;
  for(let i=0;i<3;i++){
    vis.bg0[i]+=(pt.b0[i]-vis.bg0[i])*0.11;
    vis.bg1[i]+=(pt.b1[i]-vis.bg1[i])*0.11;
  }

  /* 相机（竖向）+ 到达检测 + 震动 */
  let camY=worldY(DT.x)-pmy*26;
  camY+=Math.sin(now*0.09)*shake*8;
  const swayShake=Math.cos(now*0.11)*shake*5;
  shake*=0.86; fxGlow=Math.max(0,fxGlow-dt*1.1);

  const SPAC=H*PHI;
  for(let i=0;i<=LASTI;i++){
    const el=S_EL[S_IDS[i]];
    const dy=i*SPAC-camY;
    const nd=dy/SPAC;
    if(Math.abs(nd)>0.62){          /* 收紧窗口：相邻站台基本不共存 */
      if(el.style.display!=='none'){ el.style.display='none'; setShown(i,false); }
      S_SQ[i].x*=0.9; S_SQ[i].v=0;
      continue;
    }
    el.style.display='';
    const qraw=Math.max(0,1-Math.abs(nd)/0.55);
    const sp=S_SQ[i];
    if(RM){ sp.x=qraw; sp.v=0; }
    else { sp.v=(sp.v+(qraw-sp.x)*0.11)*0.78; sp.x+=sp.v; }
    const q=Math.max(0,Math.min(1.18,sp.x));
    const lean=Math.max(-1,Math.min(1,smoothVel*0.4))*1.6;
    const sway=Math.sin(nd*Math.PI)*W*0.035*DIR[i]+pmx*26+swayShake;
    const sc=0.86+0.14*q;
    const rot=-nd*3.2-pmx*1.6+lean;
    el.style.transform=`translate3d(${sway.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    el.style.opacity=Math.max(0,Math.min(1,q*1.6)).toFixed(3);
    sp.dx=dy; sp.sway=sway;
    if(q>0.45&&!S_SHOWN[i]) setShown(i,true);
    else if(q<0.05&&S_SHOWN[i]) setShown(i,false);
  }

  /* 到达特效：进入新站台的一瞬 */
  const near=nearestId(DT.x);
  if(near!==cur){
    const ni=S_IDS.indexOf(near);
    fireArrival(W*ANCH[near][0]+S_SQ[ni].sway,H*ANCH[near][1]+S_SQ[ni].dx);
    cur=near;
  }
  for(let i=0;i<=LASTI;i++)
    railBtns[S_IDS[i]].classList.toggle('on',S_IDS[i]===cur);

  /* 终章鹭鸶 */
  {
    const dyE=LASTI*SPAC-worldY(DT.x);
    endDx=dyE;
    endPres=Math.max(0,1-Math.abs(dyE/SPAC)/0.62);
    endSway=Math.sin(Math.max(-1,Math.min(1,dyE/SPAC))*Math.PI)*W*0.035*DIR[LASTI]+pmx*26+swayShake;
  }
  if(DT.x<CENTER[LASTI]-1.2&&(egret.state!=='perched'||egretFled)) resetEgret();
  if(DT.x>=OFFSETS.ending+1.5&&!egretFled){ egretFled=true; fleeEgret(); }

  bar.style.width=(Math.max(0,Math.min(1,DT.x/TOTAL))*100).toFixed(2)+'%';

  t+=dt*(RM?0:1);
  pmx+=(tmx-pmx)*0.05; pmy+=(tmy-pmy)*0.05;
  updateAudio(dt);

  approach(clouds,rr(vis.clouds),spawnCloud);
  approach(fireflies,rr(vis.fireflies),spawnFirefly);
  approach(motes,rr(vis.motes),spawnMote);
  approach(bats,rr(vis.bats),spawnBat);
  approach(dragons,rr(vis.dragons),spawnDragon);
  approach(dust,rr(vis.dust*26),spawnDust);
  approach(snow,rr(vis.snow*46),spawnSnow);
  approach(birds,rr(vis.birds*3),spawnBird);

  ctx.clearRect(0,0,W,H);
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,`rgb(${vis.bg0.map(Math.round).join(',')})`);
  bg.addColorStop(1,`rgb(${vis.bg1.map(Math.round).join(',')})`);
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);

  drawMilky(vis.milky);
  drawStars(vis.stars);
  drawMeteors(vis.meteors);
  drawHills(vis.h1,vis.h2);
  drawMist(vis.mist);
  drawTrees(vis.trees);
  drawClouds(vis.clouds);
  drawSun(vis.sun);
  drawDragons(vis.dragons);
  drawSnow(vis.snow);
  drawMotes(vis.motes);
  drawDust(vis.dust);
  drawBats(vis.bats);
  drawBirds(vis.birds);
  drawFireflies(vis.fireflies);
  drawFx(dt);
  drawEgret();
  drawGrass();
}

/* 启动：首帧快照目标场景 */
resize();
addEventListener('resize',resize);
addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse') return;
  tmx=e.clientX/W-.5; tmy=e.clientY/H-.5;
},{passive:true});
{
  const p0=paramAt(tl);
  for(const k of NUMKEYS) vis[k]=p0.n[k];
  vis.bg0=p0.b0.slice(); vis.bg1=p0.b1.slice();
  DT.x=tl; DT.v=0; cur=nearestId(tl);
}
requestAnimationFrame(frame);
