"use strict";

// ---------- Физика света: 2D DDA-рейкастинг, мягкая полутень, объемное рассеяние ----------
function wallTile(c,r){
  if(r<0||r>=MAPH||c<0||c>=MAPW) return true;
  var ch=MAP[r][c];
  return ch==='#' || (ch==='D' && !doorOpen);
}
function castLightRay(ox,oy,ang,maxDist,wallPen){
  var dx=Math.cos(ang), dy=Math.sin(ang);
  var pen=(wallPen===undefined)?2.6:wallPen;
  var mapX=Math.floor(ox/TILE), mapY=Math.floor(oy/TILE);
  var stepX=dx<0?-1:1, stepY=dy<0?-1:1;
  var deltaX=Math.abs(dx)<1e-6?1e9:Math.abs(TILE/dx);
  var deltaY=Math.abs(dy)<1e-6?1e9:Math.abs(TILE/dy);
  var sideX=dx<0 ? (ox-mapX*TILE)/Math.max(1e-6,-dx) : ((mapX+1)*TILE-ox)/Math.max(1e-6,dx);
  var sideY=dy<0 ? (oy-mapY*TILE)/Math.max(1e-6,-dy) : ((mapY+1)*TILE-oy)/Math.max(1e-6,dy);
  var dist=0, guard=0;
  while(dist<maxDist && guard++<64){
    if(sideX<sideY){
      dist=sideX; sideX+=deltaX; mapX+=stepX;
    } else {
      dist=sideY; sideY+=deltaY; mapY+=stepY;
    }
    if(dist>=maxDist){
      return {x:ox+dx*maxDist, y:oy+dy*maxDist, dist:maxDist, hit:false};
    }
    if(wallTile(mapX,mapY)){
      var d=Math.min(maxDist, dist+pen);
      return {x:ox+dx*d, y:oy+dy*d, dist:dist, hit:true};
    }
  }
  return {x:ox+dx*maxDist, y:oy+dy*maxDist, dist:maxDist, hit:false};
}
function traceLightCone(g,ox,oy,ang,halfAngle,maxDist,rays,wallPen){
  g.beginPath();
  g.moveTo(ox,oy);
  for(var i=0;i<=rays;i++){
    var a=ang-halfAngle+(2*halfAngle*i/rays);
    var hit=castLightRay(ox,oy,a,maxDist,wallPen);
    g.lineTo(hit.x,hit.y);
  }
  g.closePath();
}
function traceLightCircle(g,ox,oy,maxDist,rays,wallPen){
  g.beginPath();
  for(var i=0;i<rays;i++){
    var a=(Math.PI*2*i)/rays;
    var hit=castLightRay(ox,oy,a,maxDist,wallPen);
    if(i===0) g.moveTo(hit.x,hit.y);
    else g.lineTo(hit.x,hit.y);
  }
  g.closePath();
}
function cutPointLight(ox,oy,r,strength,rays){
  var grad=octx.createRadialGradient(ox,oy,1,ox,oy,r);
  grad.addColorStop(0,'rgba(0,0,0,'+strength+')');
  grad.addColorStop(0.42,'rgba(0,0,0,'+(strength*0.65).toFixed(3)+')');
  grad.addColorStop(0.78,'rgba(0,0,0,'+(strength*0.2).toFixed(3)+')');
  grad.addColorStop(1,'rgba(0,0,0,0)');
  octx.fillStyle=grad;
  traceLightCircle(octx,ox,oy,r,rays||20,2.2);
  octx.fill();
}
function addPointGlow(g,ox,oy,r,rgbaCore,rgbaMid,rays){
  var grad=g.createRadialGradient(ox,oy,1,ox,oy,r);
  grad.addColorStop(0,rgbaCore);
  grad.addColorStop(0.45,rgbaMid);
  grad.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=grad;
  traceLightCircle(g,ox,oy,r,rays||18,2.2);
  g.fill();
}
function cutDynamicWorldLights(isSteam){
  // Свечи на 1-й локации дают живые тёплые островки света сквозь темноту
  if(isNightLevel()){
    for(var ci=0;ci<candles.length;ci++){
      var c=candles[ci];
      if(c.taken) continue;
      var cFl=Math.sin(t*13+ci*2.3)*1.6+Math.sin(t*29+ci)*0.7;
      cutPointLight(c.x,c.y,21+cFl,0.78,16);
    }
    if(doorOpen){
      var dPulse=0.65+0.25*Math.sin(t*5);
      cutPointLight(39*TILE+2,10*TILE+4,30,dPulse,16);
    }
    for(var pi=0;pi<oldPresses.length;pi++){
      var pr=oldPresses[pi];
      if(pr.flash>0.02) cutPointLight(pr.x,pr.y+2,14+16*pr.flash,0.65*pr.flash,14);
    }
  }
  // Вспышка выстрела или разряда шокера на мгновение озаряет стены вокруг игрока
  if(muzzleFlash>0){
    var mf=muzzleFlash/(muzzleCol==='shock'?0.14:0.09);
    cutPointLight(player.x,player.y,muzzleCol==='shock'?62:48,Math.min(1,0.85*mf),24);
  }
  // Летящие снаряды и разряды шокера
  for(var bi=0;bi<bullets.length;bi++){
    if(level==='arena' || level==='roof'){
      cutPointLight(bullets[bi].x,bullets[bi].y,6,0.12,10);
    } else {
      cutPointLight(bullets[bi].x,bullets[bi].y,14,0.48,12);
    }
  }
  for(var si=0;si<shockBolts.length;si++){
    cutPointLight(shockBolts[si].x,shockBolts[si].y,28,0.88,16);
  }
  // Аптечка и раскалённый босс на 3-й локации
  if(level==='roof'){
    if(healPack) cutPointLight(healPack.x,healPack.y,18+Math.sin(healPack.phase*6)*2,0.55,14);
    if(isSteam && isRoofBossVisible() && (boss.st==='press'||boss.st==='charge')){
      cutPointLight(boss.x,boss.y,30,0.52,16);
    }
  }
}
function getFlashlightOrigin(){
  var dist=3.5;
  var ox=player.x+player.fx*dist, oy=player.y+player.fy*dist;
  if(!wallAt(ox,oy)) return {x:ox,y:oy};
  var hit=castLightRay(player.x,player.y,Math.atan2(player.fy,player.fx),dist,0);
  var safeD=Math.max(0,hit.dist-0.5);
  return {x:player.x+player.fx*safeD, y:player.y+player.fy*safeD};
}
function drawDynamicLightTints(coneLen,hasLight,lightK,isSteam,steamDensity){
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  if(hasLight){
    var lo=getFlashlightOrigin();
    var sway=Math.sin(t*7.5)*Math.min(1,Math.hypot(player.vx,player.vy)/PLAYER_SPEED)*0.015;
    var ang=Math.atan2(player.fy,player.fx)+sway;
    if(isSteam){
      // Эффект Тиндаля: луч фонарика объемно рассеивается в плотном белом паре
      var sA=(0.18*steamDensity*lightK).toFixed(3);
      var sM=(0.075*steamDensity*lightK).toFixed(3);
      var sg=ctx.createRadialGradient(lo.x,lo.y,3,lo.x,lo.y,coneLen*0.94);
      sg.addColorStop(0,'rgba(240,248,255,'+sA+')');
      sg.addColorStop(0.48,'rgba(220,236,248,'+sM+')');
      sg.addColorStop(1,'rgba(210,230,245,0)');
      ctx.fillStyle=sg;
      traceLightCone(ctx,lo.x,lo.y,ang,0.52,coneLen*0.94,38,3.6);
      ctx.fill();
    } else {
      // Мягкий тёплый оттенок луча фонарика (внутренний пучок + внешний ореол)
      var cA=((isNightLevel()?0.11:0.06)*lightK).toFixed(3);
      var cM=((isNightLevel()?0.048:0.026)*lightK).toFixed(3);
      var lg=ctx.createRadialGradient(lo.x,lo.y,3,lo.x,lo.y,coneLen);
      lg.addColorStop(0,'rgba(255,234,182,'+cA+')');
      lg.addColorStop(0.48,'rgba(255,208,136,'+cM+')');
      lg.addColorStop(1,'rgba(255,190,110,0)');
      ctx.fillStyle=lg;
      traceLightCone(ctx,lo.x,lo.y,ang,0.50,coneLen,38,3.6);
      ctx.fill();
    }
  }
  if(isNightLevel()){
    for(var ci=0;ci<candles.length;ci++){
      var c=candles[ci];
      if(c.taken) continue;
      var cFl=Math.sin(t*13+ci*2.3)*1.6;
      addPointGlow(ctx,c.x,c.y,22+cFl,'rgba(255,180,60,0.18)','rgba(255,130,30,0.06)',14);
    }
    if(doorOpen){
      var dP=0.14+0.08*Math.abs(Math.sin(t*5));
      addPointGlow(ctx,39*TILE+2,10*TILE+4,32,'rgba(255,45,60,'+dP.toFixed(3)+')','rgba(200,20,40,0.05)',14);
    }
    for(var pi=0;pi<oldPresses.length;pi++){
      var pr=oldPresses[pi];
      if(pr.flash>0.02){
        var pA=(0.24*pr.flash).toFixed(3), pM=(0.08*pr.flash).toFixed(3);
        addPointGlow(ctx,pr.x,pr.y+2,24,'rgba(128,255,224,'+pA+')','rgba(255,190,90,'+pM+')',14);
      }
    }
  }
  if(muzzleFlash>0){
    var mf=muzzleFlash/(muzzleCol==='shock'?0.14:0.09);
    if(muzzleCol==='shock'){
      addPointGlow(ctx,player.x,player.y,58,'rgba(90,235,255,'+(0.28*mf).toFixed(3)+')','rgba(40,180,255,'+(0.10*mf).toFixed(3)+')',20);
    } else if(muzzleCol && muzzleCol.indexOf(',')!==-1){
      addPointGlow(ctx,player.x,player.y,44,'rgba('+muzzleCol+','+(0.24*mf).toFixed(3)+')','rgba('+muzzleCol+','+(0.08*mf).toFixed(3)+')',20);
    } else {
      addPointGlow(ctx,player.x,player.y,44,'rgba(255,220,120,'+(0.22*mf).toFixed(3)+')','rgba(255,150,60,'+(0.07*mf).toFixed(3)+')',20);
    }
  }
  for(var bi=0;bi<bullets.length;bi++){
    var brgb=bullets[bi].rgb||'255,216,38';
    if(level==='arena' || level==='roof'){
      addPointGlow(ctx,bullets[bi].x,bullets[bi].y,6,'rgba('+brgb+',0.05)','rgba('+brgb+',0.01)',10);
    } else {
      addPointGlow(ctx,bullets[bi].x,bullets[bi].y,15,'rgba('+brgb+',0.22)','rgba('+brgb+',0.06)',12);
    }
  }
  for(var si=0;si<shockBolts.length;si++){
    addPointGlow(ctx,shockBolts[si].x,shockBolts[si].y,26,'rgba(110,242,255,0.28)','rgba(50,190,255,0.09)',14);
  }
  if(level==='arena' && (boss.dodgeWindup>0 || boss.dodgeT>0)){
    addPointGlow(ctx,boss.x,boss.y-4,24,'rgba(170,245,255,0.22)','rgba(255,230,150,0.07)',14);
  }
  if(level==='roof' && isSteam && isRoofBossVisible() && (boss.st==='press'||boss.st==='charge')){
    addPointGlow(ctx,boss.x,boss.y,28,'rgba(255,70,50,0.18)','rgba(220,30,35,0.06)',14);
  }
  ctx.restore();
}
function cutFlashlightAndAmbient(coneLen,ambR,hasLight,lightK){
  var sway=Math.sin(t*7.5)*Math.min(1,Math.hypot(player.vx,player.vy)/PLAYER_SPEED)*0.012;
  var ang=Math.atan2(player.fy,player.fx)+sway;
  if(hasLight){
    var lo=getFlashlightOrigin();
    // Внешний широкий ореол (полутень) — удобно считывать проходы и углы стен
    var spillLen=coneLen*0.92;
    var spillGrad=octx.createRadialGradient(lo.x,lo.y,4,lo.x,lo.y,spillLen);
    spillGrad.addColorStop(0,'rgba(0,0,0,0.72)');
    spillGrad.addColorStop(0.45,'rgba(0,0,0,0.46)');
    spillGrad.addColorStop(0.78,'rgba(0,0,0,0.18)');
    spillGrad.addColorStop(1,'rgba(0,0,0,0)');
    octx.fillStyle=spillGrad;
    octx.globalAlpha=lightK;
    traceLightCone(octx,lo.x,lo.y,ang,0.78,spillLen,46,3.8);
    octx.fill();

    // Основной яркий пучок с плавным спадом и чёткими тенями от стен
    var coreGrad=octx.createRadialGradient(lo.x,lo.y,4,lo.x,lo.y,coneLen);
    coreGrad.addColorStop(0,'rgba(0,0,0,1)');
    coreGrad.addColorStop(0.36,'rgba(0,0,0,0.95)');
    coreGrad.addColorStop(0.66,'rgba(0,0,0,0.68)');
    coreGrad.addColorStop(0.88,'rgba(0,0,0,0.26)');
    coreGrad.addColorStop(1,'rgba(0,0,0,0)');
    octx.fillStyle=coreGrad;
    traceLightCone(octx,lo.x,lo.y,ang,0.44,coneLen,38,4.0);
    octx.fill();
    octx.globalAlpha=1;
  }
  // Ближний отражённый свет вокруг игрока (комфортный радиус с учётом стен)
  var amb=octx.createRadialGradient(player.x,player.y,2,player.x,player.y,ambR);
  amb.addColorStop(0,'rgba(0,0,0,0.95)');
  amb.addColorStop(0.45,'rgba(0,0,0,0.72)');
  amb.addColorStop(0.78,'rgba(0,0,0,0.32)');
  amb.addColorStop(1,'rgba(0,0,0,0)');
  octx.fillStyle=amb;
  traceLightCircle(octx,player.x,player.y,ambR,36,3.4);
  octx.fill();

  // Лёгкое рассеянное свечение у самого игрока, чтобы не цепляться за углы дверей
  var nearR=Math.min(20,ambR*0.55);
  var nearG=octx.createRadialGradient(player.x,player.y,1,player.x,player.y,nearR);
  nearG.addColorStop(0,'rgba(0,0,0,0.42)');
  nearG.addColorStop(1,'rgba(0,0,0,0)');
  octx.fillStyle=nearG;
  octx.beginPath(); octx.arc(player.x,player.y,nearR,0,Math.PI*2); octx.fill();
}

