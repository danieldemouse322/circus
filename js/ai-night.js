"use strict";

// ---------- ОБНОВЛЕНИЕ ----------
function update(dt){
  if(state!=='play'||gamePaused||document.hidden)return;
  t+=dt;
  updatePrints(dt);
  if(iframe>0)iframe-=dt;
  if(shootCd>0)shootCd-=dt;
  if(shake>0)shake-=dt;
  if(muzzleFlash>0)muzzleFlash=Math.max(0,muzzleFlash-dt);
  if(bannerT>0)bannerT-=dt;

  // --- движение игрока с инерцией и плавными поворотами ---
  var ix=0, iy=0;
  if(keys['a'])ix-=1;
  if(keys['d'])ix+=1;
  if(keys['w'])iy-=1;
  if(keys['s'])iy+=1;
  if(Math.abs(joyDX)>0.25||Math.abs(joyDY)>0.25){ix+=joyDX;iy+=joyDY;}

  var inLen=Math.hypot(ix,iy);
  var hasInput=inLen>0.01;
  var tvx=0, tvy=0;

  var curMaxSpeed=(isNightLevel() && battery<=0) ? PLAYER_SPEED*0.85 : PLAYER_SPEED;
  if(hasInput){
    var scale=Math.min(1,inLen)/inLen;
    var dirX=ix*scale, dirY=iy*scale;
    tvx=dirX*curMaxSpeed;
    tvy=dirY*curMaxSpeed;
    if(!(isBossLevel() && mouse.active)){
      turnPlayerTowards(Math.atan2(dirY,dirX),PLAYER_TURN_SPEED,dt);
    }
  }

  var rate=hasInput?PLAYER_ACCEL:PLAYER_FRICTION;
  var blend=1-Math.exp(-rate*dt);
  player.vx+=(tvx-player.vx)*blend;
  player.vy+=(tvy-player.vy)*blend;

  var curSpd=Math.hypot(player.vx,player.vy);
  if(!hasInput && curSpd<1.5){
    player.vx=0; player.vy=0; curSpd=0;
  }

  if(curSpd>0){
    var hit=moveBounceR(player,player.vx*dt,player.vy*dt,2.5);
    if(hit.x)player.vx=0;
    if(hit.y)player.vy=0;
  }

  if(curSpd>8){
    stepT-=dt*(curSpd/PLAYER_SPEED);
    idleT=0;
    if(stepT<=0){stepT=0.34;beep(70,0.05,'triangle',0.05);}
  } else if(isNightLevel()) {
    // Чем дольше стоишь, тем опаснее становится темнота.
    idleT=Math.min(8,idleT+dt);
  }

  if(isBossLevel() && mouse.active){
    var mdx=mouse.x-player.x, mdy=mouse.y-player.y;
    if(Math.hypot(mdx,mdy)>1){
      turnPlayerTowards(Math.atan2(mdy,mdx),PLAYER_AIM_SPEED,dt);
    }
  }
  updateTraps(dt);
  if(state!=='play') return;
  updateShockers(dt);
  updateHeals(dt);
  if(isNightLevel())updateNight(dt); else updateBoss(dt);
  if(state==='play'){ updateSparks(dt); updateDustMotes(dt); updateVentSteam(dt); updateHeartbeat(dt); }
}

// ---------- Прокачанный ИИ клоуна (без бафа скорости) ----------
var CLOWN_DIRS=[
  [1,0,1],[-1,0,1],[0,1,1],[0,-1,1],
  [1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]
];
var clownNav={total:0,g:null,f:null,parent:null,state:null,heap:null,heapPos:null,recentMask:null};

