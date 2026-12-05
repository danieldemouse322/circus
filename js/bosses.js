"use strict";

function updateBoss(dt){
  if(level==='roof'){ updateRoof(dt); return; }
  // стрельба
  if(keys.space||fireHeld||mouse.down)tryShoot();

  // спавн патронов
  shellT-=dt;
  if(shellT<=0&&shells.length<5){
    shellT=3.2;
    spawnBossShell(50);
  }
  // подбор патронов
  for(var i=shells.length-1;i>=0;i--){
    if(Math.hypot(shells[i].x-player.x,shells[i].y-player.y)<9){
      if(paintFull()){ if(bannerT<=0){banner='РЕЗЕРВУАР ЗАПОЛНЕН'; bannerT=0.9;} continue; }
      spawnPickupPixels(shells[i].x,shells[i].y,'gold');
      shells.splice(i,1); ammo=Math.min(ammoCap(),ammo+2);
      beep(520,0.06,'square',0.12); setTimeout(function(){beep(760,0.08,'square',0.12);},60);
    }
  }
  // пули
  for(var b=bullets.length-1;b>=0;b--){
    var bl=bullets[b];
    stepPaintBullet(bl,dt);
    if(wallAt(bl.x,bl.y)){addPaintDecal(bl.x,bl.y,bl.dx,bl.dy,false,bl.col);spawnPaintSplash(bl.x,bl.y,bl.dx,bl.dy,bl.col,bl.hi,false);bullets.splice(b,1);continue;}
    if(bl.life<=0){bullets.splice(b,1);continue;}
    if(Math.hypot(bl.x-boss.x,bl.y-boss.y)<11){
      addPaintDecal(bl.x,bl.y,bl.dx,bl.dy,true,bl.col);
      addBossPaintStain(bl.x,bl.y,bl.col,bl.dark,bl.hi);
      spawnPaintSplash(bl.x,bl.y,bl.dx,bl.dy,bl.col,bl.hi,true);
      bullets.splice(b,1);
      boss.hp--; xp+=10; boss.flash=0.15;
      noiseBurst(0.08,0.25); beep(500,0.06,'square',0.15);
      if(boss.hp<=0){
        xp+=50;
        if(level==='arena'){
          jingle(); buildRoof(); state='play';
          banner='КАЛАНДРОВЫЙ ТЕРМОПРЕСС — ПОСЛЕДНИЙ ТИРАЖ'; bannerT=3.2;
          return;
        }else{
          promoCode=makePromo(); state='win'; clearHeldControls(); updateFireVisibility(); banner='ЧТО НИБУДЬ ЕЩЁ ПРИДУМАЕМ'; bannerT=0; jingle();
          setTimeout(function(){beep(1046,0.5,'square',0.15);},450);
        }
      }
    }
  }
  // мячики
  for(var m=balls.length-1;m>=0;m--){
    var ba=balls[m];
    ba.x+=ba.dx*65*dt; ba.y+=ba.dy*65*dt; ba.life-=dt;
    if(ba.life<=0||wallAt(ba.x,ba.y)){balls.splice(m,1);continue;}
    if(Math.hypot(ba.x-player.x,ba.y-player.y)<7){balls.splice(m,1);hurtPlayer();}
  }

  // --- ИИ медведя ---
  var bdx=player.x-boss.x, bdy=player.y-boss.y;
  var bd=Math.hypot(bdx,bdy)||1;
  boss.flash=Math.max(0,boss.flash-dt);
  if(boss.dodgeCd>0) boss.dodgeCd=Math.max(0,boss.dodgeCd-dt);
  if(boss.dodgeLabelT>0) boss.dodgeLabelT=Math.max(0,boss.dodgeLabelT-dt);
  if(boss.stun>0){ boss.stun=Math.max(0,boss.stun-dt); boss.spd=0; boss.laserWindup=0; boss.laserActive=0; boss.dodgeWindup=0; boss.dodgeT=0; return; }
  // Способность «Уклонение»: короткая подсветка, затем резкий рывок в сторону от траектории снаряда
  if(boss.dodgeWindup>0){
    boss.dodgeWindup-=dt;
    boss.spd=0;
    if(boss.dodgeWindup<=0){
      boss.dodgeWindup=0;
      boss.dodgeT=0.22;
      boss.ang=Math.atan2(boss.dodgeDy,boss.dodgeDx);
      beep(240,0.12,'sawtooth',0.14,620);
    }
    if(bd<12)hurtPlayer();
    return;
  }
  if(boss.dodgeT>0){
    boss.dodgeT-=dt;
    var dSpd=185;
    var dHit=moveBounceR(boss,boss.dodgeDx*dSpd*dt,boss.dodgeDy*dSpd*dt,6);
    boss.spd=dSpd;
    boss.wheel+=dSpd*dt*0.14;
    boss.ang=Math.atan2(boss.dodgeDy,boss.dodgeDx);
    if(dHit.x||dHit.y) boss.dodgeT=0;
    if(boss.dodgeT<=0){
      boss.dodgeT=0;
      boss.spd=0;
      if(boss.st==='charge'||boss.st==='aim'){ boss.st='roam'; boss.tmr=Math.max(0.8,boss.tmr); }
    }
    if(bd<12)hurtPlayer();
    return;
  }

  // Способность «Нарезка»: раз в 6 секунд подготовка лазера (2 сек) и мгновенно смертельный луч.
  // Запускается только при прямой видимости до игрока (стены блокируют запуск).
  if(boss.laserWindup<=0 && boss.laserActive<=0){
    if(boss.laserCd>0) boss.laserCd=Math.max(0,boss.laserCd-dt);
    if(boss.laserCd<=0){
      var aimAng=Math.atan2(bdy,bdx);
      var aimHit=castLightRay(boss.x,boss.y,aimAng,bd,0);
      if(!aimHit.hit && los(boss.x,boss.y,player.x,player.y)){
        boss.laserCd=6;
        boss.laserWindup=2.0;
        boss.laserActive=0;
        boss.laserAngle=aimAng;
        boss.st='roam'; boss.spd=0; boss.tmr=Math.max(boss.tmr,2.6);
        boss.splashWindup=0; boss.splashActive=0;
        beep(340,0.22,'sawtooth',0.14,680);
      }
    }
  }
  if(boss.laserWindup>0){
    var prevW=boss.laserWindup;
    boss.laserWindup-=dt;
    boss.spd=0;
    // Первые 1.55 сек лазер плавно наводится, последние 0.45 сек фиксируется перед выстрелом.
    if(boss.laserWindup>0.45){
      var targetAng=Math.atan2(bdy,bdx);
      var aDiff=((targetAng-boss.laserAngle+Math.PI*3)%(Math.PI*2))-Math.PI;
      boss.laserAngle+=aDiff*(1-Math.exp(-5.5*dt));
    }
    boss.ang=boss.laserAngle;
    var lHit=castLightRay(boss.x,boss.y,boss.laserAngle,420,0);
    boss.laserEndX=lHit.x; boss.laserEndY=lHit.y;
    if(Math.floor(prevW*4)!==Math.floor(Math.max(0,boss.laserWindup)*4) && boss.laserWindup>0){
      beep(520+(2.0-boss.laserWindup)*240,0.05,'square',0.08);
    }
    if(boss.laserWindup<=0){
      boss.laserWindup=0;
      boss.laserActive=0.45;
      var fHit=castLightRay(boss.x,boss.y,boss.laserAngle,420,0);
      boss.laserEndX=fHit.x; boss.laserEndY=fHit.y;
      spawnSparks(boss.laserEndX,boss.laserEndY,12,'ricochet',-Math.cos(boss.laserAngle),-Math.sin(boss.laserAngle));
      shake=Math.max(shake,0.26);
      noiseBurst(0.22,0.38);
      beep(1020,0.32,'sawtooth',0.24,180);
    }
    if(bd<12)hurtPlayer();
    return;
  }
  if(boss.laserActive>0){
    boss.laserActive=Math.max(0,boss.laserActive-dt);
    boss.spd=0;
    boss.ang=boss.laserAngle;
    var ldx=boss.laserEndX-boss.x, ldy=boss.laserEndY-boss.y;
    var lLenSq=ldx*ldx+ldy*ldy||1;
    var proj=Math.max(0,Math.min(1,((player.x-boss.x)*ldx+(player.y-boss.y)*ldy)/lLenSq));
    var distToLaser=Math.hypot(player.x-(boss.x+ldx*proj),player.y-(boss.y+ldy*proj));
    if(distToLaser<4.8){
      killPlayerInstant('boss_laser');
      return;
    }
    if(bd<12)hurtPlayer();
    return;
  }

  // Новая атака «Сплэш»: раз в 5 секунд бросок шанса 30%, только на ближней дистанции.
  boss.splashCheck-=dt;
  if(boss.splashCheck<=0){
    boss.splashCheck=5;
    if(bd<=38 && Math.random()<0.30){
      boss.splashWindup=0.48; // короткое предупреждение перед ударом
      boss.splashActive=0;
      boss.splashAngle=Math.atan2(bdy,bdx); // фиксируем направление на момент замаха
      boss.splashHit=false;
      beep(720,0.12,'square',0.14,360);
    }
  }
  if(boss.splashWindup>0){
    boss.splashWindup-=dt;
    if(boss.splashWindup<=0){
      boss.splashWindup=0;
      boss.splashActive=0.24;
      boss.splashHit=false;
      beep(155,0.16,'sawtooth',0.22,55);
    }
  }
  if(boss.splashActive>0){
    boss.splashActive=Math.max(0,boss.splashActive-dt);
    if(!boss.splashHit && isPlayerInBossSplash(boss.splashAngle)){
      boss.splashHit=true;
      if(iframe<=0){
        if(bannerT<=0){banner='СПЛЭШ! -1 ♥';bannerT=1.1;}
        hurtPlayer('boss_splash');
        if(state!=='play')return;
      }
    }
  }

  boss.ballT-=dt;

  if(boss.st==='roam'){
    var bx0=boss.x, by0=boss.y;
    if(boss.roamT>0){
      boss.roamT-=dt;
      moveR(boss,(boss.roamX||0)*27.6*dt,(boss.roamY||0)*27.6*dt,6);
    } else {
      moveR(boss,bdx/bd*20.4*dt,bdy/bd*20.4*dt,6);
    }
    var roamMoved=Math.hypot(boss.x-bx0,boss.y-by0);
    if(roamMoved<Math.max(0.6,20.4*dt*0.25))boss.roamStuck=(boss.roamStuck||0)+dt; else boss.roamStuck=Math.max(0,(boss.roamStuck||0)-dt*2);
    if(boss.roamStuck>0.45){
      boss.roamStuck=0; boss.roamT=0.8+Math.random()*0.45;
      var ra=Math.atan2(player.y-boss.y,player.x-boss.x)+(Math.random()<0.5?1:-1)*(0.8+Math.random()*1.3);
      boss.roamX=Math.cos(ra); boss.roamY=Math.sin(ra);
    }
    boss.spd=20.4; boss.ang=Math.atan2(bdy,bdx);
    boss.tmr-=dt;
    if(boss.tmr<=0){boss.st='aim';boss.tmr=0.8;beep(600,0.15,'square',0.12,900);}
  } else if(boss.st==='aim'){
    boss.ang=Math.atan2(bdy,bdx);
    boss.tmr-=dt;
    if(boss.tmr<=0){
      boss.st='charge'; boss.dx=bdx/bd; boss.dy=bdy/bd; boss.spd=36; boss.tmr=3.1; boss.chargeBounces=0; boss.chargeTarget=(boss.chargeTarget===5?4:5);
      beep(90,0.5,'sawtooth',0.3,45);
    }
  } else if(boss.st==='charge'){
    var step=boss.spd*dt;
    var hit=moveBounceR(boss,boss.dx*step,boss.dy*step,6);
    boss.wheel+=boss.spd*dt*0.12;
    boss.spd=Math.min(210,boss.spd+156*dt);
    boss.tmr-=dt;

    // Медведь пружинит от стены: отражаем только ту составляющую
    // траектории, которая упёрлась в препятствие. Сам таран продолжается.
    if(hit.x||hit.y){
      var sxOff=hit.x?(Math.sign(boss.dx)*6):0, syOff=hit.y?(Math.sign(boss.dy)*6):0;
      boss.chargeBounces=(boss.chargeBounces||0)+1;
      if(hit.x)boss.dx*=-1;
      if(hit.y)boss.dy*=-1;
      var len=Math.hypot(boss.dx,boss.dy)||1;
      boss.dx/=len; boss.dy/=len;
      boss.spd=Math.max(90,boss.spd*0.72);
      spawnSparks(boss.x+sxOff,boss.y+syOff,8+Math.floor(Math.random()*5),'ricochet',boss.dx,boss.dy);
      shake=Math.max(shake,0.10);
      beep(70,0.08,'square',0.10,45);
      // Рикошеты ограничены 4–5 за таран, чтобы бой был активным, но не бесконечным.
      if(boss.chargeBounces>=boss.chargeTarget){
        boss.st='tired'; boss.tmr=0.9; boss.spd=0;
      }
    } else if(boss.tmr<=0){
      boss.st='tired'; boss.tmr=1.5; boss.spd=0;
    }
  } else if(boss.st==='tired'){
    boss.tmr-=dt; boss.spd=0;
    if(boss.tmr<=0){boss.st='roam';boss.tmr=2.5+Math.random()*2;}
  }
  if(boss.st!=='charge')boss.wheel+=boss.spd*dt*0.06;

  // кидание мячиков
  if(boss.ballT<=0&&boss.st!=='charge'){
    boss.ballT=5+Math.random()*3;
    balls.push({x:boss.x,y:boss.y,dx:bdx/bd,dy:bdy/bd,life:5});
    beep(300,0.15,'sine',0.08,180);
  }
  // контакт
  if(bd<12)hurtPlayer();
}


