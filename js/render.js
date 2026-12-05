"use strict";

// ---------- ОТРИСОВКА ----------
function isClownInFlashlight(halfAngle){
  if(battery<=0) return false;
  var ex=enemy.x-player.x, ey=enemy.y-player.y;
  var dist=Math.hypot(ex,ey);
  if(dist>=142) return false;
  var facing=Math.atan2(player.fy,player.fx);
  var toE=Math.atan2(ey,ex);
  var dAng=Math.abs(((toE-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
  return dAng<(halfAngle||0.55) && los(player.x,player.y,enemy.x,enemy.y);
}
function isClownVisible(){
  if(enemy.stun>0) return true;
  var dist=Math.hypot(enemy.x-player.x,enemy.y-player.y);
  if(dist<=9*TILE) return true;
  return isClownInFlashlight(0.55);
}
function isRoofBossInFlashlight(halfAngle){
  var bx=boss.x-player.x, by=boss.y-player.y;
  var dist=Math.hypot(bx,by);
  if(dist>=142) return false;
  var facing=Math.atan2(player.fy,player.fx);
  var toB=Math.atan2(by,bx);
  var dAng=Math.abs(((toB-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
  return dAng<(halfAngle||0.58) && los(player.x,player.y,boss.x,boss.y);
}
function isRoofBossVisible(){
  if(level!=='roof') return true;
  if(!boss.steam || boss.steam<0.35) return true;
  if(boss.stun>0) return true;
  var dist=Math.hypot(boss.x-player.x,boss.y-player.y);
  if(dist<=9*TILE) return true;
  return isRoofBossInFlashlight(0.58);
}
function drawCrosshair(g){
  if(!isBossLevel() || !mouse.active || gamePaused) return;
  var cx=Math.round(mouse.x), cy=Math.round(mouse.y);
  var onBoss=(level!=='roof' || isRoofBossVisible()) && Math.hypot(mouse.x-boss.x,mouse.y-boss.y)<15;
  var col=onBoss?'#ff2233':(ammo>0?'#ffd34d':'#887');
  g.fillStyle=col;
  g.fillRect(cx-4,cy,3,1); g.fillRect(cx+2,cy,3,1);
  g.fillRect(cx,cy-4,1,3); g.fillRect(cx,cy+2,1,3);
  g.fillStyle=onBoss?'#ffe066':'#fff';
  g.fillRect(cx,cy,1,1);
}
function drawMobileAimIndicator(g){
  if(!aimStickActive || gamePaused || state!=='play') return;
  if(!isBossLevel() && !hasShocker()) return;
  var mag=Math.hypot(aimDX,aimDY);
  if(mag<0.22) return;
  var ang=Math.atan2(aimDY,aimDX);
  var dx=Math.cos(ang), dy=Math.sin(ang);
  var maxLen=isBossLevel()?52:40;
  var ray=castLightRay(player.x,player.y,ang,maxLen,0);
  var dist=ray.dist;
  var col=aimLockedOn ? '#ff2233' : (hasShocker() ? '#4de8ff' : (ammo>0 ? '#ffd34d' : '#887'));
  g.save();
  g.fillStyle=col;
  g.globalAlpha=aimLockedOn ? 0.9 : 0.55;
  for(var d=10; d<dist-3; d+=6){
    g.fillRect(Math.round(player.x+dx*d), Math.round(player.y+dy*d), 1, 1);
  }
  var rx=Math.round(player.x+dx*Math.min(dist, 28));
  var ry=Math.round(player.y+dy*Math.min(dist, 28));
  if(aimLockedOn && mobileAimLock){
    rx=Math.round(mobileAimLock.x);
    ry=Math.round(mobileAimLock.y);
  }
  g.globalAlpha=aimLockedOn ? 0.95 : 0.75;
  g.fillRect(rx-3,ry,2,1); g.fillRect(rx+2,ry,2,1);
  g.fillRect(rx,ry-3,1,2); g.fillRect(rx,ry+2,1,2);
  g.restore();
}
function drawTraps(g){
  for(var i=0;i<traps.length;i++){
    var tr=traps[i], armed=tr.cd<=0;
    var tx=Math.round(tr.x), ty=Math.round(tr.y);
    g.fillStyle=armed?'#2a1820':'#161218'; g.fillRect(tx-3,ty-3,6,6);
    g.fillStyle=armed?'#7a6870':'#302832'; g.fillRect(tx-3,ty-3,6,1); g.fillRect(tx-3,ty+2,6,1);
    if(armed){
      g.fillStyle='#d8dde8';
      g.fillRect(tx-2,ty-2,1,1); g.fillRect(tx+1,ty-2,1,1);
      g.fillRect(tx-2,ty+1,1,1); g.fillRect(tx+1,ty+1,1,1);
      var glow=0.45+0.55*Math.abs(Math.sin(tr.phase*4));
      g.fillStyle='rgba(255,34,51,'+glow+')'; g.fillRect(tx-1,ty-1,2,2);
    } else {
      g.fillStyle='#4a262c'; g.fillRect(tx-2,ty-1,4,2);
    }
  }
}
function drawShockerIcon(g,cx,cy,phase){
  var spark=Math.floor((phase||t)*14)%2;
  g.fillStyle='#23263a'; g.fillRect(cx-3,cy-1,5,4);
  g.fillStyle='#8d1b2b'; g.fillRect(cx-3,cy+1,4,2);
  g.fillStyle='#555c78'; g.fillRect(cx-2,cy-1,3,1);
  g.fillStyle='#d8dde8'; g.fillRect(cx+2,cy-2,2,1); g.fillRect(cx+2,cy+1,2,1);
  g.fillStyle=spark?'#4de8ff':'#e0fbff'; g.fillRect(cx+3,cy-1,1,2);
  if(spark){ g.fillStyle='#ffd34d'; g.fillRect(cx+4,cy-1,1,1); }
}
function drawShockerPickups(g){
  for(var i=0;i<shockerPickups.length;i++){
    var sh=shockerPickups[i];
    var bob=Math.sin(sh.phase*6)*0.6;
    var sx=Math.round(sh.x), sy=Math.round(sh.y+bob);
    var pulse=0.14+0.14*Math.abs(Math.sin(sh.phase*5));
    g.fillStyle='rgba(77,232,255,'+pulse+')'; g.fillRect(sx-6,sy-5,12,10);
    g.strokeStyle='rgba(77,232,255,0.45)'; g.lineWidth=1; g.strokeRect(sx-5.5,sy-4.5,11,9);
    drawShockerIcon(g,sx,sy,sh.phase);
  }
}
function drawHealIcon(g,cx,cy,phase){
  var pulse=Math.floor((phase||t)*6)%2;
  g.fillStyle='#1b3024'; g.fillRect(cx-4,cy-3,8,7);
  g.fillStyle='#eef5ee'; g.fillRect(cx-3,cy-2,6,5);
  g.fillStyle='#c4d4c8'; g.fillRect(cx-2,cy-4,4,1);
  g.fillStyle=pulse?'#ff3b5c':'#d41f2f';
  g.fillRect(cx-1,cy-2,2,5);
  g.fillRect(cx-3,cy,6,1);
  g.fillStyle='#ffd6de'; g.fillRect(cx-1,cy-1,1,1);
}
function drawHealPickups(g){
  for(var i=0;i<healPickups.length;i++){
    var hp=healPickups[i];
    var bob=Math.sin(hp.phase*5)*0.6;
    var hx=Math.round(hp.x), hy=Math.round(hp.y+bob);
    var pulse=0.14+0.14*Math.abs(Math.sin(hp.phase*4.5));
    g.fillStyle='rgba(98,255,155,'+pulse+')'; g.fillRect(hx-6,hy-5,12,10);
    g.strokeStyle='rgba(98,255,155,0.5)'; g.lineWidth=1; g.strokeRect(hx-5.5,hy-4.5,11,9);
    drawHealIcon(g,hx,hy,hp.phase);
  }
}
function drawShockBolts(g){
  for(var i=0;i<shockBolts.length;i++){
    var sb=shockBolts[i];
    if(sb.trail.length>1){
      g.strokeStyle='#4de8ff'; g.lineWidth=1.5; g.beginPath();
      g.moveTo(sb.trail[0].x,sb.trail[0].y);
      for(var k=1;k<sb.trail.length;k++){
        g.lineTo(sb.trail[k].x+(Math.random()-0.5)*3,sb.trail[k].y+(Math.random()-0.5)*3);
      }
      g.lineTo(sb.x,sb.y); g.stroke();
    }
    g.fillStyle='rgba(77,232,255,0.45)'; g.fillRect(sb.x-3,sb.y-3,6,6);
    g.fillStyle='#ffffff'; g.fillRect(sb.x-1,sb.y-1,3,3);
  }
}
function drawDarkNotice(){
  if(!isNightLevel() || darkNotice.alpha<=0.01) return;
  var ease=1-Math.pow(1-darkNotice.popT,3);
  var lift=ease*5+Math.sin(t*3.6)*0.8;
  var tx=Math.max(38,Math.min(cv.width-38,player.x));
  var ty=Math.max(12,player.y-10-lift);
  var a=(darkNotice.alpha*(0.82+0.18*Math.sin(t*4.2))).toFixed(3);
  uiText('Ничего не видно',tx,ty,6.5,'rgba(255,211,77,'+a+')',{
    bold:true,
    align:'center',
    strokeColor:'rgba(0,0,0,'+(darkNotice.alpha*0.92).toFixed(3)+')',
    strokeW:1.5
  });
}
function drawStunEffect(g,x,y,stunTime,yOff){
  if(!(stunTime>0)) return;
  g.save();
  g.strokeStyle=(Math.floor(performance.now()/70)%2)?'#4de8ff':'#e6fcff';
  g.lineWidth=1;
  for(var i=0;i<3;i++){
    var a=t*8+i*2.1;
    var x1=x+Math.cos(a)*8, y1=y+Math.sin(a)*8;
    var x2=x+Math.cos(a+0.9)*11, y2=y+Math.sin(a+0.9)*11;
    g.beginPath(); g.moveTo(x1,y1);
    g.lineTo((x1+x2)/2+(Math.random()-0.5)*4,(y1+y2)/2+(Math.random()-0.5)*4);
    g.lineTo(x2,y2); g.stroke();
  }
  g.restore();
  uiText('⚡'+stunTime.toFixed(1)+'s',x,y-(yOff||14),7.5,'#4de8ff',{bold:true,align:'center'});
}
function drawDoorArrow(g){
  if(!isNightLevel() || !doorOpen) return;
  var dx=39*TILE, dy=10*TILE;
  var pulse=0.45+0.55*Math.abs(Math.sin(t*6));
  g.fillStyle='rgba(255,60,60,'+(0.25+0.35*pulse)+')'; g.fillRect(dx,dy,TILE,TILE);
  g.strokeStyle='rgba(255,211,77,'+(0.5+0.5*pulse)+')'; g.lineWidth=1; g.strokeRect(dx+0.5,dy+0.5,TILE-1,TILE-1);
  var shift=Math.sin(t*7)*2.2;
  var ax=Math.round(dx-13+shift), ay=Math.round(dy+TILE/2);
  g.fillStyle='rgba(255,34,51,'+(0.22+0.22*pulse)+')'; g.fillRect(ax-2,ay-5,12,10);
  g.fillStyle='#ffd34d';
  g.fillRect(ax,ay-1,6,3); g.fillRect(ax+5,ay-3,2,7); g.fillRect(ax+7,ay-2,2,5); g.fillRect(ax+9,ay-1,1,3);
  g.fillStyle='#fff6cc'; g.fillRect(ax+1,ay,5,1); g.fillRect(ax+6,ay,3,1);
}
function isMobileHUD(){
  if(isTouchDevice) return true;
  if(extStick && extStick.parentElement && window.getComputedStyle(extStick.parentElement).display!=='none') return true;
  return false;
}
function getItemSlotsLayout(){
  if(isMobileHUD()){
    var size=15, gap=3;
    if(isNightLevel()) return {sx:101, sy:4, size:size, gap:gap, mobile:true};
    if(level==='roof') return {sx:58, sy:5, size:size, gap:gap, mobile:true};
    return {sx:46, sy:5, size:size, gap:gap, mobile:true};
  }
  return {sx:6, sy:cv.height-21, size:16, gap:4, mobile:false};
}
function handleItemSlotTap(px,py){
  if(state!=='play') return false;
  var L=getItemSlotsLayout(), pad=2;
  for(var i=0;i<2;i++){
    var bx=L.sx+i*(L.size+L.gap);
    if(px>=bx-pad && px<=bx+L.size+pad && py>=L.sy-pad && py<=L.sy+L.size+pad){
      activeSlot=i;
      if(i===0 && hasShocker()) useShocker();
      else if(i===1 && hasHeal()) useHeal();
      return true;
    }
  }
  return false;
}
function drawItemSlots(g){
  var L=getItemSlotsLayout(), sx=L.sx, sy=L.sy, size=L.size, gap=L.gap;
  var ox=Math.floor(size/2), oy=Math.floor(size*0.625);
  for(var i=0;i<2;i++){
    var bx=sx+i*(size+gap), sel=(i===activeSlot), item=inv[i];
    g.fillStyle='#09090d'; g.fillRect(bx,sy,size,size);
    g.strokeStyle=item==='shocker'?'#4de8ff':(item==='heal'?'#62ff9b':(sel?'#ffd34d':'#8d1b2b'));
    g.lineWidth=1; g.strokeRect(bx+0.5,sy+0.5,size-1,size-1);
    uiText(String(i+1),bx+2,sy+6,5.5,sel?'#ffd34d':'#9a928a',{bold:true,strokeW:1});
    if(item==='shocker') drawShockerIcon(g,bx+ox,sy+oy,t);
    else if(item==='heal'){
      drawHealIcon(g,bx+ox,sy+oy,t);
      if(healCount>1) uiText('x'+healCount,bx+size-1,sy+size-1,5.5,'#62ff9b',{bold:true,align:'right',strokeW:1});
    }
  }
}
function drawClown(g,x,y,s,cl){
  if(drawSprite(g,'clown',x+6*s,y+5*s,{frame:Math.floor(t*6)%4,scale:s})) return;
  g.fillStyle=cl[0]; g.fillRect(x+2*s,y,8*s,10*s);
  g.fillStyle=cl[1];
  g.fillRect(x,y,2*s,8*s); g.fillRect(x+10*s,y,2*s,8*s); g.fillRect(x+2*s,y,8*s,2*s);
  g.fillStyle=cl[3];
  g.fillRect(x+3*s,y+3*s,2*s,2*s); g.fillRect(x+7*s,y+3*s,2*s,2*s);
  g.fillStyle=cl[2]; g.fillRect(x+5*s,y+5*s,2*s,2*s);
  g.fillStyle=cl[4]; g.fillRect(x+3*s,y+8*s,6*s,2*s);
}
function drawBossSplash(g){
  if(!(boss.splashWindup>0||boss.splashActive>0))return;
  var warning=boss.splashWindup>0;
  var pulse=0.5+0.5*Math.sin(t*24);
  g.save();
  g.translate(boss.x,boss.y);
  g.rotate(boss.splashAngle);
  g.beginPath();
  g.moveTo(7,0);
  g.lineTo(40,-18);
  g.lineTo(40,18);
  g.closePath();
  g.fillStyle=warning?'rgba(255,35,65,'+(0.10+0.16*pulse)+')':'rgba(255,25,48,0.40)';
  g.strokeStyle=warning?'rgba(255,105,125,'+(0.55+0.4*pulse)+')':'#ff274d';
  g.lineWidth=warning?1.5:2;
  g.fill();
  g.stroke();
  if(warning){
    // Полосы внутри сектора подчёркивают опасную зону во время замаха.
    g.strokeStyle='rgba(255,125,140,'+(0.25+0.35*pulse)+')';
    g.lineWidth=1;
    for(var i=1;i<=3;i++){
      var x=7+(33*i/4), w=18*(i/4);
      g.beginPath();g.moveTo(x,-w);g.lineTo(x,w);g.stroke();
    }
  }
  g.restore();
}
function drawBossLaser(g){
  if(level!=='arena') return;
  if(!(boss.laserWindup>0 || boss.laserActive>0)) return;
  g.save();
  if(boss.laserWindup>0){
    var locked=(boss.laserWindup<=0.45);
    var blink=Math.floor(performance.now()/(locked?55:110))%2;
    g.beginPath();
    g.moveTo(boss.x,boss.y);
    g.lineTo(boss.laserEndX,boss.laserEndY);
    if(locked){
      g.strokeStyle=blink?'rgba(255,240,240,0.92)':'rgba(255,34,51,0.88)';
      g.lineWidth=1.5;
    } else {
      g.setLineDash([4,3]);
      g.strokeStyle=blink?'rgba(255,50,70,0.68)':'rgba(255,211,77,0.45)';
      g.lineWidth=1;
    }
    g.stroke();
    g.setLineDash([]);
    // Заряжающееся ядро на боссе
    var prog=Math.max(0,Math.min(1,1-boss.laserWindup/2.0));
    g.fillStyle='rgba(255,34,51,'+(0.25+0.45*prog).toFixed(2)+')';
    g.beginPath(); g.arc(boss.x,boss.y,2.5+prog*4,0,Math.PI*2); g.fill();
    g.fillStyle='#fff2d6';
    g.beginPath(); g.arc(boss.x,boss.y,1+prog*1.5,0,Math.PI*2); g.fill();
  } else if(boss.laserActive>0){
    var k=Math.min(1,boss.laserActive/0.15);
    g.lineCap='round';
    // Внешнее свечение
    g.strokeStyle='rgba(255,20,45,'+(0.42*k).toFixed(2)+')';
    g.lineWidth=9*k;
    g.beginPath(); g.moveTo(boss.x,boss.y); g.lineTo(boss.laserEndX,boss.laserEndY); g.stroke();
    // Основной красный луч
    g.strokeStyle='rgba(255,40,60,'+(0.95*k).toFixed(2)+')';
    g.lineWidth=4.4*k;
    g.beginPath(); g.moveTo(boss.x,boss.y); g.lineTo(boss.laserEndX,boss.laserEndY); g.stroke();
    // Белое раскалённое ядро
    g.strokeStyle='rgba(255,250,235,'+(0.98*k).toFixed(2)+')';
    g.lineWidth=1.8*k;
    g.beginPath(); g.moveTo(boss.x,boss.y); g.lineTo(boss.laserEndX,boss.laserEndY); g.stroke();
    // Вспышки на концах луча
    g.fillStyle='rgba(255,245,220,'+(0.9*k).toFixed(2)+')';
    g.beginPath(); g.arc(boss.x,boss.y,4.2*k,0,Math.PI*2); g.fill();
    g.beginPath(); g.arc(boss.laserEndX,boss.laserEndY,5.2*k,0,Math.PI*2); g.fill();
  }
  g.restore();
}
function drawBossLaserUI(g){
  if(level!=='arena' || !(boss.laserWindup>0)) return;
  var prog=Math.max(0,Math.min(1,1-boss.laserWindup/2.0));
  var blink=Math.floor(performance.now()/110)%2;
  var barW=34, barH=4;
  var bx=Math.max(4,Math.min(cv.width-barW-4,Math.round(boss.x-barW/2)));
  var by=Math.max(14,Math.round(boss.y-27));
  // Мигающая надпись "НАРЕЗКА" над головой босса
  uiText('НАРЕЗКА',bx+barW/2,by-2,7.5,blink?'#ff2233':'#ffd34d',{bold:true,align:'center'});
  // Шкала подготовки способности
  g.fillStyle='#12060a'; g.fillRect(bx,by,barW,barH);
  g.fillStyle=(boss.laserWindup<=0.45 && blink)?'#ffffff':(prog>0.75?'#ff2233':'#ffd34d');
  g.fillRect(bx+1,by+1,Math.round((barW-2)*prog),barH-2);
  g.strokeStyle=blink?'#ff2233':'#ffd34d';
  g.lineWidth=1;
  g.strokeRect(bx+0.5,by+0.5,barW-1,barH-1);
}

function drawBoss(g){
  var charging=boss.st==='charge';
  var aiming=boss.st==='aim';
  var dodgePrep=boss.dodgeWindup>0;
  var dodging=boss.dodgeT>0;
  g.save();
  g.translate(boss.x,boss.y);
  // Мягкая подсветка босса перед и во время уклонения
  if(dodgePrep||dodging){
    var dg=g.createRadialGradient(0,-6,2,0,-6,19);
    var da=dodgePrep?(0.45+0.25*Math.sin(t*36)):0.30;
    dg.addColorStop(0,'rgba(255,244,185,'+da.toFixed(2)+')');
    dg.addColorStop(0.55,'rgba(120,235,255,'+(da*0.55).toFixed(2)+')');
    dg.addColorStop(1,'rgba(120,235,255,0)');
    g.fillStyle=dg;
    g.beginPath(); g.arc(0,-6,19,0,Math.PI*2); g.fill();
  }
  g.rotate(boss.ang);
  // скоростные линии при разгоне и уклонении
  if(charging||dodging){
    g.strokeStyle=dodging?'rgba(140,242,255,0.7)':'rgba(255,60,60,0.5)';
    for(var i=0;i<3;i++){
      g.beginPath();g.moveTo(-14-i*5,-4+i*4);g.lineTo(-24-i*8,-4+i*4);g.stroke();
    }
  }
  if(drawSprite(g,'bear_boss',0,-4,{frame:Math.floor(Math.abs(boss.wheel))%4,row:charging?1:0})){
    drawBossStains(g);
    g.restore();
    if(boss.dodgeLabelT>0){
      var dlCol=(Math.floor(performance.now()/90)%2)?'#7ef0ff':'#fff3b0';
      uiText('УКЛОНЕНИЕ!',boss.x,boss.y-25,7.5,dlCol,{bold:true,align:'center'});
    } else if(aiming&&Math.floor(performance.now()/120)%2){
      uiText('!',boss.x,boss.y-24,12,'#ff2233',{bold:true,align:'center'});
    }
    return;
  }
  // велосипед: колёса + рама + педали (крутятся от скорости)
  g.strokeStyle='#9aa0b0'; g.lineWidth=1.5;
  g.beginPath();g.arc(6,7,5,0,7);g.stroke();
  g.beginPath();g.arc(-6,7,5,0,7);g.stroke();
  g.beginPath();g.moveTo(-6,7);g.lineTo(0,0);g.lineTo(6,7);g.lineTo(-2,7);g.closePath();g.stroke();
  g.beginPath();g.moveTo(0,0);g.lineTo(2,-3);g.stroke();
  var px=Math.cos(boss.wheel)*3, py=Math.sin(boss.wheel)*3;
  g.strokeStyle='#d0d4e0';
  g.beginPath();g.moveTo(-2,7);g.lineTo(-2+px,7+py);g.stroke();
  // медведь
  g.fillStyle=boss.flash>0?'#e8b8b8':(dodgePrep?'#b88856':'#7a4a22');
  g.fillRect(-5,-10,10,9);                       // тело
  g.fillRect(-5,-16,10,8);                       // голова
  g.fillStyle='#5a3418';
  g.fillRect(-6,-17,3,3); g.fillRect(3,-17,3,3); // уши
  g.fillStyle='#c9a06a'; g.fillRect(-2,-11,5,4); // морда
  g.fillStyle=charging||aiming?'#ff2233':'#1a0d05';
  g.fillRect(0,-14,2,2);                         // глаз
  // цилиндр (карнавальный)
  g.fillStyle='#181020'; g.fillRect(-4,-21,8,4); g.fillRect(-6,-18,12,2);
  g.fillStyle='#d41f2f'; g.fillRect(-4,-18,8,1); // лента
  drawBossStains(g);
  g.restore();
  // надпись при уклонении / восклицание при прицеливании
  if(boss.dodgeLabelT>0){
    var dlCol=(Math.floor(performance.now()/90)%2)?'#7ef0ff':'#fff3b0';
    uiText('УКЛОНЕНИЕ!',boss.x,boss.y-25,7.5,dlCol,{bold:true,align:'center'});
  } else if(aiming&&Math.floor(performance.now()/120)%2){
    uiText('!',boss.x,boss.y-24,12,'#ff2233',{bold:true,align:'center'});
  }
}
function drawHeart(g,x,y,full){
  uiText('♥',x,y,11,full?'#d41f2f':'#33161c',{strokeW:1.2});
}


function draw(){
  syncRestartButton();
  syncGameMenu();
  clearUI();
  var W=cv.width,H=cv.height;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
  if(shake>0 && state==='play')ctx.setTransform(1,0,0,1,(Math.random()-0.5)*1.2,(Math.random()-0.5)*1.2);

  if(state==='title'){drawTitle();return;}
  if(state==='dead'){drawDead();return;}
  if(state==='win'){drawWin();return;}

  // локация
  for(var ry=0;ry<MAPH;ry++)for(var rx=0;rx<MAPW;rx++){
    var ch=MAP[ry][rx], px=rx*TILE, py=ry*TILE;
    if(ch==='#'){
      ctx.fillStyle=level==='arena'?'#1f1016':(level==='roof'?'#35202d':'#17121d');
      ctx.fillRect(px,py,TILE,TILE);
      ctx.fillStyle=level==='arena'?'#33202a':(level==='roof'?'#633544':'#241a2b');
      ctx.fillRect(px,py,TILE,2);
      if(level==='roof'){
        ctx.fillStyle='#8d4a58';
        ctx.fillRect(px,py+2,TILE,1);
      }
    } else if(ch==='D'){
      ctx.fillStyle=doorOpen?'#3d0a12':'#241a2b';
      ctx.fillRect(px,py,TILE,TILE);
      if(doorOpen){ctx.fillStyle='rgba(255,60,60,'+(0.3+0.3*Math.abs(Math.sin(t*5)))+')';ctx.fillRect(px,py,TILE,TILE);}
    } else {
      ctx.fillStyle=((rx+ry)%2)?(level==='arena'?'#140a0e':'#0b0a10'):(level==='arena'?'#1a0d12':'#0e0c14');
      ctx.fillRect(px,py,TILE,TILE);
    }
  }

  if(level==='roof') drawRoofScene(ctx);
  drawMapProps(ctx);
  drawDecals(ctx);
  drawOldPresses(ctx);
  drawTraps(ctx);
  drawShockerPickups(ctx);
  drawHealPickups(ctx);

  if(isNightLevel()){
    candles.forEach(function(c,i){
      if(c.taken)return;
      var fl=Math.sin(t*9+i*2)*0.5;
      ctx.fillStyle='#e8e0c8'; ctx.fillRect(c.x-1,c.y-2,2,5);
      ctx.fillStyle='#ffb300'; ctx.fillRect(c.x-1,c.y-4+fl,2,2);
      ctx.fillStyle='#ffe066'; ctx.fillRect(c.x,c.y-3+fl,1,1);
    });
    if(isClownVisible()) drawClown(ctx,enemy.x-6,enemy.y-8,1,['#cfc4b0','#8a0f1e','#d41f2f','#12060a','#7a0c18']);
  } else {
    // патроны (при полном резервуаре ящики тускнеют — подобрать нельзя)
    ctx.globalAlpha=paintFull()?0.35:1;
    shells.forEach(function(s,i){
      var fl=Math.sin(t*8+i)*0.8;
      // Яркий ящик с краской — патроны на 3-й карте хорошо видны даже в темноте.
      ctx.fillStyle='rgba(255,210,70,0.16)'; ctx.fillRect(s.x-5,s.y-5+fl*0.25,10,10);
      ctx.fillStyle='#c9a227'; ctx.fillRect(s.x-3,s.y-3+fl*0.25,6,6);
      ctx.fillStyle='#ff5a3c'; ctx.fillRect(s.x-1,s.y-2+fl*0.25,2,4);
      ctx.fillStyle='#ffe066'; ctx.fillRect(s.x-2,s.y-3+fl*0.25,4,1);
      ctx.fillStyle='#fff0a0'; ctx.fillRect(s.x-1,s.y+2+fl*0.25,2,1);
    });
    ctx.globalAlpha=1;
    if(level==='roof' && healPack){
      var hpPulse=0.5+0.5*Math.sin(healPack.phase*6);
      ctx.fillStyle='rgba(90,255,145,'+(0.16+hpPulse*0.18)+')';
      ctx.fillRect(healPack.x-7,healPack.y-7,14,14);
      ctx.fillStyle='#153d2b'; ctx.fillRect(healPack.x-5,healPack.y-5,10,10);
      ctx.fillStyle='#62ff9b'; ctx.fillRect(healPack.x-1,healPack.y-4,3,8);
      ctx.fillRect(healPack.x-4,healPack.y-1,9,3);
      ctx.fillStyle='#e5ffec'; ctx.fillRect(healPack.x,healPack.y-3,1,6);
    }
    if(level==='arena'){
      drawBossSplash(ctx);
      balls.forEach(function(b){
        ctx.fillStyle='#d41f2f'; ctx.beginPath(); ctx.arc(b.x,b.y,3,0,7); ctx.fill();
        ctx.fillStyle='#ff8a70'; ctx.fillRect(b.x-1,b.y-1,1,1);
      });
      drawBoss(ctx);
    }else if(level==='roof'){
      drawRoofMarks(ctx);
      papers.forEach(function(pa){
        ctx.save(); ctx.translate(pa.x,pa.y); ctx.rotate(pa.spin);
        ctx.fillStyle='#ddd8c9'; ctx.fillRect(-3,-2,6,4);
        ctx.fillStyle='#8b2430'; ctx.fillRect(-2,-1,4,1);
        ctx.restore();
      });
      if(isRoofBossVisible()) drawFinalBoss(ctx);
      drawBossSteam(ctx);
      drawRoofPropsOver(ctx);
    }
    drawPaintBullets(ctx);
  }
  drawSparks(ctx,false);

  // игрок
  if(!(iframe>0&&Math.floor(performance.now()/80)%2)){
    var curSpd=Math.hypot(player.vx,player.vy);
    var moving=curSpd>8;
    var walkSin=moving?Math.sin(t*14):0;
    var bob=walkSin*0.6;
    if(!drawSprite(ctx,'player',player.x,player.y+bob,{frame:moving?Math.floor(t*8)%4:0,row:moving?1:0,flipX:player.fx<0})){
    var pxx=player.x-4, baseY=player.y-6, pxy=baseY+bob;
    var leftLegOff=(moving && walkSin>=0)?-1:0;
    var rightLegOff=(moving && walkSin<0)?-1:0;
    ctx.fillStyle='#1d2036';
    ctx.fillRect(pxx+1,baseY+9+leftLegOff,2,2);
    ctx.fillRect(pxx+5,baseY+9+rightLegOff,2,2);
    ctx.fillStyle='#2b2f4a'; ctx.fillRect(pxx+1,pxy+4,6,5);
    ctx.fillStyle='#d9b08c'; ctx.fillRect(pxx+2,pxy,4,4);
    ctx.fillStyle='#141428'; ctx.fillRect(pxx+1,pxy-1,6,2);
    ctx.fillStyle='#ffd34d';
    ctx.fillRect(Math.round(player.x+player.fx*3.5)-1,Math.round(player.y+bob+player.fy*3.5)-1,2,2);
    }
  }

  // пылинки в воздухе (рисуются до темноты — видны в луче фонарика и у свечей)
  drawDustMotes(ctx);

  // темнота / паровая дымка
  if(isNightLevel())darkness(0.91,142,38,false);
  else if(level==='arena')darkness(0.38,112,44,true);
  else {
    var st=boss.steam||0;
    if(st<0.99) darkness(0.16*(1-st),110,42,true);
    if(st>0.01) drawSteamFog(st);
  }
  drawCriticalVignette();

  drawBossLaser(ctx);
  drawBossLaserUI(ctx);
  drawPrints();
  drawDoorArrow(ctx);
  drawShockBolts(ctx);
  drawSparks(ctx,true);
  if(isNightLevel()){
    drawStunEffect(ctx,enemy.x,enemy.y,enemy.stun,12);
    drawDarkNotice();
  } else drawStunEffect(ctx,boss.x,boss.y,boss.stun,level==='roof'?26:24);
  drawCrosshair(ctx);
  drawMobileAimIndicator(ctx);
  drawHUD();
}


function drawRoofScene(g){
  var W=cv.width,H=cv.height;
  // печатный цех на крыше: ролики, перила, плакаты и прожекторы
  g.fillStyle='rgba(80,20,35,.18)'; g.fillRect(0,0,W,H);
  g.strokeStyle='rgba(190,150,120,.35)'; g.lineWidth=1;
  for(var x=12;x<W;x+=32){
    g.beginPath(); g.moveTo(x,2); g.lineTo(x,H-2); g.stroke();
  }
  for(var y=35;y<H;y+=28){
    g.beginPath(); g.moveTo(2,y); g.lineTo(W-2,y); g.stroke();
  }
  // печатные ролики
  var rolls=[{x:28,y:18},{x:292,y:18},{x:52,y:136},{x:268,y:136}];
  rolls.forEach(function(r){
    g.fillStyle='#4b3a3e'; g.fillRect(r.x-8,r.y-4,16,8);
    g.fillStyle='#a96b62'; g.fillRect(r.x-5,r.y-2,10,4);
    g.fillStyle='#25161b'; g.fillRect(r.x-2,r.y-1,4,2);
  });
  // прожекторы
  var sx=160+Math.sin(t*1.2)*90;
  g.fillStyle='rgba(255,220,150,.09)';
  g.beginPath();g.moveTo(sx,0);g.lineTo(sx-28,H);g.lineTo(sx+28,H);g.closePath();g.fill();
}

function drawFinalBoss(g){
  var charging=boss.st==='charge', pressing=boss.st==='press';
  g.save(); g.translate(boss.x,boss.y);
  var pulse=0.5+0.5*Math.sin(performance.now()/120);
  if(drawSprite(g,'press_boss',0,-2,{frame:Math.floor(t*6)%4,row:pressing?1:0})){
    drawBossStains(g);
    if(charging||pressing){
      g.strokeStyle='rgba(255,34,51,.65)'; g.strokeRect(-17,-19,34,38);
    }
    g.restore();
    if(boss.st==='aim'||boss.st==='press'){
      uiText(boss.st==='press'?'УКЛОНЯЙСЯ!':'РАСКАТКА',boss.x,boss.y-25,8,'#ff3344',{bold:true,align:'center'});
    } else if(boss.noHitT>8 && boss.hp<boss.maxhp){
      var rCol=(Math.floor(performance.now()/180)%2)?'#62ff9b':'#c8ffe0';
      uiText('+РЕГЕН',boss.x,boss.y-25,7.5,rCol,{bold:true,align:'center'});
    }
    return;
  }
  // раскалённая рама термопресса
  g.fillStyle=boss.flash>0?'#fff0d0':'#5b1d26'; g.fillRect(-13,-12,26,24);
  g.fillStyle='#160b0f'; g.fillRect(-9,-8,18,16);
  g.fillStyle='#a53c43'; g.fillRect(-15,-6,4,12); g.fillRect(11,-6,4,12);
  g.fillStyle=pressing?'#ff2233':'#ff6a3d'; g.fillRect(-11,-15,22,4);
  g.fillStyle='#ffd34d'; g.fillRect(-7,-14,14,1);
  // бумажный рулон сверху
  g.fillStyle='#ddd8c9'; g.fillRect(-6,-22,12,5);
  g.fillStyle='#8d1b2b'; g.fillRect(-4,-21,8,2);
  // индикаторы
  g.fillStyle=pulse>0.5?'#ff2233':'#7a0c18'; g.fillRect(-8,8,3,3); g.fillRect(5,8,3,3);
  drawBossStains(g);
  if(charging||pressing){
    g.strokeStyle='rgba(255,34,51,.65)'; g.strokeRect(-17,-19,34,38);
  }
  g.restore();

  if(boss.st==='aim'||boss.st==='press'){
    uiText(boss.st==='press'?'УКЛОНЯЙСЯ!':'РАСКАТКА',boss.x,boss.y-25,8,'#ff3344',{bold:true,align:'center'});
  } else if(boss.noHitT>8 && boss.hp<boss.maxhp){
    var rCol=(Math.floor(performance.now()/180)%2)?'#62ff9b':'#c8ffe0';
    uiText('+РЕГЕН',boss.x,boss.y-25,7.5,rCol,{bold:true,align:'center'});
  }

}

function drawHUD(){
  var W=cv.width,H=cv.height;
  uiText('ОЧКИ: '+xp,W-8,15,8.5,'#ffd34d',{bold:true,align:'right',maxWidth:74});
  uiText('ОТТИСКИ: '+printCount,W-8,26,6.5,'#80ffe0',{bold:true,align:'right',maxWidth:74});
  if(isNightLevel()){
    ctx.fillStyle='#222'; ctx.fillRect(6,6,52,7);
    ctx.fillStyle=battery>35?'#7ac74f':'#d41f2f';
    ctx.fillRect(7,7,Math.max(0,battery/100*50),5);
    ctx.strokeStyle='#555'; ctx.strokeRect(6.5,6.5,51,6);
    ctx.fillStyle='#555';
    for(var bi=1;bi<4;bi++){ctx.fillRect(6+bi*12.5,7,1,5);}
    uiText('ТОНЕР',6,21,6.5,'#c8c4bc',{bold:true});
    for(var hi=0;hi<3;hi++) drawHeart(ctx,64+hi*12,14,hi<hearts);
    var p=Math.min(1,t/NIGHT_LEN);
    var h=Math.min(6,Math.floor(p*6));
    uiText((h===0?'12':h)+' AM',W/2,15,10,'#e5dcc8',{bold:true,align:'center'});
    if(whispShow>0){
      var wAlpha=0.55+0.45*Math.abs(Math.sin(t*6));
      uiText(whisp,W/2,H-10,8,'rgba(255,70,85,'+wAlpha+')',{bold:true,align:'center',maxWidth:W-16});
    }
    if(idleT>2.5){
      var iAlpha=0.4+0.55*Math.abs(Math.sin(t*5));
      uiText('ДВИГАЙСЯ',W/2,H-21,7.5,'rgba(255,60,75,'+iAlpha+')',{bold:true,align:'center'});
    }
  } else {
    for(var i=0,heartSlots=(level==='roof'?4:3);i<heartSlots;i++)drawHeart(ctx,8+i*12,16,i<hearts);
    uiText('КРАСКА: '+ammo+'/'+ammoCap(),8,30,8.5,'#ffd34d',{bold:true});
    if(paintFull()){
      uiText('РЕЗЕРВУАР ЗАПОЛНЕН',8,40,7.5,'#ff9a5c',{bold:true});
    }
    else if(level==='roof' && shells.length && roofPaintHintT>0){
      var hp=Math.min(1,roofPaintHintT);
      var ha=hp*hp*(3-2*hp);
      uiText('ЯЩИКИ КРАСКИ: +3',8,39,6.5,'rgba(255,224,102,'+ha.toFixed(3)+')',{bold:true,strokeColor:'rgba(0,0,0,'+(0.88*ha).toFixed(3)+')'});
    }
    var isRegen=(level==='roof' && boss.noHitT>8 && boss.hp<boss.maxhp);
    ctx.fillStyle='#222'; ctx.fillRect(W/2-50,6,100,7);
    ctx.fillStyle=isRegen?'#62ff9b':'#d41f2f'; ctx.fillRect(W/2-49,7,Math.max(0,boss.hp/boss.maxhp*98),5);
    ctx.strokeStyle='#555'; ctx.strokeRect(W/2-50.5,6.5,99,6);
    uiText(level==='arena'?'МЕДВЕДЬ-ПЛОТТЕР':'КАЛАНДРОВЫЙ ТЕРМОПРЕСС — ПОСЛЕДНИЙ ТИРАЖ',W/2,21,6.5,'#d8d2cc',{bold:true,align:'center',maxWidth:146});
    if(level==='roof'){
      uiText('ФАЗА '+boss.phase,W-8,41,7.5,'#ff6b4a',{bold:true,align:'right'});
    }
  }
  drawItemSlots(ctx);
  // баннер
  if(bannerT>0){
    var bAlpha=0.55+0.45*Math.abs(Math.sin(t*4));
    uiText(banner,W/2,H/2-30,11,'rgba(255,211,77,'+bAlpha+')',{bold:true,align:'center',maxWidth:W-16});
  }
}

function drawTitle(){
  var W=cv.width,H=cv.height;
  ctx.fillStyle='#0a0508'; ctx.fillRect(0,0,W,H);

  // Клоун остаётся полностью видимым в центре заставки.
  drawClown(ctx,W/2-25,58,5,['#cfc4b0','#8a0f1e','#d41f2f','#12060a','#7a0c18']);

  uiText('CMPMOONWORK',W/2,22,18,'#d41f2f',{bold:true,align:'center'});
  uiText('ПУТЬ К ПЕЧАТНОМУ ЦИРКУ',W/2,39,10,'#e0d6c3',{bold:true,align:'center'});

  // Кнопки запуска и продолжения отображаются в HTML-меню.
}
function drawDead(){
  var W=cv.width,H=cv.height;
  if(deadT<1.1){
    ctx.fillStyle=Math.floor(deadT*24)%2?'#3a0005':'#000';
    ctx.fillRect(0,0,W,H);
    var s=7+Math.floor(deadT*10)%3;
    if(isNightLevel()){
      drawClown(ctx,W/2-6*s,H/2-5*s,s,['#e8ddc8','#d41f2f','#ff2233','#000','#d41f2f']);
    } else if(level==='roof'){
      // Отдельный скример финального босса — не медведь.
      var flash=Math.floor(deadT*30)%2;
      ctx.fillStyle=flash?'#5a0008':'#120006'; ctx.fillRect(0,0,W,H);
      ctx.save();
      ctx.translate(W/2,H/2-12);
      var z=1.7+0.25*Math.sin(deadT*35);
      ctx.scale(z,z);
      ctx.fillStyle='#ff2233'; ctx.fillRect(-15,-20,30,6);
      ctx.fillStyle='#a53c43'; ctx.fillRect(-20,-14,40,25);
      ctx.fillStyle='#160b0f'; ctx.fillRect(-14,-10,28,18);
      ctx.fillStyle='#ffd34d'; ctx.fillRect(-9,-5,5,5); ctx.fillRect(4,-5,5,5);
      ctx.fillStyle='#ff6a3d'; ctx.fillRect(-17,12,34,5);
      ctx.fillStyle='#ddd8c9'; ctx.fillRect(-8,-27,16,6);
      ctx.fillStyle='#8d1b2b'; ctx.fillRect(-5,-25,10,2);
      ctx.restore();
      ctx.fillStyle='rgba(255,34,51,.65)';
      ctx.fillRect(0,0,W,2); ctx.fillRect(0,H-2,W,2);
    } else {
      ctx.fillStyle='#e8ddc8'; ctx.font='bold '+16*s+'px '+GAME_FONT; ctx.textAlign='center';
      ctx.fillText('🐻',W/2,H/2+5*s); ctx.textAlign='left';
    }
    ctx.setTransform(1,0,0,1,(Math.random()-0.5)*8,(Math.random()-0.5)*8);
    if(isNightLevel())drawClown(ctx,W/2-6*s,H/2-5*s,s,['#e8ddc8','#d41f2f','#ff2233','#000','#d41f2f']);
    ctx.setTransform(1,0,0,1,0,0);
  } else {
    ctx.fillStyle='#000'; ctx.fillRect(0,0,W,H);
    if(!deathMsg) deathMsg=pickDeathMsg(deathCause,level);
    var dmsg=deathMsg;
    uiText(dmsg,W/2,H/2-46,level==='roof'?7.5:8.5,'#ff3344',{bold:true,align:'center',maxWidth:W-16});
    uiText('ОЧКИ: '+xp,W/2,H/2-30,8.5,'#cfc4b0',{bold:true,align:'center'});
  }
}

function drawWin(){
  var W=cv.width,H=cv.height;
  ctx.fillStyle='#09090d';ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='#8d1b2b';ctx.strokeRect(18,12,W-36,H-24);
  uiText('ТИРАЖ ЗАВЕРШЁН',W/2,34,15,'#ffd34d',{bold:true,align:'center'});
  uiText(xp+' ОЧКОВ',W/2,58,12,'#ffd34d',{bold:true,align:'center'});
  uiText('ОТТИСКИ: '+printCount+' / 44',W/2,76,8,'#eee0cf',{align:'center'});
  uiText('РЕКОРД УСТРОЙСТВА: '+(localBest?localBest.score:xp),W/2,102,8,'#eee0cf',{align:'center'});
  uiText('ТЕСТОВЫЙ РЕЖИМ • ОБЩИЙ РЕЙТИНГ НЕ ПОДКЛЮЧЁН',W/2,118,6.5,'#c49994',{align:'center',maxWidth:W-44});
  uiText(storageOK?'РЕЗУЛЬТАТ СОХРАНЁН НА ЭТОМ УСТРОЙСТВЕ':'ХРАНИЛИЩЕ НЕДОСТУПНО — РЕЗУЛЬТАТ ТОЛЬКО НА ЭКРАНЕ',W/2,130,6.5,'#c49994',{align:'center',maxWidth:W-44});
}

