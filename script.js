'use strict';
/* ════════════════════════════════════════════
   与童年相约 · 深夜绘本 — script.js（幕布引擎 v2）
   ════════════════════════════════════════════ */
const cv = document.getElementById('sky');
const ctx = cv.getContext('2d');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let W = 0, H = 0, DPR = 1, t = 0, last = 0;

/* ── 场景参数表 ── */
const SCENES = {
  intro:   {bg0:'#060a1c',bg1:'#0e1736',stars:1.0,clouds:2,fireflies:0,  motes:0,  bats:0,dragons:0,sun:0,   meteors:0,   h1:.5, h2:.85,trees:0,  milky:.3,  egret:'perched'},
  sand:    {bg0:'#0d1a3d',bg1:'#213a6e',stars:.2, clouds:3,fireflies:0,  motes:0,  bats:0,dragons:2,sun:1,   meteors:0,   h1:.6, h2:1,  trees:0,  milky:0,   egret:null},
  stream:  {bg0:'#0c1836',bg1:'#1d3260',stars:.25,clouds:2,fireflies:0,  motes:0,  bats:0,dragons:3,sun:.7,  meteors:0,   h1:.7, h2:1,  trees:1,  milky:0,   egret:null},
  bag:     {bg0:'#070b1e',bg1:'#0f1833',stars:.5, clouds:0,fireflies:0,  motes:30, bats:0,dragons:0,sun:0,   meteors:0,   h1:.15,h2:.3, trees:0,  milky:.2,  egret:null},
  sieve:   {bg0:'#080d22',bg1:'#142044',stars:.75,clouds:0,fireflies:3,  motes:16, bats:0,dragons:0,sun:0,   meteors:0,   h1:.2, h2:.4, trees:0,  milky:.35, egret:null},
  mountain:{bg0:'#091028',bg1:'#17274e',stars:.4, clouds:4,fireflies:0,  motes:0,  bats:0,dragons:8,sun:.35, meteors:0,   h1:1,  h2:1,  trees:.6, milky:.2,  egret:null},
  night:   {bg0:'#05081a',bg1:'#0b1232',stars:1.2,clouds:0,fireflies:26, motes:0,  bats:4,dragons:0,sun:0,   meteors:1,   h1:.35,h2:.55,trees:0,  milky:1,   egret:null},
  ending:  {bg0:'#060a1c',bg1:'#0d1532',stars:1.0,clouds:0,fireflies:10, motes:0,  bats:1,dragons:0,sun:0,   meteors:.25, h1:.45,h2:.7, trees:0,  milky:.5,  egret:'perched'}
};
let cur = 'intro';

function hex2rgb(h){
  const n = parseInt(h.slice(1), 16);
  return [(n>>16)&255, (n>>8)&255, n&255];
}
/* 缓动中的可见值（含背景色的 RGB 通道） */
const vis = {bg0:hex2rgb(SCENES.intro.bg0), bg1:hex2rgb(SCENES.intro.bg1)};
for(const k in SCENES.intro){
  if(k==='bg0' || k==='bg1' || k==='egret') continue;
  vis[k] = SCENES.intro[k];
}
const RGBS = {};
for(const k in SCENES){
  RGBS[k] = {bg0:hex2rgb(SCENES[k].bg0), bg1:hex2rgb(SCENES[k].bg1)};
}

/* ── 粒子池 ── */
let stars = [], bandStars = [], clouds = [], fireflies = [], motes = [], bats = [], meteors = [], dragons = [];
let hills1 = [], hills2 = [];
const sun = {rot:0};
const egret = {x:0, y:0, state:'perched', phase:0, alpha:1, vx:0, vy:0};

function rand(a,b){ return a + Math.random()*(b-a); }
function rr(n){ return Math.round(n); }