// ---------- ФИНАЛ: ПЕЧАТНЫЙ ЦИРК ----------
var papers=[], steamParticles=[];

function spawnBossSteam(count,burst){
  var vents=[
    {ox:-14,oy:-4,ax:Math.PI,spread:0.7},
    {ox:14,oy:-4,ax:0,spread:0.7},
    {ox:-14,oy:5,ax:Math.PI,spread:0.7},
    {ox:14,oy:5,ax:0,spread:0.7},
    {ox:0,oy:-15,ax:-Math.PI/2,spread:0.9}
  ];
  for(var i=0;i<count;i++){
    var v=vents[Math.floor(Math.random()*vents.length)];
    var ang=v.ax+(Math.random()-0.5)*v.spread;
    var spd=(burst?28:14)+Math.random()*(burst?42:20);
    var life=(burst?0.9:0.7)+Math.random()*0.65;
    steamParticles.push({
      x:boss.x+v.ox+(Math.random()-0.5)*3,
      y:boss.y+v.oy+(Math.random()-0.5)*3,
      vx:Math.cos(ang)*spd,
      vy:Math.sin(ang)*spd,
      r:(burst?2.5:2)+Math.random()*2.5,
      grow:6+Math.random()*7,
      life:life,
      maxLife:life
    });
  }
  if(steamParticles.length>90) steamParticles.splice(0,steamParticles.length-90);
}

