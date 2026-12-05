"use strict";

// ---------- стрельба и шокер ----------
function zapSound(){
  if(playSfx('zap')) return;
  beep(880,0.06,'sawtooth',0.16,220);
  setTimeout(function(){beep(1240,0.08,'square',0.14,320);},45);
  noiseBurst(0.11,0.22);
}
function useShocker(){
  if(state!=='play'||gamePaused||document.hidden) return false;
  var slot=getShockerSlot();
  if(slot===-1) return false;
  var tgt=isNightLevel() ? enemy : boss;
  if(tgt.stun>0){
    beep(160,0.06,'square',0.08,120);
    if(bannerT<=0){banner='УЖЕ ОГЛУШЁН'; bannerT=0.8;}
    return false;
  }
  if(!los(player.x,player.y,tgt.x,tgt.y)){
    beep(130,0.08,'square',0.1,90);
    if(bannerT<=0){banner='ПРЕГРАДА НА ПУТИ'; bannerT=1.0;}
    return false;
  }
  inv[slot]=null;
  shootCd=0.35;
  var dx=tgt.x-player.x, dy=tgt.y-player.y, l=Math.hypot(dx,dy)||1;
  player.fx=dx/l; player.fy=dy/l;
  shockBolts.push({x:player.x+dx/l*6,y:player.y+dy/l*6,dx:dx/l,dy:dy/l,life:1.8,trail:[]});
  zapSound();
  muzzleFlash=0.14; muzzleCol='shock';
  shake=Math.max(shake,0.12);
  updateFireVisibility();
  return true;
}
function updateShockers(dt){
  for(var i=shockerPickups.length-1;i>=0;i--){
    var sh=shockerPickups[i];
    sh.phase+=dt;
    if(Math.hypot(sh.x-player.x,sh.y-player.y)<10){
      if(!inv[0]){
        inv[0]='shocker';
        if(!inv[activeSlot]) activeSlot=0;
        spawnPickupPixels(sh.x,sh.y,'cyan');
        shockerPickups.splice(i,1);
        beep(720,0.06,'triangle',0.14,1180);
        setTimeout(function(){beep(1180,0.08,'square',0.12,1560);},60);
        banner='ЭЛЕКТРОШОКЕР ПОДОБРАН'; bannerT=1.8;
        updateFireVisibility();
      }
    }
  }
  for(var b=shockBolts.length-1;b>=0;b--){
    var sb=shockBolts[b];
    var tgt=isNightLevel() ? enemy : boss;
    var tx=tgt.x-sb.x, ty=tgt.y-sb.y, td=Math.hypot(tx,ty)||1;
    sb.dx=tx/td; sb.dy=ty/td;
    sb.trail.push({x:sb.x,y:sb.y});
    if(sb.trail.length>7) sb.trail.shift();
    var step=Math.min(230*dt, td);
    sb.x+=sb.dx*step; sb.y+=sb.dy*step;
    sb.life-=dt;
    if(Math.hypot(tgt.x-sb.x,tgt.y-sb.y)<12 || sb.life<=0){
      shockBolts.splice(b,1);
      tgt.stun=3.0;
      if(isNightLevel()){
        enemy.dashT=0; enemy.windup=0;
      } else {
        boss.flash=0.25; boss.spd=0;
        boss.laserWindup=0; boss.laserActive=0;
        boss.splashWindup=0; boss.splashActive=0; boss.splashHit=false;
        boss.dodgeWindup=0; boss.dodgeT=0;
        if(boss.st==='charge' || boss.st==='aim' || boss.st==='press'){ boss.st='roam'; boss.windup=0; }
      }
      zapSound();
      shake=Math.max(shake,0.18);
      banner='ПРОТИВНИК ОГЛУШЁН (3 СЕК)'; bannerT=1.6;
    }
  }
}
function useHeal(){
  if(state!=='play'||gamePaused||document.hidden) return false;
  if(!hasHeal()) return false;
  var cap=maxHearts();
  if(hearts>=cap){
    beep(180,0.06,'square',0.08,140);
    if(bannerT<=0){banner='ЗДОРОВЬЕ ПОЛНОЕ'; bannerT=1.0;}
    return false;
  }
  hearts=Math.min(cap,hearts+1);
  healCount--;
  if(healCount<=0){
    healCount=0;
    inv[1]=null;
    if(activeSlot===1) activeSlot=0;
  }
  beep(520,0.07,'sine',0.16,780);
  setTimeout(function(){beep(780,0.11,'triangle',0.16,1080);},65);
  for(var i=0;i<10;i++){
    var ang=(Math.PI*2*i)/10+(Math.random()-0.5)*0.3;
    var spd=20+Math.random()*32;
    sparks.push({
      x:player.x, y:player.y,
      vx:Math.cos(ang)*spd, vy:Math.sin(ang)*spd,
      life:0.32+Math.random()*0.18, maxLife:0.5,
      col:(i%2)?'#62ff9b':'#ff5c7a',
      size:1, drag:0.12
    });
  }
  banner='ХИЛКА: +1 ♥'; bannerT=1.5;
  updateFireVisibility();
  return true;
}
function updateHeals(dt){
  for(var i=healPickups.length-1;i>=0;i--){
    var hp=healPickups[i];
    hp.phase+=dt;
    if(Math.hypot(hp.x-player.x,hp.y-player.y)<10){
      inv[1]='heal';
      healCount++;
      spawnPickupPixels(hp.x,hp.y,'cyan');
      healPickups.splice(i,1);
      beep(620,0.07,'sine',0.15,880);
      setTimeout(function(){beep(880,0.09,'triangle',0.14,1160);},65);
      banner=healCount>1?('ХИЛКА ×'+healCount+' (СЛОТ 2)'):'ХИЛКА ПОДОБРАНА (СЛОТ 2)';
      bannerT=1.8;
      updateFireVisibility();
    }
  }
}
function getBossFlashlightRange(){
  if(level==='arena') return 112;
  if(level==='roof') return (boss.steam||0)>0.01 ? 142 : 110;
  return 0;
}
function isBossInMainFlashlight(){
  if(!isBossLevel()) return false;
  var range=getBossFlashlightRange();
  if(range<=0) return false;
  var lo=getFlashlightOrigin();
  var dx=boss.x-lo.x, dy=boss.y-lo.y;
  var dist=Math.hypot(dx,dy);
  if(dist>range+6) return false;
  var facing=Math.atan2(player.fy,player.fx);
  var toB=Math.atan2(dy,dx);
  var dAng=Math.abs(((toB-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
  return dAng<=0.44 && los(lo.x,lo.y,boss.x,boss.y);
}
function lockMobileAim(){
  if(isTouchDevice && isBossLevel() && isBossInMainFlashlight()){
    mobileAimLock={x:boss.x,y:boss.y};
  } else {
    mobileAimLock=null;
  }
}
function getMobileAimTarget(){
  if(isBossLevel()){
    if(!boss || boss.hp<=0) return null;
    if(level==='roof' && !isRoofBossVisible()) return null;
    return {obj:boss, r:level==='roof'?14:13, maxDist:205, isBoss:true};
  }
  if(isNightLevel() && hasShocker()){
    if(!enemy || enemy.stun>0) return null;
    if(!isClownVisible()) return null;
    return {obj:enemy, r:11, maxDist:175, isBoss:false};
  }
  return null;
}
function isMobileAimOnTarget(){
  if(!aimStickActive) return null;
  var mag=Math.hypot(aimDX,aimDY);
  if(mag<0.22) return null;
  var tgt=getMobileAimTarget();
  if(!tgt) return null;
  var tx=tgt.obj.x-player.x, ty=tgt.obj.y-player.y;
  var dist=Math.hypot(tx,ty);
  if(dist>tgt.maxDist) return null;
  var aimAng=Math.atan2(aimDY,aimDX);
  var toTgt=Math.atan2(ty,tx);
  var dAng=Math.abs(((toTgt-aimAng+Math.PI*3)%(Math.PI*2))-Math.PI);
  var cone=Math.max(0.24, Math.atan2(tgt.r+3, Math.max(12, dist)));
  if(dAng>cone) return null;
  if(!los(player.x,player.y,tgt.obj.x,tgt.obj.y)) return null;
  return tgt;
}
function updateMobileAimStick(dt){
  if(state!=='play' || gamePaused || document.hidden || !aimStickActive){
    aimLockedOn=false;
    mobileAimLock=null;
    if(extAimStick) extAimStick.classList.remove('locked');
    return;
  }
  var mag=Math.hypot(aimDX,aimDY);
  if(mag>0.18){
    turnPlayerTowards(Math.atan2(aimDY,aimDX), PLAYER_AIM_SPEED, dt);
  }
  var hit=isMobileAimOnTarget();
  aimLockedOn=!!hit;
  if(extAimStick) extAimStick.classList.toggle('locked', aimLockedOn);
  if(hit){
    if(hasShocker() && hit.obj.stun<=0){
      mobileAimLock=null;
      useShocker();
    } else if(hit.isBoss){
      mobileAimLock={x:hit.obj.x, y:hit.obj.y};
      tryShoot();
    }
  } else {
    mobileAimLock=null;
  }
}
var PAINT_PALETTE=[
  {col:'#00d4ff',dark:'#005f7a',hi:'#c8f8ff',rgb:'0,212,255'},
  {col:'#ff2a85',dark:'#7d0d3d',hi:'#ffc8e0',rgb:'255,42,133'},
  {col:'#ffd826',dark:'#8a6c00',hi:'#fff7b8',rgb:'255,216,38'}
];
var paintShotIdx=0;
function getPaintStyle(col){
  for(var i=0;i<PAINT_PALETTE.length;i++){
    if(PAINT_PALETTE[i].col===col) return PAINT_PALETTE[i];
  }
  return PAINT_PALETTE[0];
}
function isBulletThreatToBoss(sx,sy,dx,dy){
  var hitR=11; // радиус попадания снаряда в босса на арене
  var maxRange=150*1.4; // макс. дистанция полёта пули (скорость 150 * жизнь 1.4)
  var toBx=boss.x-sx, toBy=boss.y-sy;
  var along=toBx*dx+toBy*dy;
  var perp=Math.abs(dx*toBy-dy*toBx);
  if(perp>=hitR) return false;
  var halfChord=Math.sqrt(hitR*hitR-perp*perp);
  if(along+halfChord<=0) return false;
  var impactDist=Math.max(0,along-halfChord);
  if(impactDist>maxRange) return false;
  var wallRay=castLightRay(sx,sy,Math.atan2(dy,dx),impactDist,0);
  if(wallRay.hit && wallRay.dist<impactDist) return false;
  return true;
}
function tryTriggerBossDodge(sx,sy,dx,dy){
  if(level!=='arena' || !boss || boss.hp<=0) return;
  if(boss.stun>0 || boss.dodgeCd>0 || boss.dodgeWindup>0 || boss.dodgeT>0) return;
  if(boss.laserWindup>0 || boss.laserActive>0) return;
  if(!isBulletThreatToBoss(sx,sy,dx,dy)) return;
  if(Math.random()>=0.20) return;
  // Выбираем сторону рывка перпендикулярно траектории снаряда, с учётом стен
  var px1=-dy, py1=dx;
  var px2=dy, py2=-dx;
  var r1=castLightRay(boss.x,boss.y,Math.atan2(py1,px1),44,0);
  var r2=castLightRay(boss.x,boss.y,Math.atan2(py2,px2),44,0);
  var cross=dx*(boss.y-sy)-dy*(boss.x-sx);
  var choose1;
  if(Math.abs(r1.dist-r2.dist)>10){
    choose1=(r1.dist>r2.dist);
  } else if(Math.abs(cross)>1.5){
    choose1=(cross>0);
  } else {
    choose1=(Math.random()<0.5);
  }
  boss.dodgeDx=choose1?px1:px2;
  boss.dodgeDy=choose1?py1:py2;
  boss.dodgeCd=10.0;
  boss.dodgeWindup=0.20;
  boss.dodgeT=0;
  boss.dodgeLabelT=0.80;
  boss.splashWindup=0; boss.splashActive=0;
  beep(540,0.08,'triangle',0.12,860);
}
function tryShoot(){
  if(gamePaused||document.hidden||!isBossLevel())return;
  if(ammo<=0||shootCd>0)return;
  ammo--; shootCd=0.32;
  var ax=player.fx, ay=player.fy;
  if(mouse.active){
    var mdx=mouse.x-player.x, mdy=mouse.y-player.y, ml=Math.hypot(mdx,mdy);
    if(ml>1){ax=mdx/ml; ay=mdy/ml; player.fx=ax; player.fy=ay;}
  } else if(mobileAimLock){
    var tdx=mobileAimLock.x-player.x, tdy=mobileAimLock.y-player.y, tl=Math.hypot(tdx,tdy);
    if(tl>1){ax=tdx/tl; ay=tdy/tl;}
  }
  var l=Math.hypot(ax,ay)||1;
  var dx=ax/l, dy=ay/l;
  var pal=PAINT_PALETTE[paintShotIdx++%PAINT_PALETTE.length];
  var spawnRay=castLightRay(player.x,player.y,Math.atan2(dy,dx),8,0);
  var spawnDist=spawnRay.hit?Math.max(0,spawnRay.dist-1):8;
  var sx=player.x+dx*spawnDist, sy=player.y+dy*spawnDist;
  bullets.push({
    x:sx, y:sy, dx:dx, dy:dy, life:1.4,
    age:0, phase:Math.random()*6.28,
    col:pal.col, dark:pal.dark, hi:pal.hi, rgb:pal.rgb,
    trail:[], dripT:0.02
  });
  spawnPaintSpray(sx,sy,dx,dy,pal.col,pal.hi);
  muzzleFlash=0.09; muzzleCol=pal.rgb;
  if(!playSfx('shot')) beep(240,0.09,'square',0.18,90);
  tryTriggerBossDodge(sx,sy,dx,dy);
}
var winCode='', promoCode='';
var promoItems=[];
function makeCode(){
  var ch='ABCDEFGHJKMNPQRSTUVWXYZ23456789',s='PC-';
  for(var i=0;i<4;i++)s+=ch[Math.floor(Math.random()*ch.length)];
  return s;
}
function makePromo(){
  var ch='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',s='NIGHTCIRCUS-';
  for(var i=0;i<6;i++)s+=ch[Math.floor(Math.random()*ch.length)];
  return s;
}
function randomFloorTile(){
  for(var i=0;i<200;i++){
    var x=2+Math.floor(Math.random()*(MAPW-4)), y=2+Math.floor(Math.random()*(MAPH-4));
    if(MAP[y]&&MAP[y][x]==='.')return {x:x*TILE+4,y:y*TILE+4};
  }
  return {x:player.x,y:player.y};
}

// ---------- урон игроку ----------
function hurtPlayer(cause){
  if(state!=='play'||iframe>0)return;
  hearts--; iframe=1.2; shake=0.25;
  if(!playSfx('hurt')){ beep(300,0.25,'sawtooth',0.25,80); noiseBurst(0.15,0.3); }
  if(hearts<=0){
    deathCause=cause||'';
    deathMsg=pickDeathMsg(deathCause,level);
    state='dead'; deadT=0; startChoice=null; clearHeldControls(); updateFireVisibility();
    if(!playSfx('death')){ noiseBurst(0.8,0.6); beep(110,0.8,'square',0.35,40); }
    saveProgress();
  }
}
function killPlayerInstant(cause){
  if(state!=='play')return;
  hearts=0; iframe=0; shake=0.35;
  deathCause=cause||'';
  deathMsg=pickDeathMsg(deathCause,level);
  state='dead'; deadT=0; startChoice=null; clearHeldControls(); updateFireVisibility();
  if(!playSfx('death')){ noiseBurst(0.85,0.65); beep(110,0.8,'square',0.35,40); }
  saveProgress();
}
function updateTraps(dt){
  for(var i=0;i<traps.length;i++){
    var tr=traps[i];
    tr.phase+=dt;
    if(tr.cd>0){ tr.cd=Math.max(0,tr.cd-dt); continue; }
    if(iframe<=0 && Math.hypot(tr.x-player.x,tr.y-player.y)<6.5){
      tr.cd=4.0;
      beep(150,0.09,'square',0.18,65);
      if(bannerT<=0){banner='ЛОВУШКА! -1 ♥'; bannerT=1.2;}
      hurtPlayer('trap');
      if(state!=='play') return;
    }
  }
}

// ---------- Брызги краски (CMYK) и искры/пыль ----------
var CMYK_COLORS=['#00d4ff','#ff2a85','#ffd826'];
function addPaintDecal(x,y,dx,dy,isBossHit,paintCol){
  var col=paintCol||CMYK_COLORS[Math.floor(Math.random()*CMYK_COLORS.length)];
  var cx=isBossHit?(x+dx*2+(Math.random()-0.5)*4):(x-dx*1.5+(Math.random()-0.5)*2);
  var cy=isBossHit?(y+dy*2+(Math.random()-0.5)*4):(y-dy*1.5+(Math.random()-0.5)*2);
  var blobs=[];
  var coreW=2+Math.floor(Math.random()*3), coreH=2+Math.floor(Math.random()*3);
  blobs.push({ox:-Math.floor(coreW/2),oy:-Math.floor(coreH/2),w:coreW,h:coreH});
  var drops=3+Math.floor(Math.random()*4);
  for(var i=0;i<drops;i++){
    var ang=Math.atan2(dy,dx)+(Math.random()-0.5)*(isBossHit?2.6:3.6);
    var rad=2+Math.random()*(isBossHit?5.5:4.5);
    var sz=Math.random()<0.35?2:1;
    blobs.push({ox:Math.round(Math.cos(ang)*rad),oy:Math.round(Math.sin(ang)*rad),w:sz,h:sz});
  }
  decals.push({x:Math.round(cx),y:Math.round(cy),col:col,blobs:blobs});
  if(decals.length>60) decals.shift();
}
function drawDecals(g){
  if(!decals.length) return;
  g.save();
  g.globalAlpha=0.72;
  for(var i=0;i<decals.length;i++){
    var d=decals[i];
    g.fillStyle=d.col;
    for(var j=0;j<d.blobs.length;j++){
      var b=d.blobs[j];
      g.fillRect(d.x+b.ox,d.y+b.oy,b.w,b.h);
    }
  }
  g.restore();
}
function addBossPaintStain(hitX,hitY,paintCol,paintDark,paintHi){
  if(!boss) return;
  if(!Array.isArray(boss.stains)) boss.stains=[];
  var col=paintCol||CMYK_COLORS[Math.floor(Math.random()*CMYK_COLORS.length)];
  var blobs=[];
  var lx=0, ly=0, minX=-5, maxX=4, minY=-16, maxY=-2;
  if(level==='arena'){
    var rx=hitX-boss.x, ry=hitY-boss.y;
    var ca=Math.cos(-boss.ang), sa=Math.sin(-boss.ang);
    var rlx=rx*ca-ry*sa, rly=rx*sa+ry*ca;
    lx=Math.round(rlx*0.65+(Math.random()-0.5)*3);
    ly=Math.round(rly*0.75-9+(Math.random()-0.5)*4);
    if(ly<=-17 && Math.abs(lx)<=4){
      minX=-4; maxX=3; minY=-20; maxY=-17;
    } else {
      minX=-5; maxX=4; minY=-16; maxY=-2;
    }
  } else {
    lx=Math.round((hitX-boss.x)*0.85+(Math.random()-0.5)*4);
    ly=Math.round((hitY-boss.y)*0.85+(Math.random()-0.5)*4);
    if(hitY-boss.y<-8 && Math.abs(lx)<=5 && Math.random()<0.45){
      minX=-5; maxX=4; minY=-21; maxY=-18;
      ly=-20+Math.floor(Math.random()*3);
    } else {
      minX=-12; maxX=10; minY=-14; maxY=9;
    }
  }
  lx=Math.max(minX,Math.min(maxX,lx));
  ly=Math.max(minY,Math.min(maxY,ly));
  var cw=Math.min(2+(Math.random()<0.4?1:0), maxX-lx+1);
  var ch=Math.min(2+(Math.random()<0.35?1:0), maxY-ly+1);
  blobs.push({x:lx,y:ly,w:Math.max(1,cw),h:Math.max(1,ch)});
  var drops=2+Math.floor(Math.random()*3);
  for(var i=0;i<drops;i++){
    var ox=Math.round((Math.random()-0.5)*6);
    var oy=Math.round((Math.random()-0.5)*6);
    var dx=Math.max(minX,Math.min(maxX,lx+ox));
    var dy=Math.max(minY,Math.min(maxY,ly+oy));
    var dh=(Math.random()<0.3 && dy<maxY)?2:1;
    blobs.push({x:dx,y:dy,w:1,h:dh});
  }
  boss.stains.push({col:col,hi:paintHi||'',blobs:blobs});
  if(boss.stains.length>45) boss.stains.shift();
}
function drawBossStains(g){
  if(!boss || !boss.stains || !boss.stains.length) return;
  g.save();
  g.globalAlpha=0.92;
  for(var i=0;i<boss.stains.length;i++){
    var st=boss.stains[i];
    g.fillStyle=st.col;
    for(var j=0;j<st.blobs.length;j++){
      var b=st.blobs[j];
      g.fillRect(b.x,b.y,b.w,b.h);
    }
    if(st.hi && st.blobs.length){
      g.fillStyle=st.hi;
      g.fillRect(st.blobs[0].x,st.blobs[0].y,1,1);
    }
  }
  g.restore();
}
function spawnPaintSpray(x,y,dx,dy,col,hi){
  var baseAng=Math.atan2(dy,dx);
  for(var i=0;i<4;i++){
    var ang=baseAng+(Math.random()-0.5)*1.15;
    var spd=26+Math.random()*38;
    var life=0.14+Math.random()*0.12;
    sparks.push({
      x:x+(Math.random()-0.5)*2,
      y:y+(Math.random()-0.5)*2,
      vx:Math.cos(ang)*spd,
      vy:Math.sin(ang)*spd,
      life:life, maxLife:life,
      col:(i===0)?hi:col,
      size:1, drag:0.08
    });
  }
  if(sparks.length>90) sparks.splice(0,sparks.length-90);
}
function spawnPaintSplash(x,y,dx,dy,col,hi,isBossHit){
  var baseAng=isBossHit ? Math.atan2(dy,dx) : Math.atan2(-dy,-dx);
  var spread=isBossHit ? Math.PI*2 : 2.3;
  var count=isBossHit ? 11 : 8;
  for(var i=0;i<count;i++){
    var ang=baseAng+(Math.random()-0.5)*spread;
    var spd=(isBossHit?24:18)+Math.random()*(isBossHit?58:44);
    var life=0.18+Math.random()*0.20;
    sparks.push({
      x:x+(Math.random()-0.5)*2,
      y:y+(Math.random()-0.5)*2,
      vx:Math.cos(ang)*spd,
      vy:Math.sin(ang)*spd,
      life:life, maxLife:life,
      col:(i%4===0)?hi:col,
      size:(i<3)?2:1,
      drag:0.06
    });
  }
  if(sparks.length>90) sparks.splice(0,sparks.length-90);
}
function stepPaintBullet(bl,dt){
  if(!bl.col){
    var pal=PAINT_PALETTE[0];
    bl.col=pal.col; bl.dark=pal.dark; bl.hi=pal.hi; bl.rgb=pal.rgb;
  }
  if(!Array.isArray(bl.trail)) bl.trail=[];
  bl.age=(bl.age||0)+dt;
  if(!Number.isFinite(bl.phase)) bl.phase=0;
  bl.trail.push({x:bl.x,y:bl.y});
  if(bl.trail.length>6) bl.trail.shift();
  bl.x+=bl.dx*150*dt;
  bl.y+=bl.dy*150*dt;
  bl.life-=dt;
  bl.dripT=(bl.dripT||0)-dt;
  if(bl.dripT<=0){
    bl.dripT=0.042+Math.random()*0.025;
    var px=-bl.dy, py=bl.dx;
    var side=(Math.random()-0.5)*24;
    var life=0.16+Math.random()*0.12;
    sparks.push({
      x:bl.x-bl.dx*2+(Math.random()-0.5)*1.5,
      y:bl.y-bl.dy*2+(Math.random()-0.5)*1.5,
      vx:-bl.dx*(12+Math.random()*14)+px*side,
      vy:-bl.dy*(12+Math.random()*14)+py*side,
      life:life, maxLife:life,
      col:(Math.random()<0.25)?bl.hi:bl.col,
      size:1, drag:0.05
    });
    if(sparks.length>90) sparks.splice(0,sparks.length-90);
  }
}
function drawPaintBullets(g){
  if(!bullets.length) return;
  for(var i=0;i<bullets.length;i++){
    var b=bullets[i];
    var col=b.col||'#00d4ff', dark=b.dark||'#005f7a', hi=b.hi||'#c8f8ff';
    var age=b.age||0, phase=b.phase||0;
    // Влажный шлейф из капель краски
    if(b.trail && b.trail.length){
      var n=b.trail.length;
      for(var k=0;k<n;k++){
        var pt=b.trail[k];
        var frac=(k+1)/(n+1);
        g.globalAlpha=0.22+frac*0.58;
        g.fillStyle=(k===n-1)?col:((k%2)?col:dark);
        var sz=(frac>0.65)?2:1;
        g.fillRect(Math.round(pt.x-sz*0.5),Math.round(pt.y-sz*0.5),sz,sz);
      }
      g.globalAlpha=1;
    }
    // Пульсирующая вытянутая капля краски с бликом и тёмным контуром
    var ang=Math.atan2(b.dy,b.dx);
    var wob=Math.sin(age*30+phase);
    var slosh=Math.sin(age*22+phase*1.7);
    var sx=1.18+wob*0.18;
    var sy=0.88-wob*0.14;
    g.save();
    g.translate(b.x,b.y);
    g.rotate(ang);
    g.scale(sx,sy);
    // Тёмный контур для контраста в темноте и в белом паре
    g.fillStyle=dark;
    g.fillRect(-4,-1,7,3);
    g.fillRect(-2,-3,5,6);
    // Основная капля краски (форма летящего сгустка)
    g.fillStyle=col;
    g.fillRect(-4,-1,2,2);
    g.fillRect(-2,-2,4,4);
    g.fillRect(2,-1,1,2);
    // Колеблющийся жидкий край
    g.fillRect(-1,slosh>=0?-3:2,2,1);
    // Глянцевый блик
    g.fillStyle=hi;
    g.fillRect(0,-1,2,1);
    g.fillStyle='#ffffff';
    g.fillRect(1,-1,1,1);
    g.restore();
  }
  g.globalAlpha=1;
}
function spawnSparks(x,y,count,mode,dirX,dirY){
  var hotCols=['#fff6c8','#ffd34d','#ff7b33'];
  var dustCols=['#a69ca3','#736870','#c4b8b0'];
  var baseAng=Math.atan2(dirY||0,dirX||1);
  for(var i=0;i<count;i++){
    var isDust=(Math.random()<0.34);
    var ang=(mode==='press')
      ? (Math.PI*2*(i/count)+(Math.random()-0.5)*0.45)
      : (baseAng+(Math.random()-0.5)*2.1);
    var spd=isDust ? (16+Math.random()*30) : (42+Math.random()*78);
    var life=isDust ? (0.28+Math.random()*0.26) : (0.18+Math.random()*0.22);
    var rOff=(mode==='press')?(4+Math.random()*5):1;
    sparks.push({
      x:x+Math.cos(ang)*rOff,
      y:y+Math.sin(ang)*rOff,
      vx:Math.cos(ang)*spd,
      vy:Math.sin(ang)*spd,
      life:life,
      maxLife:life,
      col:isDust?dustCols[Math.floor(Math.random()*dustCols.length)]:hotCols[Math.floor(Math.random()*hotCols.length)],
      size:isDust?2:1,
      drag:isDust?0.08:0.18
    });
  }
  if(sparks.length>90) sparks.splice(0,sparks.length-90);
}
function updateSparks(dt){
  for(var i=sparks.length-1;i>=0;i--){
    var sp=sparks[i];
    sp.x+=sp.vx*dt; sp.y+=sp.vy*dt;
    var k=Math.pow(sp.drag,dt);
    sp.vx*=k; sp.vy*=k;
    sp.life-=dt;
    if(sp.life<=0) sparks.splice(i,1);
  }
}
function spawnPickupPixels(x,y,tone){
  var cols=(tone==='cyan')
    ? ['#4de8ff','#80ffe0','#2ee6d6','#b8fff4']
    : ['#ffd34d','#ffe066','#fff2a6','#f5b82e'];
  var count=4+Math.floor(Math.random()*2);
  for(var i=0;i<count;i++){
    var life=0.45+Math.random()*0.22;
    sparks.push({
      x:x+(Math.random()-0.5)*6,
      y:y+(Math.random()-0.5)*3,
      vx:(Math.random()-0.5)*10,
      vy:-(20+Math.random()*18),
      life:life,
      maxLife:life,
      col:cols[Math.floor(Math.random()*cols.length)],
      size:1,
      drag:0.25,
      overDark:true
    });
  }
  if(sparks.length>90) sparks.splice(0,sparks.length-90);
}
function drawSparks(g,overDark){
  if(!sparks.length) return;
  var want=!!overDark;
  g.save();
  for(var i=0;i<sparks.length;i++){
    var sp=sparks[i];
    if(!!sp.overDark!==want) continue;
    g.globalAlpha=Math.max(0,Math.min(1,sp.life/sp.maxLife));
    g.fillStyle=sp.col;
    g.fillRect(Math.round(sp.x),Math.round(sp.y),sp.size,sp.size);
  }
  g.restore();
}


// ---------- Декор пола и стен (Props) и атмосферная пыль ----------
var mapProps=[], ventSteam=[], dustMotes=[];

function makePropRng(seed){
  var s=seed|0;
  return function(){
    s=(s+0x6D2B79F5)|0;
    var r=Math.imul(s^(s>>>15),1|s);
    r=(r+Math.imul(r^(r>>>7),61|r))^r;
    return ((r^(r>>>14))>>>0)/4294967296;
  };
}

function initDustMotes(){
  dustMotes=[];
  var W=cv.width||320, H=cv.height||168;
  var tints=['#f5edd6','#e8dfc8','#d8cdb8','#fff5dc'];
  for(var i=0;i<45;i++){
    dustMotes.push({
      x:Math.random()*W,
      y:Math.random()*H,
      vx:(Math.random()-0.5)*5.2,
      vy:(Math.random()-0.5)*3.2,
      phase:Math.random()*Math.PI*2,
      wobble:0.55+Math.random()*0.85,
      alpha:0.28+Math.random()*0.30,
      col:tints[i%tints.length]
    });
  }
}

function updateDustMotes(dt){
  if(!dustMotes.length) initDustMotes();
  var W=cv.width||320, H=cv.height||168;
  for(var i=0;i<dustMotes.length;i++){
    var m=dustMotes[i];
    m.x+=(m.vx+Math.sin(t*0.7+m.phase)*1.4*m.wobble)*dt;
    m.y+=(m.vy+Math.cos(t*0.55+m.phase*1.3)*1.0*m.wobble)*dt;
    if(m.x<0) m.x+=W; else if(m.x>=W) m.x-=W;
    if(m.y<0) m.y+=H; else if(m.y>=H) m.y-=H;
  }
}

function drawDustMotes(g){
  if(!dustMotes.length) return;
  g.save();
  for(var i=0;i<dustMotes.length;i++){
    var m=dustMotes[i];
    var a=m.alpha*(0.72+0.28*Math.sin(t*1.5+m.phase));
    g.globalAlpha=a;
    g.fillStyle=m.col;
    g.fillRect(Math.round(m.x),Math.round(m.y),1,1);
  }
  g.restore();
}

function updateVentSteam(dt){
  if(level!=='roof') return;
  for(var i=0;i<mapProps.length;i++){
    var pr=mapProps[i];
    if(pr.kind!=='vent') continue;
    pr.steamT-=dt;
    if(pr.steamT<=0){
      pr.steamT=0.45+Math.random()*0.55;
      if(ventSteam.length<42){
        ventSteam.push({
          x:pr.x+2+Math.random()*4,
          y:pr.y+3+Math.random()*2,
          vx:(Math.random()-0.5)*3.2,
          vy:-(5.5+Math.random()*4.5),
          r:1.1+Math.random()*0.9,
          life:0.85+Math.random()*0.65,
          maxLife:1.5
        });
      }
    }
  }
  for(var j=ventSteam.length-1;j>=0;j--){
    var vs=ventSteam[j];
    vs.x+=vs.vx*dt; vs.y+=vs.vy*dt;
    vs.r+=1.4*dt;
    vs.life-=dt;
    if(vs.life<=0) ventSteam.splice(j,1);
  }
}

function generateMapProps(){
  mapProps=[]; ventSteam=[];
  if(!dustMotes.length) initDustMotes();
  if(!MAP||!MAPH) return;
  var rng=makePropRng(level==='night'?1013:(level==='night2'?1031:(level==='arena'?2029:3037)));

  function isWall(c,r){
    if(r<0||r>=MAPH||c<0||c>=MAPW) return true;
    return MAP[r][c]==='#';
  }
  function isInteriorWall(c,r){
    return r>0&&r<MAPH-1&&c>0&&c<MAPW-1&&MAP[r][c]==='#';
  }
  function isFloor(c,r){
    if(r<=0||r>=MAPH-1||c<=0||c>=MAPW-1) return false;
    var ch=MAP[r][c];
    return ch!=='#' && ch!=='D';
  }

  var ventCells=[];

  for(var ry=1;ry<MAPH-1;ry++){
    for(var rx=1;rx<MAPW-1;rx++){
      if(!isFloor(rx,ry)) continue;
      var ch=MAP[ry][rx], px=rx*TILE, py=ry*TILE;
      var wN=isWall(rx,ry-1), wS=isWall(rx,ry+1), wW=isWall(rx-1,ry), wE=isWall(rx+1,ry);
      var dirs=[];
      if(wN) dirs.push('N');
      if(wS) dirs.push('S');
      if(wW) dirs.push('W');
      if(wE) dirs.push('E');
      var bottleneck=(wN&&wS)||(wW&&wE);

      if(isNightLevel()){
        var reserved=(ch==='S'||ch==='E'||ch==='C'||(rx===2&&ry===1)||(rx===37&&ry===1)||(rx===38&&ry===10));
        if(dirs.length && !bottleneck && !reserved && rng()<0.045){
          mapProps.push({kind:'crate',x:px,y:py,side:dirs[Math.floor(rng()*dirs.length)],v:Math.floor(rng()*3)});
          continue;
        }
        if(dirs.length && !reserved && rng()<0.07){
          mapProps.push({kind:'cable',x:px,y:py,side:dirs[Math.floor(rng()*dirs.length)],v:Math.floor(rng()*3)});
          continue;
        }
        var roll=rng();
        if(roll<0.0425){
          mapProps.push({kind:'crack',x:px,y:py,v:Math.floor(rng()*4)});
        } else if(roll<0.069){
          mapProps.push({kind:'poster',x:px,y:py,v:Math.floor(rng()*3)});
        } else if(roll<0.0925){
          mapProps.push({kind:'ink',x:px,y:py,v:Math.floor(rng()*3)});
        }
      } else if(level==='arena'){
        // Предупреждающая черно-жёлтая разметка вдоль колонн и части стен цеха (разреженная)
        var pDirs=[];
        if(isInteriorWall(rx,ry-1)) pDirs.push('N');
        if(isInteriorWall(rx,ry+1)) pDirs.push('S');
        if(isInteriorWall(rx-1,ry)) pDirs.push('W');
        if(isInteriorWall(rx+1,ry)) pDirs.push('E');
        if(pDirs.length){
          if(rng()<0.5) mapProps.push({kind:'hazard',x:px,y:py,sides:pDirs});
          continue;
        }
        if((ry===1||ry===MAPH-2) && rx>=15 && rx<=24){
          if(rng()<0.5) mapProps.push({kind:'hazard',x:px,y:py,sides:[ry===1?'N':'S']});
          continue;
        }
        var aRoll=rng();
        if(aRoll<0.01375){
          mapProps.push({kind:'tube',x:px,y:py,v:Math.floor(rng()*3)});
        } else if(aRoll<0.0325){
          mapProps.push({kind:'vinyl',x:px,y:py,v:Math.floor(rng()*4)});
        } else if(aRoll<0.04875){
          mapProps.push({kind:'toner',x:px,y:py,v:Math.floor(rng()*4)});
        }
      } else if(level==='roof'){
        var nearVent=false;
        for(var vi=0;vi<ventCells.length;vi++){
          if(Math.abs(ventCells[vi].c-rx)+Math.abs(ventCells[vi].r-ry)<6){ nearVent=true; break; }
        }
        if(!nearVent && rx>=3 && rx<=MAPW-4 && ry>=2 && ry<=MAPH-3 && !dirs.length && rng()<0.009){
          ventCells.push({c:rx,r:ry});
          mapProps.push({kind:'vent',x:px,y:py,steamT:rng()*0.8});
          continue;
        }
        if((dirs.length && !bottleneck && rng()<0.035) || (!dirs.length && rng()<0.008)){
          mapProps.push({kind:'misprint_stack',x:px,y:py,v:Math.floor(rng()*3)});
        }
      }
    }
  }
}

function drawMapProps(g){
  if(!mapProps.length) return;
  for(var i=0;i<mapProps.length;i++){
    var p=mapProps[i], x=p.x, y=p.y;
    if(p.kind==='crack'){
      g.fillStyle='#050408';
      if(p.v===0){
        g.fillRect(x+1,y+2,2,1); g.fillRect(x+3,y+3,2,1); g.fillRect(x+5,y+4,2,1); g.fillRect(x+3,y+4,1,2);
        g.fillStyle='#1b1724'; g.fillRect(x+2,y+1,1,1); g.fillRect(x+4,y+2,1,1);
      } else if(p.v===1){
        g.fillRect(x+5,y+1,1,2); g.fillRect(x+4,y+3,1,2); g.fillRect(x+2,y+5,2,1); g.fillRect(x+1,y+6,1,1);
        g.fillStyle='#1b1724'; g.fillRect(x+6,y+2,1,1); g.fillRect(x+3,y+6,1,1);
      } else if(p.v===2){
        g.fillRect(x+1,y+5,3,1); g.fillRect(x+4,y+4,2,1); g.fillRect(x+6,y+3,1,2);
        g.fillStyle='#1b1724'; g.fillRect(x+2,y+4,1,1);
      } else {
        g.fillRect(x+2,y+1,1,3); g.fillRect(x+3,y+4,2,1); g.fillRect(x+5,y+5,1,2); g.fillRect(x+1,y+4,1,1);
        g.fillStyle='#1b1724'; g.fillRect(x+3,y+2,1,1);
      }
    } else if(p.kind==='poster'){
      g.fillStyle='#4f453b';
      if(p.v===0){
        g.fillRect(x+1,y+2,5,4);
        g.fillStyle='#6e6052'; g.fillRect(x+2,y+2,3,3);
        g.fillStyle='#781a27'; g.fillRect(x+2,y+3,2,1);
      } else if(p.v===1){
        g.fillRect(x+2,y+1,4,5);
        g.fillStyle='#6e6052'; g.fillRect(x+3,y+2,2,3);
        g.fillStyle='#781a27'; g.fillRect(x+3,y+2,1,2);
      } else {
        g.fillRect(x+1,y+3,4,3); g.fillRect(x+5,y+2,2,2);
        g.fillStyle='#6e6052'; g.fillRect(x+2,y+3,2,2);
        g.fillStyle='#781a27'; g.fillRect(x+2,y+4,2,1);
      }
    } else if(p.kind==='ink'){
      g.fillStyle='#04040a';
      if(p.v===0){
        g.fillRect(x+1,y+2,6,4); g.fillRect(x+2,y+1,4,6);
        g.fillStyle='#151428'; g.fillRect(x+2,y+2,3,2);
        g.fillStyle='#2a2c4a'; g.fillRect(x+2,y+2,1,1);
      } else if(p.v===1){
        g.fillRect(x+2,y+2,5,3); g.fillRect(x+1,y+4,4,3);
        g.fillStyle='#151428'; g.fillRect(x+3,y+3,2,1);
        g.fillStyle='#2a2c4a'; g.fillRect(x+4,y+3,1,1);
      } else {
        g.fillRect(x+1,y+1,4,4); g.fillRect(x+4,y+4,3,3);
        g.fillStyle='#2a2c4a'; g.fillRect(x+2,y+2,1,1);
      }
    } else if(p.kind==='crate'){
      var cx=x+2, cy=y+2;
      if(p.side==='N') cy=y;
      else if(p.side==='S') cy=y+4;
      else if(p.side==='W') cx=x;
      else if(p.side==='E') cx=x+4;
      g.fillStyle='#120b09'; g.fillRect(cx,cy,4,4);
      g.fillStyle=p.v===0?'#36251b':'#2d2018'; g.fillRect(cx,cy,4,3);
      g.fillStyle='#4c3626'; g.fillRect(cx+1,cy,2,1); g.fillRect(cx,cy+2,4,1);
      g.fillStyle='#1c120d'; g.fillRect(cx+1,cy+1,2,1);
    } else if(p.kind==='cable'){
      g.fillStyle='#1c1a24';
      if(p.side==='N'){
        g.fillRect(x,y,8,1); g.fillRect(x+2,y+1,3,1);
        if(p.v===2){ g.fillStyle='#4a1820'; g.fillRect(x+3,y+1,2,1); }
      } else if(p.side==='S'){
        g.fillRect(x,y+7,8,1); g.fillRect(x+3,y+6,3,1);
        if(p.v===2){ g.fillStyle='#4a1820'; g.fillRect(x+4,y+6,2,1); }
      } else if(p.side==='W'){
        g.fillRect(x,y,1,8); g.fillRect(x+1,y+2,1,3);
        if(p.v===2){ g.fillStyle='#4a1820'; g.fillRect(x+1,y+3,1,2); }
      } else {
        g.fillRect(x+7,y,1,8); g.fillRect(x+6,y+3,1,3);
        if(p.v===2){ g.fillStyle='#4a1820'; g.fillRect(x+6,y+4,1,2); }
      }
    } else if(p.kind==='hazard'){
      for(var si=0;si<p.sides.length;si++){
        var sd=p.sides[si];
        if(sd==='N'||sd==='S'){
          var hy=(sd==='N')?y:y+6;
          for(var hx=0;hx<8;hx++){
            g.fillStyle=((hx+((sd==='N')?0:1))%4<2)?'#7e6318':'#1c1312';
            g.fillRect(x+hx,hy,1,1);
            g.fillStyle=((hx+1+((sd==='N')?0:1))%4<2)?'#7e6318':'#1c1312';
            g.fillRect(x+hx,hy+1,1,1);
          }
        } else {
          var vx=(sd==='W')?x:x+6;
          for(var vy=0;vy<8;vy++){
            g.fillStyle=((vy+((sd==='W')?0:1))%4<2)?'#7e6318':'#1c1312';
            g.fillRect(vx,y+vy,1,1);
            g.fillStyle=((vy+1+((sd==='W')?0:1))%4<2)?'#7e6318':'#1c1312';
            g.fillRect(vx+1,y+vy,1,1);
          }
        }
      }
    } else if(p.kind==='vinyl'){
      var vCols=['#1d6f7a','#7d2148','#856e1c','#6e6763'];
      g.fillStyle=vCols[p.v%4];
      if(p.v%2===0){
        g.fillRect(x+1,y+2,4,2); g.fillRect(x+4,y+3,2,2);
        g.fillStyle='rgba(255,255,255,0.22)'; g.fillRect(x+2,y+2,2,1);
      } else {
        g.fillRect(x+2,y+1,2,4); g.fillRect(x+3,y+4,2,2);
        g.fillStyle='rgba(255,255,255,0.22)'; g.fillRect(x+2,y+2,1,2);
      }
    } else if(p.kind==='tube'){
      if(p.v===0){
        g.fillStyle='#5c432e'; g.fillRect(x+1,y+3,6,3);
        g.fillStyle='#7d5d42'; g.fillRect(x+1,y+3,6,1);
        g.fillStyle='#190f0c'; g.fillRect(x+1,y+4,1,1); g.fillRect(x+6,y+4,1,1);
      } else if(p.v===1){
        g.fillStyle='#5c432e'; g.fillRect(x+3,y+1,3,6);
        g.fillStyle='#7d5d42'; g.fillRect(x+3,y+1,1,6);
        g.fillStyle='#190f0c'; g.fillRect(x+4,y+1,1,1); g.fillRect(x+4,y+6,1,1);
      } else {
        g.fillStyle='#5c432e'; g.fillRect(x+2,y+2,5,3);
        g.fillStyle='#7d5d42'; g.fillRect(x+2,y+2,5,1);
        g.fillStyle='#190f0c'; g.fillRect(x+2,y+3,1,1);
      }
    } else if(p.kind==='toner'){
      var tCols=['#090609','#143640','#401426','#403612'];
      g.fillStyle=tCols[p.v%4];
      g.fillRect(x+2,y+2,4,3); g.fillRect(x+1,y+3,2,2); g.fillRect(x+5,y+4,2,2);
      g.fillRect(x+1,y+1,1,1); g.fillRect(x+6,y+2,1,1);
    } else if(p.kind==='misprint_stack'){
      g.fillStyle='rgba(0,0,0,0.45)'; g.fillRect(x+2,y+2,5,5);
      g.fillStyle='#7a7368'; g.fillRect(x+1,y+2,5,4);
      g.fillStyle='#a69e8f'; g.fillRect(x+1,y+1,5,4);
      g.fillStyle=(p.v===0)?'#852130':((p.v===1)?'#286b73':'#7a5e22');
      g.fillRect(x+2,y+2,3,1); g.fillRect(x+2,y+4,2,1);
    } else if(p.kind==='vent'){
      g.fillStyle='#24212c'; g.fillRect(x+1,y+1,6,6);
      g.fillStyle='#494254'; g.fillRect(x+1,y+1,6,1);
      g.fillStyle='#0b0a10';
      g.fillRect(x+2,y+2,4,1); g.fillRect(x+2,y+4,4,1); g.fillRect(x+2,y+6,4,1);
    }
  }
}

function drawRoofPropsOver(g){
  if(level!=='roof') return;
  // Лёгкий пар из вентиляционных решёток
  if(ventSteam.length){
    g.save();
    for(var i=0;i<ventSteam.length;i++){
      var vs=ventSteam[i];
      var k=Math.max(0,vs.life/vs.maxLife);
      g.fillStyle='rgba(218,230,242,'+(k*0.26).toFixed(3)+')';
      g.beginPath();
      g.arc(vs.x,vs.y,vs.r,0,Math.PI*2);
      g.fill();
    }
    g.restore();
  }
}