function resize(){
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = rr(W*DPR); cv.height = rr(H*DPR);
  ctx.setTransform(DPR,0,0,DPR,0,0);
  initSky();
  egret.x = W*0.7; egret.y = H*0.74;
}
function initSky(){
  stars = [];
  const n = rr(W*H/8200);
  for(let i=0;i<n;i++) stars.push({
    x:Math.random()*W, y:Math.random()*H*0.82,
    r:Math.random()<0.08 ? 1.6 : Math.random()*1.05+0.3,
    sp:rand(0.4,1.8), ph:Math.random()*Math.PI*2, big:Math.random()<0.07
  });
  /* 银河星带：沿对角线散布 */
  bandStars = [];
  for(let i=0;i<110;i++){
    const p = i/110;
    const bx = p*W*1.1 - W*0.05, by = H*0.95 - p*H*0.88;
    const a = Math.atan2(-H*0.88, W*1.1);
    const jx = rand(-1,1)*rand(18,64), jy = rand(-1,1)*rand(18,64);
    bandStars.push({x:bx + Math.cos(a+Math.PI/2)*jx, y:by + Math.sin(a+Math.PI/2)*jy,
      r:rand(.3,.85), sp:rand(.6,2), ph:Math.random()*Math.PI*2});
  }
  /* 视差山脊 */
  hills1 = genHills(0.90, 42, 86, 2.2);
  hills2 = genHills(0.80, 60, 120, 3.2);
}
function genHills(base, ampMin, ampMax, step){
  const pts = [];
  for(let x=0; x<=W+step; x+=step){
    pts.push({x, y:base*H - rand(ampMin,ampMax)*0.25*H});
  }
  return pts;
}

function approach(arr, want, spawn){
  while(arr.length < want && arr.length < 420) arr.push(spawn());
  while(arr.length > want) arr.pop();
}
function spawnCloud(){
  return {x:Math.random()*W, y:rand(H*0.06,H*0.5), s:rand(.7,1.6), vx:rand(4,10), seed:Math.random()*Math.PI*2};
}
function spawnFirefly(label){
  return {x:Math.random()*W, y:rand(H*0.15,H*0.9), vx:rand(-12,12), vy:rand(-12,12),
    ph:Math.random()*Math.PI*2, sp:rand(.8,2.2), seed:Math.random()*10, px:0, py:0, label:label||null};
}
function spawnMote(){
  return {x:Math.random()*W, y:Math.random()*H, vy:rand(6,16), ph:Math.random()*Math.PI*2};
}
function spawnBat(){
  return {x:Math.random()*W, y:rand(H*0.1,H*0.5), vx:rand(-30,30)||20, vy:rand(-14,14), ph:Math.random()*Math.PI*2};
}
function spawnDragon(){
  return {x:Math.random()*W, y:rand(H*0.2,H*0.7), vx:rand(-26,26), vy:rand(-10,10), ph:Math.random()*Math.PI*2};
}