function updateBossSteam(dt){
  var lowHp=(boss.hp>0 && boss.hp<boss.maxhp*0.5);
  if(lowHp && !boss.steamOn){
    boss.steamOn=true;
    if(!boss.steamTriggered){
      boss.steamTriggered=true;
      spawnBossSteam(34,true);
      steamHiss(1.1,0.45);
      shake=Math.max(shake,0.28);
      banner='АВАРИЙНЫЙ СБРОС ДАВЛЕНИЯ!'; bannerT=2.8;
    }
  } else if(!lowHp && boss.steamOn){
    boss.steamOn=false;
  }
  var target=boss.steamOn?1:0;
  var rate=boss.steamOn?0.75:0.55;
  boss.steam=(boss.steam||0)+(target-(boss.steam||0))*Math.min(1,dt*rate);
  if(Math.abs(target-boss.steam)<0.005) boss.steam=target;

  if(boss.steamOn){
    boss.steamEmitT=(boss.steamEmitT||0)-dt;
    if(boss.steamEmitT<=0){
      boss.steamEmitT=0.06;
      spawnBossSteam(2,false);
    }
  }
  for(var i=steamParticles.length-1;i>=0;i--){
    var sp=steamParticles[i];
    sp.x+=sp.vx*dt; sp.y+=sp.vy*dt;
    sp.vx*=Math.pow(0.28,dt); sp.vy*=Math.pow(0.28,dt);
    sp.y-=5*dt;
    sp.r+=sp.grow*dt;
    sp.life-=dt;
    if(sp.life<=0) steamParticles.splice(i,1);
  }
}