function darkness(alpha,coneLen,ambR,alwaysOn){
  var W=cv.width,H=cv.height;
  octx.setTransform(1,0,0,1,0,0);
  octx.globalCompositeOperation='source-over';
  octx.clearRect(0,0,W,H);
  octx.fillStyle='rgba(2,2,10,'+alpha+')'; octx.fillRect(0,0,W,H);
  octx.globalCompositeOperation='destination-out';
  var hasLight=alwaysOn||battery>0;
  var lightK=isNightLevel()?flicker.k:1;
  cutFlashlightAndAmbient(coneLen,ambR,hasLight,lightK);
  cutDynamicWorldLights(false);
  ctx.drawImage(ov,0,0);
  drawDynamicLightTints(coneLen,hasLight,lightK,false,0);
}

function drawCriticalVignette(){
  var intensity=(heartbeat.active?0.08:0)+heartbeat.pulse*0.28;
  if(intensity<=0.005) return;
  var W=cv.width, H=cv.height;
  octx.setTransform(1,0,0,1,0,0);
  octx.globalCompositeOperation='source-over';
  octx.clearRect(0,0,W,H);
  var vg=octx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.34,W/2,H/2,Math.hypot(W/2,H/2));
  vg.addColorStop(0,'rgba(160,0,18,0)');
  vg.addColorStop(0.58,'rgba(160,0,18,'+(intensity*0.22).toFixed(3)+')');
  vg.addColorStop(1,'rgba(195,8,24,'+intensity.toFixed(3)+')');
  octx.fillStyle=vg;
  octx.fillRect(0,0,W,H);
  ctx.drawImage(ov,0,0);
}

function drawSteamFog(density){
  var W=cv.width, H=cv.height;
  octx.setTransform(1,0,0,1,0,0);
  octx.globalCompositeOperation='source-over';
  octx.clearRect(0,0,W,H);

  // Плотная белая дымка на всю карту
  octx.fillStyle='rgba(222,230,238,'+(0.90*density).toFixed(3)+')';
  octx.fillRect(0,0,W,H);

  // Плывущие клубы пара
  octx.fillStyle='rgba(248,252,255,'+(0.15*density).toFixed(3)+')';
  for(var i=0;i<7;i++){
    var cx=((i*63 + t*(8+i*1.7))%(W+80))-40;
    var cy=(i*37 + Math.sin(t*0.7+i)*14 + H)%H;
    octx.beginPath();
    octx.arc(cx,cy,26+(i%3)*10,0,Math.PI*2);
    octx.fill();
  }

  // Луч фонарика и ближний обзор с реальными тенями от стен
  octx.globalCompositeOperation='destination-out';
  cutFlashlightAndAmbient(142,38,true,1);
  cutDynamicWorldLights(true);

  ctx.drawImage(ov,0,0);
  drawDynamicLightTints(142,true,1,true,density);
}