/* ════════════════ 绘制 ════════════════ */
function drawMilky(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha = a*0.05;
  ctx.strokeStyle = 'rgba(190,210,255,.9)';
  ctx.lineWidth = W*0.3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W*0.1, H*1.02); ctx.lineTo(W*1.1, -H*0.02); ctx.stroke();
  ctx.globalAlpha = a;
  for(const s of bandStars){
    const tw = .4 + .6*Math.abs(Math.sin(t*s.sp + s.ph));
    ctx.globalAlpha = a*tw*.8;
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function drawStars(a){
  if(a<=0.02) return;
  ctx.save();
  for(const s of stars){
    const tw = .45 + .55*Math.abs(Math.sin(t*s.sp + s.ph));
    ctx.globalAlpha = a*tw;
    ctx.fillStyle = s.big ? '#ffe9b0' : '#dfe8ff';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    if(s.big){
      ctx.globalAlpha = a*tw*.7; ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = .6;
      ctx.beginPath();
      ctx.moveTo(s.x-4, s.y); ctx.lineTo(s.x+4, s.y);
      ctx.moveTo(s.x, s.y-4); ctx.lineTo(s.x, s.y+4);
      ctx.stroke();
    }
  }
  ctx.restore();
}
function drawHills(a1, a2){
  if(a1<=0.015 && a2<=0.015) return;
  const off1 = (scrollY*0.03) % W, off2 = (scrollY*0.07) % W;
  ctx.save();
  if(a2>0.015){
    ctx.globalAlpha = a2;
    ctx.fillStyle = 'rgba(96,120,190,.11)';
    for(const dx of [-off2, W-off2]){
      ctx.beginPath(); ctx.moveTo(dx, H);
      for(const p of hills1) ctx.lineTo(dx+p.x, p.y);
      ctx.lineTo(dx+W, H); ctx.closePath(); ctx.fill();
    }
  }
  if(a1>0.015){
    ctx.globalAlpha = a1;
    ctx.fillStyle = 'rgba(26,36,74,.32)';
    for(const dx of [-off1, W-off1]){
      ctx.beginPath(); ctx.moveTo(dx, H);
      for(const p of hills2) ctx.lineTo(dx+p.x, p.y);
      ctx.lineTo(dx+W, H); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
function drawTrees(a){
  if(a<=0.02) return;
  const tx = W*0.16, ty = H*0.68;
  const g = ctx.createRadialGradient(tx,ty-46,8, tx,ty-46,190);
  g.addColorStop(0, `rgba(255,205,130,${.13*a})`); g.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx,ty-46,190,0,7); ctx.fill();
  ctx.fillStyle = 'rgba(13,19,42,.95)'; ctx.strokeStyle = 'rgba(13,19,42,.95)'; ctx.lineCap='round';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(tx,ty+6); ctx.quadraticCurveTo(tx+7,ty-58,tx-3,ty-94); ctx.stroke();
  ctx.lineWidth = 4.6;
  ctx.beginPath(); ctx.moveTo(tx-3,ty-80); ctx.quadraticCurveTo(tx+22,ty-86,tx+35,ty-78); ctx.stroke();
  for(let i=0;i<3;i++){
    const fy = ty-104-i*36, s = 32-i*5;
    ctx.beginPath(); ctx.arc(tx+(i%2?16:-8), fy, s, 0, 7);
    ctx.arc(tx-(i%2?10:4), fy-10, s-7, 0, 7); ctx.fill();
  }
  /* 树上的小孩 */
  const sway = Math.sin(t*1.2)*1.6;
  ctx.strokeStyle = 'rgba(240,201,138,.92)'; ctx.fillStyle = 'rgba(240,201,138,.92)';
  ctx.beginPath(); ctx.arc(tx+33+sway, ty-96, 5.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(tx+29+sway, ty-80, 6, 7.5, 0, 0, 7); ctx.fill();
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(tx+26+sway,ty-73); ctx.lineTo(tx+22+sway,ty-55);
  ctx.moveTo(tx+32+sway,ty-73); ctx.lineTo(tx+37+sway,ty-56); ctx.stroke();
  /* 远树 */
  ctx.globalAlpha = a*.55;
  ctx.fillStyle = 'rgba(13,19,42,.8)';
  ctx.beginPath(); ctx.arc(W*.87, H*.76, 24, 0, 7);
  ctx.arc(W*.87+10, H*.76-12, 18, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W*.87, H*.76); ctx.lineTo(W*.87-2, H*.76+16); ctx.stroke();
  ctx.restore();
}
function drawSun(a){
  if(a<=0.02) return;
  const x = W*0.8, y = H*0.15, R = 32;
  sun.rot += 0.004*(RM?0:1);
  ctx.save(); ctx.globalAlpha = a;
  const hz = ctx.createRadialGradient(x,y,10,x,y,R*3);
  hz.addColorStop(0,'rgba(255,215,120,.3)'); hz.addColorStop(1,'rgba(255,215,120,0)');
  ctx.fillStyle = hz; ctx.beginPath(); ctx.arc(x,y,R*3,0,7); ctx.fill();
  ctx.save(); ctx.translate(x,y); ctx.rotate(sun.rot);
  ctx.strokeStyle = 'rgba(255,214,120,.72)'; ctx.lineWidth = 3; ctx.lineCap='round';
  for(let i=0;i<10;i++){
    const ang = i*Math.PI/5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang)*R, Math.sin(ang)*R);
    ctx.lineTo(Math.cos(ang)*(R+13), Math.sin(ang)*(R+13));
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd97a'; ctx.beginPath(); ctx.arc(x,y,R,0,7); ctx.fill();
  ctx.strokeStyle = '#c98f2e'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x,y,R-1.5,0,7); ctx.stroke();
  ctx.restore();
}
function drawDragons(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha = a;
  for(const d of dragons){
    d.x += d.vx*0.016*(RM?0:1); d.y += d.vy*0.016*(RM?0:1);
    if(d.x<-40){d.x=W+30;} if(d.x>W+40){d.x=-30;}
    if(d.y<-40){d.y=H+20;} if(d.y>H+40){d.y=-20;}
    const flap = Math.sin(t*10 + d.ph);
    ctx.save(); ctx.translate(d.x, d.y);
    ctx.rotate(Math.atan2(d.vy||1, Math.abs(d.vx)||2)*.5);
    ctx.strokeStyle = 'rgba(168,230,184,.9)'; ctx.lineWidth = 1.6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-9,0); ctx.lineTo(10,0); ctx.stroke();
    ctx.fillStyle = 'rgba(160,235,180,.35)';
    ctx.beginPath(); ctx.ellipse(-2,-3, 6.2, 2.8*Math.abs(flap)+.6, -.35, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(3.4,-3, 6.2, 2.8*Math.abs(flap)+.6, .35, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(168,230,184,.9)';
    ctx.beginPath(); ctx.arc(10.5,0,1.4,0,7); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}
function drawFireflies(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.globalCompositeOperation = 'lighter';
  for(const f of fireflies){
    f.px = f.x; f.py = f.y;
    f.x += (f.vx + Math.sin(t*0.9+f.seed)*14)*0.016*(RM?0:1);
    f.y += (f.vy + Math.cos(t*0.7+f.seed*2)*14)*0.016*(RM?0:1);
    if(f.x<-30) f.x=W+20; if(f.x>W+30) f.x=-20;
    if(f.y<-30) f.y=H+20; if(f.y>H+30) f.y=-20;
    const glow = .5 + .5*Math.sin(t*f.sp*2.4 + f.ph);
    const Rr = 7 + glow*7;
    if(glow > .55){
      ctx.strokeStyle = `rgba(255,200,90,${.22*glow})`; ctx.lineWidth = 1.4; ctx.lineCap='round';
      ctx.beginPath(); ctx.moveTo(f.px,f.py); ctx.lineTo(f.x,f.y); ctx.stroke();
    }
    const g = ctx.createRadialGradient(f.x,f.y,0.5,f.x,f.y,Rr);
    g.addColorStop(0, `rgba(255,240,180,${.85*glow+.15})`);
    g.addColorStop(.4, `rgba(255,200,90,${.4*glow})`);
    g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(f.x,f.y,Rr,0,7); ctx.fill();
    if(f.label){
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = '13px "Kaiti SC","STKaiti","KaiTi",serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,236,190,.95)';
      ctx.shadowColor = 'rgba(255,200,90,.9)'; ctx.shadowBlur = 10;
      ctx.fillText(f.label, f.x, f.y - Rr - 10);
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = 'lighter';
    }
  }
  ctx.restore();
}
function drawMotes(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = '#ffd98a';
  for(const m of motes){
    m.y += m.vy*0.016*(RM?0:1); if(m.y>H+10) m.y=-10;
    m.x += Math.sin(t*0.8+m.ph)*0.12*(RM?0:1);
    ctx.globalAlpha = a*(.12+.18*Math.abs(Math.sin(t*1.4+m.ph)));
    ctx.beginPath(); ctx.arc(m.x,m.y,1.1,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawBats(a){
  if(a<=0.01) return;
  ctx.save(); ctx.globalAlpha = a;
  for(const b of bats){
    b.x += b.vx*0.016*(RM?0:1);
    b.y += (b.vy + Math.sin(t*1.3+b.ph)*16)*0.016*(RM?0:1);
    if(Math.random()<0.004){ b.vx = rand(-34,34); b.vy = rand(-16,16); }
    if(b.x<-30) b.x=W+20; if(b.x>W+30) b.x=-20;
    if(b.y<-30) b.y=H+20; if(b.y>H+30) b.y=-20;
    const w = Math.sin(t*15 + b.ph);
    ctx.fillStyle = 'rgba(16,20,38,.92)';
    ctx.beginPath();
    ctx.moveTo(b.x-8, b.y);
    ctx.quadraticCurveTo(b.x-6, b.y-7*w, b.x-3, b.y-1);
    ctx.quadraticCurveTo(b.x-1, b.y-6*w, b.x+1, b.y);
    ctx.quadraticCurveTo(b.x+3, b.y-6*w, b.x+5, b.y-1);
    ctx.quadraticCurveTo(b.x+8, b.y-7*w, b.x+10, b.y);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x+3.4,b.y-1.4,1.3,0,7); ctx.fill();
  }
  ctx.restore();
}
function drawMeteors(a){
  if(a<=0.01) return;
  if(Math.random() < a*0.012*(RM?0:1) && meteors.length<3){
    meteors.push({x:rand(W*0.2,W*0.9), y:rand(0,H*0.25), vx:rand(-250,-130), vy:rand(90,170), life:1});
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for(let i=meteors.length-1;i>=0;i--){
    const m = meteors[i];
    m.x += m.vx*0.016*(RM?0:1); m.y += m.vy*0.016*(RM?0:1); m.life -= 0.008;
    if(m.life<=0 || m.y>H+20){ meteors.splice(i,1); continue; }
    const g = ctx.createLinearGradient(m.x, m.y, m.x-m.vx*0.06, m.y-m.vy*0.06);
    g.addColorStop(0, `rgba(255,244,200,${0.9*m.life})`);
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x-m.vx*0.06, m.y-m.vy*0.06); ctx.stroke();
  }
  ctx.restore();
}

/* 鹭鸶（田埂上） */
function drawEgret(){
  const want = SCENES[cur].egret;
  if(egret.state==='gone') return;
  if(want !== 'perched' && egret.state !== 'flee') return;
  const x = egret.x, y = egret.y;
  ctx.save(); ctx.globalAlpha = egret.alpha;
  /* 土墩与草 */
  ctx.fillStyle = 'rgba(15,23,50,.8)';
  ctx.beginPath(); ctx.ellipse(x, y+2, 52, 9, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(126,180,150,.5)'; ctx.lineWidth = 1.6; ctx.lineCap='round';
  for(let i=-2;i<=2;i++){
    const gx = x + i*18 + rand(-3,3);
    ctx.beginPath(); ctx.moveTo(gx, y+2);
    ctx.quadraticCurveTo(gx-3, y-8, gx+2, y-14); ctx.stroke();
  }
  if(egret.state==='perched'){
    egret.phase += 0.02*(RM?0:1);
    const bob = Math.sin(egret.phase)*2.2;
    ctx.strokeStyle = 'rgba(240,242,250,.92)'; ctx.lineWidth = 2.2; ctx.lineCap='round'; ctx.lineJoin='round';
    /* 腿 */
    ctx.beginPath(); ctx.moveTo(x-5,y); ctx.lineTo(x-7,y+13); ctx.lineTo(x-3,y+24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x+5,y); ctx.lineTo(x+7,y+12); ctx.lineTo(x+4,y+24); ctx.stroke();
    /* 身体 */
    ctx.fillStyle = 'rgba(244,246,252,.94)';
    ctx.beginPath(); ctx.ellipse(x, y-16, 14, 9.5, -0.12, 0, 7); ctx.fill();
    /* 尾羽 */
    ctx.strokeStyle = 'rgba(244,246,252,.9)';
    ctx.beginPath(); ctx.moveTo(x-12,y-17); ctx.quadraticCurveTo(x-22,y-20,x-19,y-8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x-11,y-12); ctx.quadraticCurveTo(x-19,y-14,x-17,y-5); ctx.stroke();
    /* 脖子 + 头 */
    ctx.beginPath();
    ctx.moveTo(x+9, y-22);
    ctx.quadraticCurveTo(x+21, y-32+bob, x+15, y-46+bob);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x+14, y-48+bob, 4.2, 0, 7); ctx.fill();
    /* 喙与眼 */
    ctx.beginPath(); ctx.moveTo(x+18, y-48+bob); ctx.lineTo(x+26, y-46+bob); ctx.stroke();
    ctx.fillStyle = 'rgba(20,26,48,1)';
    ctx.beginPath(); ctx.arc(x+15.4, y-49.4+bob, .9, 0, 7); ctx.fill();
    /* 倒影 */
    ctx.globalAlpha = egret.alpha*.14;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath(); ctx.ellipse(x+4, y+26, 22, 3, 0, 0, 7); ctx.fill();
  } else if(egret.state==='flee'){
    egret.x += egret.vx*0.016; egret.y += egret.vy*0.016; egret.vy -= .32; egret.alpha -= .011;
    const w = Math.sin(t*24);
    ctx.strokeStyle = `rgba(244,246,252,${egret.alpha})`; ctx.lineWidth = 3; ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(egret.x-4, egret.y-8);
    ctx.quadraticCurveTo(egret.x-7, egret.y-20*w, egret.x, egret.y-15);
    ctx.quadraticCurveTo(egret.x+9, egret.y-26*w, egret.x+7, egret.y-9);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(egret.x+11, egret.y-16);
    ctx.quadraticCurveTo(egret.x+18, egret.y-30*w, egret.x+24, egret.y-20);
    ctx.quadraticCurveTo(egret.x+16, egret.y-10, egret.x+13, egret.y-13);
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(egret.x-2, egret.y); ctx.lineTo(egret.x-3, egret.y+14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(egret.x+5, egret.y); ctx.lineTo(egret.x+6, egret.y+13); ctx.stroke();
    if(egret.alpha<=0.03) egret.state='gone';
  }
  ctx.restore();
}

/* ════════════════ 主循环 ════════════════ */
function frame(now){
  requestAnimationFrame(frame);
  const dt = Math.min((now-last)/1000, 0.05) || 0.016; last = now;
  t += dt*(RM?0:1);

  /* 场景缓动：数值键 + 背景色通道 */
  const tgt = SCENES[cur];
  for(const k in vis){
    if(k==='bg0' || k==='bg1') continue;
    vis[k] += (tgt[k]-vis[k])*0.055;
  }
  const rb0 = RGBS[cur].bg0, rb1 = RGBS[cur].bg1;
  for(let i=0;i<3;i++){
    vis.bg0[i] += (rb0[i]-vis.bg0[i])*0.055;
    vis.bg1[i] += (rb1[i]-vis.bg1[i])*0.055;
  }

  approach(clouds, rr(vis.clouds), spawnCloud);
  approach(fireflies, rr(vis.fireflies), spawnFirefly);
  approach(motes, rr(vis.motes), spawnMote);
  approach(bats, rr(vis.bats), spawnBat);
  approach(dragons, rr(vis.dragons), spawnDragon);

  ctx.clearRect(0,0,W,H);
  const bg = ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0, `rgb(${vis.bg0.map(Math.round).join(',')})`);
  bg.addColorStop(1, `rgb(${vis.bg1.map(Math.round).join(',')})`);
  ctx.fillStyle = bg; ctx.fillRect(0,0,W,H);

  drawMilky(vis.milky);
  drawStars(vis.stars);
  drawMeteors(vis.meteors);
  drawHills(vis.h1, vis.h2);
  drawTrees(vis.trees);
  drawClouds(vis.clouds);
  drawSun(vis.sun);
  drawDragons(vis.dragons);
  drawMotes(vis.motes);
  drawBats(vis.bats);
  drawFireflies(vis.fireflies);
  drawEgret();
}
function drawClouds(a){
  if(a<=0.02) return;
  ctx.save(); ctx.globalAlpha = a;
  for(const c of clouds){
    c.x += c.vx*0.016*(RM?0:1); if(c.x > W+160) c.x = -160;
    const wob = Math.sin(t*0.5 + c.seed)*4;
    ctx.fillStyle = 'rgba(224,232,255,.11)';
    ctx.beginPath();
    ctx.arc(c.x, c.y+wob, 46*c.s, 0, 7);
    ctx.arc(c.x+38*c.s, c.y-12*c.s+wob, 34*c.s, 0, 7);
    ctx.arc(c.x+80*c.s, c.y+wob, 42*c.s, 0, 7);
    ctx.arc(c.x+40*c.s, c.y+14*c.s+wob, 40*c.s, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(240,246,255,.05)';
    ctx.beginPath();
    ctx.arc(c.x+14*c.s, c.y-6*c.s+wob, 22*c.s, 0, 7);
    ctx.arc(c.x+52*c.s, c.y-10*c.s+wob, 18*c.s, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

/* ════════════════ 场景与导轨 ════════════════ */
const rail = document.getElementById('rail');
const RAIL = [
  ['intro','序 · 墨'],['sand','壹 · 沙地'],['stream','贰 · 树溪'],['bag','叁 · 书包'],
  ['sieve','肆 · 筛子'],['mountain','伍 · 山里'],['night','陆 · 夜'],['ending','终 · 鹭']
];
RAIL.forEach(([s,label])=>{
  const b = document.createElement('button');
  b.className = 'rail-item'; b.dataset.scene = s;
  b.setAttribute('aria-label', label);
  b.innerHTML = `<span class="rl">${label}</span><span class="dot"></span>`;
  b.addEventListener('click', ()=>{
    const el = document.querySelector(`[data-scene="${s}"]`);
    if(el) el.scrollIntoView({behavior:'smooth'});
  });
  rail.appendChild(b);
});

const io = new IntersectionObserver(entries=>{
  for(const en of entries){
    if(!en.isIntersecting) continue;
    const s = en.target.dataset.scene;
    if(s && SCENES[s]) cur = s;
    if((s==='ending' || s==='intro') && (egret.state==='gone' || egret.alpha<1)){
      egret.state='perched'; egret.alpha=1;
    }
    document.querySelectorAll('.rail-item').forEach(i=>
      i.classList.toggle('on', i.dataset.scene===s));
  }
},{threshold:0.4});
document.querySelectorAll('.scene').forEach(el=>io.observe(el));

const rvIO = new IntersectionObserver(entries=>{
  for(const en of entries){
    if(en.isIntersecting){ en.target.classList.add('in'); rvIO.unobserve(en.target); }
  }
},{threshold:0.18});
document.querySelectorAll('.rv').forEach(el=>rvIO.observe(el));

/* 标题逐字入场 */
(function(){
  const el = document.getElementById('mainTitle');
  const txt = el.textContent;
  el.textContent = '';
  [...txt].forEach((ch,i)=>{
    const sp = document.createElement('span');
    sp.textContent = ch;
    sp.style.animationDelay = (0.25 + i*0.09)+'s';
    el.appendChild(sp);
  });
})();

/* 进度条 */
const bar = document.getElementById('progress');
addEventListener('scroll', ()=>{
  const max = document.documentElement.scrollHeight - innerHeight;
  bar.style.width = (max>0 ? scrollY/max*100 : 0)+'%';
},{passive:true});

/* ════════════════ 尾声仪式 ════════════════ */
const gift = document.getElementById('gift');
const sendGift = document.getElementById('sendGift');
const ritualMsg = document.getElementById('ritualMsg');
const egretZone = document.getElementById('egretZone');
const scareEgret = document.getElementById('scareEgret');
const finalQuote = document.getElementById('finalQuote');
const again = document.getElementById('again');

function doSend(){
  const v = gift.value.trim();
  if(!v){ gift.classList.add('shake'); setTimeout(()=>gift.classList.remove('shake'),450); return; }
  for(let i=0;i<3;i++) fireflies.push(spawnFirefly(v.length>8 ? v.slice(0,8)+'…' : v));
  ritualMsg.textContent = `「${v}」已经飞回童年的夜，替你再亮一会儿。`;
  ritualMsg.classList.add('show');
  gift.disabled = true; sendGift.disabled = true;
  sendGift.textContent = '已放飞';
  setTimeout(()=>{ egretZone.classList.add('show'); }, 1700);
}
sendGift.addEventListener('click', doSend);
gift.addEventListener('keydown', e=>{ if(e.key==='Enter') doSend(); });

scareEgret.addEventListener('click', ()=>{
  if(egret.state==='flee' || egret.state==='gone') return;
  egret.state = 'flee';
  egret.vx = rand(130,200); egret.vy = -70;
  scareEgret.disabled = true;
  scareEgret.textContent = '它惊飞了…';
  setTimeout(()=> finalQuote.classList.add('show'), 500);
});

again.addEventListener('click', ()=> location.reload());

/* 启动 */
resize();
addEventListener('resize', resize);
requestAnimationFrame(frame);