function drawBossSteam(g){
  if(!steamParticles.length) return;
  g.save();
  for(var i=0;i<steamParticles.length;i++){
    var sp=steamParticles[i];
    var k=Math.max(0,sp.life/sp.maxLife);
    g.fillStyle='rgba(235,242,248,'+(k*0.62).toFixed(3)+')';
    g.beginPath();
    g.arc(sp.x,sp.y,sp.r,0,Math.PI*2);
    g.fill();
  }
  g.restore();
}

function roofPaper(x,y,dx,dy,speed,life){
  papers.push({x:x,y:y,dx:dx,dy:dy,speed:speed||55,life:life||5,spin:Math.random()*6.28});
}

// Navigation uses the entire collision box, including wall tiles along its edges.
function roofClear(x,y){
  for(var row=Math.floor((y-8)/TILE);row<=Math.floor((y+8)/TILE);row++)
    for(var col=Math.floor((x-8)/TILE);col<=Math.floor((x+8)/TILE);col++)
      if(wallAt(col*TILE+4,row*TILE+4))return false;
  return true;
}
function roofSegment(ax,ay,bx,by){
  if(!roofClear(ax,ay)||!roofClear(bx,by))return false;
  // Exact swept-box test: a diagonal cannot clip a wall corner between samples.
  var dx=bx-ax,dy=by-ay;
  for(var row=Math.floor((Math.min(ay,by)-8)/TILE);row<=Math.floor((Math.max(ay,by)+8)/TILE);row++){
    for(var col=Math.floor((Math.min(ax,bx)-8)/TILE);col<=Math.floor((Math.max(ax,bx)+8)/TILE);col++){
      if(!wallAt(col*TILE+4,row*TILE+4))continue;
      var lo=0,hi=1;
      var bounds=[[ax,dx,col*TILE-8,(col+1)*TILE+8-1e-7],
                  [ay,dy,row*TILE-8,(row+1)*TILE+8-1e-7]];
      for(var axis=0;axis<2;axis++){
        var v=bounds[axis];
        if(Math.abs(v[1])<1e-12){if(v[0]<v[2]||v[0]>v[3]){lo=2;break;}}
        else{
          var t1=(v[2]-v[0])/v[1],t2=(v[3]-v[0])/v[1];
          lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
        }
      }
      if(lo<=hi)return false;
    }
  }
  return true;
}
var roofValid=null;
function roofPath(){
  var w=cv.width/4,h=cv.height/4,total=w*h,valid=roofValid;
  if(!valid){
    valid=new Uint8Array(total);
    for(var v=0;v<total;v++)valid[v]=roofClear(v%w*4,Math.floor(v/w)*4)?1:0;
    roofValid=valid;
  }
  var start=-1,sd=Infinity;
  for(var i=0;i<total;i++){
    var x=i%w*4,y=Math.floor(i/w)*4;
    if(!valid[i])continue;
    var d=Math.hypot(x-boss.x,y-boss.y);
    if(d<sd&&roofSegment(boss.x,boss.y,x,y)){sd=d;start=i;}
  }
  if(start<0)return [];
  var parent=new Int32Array(total);parent.fill(-1);
  var queue=[start],best=start,bestD=Infinity;parent[start]=start;
  for(var head=0;head<queue.length;head++){
    var id=queue[head],x=id%w,y=Math.floor(id/w);
    var d=Math.hypot(x*4-player.x,y*4-player.y);
    if(d<bestD){bestD=d;best=id;}
    var neighbors=[id-1,id+1,id-w,id+w];
    for(var k=0;k<4;k++){
      var ni=neighbors[k];
      if(ni<0||ni>=total||Math.abs(ni%w-x)+Math.abs(Math.floor(ni/w)-y)!==1)continue;
      if(valid[ni]&&parent[ni]===-1){parent[ni]=id;queue.push(ni);}
    }
  }
  var result=[];
  for(var cur=best;;cur=parent[cur]){
    result.push({x:cur%w*4,y:Math.floor(cur/w)*4});if(cur===start)break;
  }
  return result.reverse();
}
function moveRoofBossSmart(dt,dx,dy,speed){
  // Charges have a fixed direction and end on collision; they never steer into a wall loop.
  if(boss.st==='charge'){
    var len=Math.hypot(dx,dy)||1,nx=boss.x+dx/len*speed*dt,ny=boss.y+dy/len*speed*dt;
    if(!roofSegment(boss.x,boss.y,nx,ny))return false;
    boss.x=nx;boss.y=ny;return true;
  }
  // In open space pursue the actual position, without snapping back to grid nodes.
  if(roofSegment(boss.x,boss.y,player.x,player.y)){
    var directX=player.x-boss.x,directY=player.y-boss.y;
    var distance=Math.hypot(directX,directY),advance=Math.min(speed*dt,distance);
    boss.path=null;boss.navT=0;
    if(distance<.01)return false;
    boss.x+=directX/distance*advance;boss.y+=directY/distance*advance;
    return true;
  }
  boss.navT=(boss.navT||0)-dt;
  if(boss.navT<=0||!boss.path){
    boss.path=roofPath();boss.navT=.65;
    // Start at the furthest visible waypoint, not the nearest grid centre behind us.
    for(var wi=boss.path.length-1;wi>0;wi--){
      if(roofSegment(boss.x,boss.y,boss.path[wi].x,boss.path[wi].y)){
        boss.path=boss.path.slice(wi);break;
      }
    }
  }
  var budget=speed*dt,moved=false;
  while(budget>0&&boss.path.length){
    var p=boss.path[0],dx=p.x-boss.x,dy=p.y-boss.y,d=Math.hypot(dx,dy);
    if(d<.01){boss.path.shift();continue;}
    var step=Math.min(d,budget),nx=boss.x+dx/d*step,ny=boss.y+dy/d*step;
    if(!roofSegment(boss.x,boss.y,nx,ny)){boss.navT=0;break;}
    boss.x=nx;boss.y=ny;budget-=step;moved=true;
  }
  return moved;
}
var roofMarks=[],roofAttackT=2.5,roofPaintHintT=0;
function updateRoofMarks(dt){
  if(!(boss.stun>0)) roofAttackT-=dt;
  if(roofAttackT<=0){
    roofAttackT=boss.phase===3?2.4:3.3;
    roofMarks.push({x:player.x,y:player.y,r:13,wait:1.15,life:.65});
  }
  for(var i=roofMarks.length-1;i>=0;i--){
    var m=roofMarks[i];
    if(m.wait>0)m.wait-=dt;
    else {m.life-=dt;if(Math.hypot(player.x-m.x,player.y-m.y)<m.r+2.5)hurtPlayer();}
    if(m.life<=0)roofMarks.splice(i,1);
  }
}
function drawRoofMarks(g){
  roofMarks.forEach(function(m){
    g.fillStyle=m.wait>0?'rgba(255,180,40,.16)':'rgba(255,40,60,.65)';
    g.strokeStyle=m.wait>0?'#ffd34d':'#ff3344';
    g.beginPath();g.arc(m.x,m.y,m.r,0,Math.PI*2);g.fill();g.stroke();
    if(m.wait>0){g.beginPath();g.moveTo(m.x-4,m.y);g.lineTo(m.x+4,m.y);g.moveTo(m.x,m.y-4);g.lineTo(m.x,m.y+4);g.stroke();}
  });
}