function ensureClownNav(){
  var total=MAPW*MAPH;
  if(clownNav.total===total) return;
  clownNav.total=total;
  clownNav.g=new Float32Array(total);
  clownNav.f=new Float32Array(total);
  clownNav.parent=new Int32Array(total);
  clownNav.state=new Uint8Array(total);
  clownNav.heap=new Int32Array(total);
  clownNav.heapPos=new Int32Array(total);
  clownNav.recentMask=new Uint8Array(total);
}
function clownClearPos(x,y,pad){
  var r=3+(pad||0);
  return !wallAt(x-r,y-r)&&!wallAt(x+r,y-r)&&!wallAt(x-r,y+r)&&!wallAt(x+r,y+r);
}
function clownTileWalkable(c,r){
  if(c<0||c>=MAPW||r<0||r>=MAPH) return false;
  return clownClearPos(c*TILE+TILE/2,r*TILE+TILE/2,0);
}
function clownClearSegment(x1,y1,x2,y2,pad){
  var d=Math.hypot(x2-x1,y2-y1);
  if(d<0.01) return clownClearPos(x2,y2,pad);
  var steps=Math.ceil(d/2);
  for(var i=1;i<=steps;i++){
    var k=i/steps;
    if(!clownClearPos(x1+(x2-x1)*k,y1+(y2-y1)*k,pad)) return false;
  }
  return true;
}
function isPointInPlayerLight(wx,wy,facing){
  if(battery<=0) return false;
  var dx=wx-player.x, dy=wy-player.y, d=Math.hypot(dx,dy);
  if(d>=126||d<22) return false;
  var dAng=Math.abs(((Math.atan2(dy,dx)-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
  return dAng<0.88 && los(player.x,player.y,wx,wy);
}
function isDoorwayTile(c,r){
  var wL=!clownTileWalkable(c-1,r), wR=!clownTileWalkable(c+1,r);
  var wU=!clownTileWalkable(c,r-1), wD=!clownTileWalkable(c,r+1);
  return (wL&&wR&&!wU&&!wD)||(!wL&&!wR&&wU&&wD);
}
function nearestWalkableTile(px,py){
  var bc=Math.max(1,Math.min(MAPW-2,Math.floor(px/TILE)));
  var br=Math.max(1,Math.min(MAPH-2,Math.floor(py/TILE)));
  if(clownTileWalkable(bc,br)) return {c:bc,r:br};
  for(var rad=1;rad<=3;rad++){
    for(var dr=-rad;dr<=rad;dr++)for(var dc=-rad;dc<=rad;dc++){
      if(clownTileWalkable(bc+dc,br+dr)) return {c:bc+dc,r:br+dr};
    }
  }
  return {c:bc,r:br};
}
function projectPlayerCorridor(vx,vy,maxSteps){
  var spd=Math.hypot(vx,vy);
  if(spd<12) return null;
  var dx=vx/spd, dy=vy/spd;
  var start=nearestWalkableTile(player.x,player.y);
  var cx=start.c, cy=start.r, prevC=cx, prevR=cy, best=null;

  for(var s=1;s<=maxSteps;s++){
    var sx=Math.abs(dx)>0.32?Math.sign(dx):0;
    var sy=Math.abs(dy)>0.32?Math.sign(dy):0;
    var cand=[];
    if(sx||sy) cand.push([sx,sy]);
    if(Math.abs(dx)>=Math.abs(dy)){
      if(sx) cand.push([sx,0]);
      cand.push([0,sy||1],[0,-(sy||1)]);
    } else {
      if(sy) cand.push([0,sy]);
      cand.push([sx||1,0],[-(sx||1),0]);
    }
    var stepped=false;
    for(var i=0;i<cand.length;i++){
      var ox=cand[i][0], oy=cand[i][1];
      if(!ox&&!oy) continue;
      var nc=cx+ox, nr=cy+oy;
      if(nc===prevC&&nr===prevR) continue;
      if(!clownTileWalkable(nc,nr)) continue;
      if(ox&&oy&&(!clownTileWalkable(cx+ox,cy)||!clownTileWalkable(cx,cy+oy))) continue;
      prevC=cx; prevR=cy; cx=nc; cy=nr;
      if(i>0){ dx=ox; dy=oy; }
      stepped=true; break;
    }
    if(!stepped) break;
    var wx=cx*TILE+TILE/2, wy=cy*TILE+TILE/2;
    var pDist=Math.hypot(wx-player.x,wy-player.y);
    var eDist=Math.hypot(wx-enemy.x,wy-enemy.y);
    if(eDist<=pDist*1.32+24){
      best={c:cx,r:cy,x:wx,y:wy};
      if(s>=2&&isDoorwayTile(cx,cy)) break;
    }
  }
  return best;
}
function pickClownGoal(dist){
  var pTile=nearestWalkableTile(player.x,player.y);
  var pSpd=Math.hypot(enemy.pVx||0,enemy.pVy||0);

  // 1. Близкое добивание — без отвлечений
  if(dist<32 && clownClearSegment(enemy.x,enemy.y,player.x,player.y,0.1)){
    enemy.aiMode='kill';
    return pTile;
  }

  // 2. 6 AM: подрезаем дорогу к открытой двери D (39, 10)
  if(doorOpen && dist>30){
    var doorX=38*TILE+4, doorY=10*TILE+4;
    var toDoorX=doorX-player.x, toDoorY=doorY-player.y;
    var toDoorD=Math.hypot(toDoorX,toDoorY)||1;
    var towardDoor=pSpd>10 ? ((toDoorX*enemy.pVx+toDoorY*enemy.pVy)/(toDoorD*pSpd)) : 0;
    if(player.x>130 || towardDoor>0.35){
      var cutX=player.x+toDoorX*0.45, cutY=player.y+toDoorY*0.45;
      var cutTile=nearestWalkableTile(cutX,cutY);
      var cx=cutTile.c*TILE+4, cy=cutTile.r*TILE+4;
      if(Math.hypot(cx-enemy.x,cy-enemy.y)<=Math.hypot(cx-player.x,cy-player.y)*1.28+18){
        enemy.aiMode='door';
        return cutTile;
      }
    }
  }

  // 3. Низкий заряд фонаря: перехватываем свечу, к которой бежит игрок
  if(!doorOpen && battery<48 && dist>36){
    var bestC=null, bestScore=-1;
    for(var ci=0;ci<candles.length;ci++){
      var c=candles[ci];
      if(c.taken) continue;
      var pd=Math.hypot(c.x-player.x,c.y-player.y);
      if(pd>135||pd<12) continue;
      var ed=Math.hypot(c.x-enemy.x,c.y-enemy.y);
      if(ed>pd*1.35+20) continue;
      var dot=pSpd>10 ? (((c.x-player.x)*enemy.pVx+(c.y-player.y)*enemy.pVy)/(pd*pSpd)) : 0;
      if(dot>0.52 || (battery<22 && pd<90 && dot>-0.1)){
        var sc=dot*2+(1-pd/140);
        if(sc>bestScore){ bestScore=sc; bestC=c; }
      }
    }
    if(bestC){
      enemy.aiMode='candle';
      return nearestWalkableTile(bestC.x,bestC.y);
    }
  }

  // 4. Перехват по коридорам и второму выходу из комнаты
  if(pSpd>14 && dist>28){
    var lookTiles=Math.max(3,Math.min(10,Math.round(dist/9)));
    var proj=projectPlayerCorridor(enemy.pVx,enemy.pVy,lookTiles);
    if(proj){
      enemy.aiMode='intercept';
      return {c:proj.c,r:proj.r};
    }
  }

  enemy.aiMode='hunt';
  return pTile;
}
function findClownPath(goalC,goalR,dist,facing){
  ensureClownNav();
  var total=clownNav.total;
  var g=clownNav.g, f=clownNav.f, parent=clownNav.parent, st=clownNav.state;
  var heap=clownNav.heap, heapPos=clownNav.heapPos, recentMask=clownNav.recentMask;
  g.fill(1e9); st.fill(0); parent.fill(-1); recentMask.fill(0);

  // Анти-луп: если игрок водит кругами, штрафуем недавний след клоуна
  var useAntiLoop=(enemy.loopT||0)>1.8 && enemy.aiMode!=='kill';
  if(useAntiLoop && enemy.recentCells){
    for(var ri=0;ri<enemy.recentCells.length;ri++){
      var rid=enemy.recentCells[ri];
      if(rid>=0&&rid<total) recentMask[rid]=1;
    }
  }

  var ec=Math.max(1,Math.min(MAPW-2,Math.floor(enemy.x/TILE)));
  var er=Math.max(1,Math.min(MAPH-2,Math.floor(enemy.y/TILE)));
  var startId=er*MAPW+ec, goalId=goalR*MAPW+goalC;
  var useStealth=(battery>0 && dist>26 && enemy.aiMode!=='kill');

  var heapSize=0;
  function siftUp(idx){
    while(idx>0){
      var p=(idx-1)>>1;
      if(f[heap[idx]]>=f[heap[p]]) break;
      var tmp=heap[idx]; heap[idx]=heap[p]; heap[p]=tmp;
      heapPos[heap[idx]]=idx; heapPos[heap[p]]=p;
      idx=p;
    }
  }
  function siftDown(idx){
    while(true){
      var l=(idx<<1)+1, r=l+1, best=idx;
      if(l<heapSize && f[heap[l]]<f[heap[best]]) best=l;
      if(r<heapSize && f[heap[r]]<f[heap[best]]) best=r;
      if(best===idx) break;
      var tmp=heap[idx]; heap[idx]=heap[best]; heap[best]=tmp;
      heapPos[heap[idx]]=idx; heapPos[heap[best]]=best;
      idx=best;
    }
  }
  function octile(ax,ay,bx,by){
    var dx=Math.abs(ax-bx), dy=Math.abs(ay-by);
    return (dx>dy?dx:dy)+0.4142*(dx<dy?dx:dy);
  }

  g[startId]=0;
  f[startId]=octile(ec,er,goalC,goalR);
  st[startId]=1;
  heap[0]=startId; heapPos[startId]=0; heapSize=1;

  var bestId=startId, bestH=f[startId];
  while(heapSize>0){
    var id=heap[0];
    heapPos[id]=-1;
    heapSize--;
    if(heapSize>0){
      heap[0]=heap[heapSize];
      heapPos[heap[0]]=0;
      siftDown(0);
    }
    st[id]=2;
    if(id===goalId){ bestId=id; break; }

    var cx=id%MAPW, cy=(id-cx)/MAPW;
    var ch=octile(cx,cy,goalC,goalR);
    if(ch<bestH){ bestH=ch; bestId=id; }

    for(var di=0;di<8;di++){
      var dx=CLOWN_DIRS[di][0], dy=CLOWN_DIRS[di][1];
      var nx=cx+dx, ny=cy+dy;
      if(!clownTileWalkable(nx,ny)) continue;
      if(di>=4 && (!clownTileWalkable(cx+dx,cy)||!clownTileWalkable(cx,cy+dy))) continue;
      var ni=ny*MAPW+nx;
      if(st[ni]===2) continue;

      var stepCost=CLOWN_DIRS[di][2];
      var wx=nx*TILE+TILE/2, wy=ny*TILE+TILE/2;
      if(useStealth && isPointInPlayerLight(wx,wy,facing)) stepCost*=1.65;
      if(useAntiLoop && recentMask[ni] && octile(nx,ny,goalC,goalR)>2) stepCost+=0.9;

      var ng=g[id]+stepCost;
      if(ng<g[ni]){
        g[ni]=ng;
        f[ni]=ng+octile(nx,ny,goalC,goalR);
        parent[ni]=id;
        if(st[ni]!==1){
          st[ni]=1;
          heap[heapSize]=ni;
          heapPos[ni]=heapSize;
          siftUp(heapSize++);
        } else {
          siftUp(heapPos[ni]);
        }
      }
    }
  }

  var rev=[], cur=bestId, guard=0;
  while(cur>=0 && guard++<total){
    rev.push({x:(cur%MAPW)*TILE+TILE/2,y:Math.floor(cur/MAPW)*TILE+TILE/2});
    if(cur===startId) break;
    cur=parent[cur];
  }
  rev.reverse();
  return rev;
}
function moveClownSmart(dx,dy){
  var ox=enemy.x, oy=enemy.y, want=Math.hypot(dx,dy);
  if(want<0.0001) return false;
  moveR(enemy,dx,dy,3);
  var got=Math.hypot(enemy.x-ox,enemy.y-oy);
  if(got>=want*0.72) return true;

  // Мягкое центрирование в узких проёмах без превышения скорости (want)
  var rem=want-got;
  if(rem>0.01){
    var cx=Math.floor(enemy.x/TILE)*TILE+TILE/2;
    var cy=Math.floor(enemy.y/TILE)*TILE+TILE/2;
    if(Math.abs(dy)>=Math.abs(dx) && Math.abs(enemy.y-oy)<Math.abs(dy)*0.5){
      var sx=Math.sign(cx-enemy.x)||Math.sign(dx)||1;
      var nx=sx*Math.min(rem,Math.abs(cx-enemy.x)||rem);
      moveR(enemy,nx,0,3);
      var leftY=Math.max(0,want-Math.hypot(enemy.x-ox,enemy.y-oy));
      if(leftY>0.01) moveR(enemy,0,Math.sign(dy)*leftY,3);
    } else if(Math.abs(dx)>Math.abs(dy) && Math.abs(enemy.x-ox)<Math.abs(dx)*0.5){
      var sy=Math.sign(cy-enemy.y)||Math.sign(dy)||1;
      var ny=sy*Math.min(rem,Math.abs(cy-enemy.y)||rem);
      moveR(enemy,0,ny,3);
      var leftX=Math.max(0,want-Math.hypot(enemy.x-ox,enemy.y-oy));
      if(leftX>0.01) moveR(enemy,Math.sign(dx)*leftX,0,3);
    }
  }
  return Math.hypot(enemy.x-ox,enemy.y-oy)>0.01;
}


// ---------- Старые печатные станки в тупиках (1-я карта) ----------
function initOldPresses(){
  oldPresses=[
    {x:2*TILE+4, y:1*TILE+4, sx:2*TILE+4, sy:2*TILE+4, timer:12.5, anim:0, flash:0},
    {x:37*TILE+4, y:1*TILE+4, sx:37*TILE+4, sy:2*TILE+4, timer:25.0, anim:0, flash:0}
  ];
}
function nearOldPress(x,y,minD){
  var d=minD||12;
  for(var i=0;i<oldPresses.length;i++){
    if(Math.hypot(oldPresses[i].x-x,oldPresses[i].y-y)<d) return true;
  }
  return false;
}
function playOldPressGrind(px,py){
  if(!AC||!master) return;
  try{
    var t0=AC.currentTime;
    var dist=Math.hypot(px-player.x,py-player.y);
    // Громче на 25%: слышно по всей карте с объёмной стереопанорамой
    var distK=Math.max(0.62, Math.min(1.0, 1.05 - dist/380))*1.25;
    var pressPan=Math.max(-0.85,Math.min(0.85,(px-player.x)/140));
    if(playSfx('press_grind',{vol:Math.min(1,distK),pan:pressPan})) return;
    var out=master;
    if(typeof AC.createStereoPanner==='function'){
      var panner=AC.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85,Math.min(0.85,(px-player.x)/140)),t0);
      panner.connect(master);
      out=panner;
    }

    // Общая шина станка + мрачное эхо пустого цеха
    var bus=AC.createGain();
    bus.gain.setValueAtTime(1.0,t0);
    bus.connect(out);
    if(typeof AC.createDelay==='function'){
      var dly=AC.createDelay(0.5);
      dly.delayTime.setValueAtTime(0.18,t0);
      var dLp=AC.createBiquadFilter();
      dLp.type='lowpass'; dLp.frequency.setValueAtTime(760,t0);
      var dGain=AC.createGain();
      dGain.gain.setValueAtTime(0.32,t0);
      bus.connect(dly); dly.connect(dLp); dLp.connect(dGain); dGain.connect(out);
    }

    // 1) Ржавый криповый скрип валов (stick-slip FM + резонансные bandpass-фильтры)
    var creakDur=0.96;
    var jitter=0.94+Math.random()*0.12;
    var creakLayers=[
      {f0:590*jitter, f1:640*jitter, f2:415*jitter, f3:310*jitter, bp:760, q:8.5, modF0:29, modF1:11, modAmp:58, vol:0.28},
      {f0:845*jitter, f1:910*jitter, f2:610*jitter, f3:455*jitter, bp:1140, q:11.0, modF0:21, modF1:8, modAmp:44, vol:0.17}
    ];
    for(var c=0;c<creakLayers.length;c++){
      var cl=creakLayers[c];
      var co=AC.createOscillator(), cMod=AC.createOscillator(), cModG=AC.createGain();
      var cBp=AC.createBiquadFilter(), cG=AC.createGain();
      co.type='sawtooth';
      co.frequency.setValueAtTime(cl.f0,t0);
      co.frequency.linearRampToValueAtTime(cl.f1,t0+0.18);
      co.frequency.exponentialRampToValueAtTime(cl.f2,t0+0.56);
      co.frequency.exponentialRampToValueAtTime(cl.f3,t0+creakDur);

      // Прерывистая модуляция имитирует «заедание» несмазанного железа
      cMod.type='triangle';
      cMod.frequency.setValueAtTime(cl.modF0,t0);
      cMod.frequency.exponentialRampToValueAtTime(cl.modF1,t0+creakDur);
      cModG.gain.setValueAtTime(cl.modAmp,t0);
      cModG.gain.exponentialRampToValueAtTime(cl.modAmp*0.35,t0+creakDur);
      cMod.connect(cModG); cModG.connect(co.frequency);

      cBp.type='bandpass';
      cBp.frequency.setValueAtTime(cl.bp,t0);
      cBp.frequency.exponentialRampToValueAtTime(cl.bp*0.56,t0+creakDur);
      cBp.Q.value=cl.q;

      cG.gain.setValueAtTime(0.0001,t0);
      cG.gain.linearRampToValueAtTime(cl.vol*distK,t0+0.07);
      cG.gain.linearRampToValueAtTime(cl.vol*0.52*distK,t0+0.32);
      cG.gain.linearRampToValueAtTime(cl.vol*0.92*distK,t0+0.58);
      cG.gain.exponentialRampToValueAtTime(0.0001,t0+creakDur);

      co.connect(cBp); cBp.connect(cG); cG.connect(bus);
      co.start(t0); cMod.start(t0);
      co.stop(t0+creakDur+0.03); cMod.stop(t0+creakDur+0.03);
    }

    // 2) Глухой металлический скрежет (зернистый шум с рывками)
    var dur=0.92;
    var n=Math.max(1,Math.floor(AC.sampleRate*dur));
    var buf=AC.createBuffer(1,n,AC.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++){
      var k=i/n;
      var env=Math.min(1,k*11)*Math.pow(1-k,0.62);
      var grit=0.45+0.55*Math.abs(Math.sin(k*Math.PI*21));
      d[i]=(Math.random()*2-1)*env*grit;
    }
    var src=AC.createBufferSource(); src.buffer=buf;
    var bp=AC.createBiquadFilter(); bp.type='bandpass';
    bp.frequency.setValueAtTime(460,t0);
    bp.frequency.exponentialRampToValueAtTime(210,t0+dur);
    bp.Q.value=4.4;
    var lp=AC.createBiquadFilter(); lp.type='lowpass';
    lp.frequency.setValueAtTime(820,t0);
    var ng=AC.createGain();
    ng.gain.setValueAtTime(0.0001,t0);
    ng.gain.linearRampToValueAtTime(0.95*distK,t0+0.05);
    ng.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    src.connect(bp); bp.connect(lp); lp.connect(ng); ng.connect(bus);
    src.start(t0);

    // 3) Тяжёлый тревожный стон чугунных валов (диссонансный тритон)
    var freqs=[[132,56],[187,79]];
    for(var j=0;j<freqs.length;j++){
      var o=AC.createOscillator(), og=AC.createGain(), olp=AC.createBiquadFilter();
      o.type='sawtooth';
      o.frequency.setValueAtTime(freqs[j][0],t0);
      o.frequency.exponentialRampToValueAtTime(freqs[j][1],t0+0.78);
      olp.type='lowpass'; olp.frequency.setValueAtTime(420,t0);
      og.gain.setValueAtTime(0.0001,t0);
      og.gain.linearRampToValueAtTime((j===0?0.27:0.18)*distK,t0+0.06);
      og.gain.exponentialRampToValueAtTime(0.0001,t0+0.82);
      o.connect(olp); olp.connect(og); og.connect(bus);
      o.start(t0); o.stop(t0+0.85);
    }

    // 4) Глухой удар штампа при выходе оттиска + холодный металлический отзвук
    var ts=t0+0.62;
    var th=AC.createOscillator(), tg=AC.createGain(), tlp=AC.createBiquadFilter();
    th.type='sine';
    th.frequency.setValueAtTime(86,ts);
    th.frequency.exponentialRampToValueAtTime(30,ts+0.24);
    tlp.type='lowpass'; tlp.frequency.setValueAtTime(165,ts);
    tg.gain.setValueAtTime(0.0001,ts);
    tg.gain.linearRampToValueAtTime(0.58*distK,ts+0.014);
    tg.gain.exponentialRampToValueAtTime(0.0001,ts+0.26);
    th.connect(tlp); tlp.connect(tg); tg.connect(bus);
    th.start(ts); th.stop(ts+0.28);

    var ring=AC.createOscillator(), rg=AC.createGain();
    ring.type='sine';
    ring.frequency.setValueAtTime(1240*jitter,ts);
    ring.frequency.exponentialRampToValueAtTime(1090*jitter,ts+0.42);
    rg.gain.setValueAtTime(0.0001,ts);
    rg.gain.linearRampToValueAtTime(0.065*distK,ts+0.015);
    rg.gain.exponentialRampToValueAtTime(0.0001,ts+0.44);
    ring.connect(rg); rg.connect(bus);
    ring.start(ts); ring.stop(ts+0.46);
  }catch(e){}
}
function spawnPressPrint(pr){
  var spots=[
    {x:pr.sx, y:pr.sy},
    {x:pr.sx-TILE, y:pr.sy},
    {x:pr.sx+TILE, y:pr.sy}
  ];
  var chosen=null;
  for(var i=0;i<spots.length;i++){
    var sp=spots[i];
    if(wallAt(sp.x,sp.y)) continue;
    var busy=prints.some(function(p){ return Math.hypot(p.x-sp.x,p.y-sp.y)<7; });
    if(!busy){ chosen=sp; break; }
  }
  if(chosen){
    prints.push({x:chosen.x, y:chosen.y, life:22, fromPress:true});
  } else {
    // Если рядом уже лежит неподобранный оттиск — обновляем его таймер
    for(var j=0;j<prints.length;j++){
      if(Math.hypot(prints[j].x-pr.sx,prints[j].y-pr.sy)<16){
        prints[j].life=22;
        break;
      }
    }
  }
}
function updateOldPresses(dt){
  if(!isNightLevel() || !oldPresses.length) return;
  for(var i=0;i<oldPresses.length;i++){
    var pr=oldPresses[i];
    if(pr.anim>0) pr.anim=Math.max(0,pr.anim-dt);
    if(pr.flash>0) pr.flash=Math.max(0,pr.flash-dt*1.35);
    pr.timer-=dt;
    if(pr.timer<=0){
      pr.timer=PRESS_INTERVAL;
      pr.anim=1.12;
      pr.flash=1.0;
      playOldPressGrind(pr.x,pr.y);
      spawnPressPrint(pr);
      spawnSparks(pr.x,pr.y+3,6,'ricochet',0,1);
      var d=Math.hypot(pr.x-player.x,pr.y-player.y);
      shake=Math.max(shake, d<120 ? 0.18 : 0.09);
    }
  }
}
function drawOldPresses(g){
  if(!isNightLevel() || !oldPresses.length) return;
  for(var i=0;i<oldPresses.length;i++){
    var pr=oldPresses[i];
    var windup=(pr.timer<1.2);
    var active=(pr.anim>0);
    var jx=(active||(windup&&Math.floor(t*24)%2)) ? ((Math.floor(t*40+i)%2)?1:-1) : 0;
    var jy=active ? ((Math.floor(t*32+i)%2)?1:0) : 0;
    var x=Math.round(pr.x-6+jx), y=Math.round(pr.y-4+jy);

    // Тень под станком
    g.fillStyle='rgba(0,0,0,0.45)';
    g.fillRect(x-1,y+7,14,3);

    // Чугунный корпус старого печатного станка
    g.fillStyle='#19141d'; g.fillRect(x,y,12,8);
    g.fillStyle='#34293a'; g.fillRect(x+1,y+1,10,6);
    g.fillStyle='#524159'; g.fillRect(x+1,y,10,1);

    // Цирковая тёмно-алая окантовка и боковые опоры
    g.fillStyle='#7c1b29'; g.fillRect(x,y+1,2,6); g.fillRect(x+10,y+1,2,6);
    g.fillStyle='#4a111a'; g.fillRect(x+2,y+6,8,2);

    // Печатный вал (крутится при печати)
    g.fillStyle='#8c7958'; g.fillRect(x+2,y+2,8,3);
    var rollOff=active ? Math.floor(t*18)%2 : 0;
    g.fillStyle='#241c24';
    g.fillRect(x+2,y+2+rollOff,8,1);

    // Щель выдачи листа + выезжающий оттиск во время печати
    g.fillStyle='#0d0b12'; g.fillRect(x+3,y+6,6,1);
    if(active){
      var outH=Math.max(1,Math.min(3,Math.round((1-pr.anim/1.12)*3)));
      g.fillStyle='#80ffe0'; g.fillRect(x+4,y+7,4,outH);
    }

    // Индикатор готовности станка
    var led='#4a141c';
    if(active) led='#80ffe0';
    else if(pr.timer<2.8) led=(Math.floor(t*10)%2)?'#ffd34d':'#a83226';
    else if(Math.floor(t*1.5+i)%2) led='#a82032';
    g.fillStyle=led;
    g.fillRect(x+9,y+1,1,1);
  }
}

function updateNight(dt){
  updateOldPresses(dt);
  updateFlashlightFlicker(dt);
  // Тонер на первой карте садится ещё на 30% быстрее: 1.209 -> 1.5717 ед./сек.
  battery-=dt*2.6405; if(battery<0)battery=0; // расход фонарика (+40% и +20%)

  // свечи
  candles.forEach(function(c){
    if(c.taken){ if(t>c.respawn){c.taken=false;placeCandle(c);} }
    else if(Math.hypot(c.x-player.x,c.y-player.y)<9){
      spawnPickupPixels(c.x,c.y,'gold');
      c.taken=true; c.respawn=t+18+Math.random()*10;
      battery=Math.min(100,battery+25);
      beep(660,0.07,'square',0.12); setTimeout(function(){beep(880,0.09,'square',0.12);},70);
    }
  });

  // Всплывающая надпись «Ничего не видно» при разряженном фонарике (замедление -15%)
  var isBlind=(battery<=0);
  if(isBlind && !darkNotice.active){
    darkNotice.active=true;
    darkNotice.popT=0;
  } else if(!isBlind && darkNotice.active){
    darkNotice.active=false;
  }
  if(darkNotice.active){
    darkNotice.popT=Math.min(1,darkNotice.popT+dt*2.8);
    darkNotice.alpha=Math.min(1,darkNotice.alpha+dt*3.8);
  } else {
    darkNotice.alpha=Math.max(0,darkNotice.alpha-dt*4.5);
  }

  // --- Клоун: тактический перехват, обход света и сглаживание пути ---
  if(enemy.stun>0){
    enemy.stun=Math.max(0,enemy.stun-dt);
    enemy.dashT=0; enemy.windup=0;
  } else {
    var ex=enemy.x-player.x, ey=enemy.y-player.y;
    var dist=Math.hypot(ex,ey)||0.001;
    var facing=Math.atan2(player.fy,player.fx);
    var toE=Math.atan2(ey,ex);
    var dAng=Math.abs(((toE-facing+Math.PI*3)%(Math.PI*2))-Math.PI);
    var lit=battery>0&&dist<125&&dAng<0.85&&los(player.x,player.y,enemy.x,enemy.y);

    // Сглаженная скорость игрока для перехвата и упреждения
    var pvBlend=Math.min(1,dt*6);
    enemy.pVx=(enemy.pVx||0)+(player.vx-(enemy.pVx||0))*pvBlend;
    enemy.pVy=(enemy.pVy||0)+(player.vy-(enemy.pVy||0))*pvBlend;

    // Детектор «карусели» вокруг блоков
    var prevDist=enemy.prevDist||dist;
    enemy.prevDist=dist;
    if(dist>24&&dist<110&&dist>=prevDist-6*dt&&!los(enemy.x,enemy.y,player.x,player.y)){
      enemy.loopT=(enemy.loopT||0)+dt;
      if(enemy.loopT>4.6) enemy.loopT=0;
    } else {
      enemy.loopT=Math.max(0,(enemy.loopT||0)-dt*1.8);
    }

    // Запоминаем последние клетки следа клоуна
    if(!enemy.recentCells) enemy.recentCells=[];
    var curCellId=Math.floor(enemy.y/TILE)*MAPW+Math.floor(enemy.x/TILE);
    if(enemy.recentCells[enemy.recentCells.length-1]!==curCellId){
      enemy.recentCells.push(curCellId);
      if(enemy.recentCells.length>10) enemy.recentCells.shift();
    }

    // Скорость полностью совпадает с оригиналом (без бафов)
    var baseSp=(battery<=0?37:32)*(1+0.28*Math.min(1,idleT/5));
    var angleToPlayer=Math.atan2(-ey,-ex);
    enemy.pathTimer=(enemy.pathTimer||0)-dt;
    enemy.dashCd=(enemy.dashCd==null?7:enemy.dashCd)-dt;
    enemy.dashT=Math.max(0,(enemy.dashT||0)-dt);
    var prevWindup=enemy.windup||0;
    enemy.windup=Math.max(0,prevWindup-dt);

    // Умный старт рывка: проверяем реальный зазор хитбокса и упреждение
    if(!lit&&enemy.dashCd<=0&&dist>38&&dist<96&&enemy.dashT<=0&&enemy.windup<=0){
      var preX=player.x+enemy.pVx*0.24, preY=player.y+enemy.pVy*0.24;
      if(clownClearSegment(enemy.x,enemy.y,preX,preY,0.15)||clownClearSegment(enemy.x,enemy.y,player.x,player.y,0.15)){
        enemy.windup=0.28;
        enemy.dashCd=8+Math.random()*2.5;
      }
    }
    // Момент выпуска рывка: целимся на упреждение или отменяем, если игрок спрятался за стену
    if(prevWindup>0 && enemy.windup<=0){
      var dashSpd=78*1.15;
      var tHit=Math.min(0.32,dist/dashSpd);
      var leadX=player.x+enemy.pVx*tHit, leadY=player.y+enemy.pVy*tHit;
      if(clownClearSegment(enemy.x,enemy.y,leadX,leadY,0.1)){
        enemy.dashT=0.34;
        enemy.dashAng=Math.atan2(leadY-enemy.y,leadX-enemy.x);
      } else if(clownClearSegment(enemy.x,enemy.y,player.x,player.y,0.1)){
        enemy.dashT=0.34;
        enemy.dashAng=Math.atan2(player.y-enemy.y,player.x-enemy.x);
      } else {
        // Не тратим весь кулдаун в стену — перестраиваем маршрут
        enemy.dashT=0;
        enemy.dashCd=1.8;
        enemy.pathTimer=0;
      }
    }

    var speed=baseSp;
    if(lit) speed*=0.68;
    if(enemy.windup>0){
      speed*=0.72;
    } else if(enemy.dashT>0){
      speed=78;
    }
    speed*=1.15;

    // Тактический выбор цели и пересчёт A*
    var goal=pickClownGoal(dist);
    var targetKey=goal.c+','+goal.r+','+enemy.aiMode+','+(battery>0?1:0);
    if(enemy.pathTimer<=0||enemy.pathTarget!==targetKey||!enemy.path||!enemy.path.length){
      enemy.pathTimer=0.18;
      enemy.pathTarget=targetKey;
      enemy.path=findClownPath(goal.c,goal.r,dist,facing);
      enemy.pathIndex=enemy.path.length>1?1:0;
    }

    var moved=false;
    if(enemy.dashT>0){
      var ddx=Math.cos(enemy.dashAng), ddy=Math.sin(enemy.dashAng);
      moved=moveClownSmart(ddx*speed*dt,ddy*speed*dt);
      // Прерываем рывок, если упёрлись или уже пролетели мимо игрока
      var dotP=ddx*(player.x-enemy.x)+ddy*(player.y-enemy.y);
      if(!moved || (dotP<-0.25*dist && dist>15)){
        enemy.dashT=0;
        enemy.pathTimer=0;
      }
    } else if(enemy.aiMode==='kill' && clownClearSegment(enemy.x,enemy.y,player.x,player.y,0.1)){
      // Прямое добивание с микро-упреждением без лишнего виляния
      var kLead=Math.min(0.2,dist/Math.max(1,speed*1.8));
      var kx=player.x+enemy.pVx*kLead, ky=player.y+enemy.pVy*kLead;
      if(!clownClearSegment(enemy.x,enemy.y,kx,ky,0.1)){ kx=player.x; ky=player.y; }
      var kdx=kx-enemy.x, kdy=ky-enemy.y, kd=Math.hypot(kdx,kdy)||1;
      moved=moveClownSmart(kdx/kd*Math.min(speed*dt,kd),kdy/kd*Math.min(speed*dt,kd));
    } else if(enemy.path&&enemy.path.length>1){
      while(enemy.pathIndex<enemy.path.length-1 && Math.hypot(enemy.path[enemy.pathIndex].x-enemy.x,enemy.path[enemy.pathIndex].y-enemy.y)<3.5){
        enemy.pathIndex++;
      }
      // String Pulling: срезаем углы до самой дальней видимой точки пути, не вылезая в свет
      var avoidLight=(battery>0 && dist>26);
      var maxLook=Math.min(enemy.path.length-1,enemy.pathIndex+8);
      var curLit=avoidLight && isPointInPlayerLight(enemy.path[enemy.pathIndex].x,enemy.path[enemy.pathIndex].y,facing);
      for(var look=maxLook;look>enemy.pathIndex;look--){
        var lp=enemy.path[look];
        if(!clownClearSegment(enemy.x,enemy.y,lp.x,lp.y,0.25)) continue;
        if(avoidLight && !curLit && isPointInPlayerLight((enemy.x+lp.x)*0.5,(enemy.y+lp.y)*0.5,facing)) continue;
        enemy.pathIndex=look;
        break;
      }
      var wp=enemy.path[Math.min(enemy.pathIndex,enemy.path.length-1)];
      var wdx=wp.x-enemy.x, wdy=wp.y-enemy.y, wd=Math.hypot(wdx,wdy)||1;
      var step=Math.min(speed*dt,wd);
      moved=moveClownSmart(wdx/wd*step,wdy/wd*step);
    }

    if(!moved){
      var tryAngles=[angleToPlayer,angleToPlayer+0.7,angleToPlayer-0.7,angleToPlayer+1.35,angleToPlayer-1.35,angleToPlayer+Math.PI/2,angleToPlayer-Math.PI/2];
      for(var ti=0;ti<tryAngles.length;ti++){
        if(moveClownSmart(Math.cos(tryAngles[ti])*Math.min(speed*dt,4),Math.sin(tryAngles[ti])*Math.min(speed*dt,4))){
          moved=true; enemy.pathTimer=0; break;
        }
      }
    }

    if(moved){
      var stepRate=enemy.dashT>0?0.19:(lit?0.56:0.42);
      enemy.stepT=(enemy.stepT||0)-dt;
      if(enemy.stepT<=0){
        enemy.stepT=stepRate*(0.92+Math.random()*0.16);
        clownFootstep(dist,enemy.x-player.x,enemy.dashT>0,!los(player.x,player.y,enemy.x,enemy.y));
      }
    }
    enemy.stuck=moved?0:(enemy.stuck||0)+dt;
    if(enemy.stuck>0.4){
      enemy.stuck=0; enemy.pathTimer=0; enemy.path=null; enemy.pathIndex=0; enemy.dashT=0; enemy.windup=0;
    }
    if(dist<8){
      deathCause='clown'; deathMsg=pickDeathMsg(deathCause,level); state='dead'; deadT=0; startChoice=null; clearHeldControls(); updateFireVisibility();
      noiseBurst(0.8,0.6); beep(110,0.8,'square',0.35,40);
    saveProgress();
      return;
    }
  }

  // 6 AM -> дверь открылась
  if(t>=NIGHT_LEN&&!doorOpen){
    doorOpen=true; banner='6 AM — ЦЕХ №2 ОТКРЫЛСЯ'; bannerT=4;
    jingle();
  }
  if(doorOpen&&(tileAt(player.x,player.y)==='D'||tileAt(player.x+3.5,player.y)==='D')){buildArena();banner='МЕДВЕДЬ-ПЛОТТЕР';bannerT=3;beep(90,0.6,'sawtooth',0.3,45);return;}

  // шёпоты
  whispT-=dt;
  if(whispT<=0){
    whispT=12+Math.random()*14;
    var W=['пантон опять не сошёлся...','DTF плёнка пошла пузырями...','утюг дымится...','заказ на вчера... на вчера...','шелкуха легла криво...','чернила кончаются...','кто-то забыл запечь принт...','плоттер воет в темноте...'];
    whisp=W[Math.floor(Math.random()*W.length)]; whispShow=2.6;
    beep(190,0.4,'sine',0.05,150);
  }
  if(idleT>3.5 && whispShow<=0){
    whisp='НЕ СТОЙ. ДВИГАЙСЯ.'; whispShow=0.8;
  }
  if(whispShow>0)whispShow-=dt;
}
function placeCandle(c){
  for(var tries=0;tries<120;tries++){
    var p=randomFloorTile();
    if(Math.hypot(p.x-player.x,p.y-player.y)<24) continue;
    if(p.x>(MAPW-3)*TILE) continue;
    if(nearOldPress(p.x,p.y,14)) continue;
    var clash=false;
    for(var i=0;i<traps.length;i++){ if(Math.hypot(traps[i].x-p.x,traps[i].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var j=0;j<candles.length;j++){ if(candles[j]!==c && !candles[j].taken && Math.hypot(candles[j].x-p.x,candles[j].y-p.y)<18){clash=true;break;} }
    if(clash) continue;
    c.x=p.x; c.y=p.y; return;
  }
  var fp=randomFloorTile(); c.x=fp.x; c.y=fp.y;
}

// Проверка попадания: игрок должен находиться внутри треугольного сектора перед боссом.
function isPlayerInBossSplash(angle){
  var dx=player.x-boss.x, dy=player.y-boss.y;
  var forward=dx*Math.cos(angle)+dy*Math.sin(angle);
  var side=-dx*Math.sin(angle)+dy*Math.cos(angle);
  var tip=7, length=40, halfWidth=18;
  if(forward<tip||forward>length)return false;
  var allowedWidth=(forward-tip)/(length-tip)*halfWidth;
  return Math.abs(side)<=allowedWidth;
}

function spawnBossShell(minBossDist){
  for(var tries=0;tries<40;tries++){
    var p=randomFloorTile();
    if(Math.hypot(p.x-boss.x,p.y-boss.y)<=minBossDist) continue;
    if(Math.hypot(p.x-player.x,p.y-player.y)<16) continue;
    var clash=false;
    for(var i=0;i<traps.length;i++){ if(Math.hypot(traps[i].x-p.x,traps[i].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var s=0;s<shells.length;s++){ if(Math.hypot(shells[s].x-p.x,shells[s].y-p.y)<18){clash=true;break;} }
    if(clash) continue;
    for(var k=0;k<shockerPickups.length;k++){ if(Math.hypot(shockerPickups[k].x-p.x,shockerPickups[k].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var h=0;h<healPickups.length;h++){ if(Math.hypot(healPickups[h].x-p.x,healPickups[h].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    shells.push(p);
    return true;
  }
  return false;
}