function updateRoof(dt){
  if(roofPaintHintT>0) roofPaintHintT=Math.max(0,roofPaintHintT-dt);
  updateRoofMarks(dt);
  if(state!=='play')return;
  updateBossSteam(dt);
  if(keys.space||fireHeld||mouse.down)tryShoot();

  // Патроны на финальной арене
  shellT-=dt;
  if(shellT<=0&&shells.length<4){
    shellT=3.6;
    spawnBossShell(55);
  }
  for(var i=shells.length-1;i>=0;i--){
    if(Math.hypot(shells[i].x-player.x,shells[i].y-player.y)<10){
      if(paintFull()){ if(bannerT<=0){banner='РЕЗЕРВУАР ЗАПОЛНЕН'; bannerT=0.9;} continue; }
      spawnPickupPixels(shells[i].x,shells[i].y,'gold');
      shells.splice(i,1); ammo=Math.min(ammoCap(),ammo+3);
      beep(520,0.06,'square',0.12); setTimeout(function(){beep(760,0.08,'square',0.12);},60);
    }
  }

  // Аптечка появляется раз в 1,5 минуты только на финальной карте.
  healSpawnT-=dt;
  if(healSpawnT<=0){
    healSpawnT=90;
    if(!healPack){
      var hpPos=randomFloorTile(), hpTries=0;
      while(hpTries<20 && (Math.hypot(hpPos.x-player.x,hpPos.y-player.y)<48 || Math.hypot(hpPos.x-boss.x,hpPos.y-boss.y)<48)){
        hpPos=randomFloorTile(); hpTries++;
      }
      healPack={x:hpPos.x,y:hpPos.y,phase:0};
    }
  }
  if(healPack){
    healPack.phase+=dt;
    if(hearts<4 && Math.hypot(healPack.x-player.x,healPack.y-player.y)<11){
      spawnPickupPixels(healPack.x,healPack.y,'cyan');
      hearts=Math.min(4,hearts+1);
      healPack=null;
      beep(740,0.12,'sine',0.18,1050);
      banner='ЗАПАС ЖИЗНИ +1'; bannerT=1.8;
    }
  }

  // Пули
  for(var b=bullets.length-1;b>=0;b--){
    var bl=bullets[b];
    stepPaintBullet(bl,dt);
    if(wallAt(bl.x,bl.y)){addPaintDecal(bl.x,bl.y,bl.dx,bl.dy,false,bl.col);spawnPaintSplash(bl.x,bl.y,bl.dx,bl.dy,bl.col,bl.hi,false);bullets.splice(b,1);continue;}
    if(bl.life<=0){bullets.splice(b,1);continue;}
    if(Math.hypot(bl.x-boss.x,bl.y-boss.y)<12){
      addPaintDecal(bl.x,bl.y,bl.dx,bl.dy,true,bl.col);
      addBossPaintStain(bl.x,bl.y,bl.col,bl.dark,bl.hi);
      spawnPaintSplash(bl.x,bl.y,bl.dx,bl.dy,bl.col,bl.hi,true);
      bullets.splice(b,1); boss.hp--; boss.flash=0.12; boss.noHitT=0; xp+=10;
      noiseBurst(0.06,0.22); beep(500,0.05,'square',0.13);
      var nextPhase=boss.hp<=10?3:(boss.hp<=20?2:1);
      if(nextPhase!==boss.phase){
        boss.phase=nextPhase;boss.st='roam';boss.tmr=0;
        boss.path=null;boss.navT=0;boss.spd=0;boss.windup=0;
      }
      if(boss.hp<=0){
        xp+=50; finishRun(); state='win'; clearHeldControls(); updateFireVisibility(); banner=''; jingle();
          return;
      }
    }
  }

  // Бумажный шторм
  for(var q=papers.length-1;q>=0;q--){
    var pa=papers[q];
    pa.x+=pa.dx*pa.speed*dt; pa.y+=pa.dy*pa.speed*dt; pa.life-=dt; pa.spin+=dt*8;
    if(pa.life<=0||wallAt(pa.x,pa.y)){papers.splice(q,1);continue;}
    if(Math.hypot(pa.x-player.x,pa.y-player.y)<6){papers.splice(q,1);hurtPlayer();}
  }

  boss.flash=Math.max(0,boss.flash-dt);
  if(boss.stun>0){ boss.stun=Math.max(0,boss.stun-dt); boss.spd=0; return; }
  boss.noHitT=(boss.noHitT||0)+dt;
  if(boss.noHitT>8 && boss.hp>0 && boss.hp<boss.maxhp){
    boss.hp=Math.min(boss.maxhp,boss.hp+boss.maxhp*0.07*dt);
    var regenPhase=boss.hp<=10?3:(boss.hp<=20?2:1);
    if(regenPhase!==boss.phase){
      boss.phase=regenPhase;
      if(boss.st==='press'){ boss.st='roam'; boss.windup=0; }
    }
  }
  boss.ballT-=dt;
  boss.stormT-=dt;
  boss.pressT-=dt;
  boss.tmr-=dt;

  var dx=player.x-boss.x, dy=player.y-boss.y, dist=Math.hypot(dx,dy)||1;

  // Фаза 3: короткая подготовка пресса, затем преследование.
  if(boss.phase>=3){
    if(boss.pressT<=0){
      boss.pressT=4.2;
      boss.windup=1.05;
      boss.st='press';
      beep(120,0.7,'sawtooth',0.22,55);
    }
    if(boss.st==='press'){
      boss.windup-=dt;
      if(boss.windup<=0){
        boss.st='roam';
        boss.pressT=Math.max(boss.pressT,2.3);
        spawnSparks(boss.x,boss.y,10+Math.floor(Math.random()*3),'press',0,0);
        shake=Math.max(shake,0.28);
        noiseBurst(0.18,0.45);
        // Четыре бумажных импульса из центра пресса
        for(var a=0;a<4;a++){
          var ang=a*Math.PI/2;
          roofPaper(boss.x,boss.y,Math.cos(ang),Math.sin(ang),78,2.2);
        }
      }
    }
  }

  if(boss.st!=='press'){
    if(boss.phase===1){
      // Босс постоянно движется даже во время прицеливания.
      if(boss.st==='aim'){
        moveRoofBossSmart(dt,dx,dy,11);
        if(boss.tmr<=0){
          boss.st='charge'; boss.dx=dx/dist; boss.dy=dy/dist; boss.spd=46; boss.tmr=0.85;
          beep(90,0.35,'sawtooth',0.24,45);
        }
      } else if(boss.st==='charge'){
        var beforeX=boss.x,beforeY=boss.y;
        var moved=moveRoofBossSmart(dt,boss.dx,boss.dy,boss.spd);
        boss.spd=Math.min(88,boss.spd+70*dt); boss.wheel+=boss.spd*dt*.1;
        if(!moved){
          boss.st='roam'; boss.tmr=0.65; boss.spd=12;
          boss.roofDir+=Math.PI*0.65;
        }
        if(boss.tmr<=0){boss.st='roam';boss.tmr=0.7;}
      } else {
        moveRoofBossSmart(dt,dx,dy,17);
        if(boss.tmr<=0){boss.st='aim';boss.tmr=0.55;boss.ang=Math.atan2(dy,dx);beep(600,0.14,'square',0.12,900);}
      }
    }else if(boss.phase===2){
      moveRoofBossSmart(dt,dx,dy,14);
      if(boss.st==='aim'){boss.st='roam';}
      if(boss.stormT<=0){
        boss.stormT=2.2;
        var base=Math.atan2(dy,dx);
        for(var k=-2;k<=2;k++){
          var aa=base+k*0.18;
          roofPaper(boss.x,boss.y,Math.cos(aa),Math.sin(aa),52+Math.abs(k)*5,4);
        }
        beep(280,0.16,'sine',0.08,160);
      }
    }else{
      moveRoofBossSmart(dt,dx,dy,11);
      if(boss.stormT<=0){
        boss.stormT=1.4;
        var base3=Math.atan2(dy,dx);
        for(var z=-1;z<=1;z++){
          var az=base3+z*0.28;
          roofPaper(boss.x,boss.y,Math.cos(az),Math.sin(az),68,3.5);
        }
      }
    }
  }

  if(dist<13)hurtPlayer();
}

