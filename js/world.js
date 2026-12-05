"use strict";

var RAW_NIGHT=[
"########################################",
"#......#.......E......#.......#........#",
"#......#..............#.......#........#",
"#..C...#....C.........#..C....#........#",
"#......#..............#.......#........#",
"#......###.#####..#####.###.###........#",
"#......................................#",
"#..C..........C..................C.....#",
"#......#####..#####..####..#####.......#",
"#......#..........#.......##...........#",
"#......#....C.....#..C....#............#",
"#......#..........#.......#............#",
"#..S...###.#####..#####.###............#",
"#......................................#",
"#......#####.###..###.#####............#",
"#......#.......#.......#...............#",
"#......#...C...#...C...#...............#",
"#......#.......#.......#...............#",
"#......###.#####.#####.###.............#",
"#..C..............................C....#",
"########################################"];

var RAW_NIGHT2=[
"########################################",
"#..........#.............#.............#",
"#...C......#......C......#........C....#",
"#..........#.............#.............#",
"#####...####...######....####...#####..#",
"#..............#................#......#",
"#..............#................#......#",
"#...#####......#....######......#......#",
"#...#..........#.........#.............#",
"#...#....C...............#.............#",
"#...#..............###...#......####...#",
"#...S..............###...#......####...#",
"#...............................#......#",
"#...#####.................C.....#......#",
"#.......#......######...........#......#",
"#.......#......#................#......#",
"#...C...#......#.....C......#####...C..#",
"#.......#......#............#..........#",
"#...........................#....E.....#",
"#.......C...................#..........#",
"########################################"];

var RAW_ARENA=[
"########################################",
"#......................................#",
"#..###..........................###....#",
"#..###..........................###....#",
"#......................................#",
"#...........####......####.............#",
"#...........####......####.............#",
"#......................................#",
"#..###..........................###....#",
"#..###..........................###....#",
"#......................................#",
"#...........####......####.............#",
"#...........####......####.............#",
"#......................................#",
"#..###..........................###....#",
"#..###..........................###....#",
"#......................................#",
"#...........####......####.............#",
"#...........####......####.............#",
"#......................................#",
"########################################"];

var RAW_ROOF=[
"########################################",
"#....R...........................R.....#",
"#......................................#",
"#..###..........................###....#",
"#..#..............................#....#",
"#..#....P....................P....#....#",
"#..#..............................#....#",
"#..#..............................#....#",
"#..####........................####....#",
"#......................................#",
"#....P.........................P.......#",
"#......................................#",
"#..###..........................###....#",
"#..#..............................#....#",
"#..#..............................#....#",
"#..#..............................#....#",
"#..####......................####......#",
"#...........P..........P...............#",
"#......................................#",
"#....R...........................R.....#",
"########################################"];


var MAP=[], MAPH=0, level='night';
var cv=document.getElementById('c'), ctx=cv.getContext('2d');
ctx.imageSmoothingEnabled=false;
var ov=document.createElement('canvas'), octx=ov.getContext('2d');
var uiCv=document.getElementById('ui'), uiCtx=uiCv.getContext('2d');
var uiScaleX=4, uiScaleY=4, uiDirty=true;
var isTouchDevice=('ontouchstart' in window) || (navigator.maxTouchPoints>0);
function syncUICanvas(){
  if(!uiDirty && uiCv.width>0 && uiCv.height>0) return;
  var rect=cv.getBoundingClientRect();
  var maxDpr=isTouchDevice?2:3;
  var dpr=Math.min(window.devicePixelRatio||1, maxDpr);
  var tw=Math.max(cv.width*2, Math.round((rect.width||1280)*dpr));
  var th=Math.max(cv.height*2, Math.round((rect.height||672)*dpr));
  if(uiCv.width!==tw || uiCv.height!==th){
    uiCv.width=tw;
    uiCv.height=th;
  }
  uiScaleX=uiCv.width/cv.width;
  uiScaleY=uiCv.height/cv.height;
  if(rect.width>0 && rect.height>0) uiDirty=false;
}
function clearUI(){
  syncUICanvas();
  uiCtx.setTransform(1,0,0,1,0,0);
  uiCtx.clearRect(0,0,uiCv.width,uiCv.height);
  uiCtx.setTransform(uiScaleX,0,0,uiScaleY,0,0);
}
var GAME_FONT="'m6x11',monospace";
if(document.fonts){document.fonts.load('16px "m6x11"');}
function uiText(text,x,y,size,color,opts){
  opts=opts||{};
  uiCtx.save();
  uiCtx.font=(opts.bold?'bold ':'')+size+'px '+GAME_FONT;
  uiCtx.textAlign=opts.align||'left';
  uiCtx.textBaseline=opts.baseline||'alphabetic';
  if(opts.stroke!==false){
    uiCtx.lineJoin='round';
    uiCtx.lineWidth=opts.strokeW||1.4;
    uiCtx.strokeStyle=opts.strokeColor||'rgba(0,0,0,0.88)';
    if(opts.maxWidth) uiCtx.strokeText(text,x,y,opts.maxWidth);
    else uiCtx.strokeText(text,x,y);
  }
  uiCtx.fillStyle=color||'#fff';
  if(opts.maxWidth) uiCtx.fillText(text,x,y,opts.maxWidth);
  else uiCtx.fillText(text,x,y);
  uiCtx.restore();
}

var state='title';
var titleInfo=document.getElementById('titleInfo');
function syncTitleInfo(){ if(titleInfo) titleInfo.classList.toggle('hidden', state!=='title'); }
syncTitleInfo();
var PLAYER_SPEED=52;
var PLAYER_ACCEL=15;
var PLAYER_FRICTION=12;
var PLAYER_TURN_SPEED=12;
var PLAYER_AIM_SPEED=24;
var player={x:0,y:0,fx:1,fy:0,vx:0,vy:0};
var enemy={x:0,y:0,stuck:0,wanderT:0,wx:0,wy:0};
var candles=[], shells=[], bullets=[], balls=[], traps=[], decals=[], sparks=[];
var PRESS_INTERVAL=25, oldPresses=[];
var shockerPickups=[], shockBolts=[], inv=[null,null], levelStartInv=[null,null], activeSlot=0;
var healPickups=[], healPlan={night:0,arena:0,roof:0}, healCount=0, levelStartHealCount=0;
var t=0, battery=100, doorOpen=false, banner='', bannerT=0;

// ---------- Мерцание фонарика (только 1-я локация) ----------
var FLICKER_MIN_GAP=30;      // серии стартуют не чаще, чем раз в 30 сек
var FLICKER_FIRST_DELAY=10;  // первая серия возможна не раньше, чем через 10 сек после старта
var FLICKER_CHANCE=0.04;     // вероятность старта серии в секунду, когда пауза уже прошла
var FLICKER_DUR_MIN=3, FLICKER_DUR_MAX=5; // длительность серии, сек
var FLICKER_MIN_K=0.22;      // минимальная яркость во время мерцания (фонарь не гаснет полностью)
var FLICKER_LOW_BATTERY=20;  // порог заряда (%), ниже которого фонарик плавно мерцает
var flicker={cool:FLICKER_FIRST_DELAY, left:0, dur:0, stepT:0, target:1, baseK:1, lowK:1, k:1};
var darkNotice={active:false, popT:0, alpha:0};
function resetFlashlightFlicker(){
  flicker.cool=FLICKER_FIRST_DELAY; flicker.left=0; flicker.dur=0;
  flicker.stepT=0; flicker.target=1; flicker.baseK=1; flicker.lowK=1; flicker.k=1;
  darkNotice.active=false; darkNotice.popT=0; darkNotice.alpha=0;
}
function updateFlashlightFlicker(dt){
  if(flicker.cool>0) flicker.cool-=dt;
  if(flicker.left<=0){
    flicker.baseK=1;
    // старт новой серии: пауза прошла, фонарик работает, срабатывает случайный шанс
    if(flicker.cool<=0 && battery>FLICKER_LOW_BATTERY && Math.random()<FLICKER_CHANCE*dt){
      flicker.dur=flicker.left=FLICKER_DUR_MIN+Math.random()*(FLICKER_DUR_MAX-FLICKER_DUR_MIN);
      flicker.cool=FLICKER_MIN_GAP; // отсчёт 30 сек идёт от начала серии
      flicker.stepT=0;
    }
  } else {
    flicker.left-=dt;
    flicker.stepT-=dt;
    if(flicker.stepT<=0){
      flicker.stepT=0.04+Math.random()*0.09; // быстрая смена яркости: каждые 40–130 мс
      flicker.target=Math.random()<0.25 ? 1 : FLICKER_MIN_K+Math.random()*(1-FLICKER_MIN_K);
    }
    flicker.baseK+=(flicker.target-flicker.baseK)*Math.min(1,dt*30);
    // плавный возврат к нормальной яркости в последние 0.4 сек серии
    var env=Math.min(1,Math.max(0,flicker.left)/0.4);
    flicker.baseK=Math.max(FLICKER_MIN_K,Math.min(1,1-(1-flicker.baseK)*env));
    if(flicker.left<=0) flicker.baseK=1;
  }

  // Плавное мерцание на 1-й локации при заряде фонарика <= 20%
  var lowTarget=1;
  if(battery>0 && battery<=FLICKER_LOW_BATTERY){
    var lowProg=Math.max(0,Math.min(1,(FLICKER_LOW_BATTERY-battery)/FLICKER_LOW_BATTERY));
    var depth=0.30+0.38*lowProg; // от мягкого (0.70..1.0) при 20% до более глубокого (0.32..1.0) ближе к 0%
    var wave=0.5+0.5*Math.sin(t*5.4+Math.sin(t*2.1)*1.3);
    lowTarget=1-depth*(1-wave);
  }
  flicker.lowK+=(lowTarget-flicker.lowK)*(1-Math.exp(-8*dt));
  flicker.k=Math.max(FLICKER_MIN_K,Math.min(1,flicker.baseK*flicker.lowK));
}
// Лимит краски (патронов) у игрока: локация 2 — 10, локация 3 — 16
var AMMO_CAP={arena:10, roof:16};
function ammoCap(){ return AMMO_CAP[level]||Infinity; }
function paintFull(){ return ammo>=ammoCap(); }
var ammo=0, hearts=3, xp=0, iframe=0, shootCd=0, shellT=0, fireHeld=false, fireId=null, mobileAimLock=null, healPack=null, healSpawnT=90;
var aimDX=0, aimDY=0, aimStickActive=false, aimLockedOn=false;
var boss={x:0,y:0,hp:20,maxhp:20,st:'roam',tmr:0,dx:0,dy:0,spd:0,wheel:0,ballT:4,ang:0,flash:0,stun:0,stains:[]};
var whispT=8, whisp='', whispShow=0, stepT=0, deadT=0, shake=0, idleT=0, panicT=0, muzzleFlash=0, muzzleCol='warm';
var heartbeat={t:0.15, stage:0, pulse:0, active:false};
function resetHeartbeat(){ heartbeat.t=0.15; heartbeat.stage=0; heartbeat.pulse=0; heartbeat.active=false; }
var NIGHT_LEN=180/1.3; // ускорено на 30% (~138.5 сек вместо 180)
var FIRE={x:0,y:0,r:17};
var deathCause='', deathMsg='', lastDeathMsg='';
var DEATH_MESSAGES={
  trap:[
    'ТЫ ПОПАЛ В ЛОВУШКУ.',
    'КАПКАН ЩЁЛКНУЛ НЕ В ТВОЮ ПОЛЬЗУ.',
    'СМОТРИ ПОД НОГИ — ЛОВУШКА СРАБОТАЛА.',
    'ПОД НОГАМИ ЩЁЛКНУЛ МЕХАНИЗМ.'
  ],
  clown:[
    'ТЕБЯ НАШЛИ.',
    'КРИВОЙ ОТТИСК ПОДОБРАЛСЯ ВПЛОТНУЮ.',
    'ТЕМНОТА НЕ СПРЯТАЛА ТЕБЯ.',
    'ПОСЛЕДНИЙ СКРИП БОТИНОК ЗА СПИНОЙ.'
  ],
  boss_laser:[
    'МЕДВЕДЬ-ПЛОТТЕР РАЗРЕЗАЛ ТЕБЯ ЛАЗЕРОМ.',
    'ЛАЗЕРНАЯ НАРЕЗКА ПРОШЛА ПРЯМО ПО ТЕБЕ.',
    'ИДЕАЛЬНО РОВНЫЙ РАЗРЕЗ ОТ ПЛОТТЕРА.',
    'ЛУЧ ПЛОТТЕРА ПУСТИЛ ТЕБЯ В РАСКРОЙ.'
  ],
  boss_splash:[
    'МЕДВЕДЬ НАКРЫЛ ТЕБЯ СПЛЭШЕМ.',
    'СЛИШКОМ БЛИЗКО — СПЛЭШ НЕ ПРОСТИЛ.',
    'УДАРНАЯ ВОЛНА ПЛОТТЕРА СМЕЛА ТЕБЯ.',
    'МЕДВЕДЬ-ПЛОТТЕР СМЁЛ ТЕБЯ В УПОР.'
  ],
  arena:[
    'Медведь криво нарезал тебя на плоттере.',
    'МЕДВЕДЬ-ПЛОТТЕР РАСКАТАЛ ТЕБЯ ПО ЦЕХУ.',
    'БРАК В ТИРАЖЕ: МЕДВЕДЬ ПЕРЕЕХАЛ ТЕБЯ.',
    'ПЛОТТЕР ЗАЖЕВАЛ ТЕБЯ ВМЕСТО ПЛЁНКИ.'
  ],
  roof:[
    'КАЛАНДРОВЫЙ ТЕРМОПРЕСС РАСПЛАВИЛ ТВОИ НОСКИ',
    'ТЕРМОПРЕСС ЗАПЁК ТЕБЯ ДО ХРУСТЯЩЕЙ КОРОЧКИ.',
    'ПЕРЕГРЕВ КАЛАНДРА: ТЫ ПРИЛИП К ВАЛУ.',
    'ПОСЛЕДНИЙ ТИРАЖ ПРОШЁЛСЯ ПО ТЕБЕ ПРЕССОМ.'
  ]
};
function pickDeathMsg(cause,lvl){
  var key=cause==='trap'?'trap':(cause==='boss_laser'?'boss_laser':(cause==='boss_splash'?'boss_splash':(cause==='clown'||isNightLevel(lvl)?'clown':(lvl==='arena'?'arena':'roof'))));
  var list=DEATH_MESSAGES[key]||DEATH_MESSAGES.clown;
  var msg=list[Math.floor(Math.random()*list.length)];
  if(list.length>1 && msg===lastDeathMsg){
    msg=list[(list.indexOf(msg)+1+Math.floor(Math.random()*(list.length-1)))%list.length];
  }
  lastDeathMsg=msg;
  return msg;
}
var mouse={x:0,y:0,active:false,down:false};
var browserGate=document.getElementById('browserGate');
var rotatePrompt=document.getElementById('rotatePrompt');

function isNightLevel(lvl){
  var l=lvl||level;
  return l==='night' || l==='night2';
}
function isBossLevel(){
  return state==='play' && (level==='arena' || level==='roof');
}
function getShockerSlot(){
  if(inv[activeSlot]==='shocker') return activeSlot;
  for(var i=0;i<inv.length;i++){ if(inv[i]==='shocker') return i; }
  return -1;
}
function hasShocker(){
  return getShockerSlot()!==-1;
}
function maxHearts(){
  return level==='roof' ? 4 : 3;
}
function hasHeal(){
  return inv[1]==='heal' && healCount>0;
}
function rollHealPlan(){
  healPlan={night:0,arena:0,roof:0};
  var locs=['night','arena','roof'];
  for(var i=0;i<2;i++){
    healPlan[locs[Math.floor(Math.random()*locs.length)]]++;
  }
}
function updateCursorStyle(){
  cv.style.cursor=(isBossLevel() && mouse.active && !gamePaused) ? 'none' : 'default';
}
function setMouseFromEvent(e){
  var r=cv.getBoundingClientRect();
  if(r.width<=0 || r.height<=0) return;
  mouse.x=(e.clientX-r.left)*(cv.width/r.width);
  mouse.y=(e.clientY-r.top)*(cv.height/r.height);
}
function isLandscape(){
  if(window.innerWidth>0 && window.innerHeight>0){
    return window.innerWidth >= window.innerHeight;
  }
  return window.matchMedia && window.matchMedia('(orientation: landscape)').matches;
}
var allowPortrait=false;
function isOverlayBlocking(){
  if(gamePaused || (resumeLayer && !resumeLayer.hidden)) return true;
  if(browserGate && browserGate.classList.contains('show')) return true;
  if(rotatePrompt && !isLandscape() && !allowPortrait) return true;
  return false;
}
function spawnTraps(count){
  traps=[];
  var tries=0;
  while(traps.length<count && tries<600){
    tries++;
    var p=randomFloorTile();
    if(Math.hypot(p.x-player.x,p.y-player.y)<36) continue;
    if(isNightLevel() && Math.hypot(p.x-enemy.x,p.y-enemy.y)<24) continue;
    if(isNightLevel() && nearOldPress(p.x,p.y,14)) continue;
    if(!isNightLevel() && Math.hypot(p.x-boss.x,p.y-boss.y)<32) continue;
    if(isNightLevel() && p.x>(MAPW-3)*TILE) continue;
    var clash=false;
    for(var i=0;i<traps.length;i++){ if(Math.hypot(traps[i].x-p.x,traps[i].y-p.y)<28){clash=true;break;} }
    if(clash) continue;
    for(var c=0;c<candles.length;c++){ if(Math.hypot(candles[c].x-p.x,candles[c].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var s=0;s<shells.length;s++){ if(Math.hypot(shells[s].x-p.x,shells[s].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    traps.push({x:p.x,y:p.y,cd:0,phase:Math.random()*6.28});
  }
}
function spawnShocker(){
  shockerPickups=[];
  var tries=0;
  while(shockerPickups.length<1 && tries<400){
    tries++;
    var p=randomFloorTile();
    if(Math.hypot(p.x-player.x,p.y-player.y)<32) continue;
    if(isNightLevel() && p.x>(MAPW-3)*TILE) continue;
    if(isNightLevel() && nearOldPress(p.x,p.y,14)) continue;
    var clash=false;
    for(var i=0;i<traps.length;i++){ if(Math.hypot(traps[i].x-p.x,traps[i].y-p.y)<16){clash=true;break;} }
    if(clash) continue;
    for(var c=0;c<candles.length;c++){ if(Math.hypot(candles[c].x-p.x,candles[c].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var s=0;s<shells.length;s++){ if(Math.hypot(shells[s].x-p.x,shells[s].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    shockerPickups.push({x:p.x,y:p.y,phase:Math.random()*6.28});
  }
  if(!shockerPickups.length){
    var fp=randomFloorTile();
    shockerPickups.push({x:fp.x,y:fp.y,phase:0});
  }
}
function spawnHeals(){
  healPickups=[];
  var planKey=isNightLevel() ? 'night' : level;
  var count=(healPlan && healPlan[planKey]) ? healPlan[planKey] : 0;
  if(count<=0) return;
  var tries=0;
  while(healPickups.length<count && tries<600){
    tries++;
    var p=randomFloorTile();
    if(Math.hypot(p.x-player.x,p.y-player.y)<32) continue;
    if(isNightLevel() && p.x>(MAPW-3)*TILE) continue;
    if(isNightLevel() && nearOldPress(p.x,p.y,14)) continue;
    var clash=false;
    for(var i=0;i<traps.length;i++){ if(Math.hypot(traps[i].x-p.x,traps[i].y-p.y)<16){clash=true;break;} }
    if(clash) continue;
    for(var c=0;c<candles.length;c++){ if(Math.hypot(candles[c].x-p.x,candles[c].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var s=0;s<shells.length;s++){ if(Math.hypot(shells[s].x-p.x,shells[s].y-p.y)<14){clash=true;break;} }
    if(clash) continue;
    for(var k=0;k<shockerPickups.length;k++){ if(Math.hypot(shockerPickups[k].x-p.x,shockerPickups[k].y-p.y)<18){clash=true;break;} }
    if(clash) continue;
    for(var h=0;h<healPickups.length;h++){ if(Math.hypot(healPickups[h].x-p.x,healPickups[h].y-p.y)<24){clash=true;break;} }
    if(clash) continue;
    healPickups.push({x:p.x,y:p.y,phase:Math.random()*6.28});
  }
  while(healPickups.length<count){
    var fp=randomFloorTile();
    healPickups.push({x:fp.x,y:fp.y,phase:Math.random()*6.28});
  }
}

function setMap(rows){
  MAP=rows.map(function(r,i){
    var s=r.padEnd(MAPW,'.').slice(0,MAPW);
    if(i===0||i===rows.length-1)s='#'.repeat(MAPW);
    return '#'+s.slice(1,-1)+'#';
  });
  MAPH=MAP.length;
  cv.width=MAPW*TILE; cv.height=MAPH*TILE;
  ov.width=cv.width; ov.height=cv.height;
  uiDirty=true;
  ctx.imageSmoothingEnabled=false;
  FIRE.x=cv.width-30; FIRE.y=cv.height-28;
  generateMapProps();
  updateFireVisibility();
}
function buildNight(variant){
  resetRun();
  level=(variant==='night2')?'night2':'night';
  setMap(level==='night2'?RAW_NIGHT2:RAW_NIGHT);
  MAP[10]=MAP[10].slice(0,39)+'D'; // дверь в правой стене
  candles=[]; shells=[]; bullets=[]; balls=[]; papers=[]; roofMarks=[]; steamParticles=[]; decals=[]; sparks=[]; healPack=null; roofValid=null;
  initOldPresses();
  doorOpen=false;
  for(var y=0;y<MAPH;y++)for(var x=0;x<MAPW;x++){
    var ch=MAP[y][x];
    if(ch==='S'){player.x=x*TILE+4;player.y=y*TILE+4;player.fx=1;player.fy=0;player.vx=0;player.vy=0;}
    if(ch==='E'){enemy.x=x*TILE+4;enemy.y=y*TILE+4;}
    if(ch==='C')candles.push({x:x*TILE+4,y:y*TILE+4,taken:false,respawn:0});
  }
  // Случайный спавн клоуна в первой локации, не ближе 14 тайлов от игрока
  var clownSpawns=[];
  for(var sy=1;sy<MAPH-1;sy++)for(var sx=1;sx<MAPW-1;sx++){
    if(!clownTileWalkable(sx,sy)) continue;
    var cx=sx*TILE+4, cy=sy*TILE+4;
    if(Math.hypot(cx-player.x,cy-player.y)>=14*TILE) clownSpawns.push({x:cx,y:cy});
  }
  if(clownSpawns.length){
    var pick=clownSpawns[Math.floor(Math.random()*clownSpawns.length)];
    enemy.x=pick.x; enemy.y=pick.y;
  }
  // Одновременно на карте может появиться не более 3 батареек/свечей
  for(var ci=candles.length-1;ci>0;ci--){
    var cj=Math.floor(Math.random()*(ci+1));
    var tmp=candles[ci]; candles[ci]=candles[cj]; candles[cj]=tmp;
  }
  candles.length=Math.min(3,candles.length);
  enemy.stuck=0; enemy.wanderT=0; enemy.orbitSide=1; enemy.dashCd=5; enemy.dashT=0; enemy.windup=0; enemy.maneuverT=0; enemy.stun=0;
  enemy.path=null; enemy.pathIndex=0; enemy.pathTimer=0; enemy.pathTarget='';
  enemy.pVx=0; enemy.pVy=0; enemy.loopT=0; enemy.prevDist=999; enemy.recentCells=[]; enemy.aiMode='hunt'; enemy.stepT=0.25; enemy.stepFoot=0;
  shockBolts=[]; inv=[null,null]; levelStartInv=[null,null]; activeSlot=0;
  battery=100; hearts=3; iframe=0; t=0; doorOpen=false; xp=0; winCode=''; idleT=0; panicT=0; deathCause=''; deathMsg=''; mouse.down=false;
  resetFlashlightFlicker();
  whispT=8; whispShow=0; stepT=0;
  setupPrints(12);
  spawnTraps(6);
  spawnShocker();
  spawnHeals();
  updateFireVisibility();
}
function buildNight2(){
  buildNight('night2');
}
function buildArena(){
  enterCheckpoint('arena');
  level='arena';
  Assets.loadStage('arena');
  setMap(RAW_ARENA);
  player.x=2*TILE+4; player.y=10*TILE+4; player.fx=1; player.fy=0; player.vx=0; player.vy=0;
  candles=[]; shells=[]; bullets=[]; balls=[]; papers=[]; roofMarks=[]; healPack=null; roofValid=null; shockBolts=[]; steamParticles=[]; decals=[]; sparks=[];
  oldPresses=[];
  ammo=3; hearts=3; iframe=0; shootCd=0; shellT=2; fireHeld=false; mobileAimLock=null; mouse.down=false; deathCause=''; deathMsg='';
  boss={x:20*TILE+4,y:10*TILE+4,hp:20,maxhp:20,st:'roam',tmr:2,dx:0,dy:0,spd:0,wheel:0,ballT:4,ang:0,flash:0,stun:0,stains:[],chargeBounces:0,chargeTarget:4,roamStuck:0,roamX:0,roamY:0,roofDir:0,roofRepath:0,splashCheck:5,splashWindup:0,splashActive:0,splashAngle:0,splashHit:false,laserCd:6,laserWindup:0,laserActive:0,laserAngle:0,laserEndX:20*TILE+4,laserEndY:10*TILE+4,dodgeCd:0,dodgeWindup:0,dodgeT:0,dodgeDx:0,dodgeDy:0,dodgeLabelT:0};
  setupPrints(14);
  spawnTraps(5);
  spawnShocker();
  spawnHeals();
  updateFireVisibility();
}
function buildRoof(){
  enterCheckpoint('roof');
  level='roof';
  Assets.loadStage('roof');
  setMap(RAW_ROOF);
  player.x=5*TILE+4; player.y=17*TILE+4; player.fx=1; player.fy=0; player.vx=0; player.vy=0;
  candles=[]; shells=[]; bullets=[]; balls=[]; papers=[]; shockBolts=[]; steamParticles=[]; decals=[]; sparks=[];
  oldPresses=[];
  ammo=12; hearts=4; iframe=0; shootCd=0; shellT=3.6; fireHeld=false; mobileAimLock=null; mouse.down=false; healPack=null; healSpawnT=90; deathCause=''; deathMsg='';
  // Стартовые заметные пачки краски: их можно подобрать прямо во время боя.
  shells=[{x:6*TILE+4,y:2*TILE+4},{x:33*TILE+4,y:2*TILE+4},{x:20*TILE+4,y:18*TILE+4}];
  boss={x:28*TILE+4,y:10*TILE+4,hp:30,maxhp:30,st:'roam',tmr:1.2,dx:0,dy:0,spd:0,wheel:0,ballT:1.8,ang:0,flash:0,stun:0,stains:[],phase:1,heat:0,windup:0,slamT:0,stormT:0,pressT:0,roofDir:0,roofRepath:0,noHitT:0,steam:0,steamOn:false,steamTriggered:false,steamEmitT:0};
  setupPrints(18); roofMarks=[]; roofAttackT=2.5; roofValid=null; roofPaintHintT=3.0;
  spawnTraps(6);
  spawnShocker();
  spawnHeals();
  banner='ПЕЧАТНЫЙ ЦИРК'; bannerT=3;
  updateFireVisibility();
}

var prints=[],printCount=0,printRemaining=0,printTimer=0,combo=0,comboTimer=0;
var checkpoint=null,localBest=null,storageOK=true;
try{localBest=JSON.parse(localStorage.getItem('cmp-best-v23')||'null');}catch(e){storageOK=false;}
function resetRun(){
  checkpoint=null;printCount=0;combo=0;comboTimer=0;
  clearHeldControls();
  hearts=3;iframe=0;bannerT=0;deadT=0;resetHeartbeat();
  healPickups=[];healCount=0;levelStartHealCount=0;rollHealPlan();
}
// Retrying a stage restores its entry score; completed stages remain credited.
function enterCheckpoint(stage){
  if(checkpoint&&checkpoint.level===stage){
    xp=checkpoint.score;printCount=checkpoint.prints;
    inv=levelStartInv.slice();
    healCount=levelStartHealCount;
    if(activeSlot===1&&!hasHeal())activeSlot=0;
  }else{
    checkpoint={level:stage,score:xp,prints:printCount};
    levelStartInv=inv.slice();
    levelStartHealCount=healCount;
  }
  clearHeldControls();
  deadT=0;shake=0;muzzleFlash=0;bannerT=0;resetHeartbeat();
}
function retryStage(){
  if(level==='roof')buildRoof();
  else if(level==='arena')buildArena();
  else if(level==='night2')buildNight2();
  else buildNight();
}

// ---------- Выбор локации следующего забега (экран смерти) ----------
var START_OPTIONS=[
  {id:'night', label:'1 НОЧЬ'},
  {id:'night2',label:'NIGHT 2'},
  {id:'arena', label:'2 ПРИНТЕР'},
  {id:'roof',  label:'3 ФИНАЛЬНЫЙ БОСС'}
];
var startChoice=null; // null = повторить карту, на которой умер
function currentStartChoice(){ return startChoice||level; }
function startOptionRects(){
  var W=cv.width,H=cv.height,bw=96,bh=16,gap=6,x0=Math.round((W-(bw*3+gap*2))/2),y=Math.round(H/2+16);
  return START_OPTIONS.map(function(o,i){return {id:o.id,label:o.label,x:x0+i*(bw+gap),y:y,w:bw,h:bh};});
}
function pickStart(id){
  if(currentStartChoice()===id) return;
  startChoice=id; beep(520,0.04,'square',0.07);
  if(typeof syncGameMenu==='function') syncGameMenu();
}
function handleStartPickKey(e){
  var c=e.code, ids=START_OPTIONS.map(function(o){return o.id;});
  var n={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3}[c];
  if(n!==undefined){ e.preventDefault(); pickStart(ids[n]); return true; }
  if(c==='ArrowLeft'||c==='ArrowRight'||c==='KeyA'||c==='KeyD'){
    e.preventDefault();
    if(!e.repeat){
      var i=ids.indexOf(currentStartChoice()), d=(c==='ArrowLeft'||c==='KeyA')?-1:1;
      pickStart(ids[(i+d+ids.length)%ids.length]);
    }
    return true;
  }
  return false;
}
function handleStartPickTap(e){
  var pt=(e.changedTouches&&e.changedTouches[0])||e;
  if(pt.clientX===undefined) return false;
  var r=cv.getBoundingClientRect();
  if(r.width<=0||r.height<=0) return false;
  var x=(pt.clientX-r.left)*(cv.width/r.width), y=(pt.clientY-r.top)*(cv.height/r.height);
  var rects=startOptionRects();
  for(var i=0;i<rects.length;i++){
    var o=rects[i];
    if(x>=o.x&&x<=o.x+o.w&&y>=o.y&&y<=o.y+o.h){ pickStart(o.id); return true; }
  }
  return false;
}
// Старт забега с выбранной локации. Та же карта, где умер — обычный повтор (очки этапа сохраняются);
// другая карта — новый забег с нуля.
function startRunAt(stage){
  var pick=stage||level; startChoice=null;
  if(pick===level){ retryStage(); return; }
  if(pick==='night'){ buildNight(); return; }
  if(pick==='night2'){ buildNight2(); return; }
  resetRun(); xp=0; t=0; battery=100; inv=[null,null]; levelStartInv=[null,null]; activeSlot=0; winCode=''; deathCause=''; deathMsg='';
  candles=[]; papers=[]; roofMarks=[]; healPack=null; roofValid=null; shockBolts=[]; bullets=[]; balls=[]; shells=[]; steamParticles=[]; decals=[]; sparks=[];
  if(pick==='arena')buildArena(); else buildRoof();
}
function setupPrints(count){prints=[];printRemaining=count;printTimer=0;combo=0;comboTimer=0;}
function updatePrints(dt){
  comboTimer=Math.max(0,comboTimer-dt);if(!comboTimer)combo=0;
  printTimer-=dt;
  if(printRemaining>0&&printTimer<=0&&prints.length<3){
    var p=null;
    for(var k=0;k<80;k++){
      var candidate=randomFloorTile();
      if(Math.hypot(candidate.x-player.x,candidate.y-player.y)>32&&
         prints.every(function(a){return Math.hypot(a.x-candidate.x,a.y-candidate.y)>20;})){p=candidate;break;}
    }
    if(p){p.life=18;prints.push(p);printRemaining--;printTimer=isNightLevel()?10:4;}
    else printTimer=1;
  }
  for(var i=prints.length-1;i>=0;i--){
    var p=prints[i];p.life-=dt;
    if(Math.hypot(p.x-player.x,p.y-player.y)<7&&los(player.x,player.y,p.x,p.y)){
      combo=Math.min(3,combo+1);comboTimer=12;printCount++;xp+=100+25*(combo-1);
      spawnPickupPixels(p.x,p.y,'cyan');
      prints.splice(i,1);beep(880,.08,'sine',.1);continue;
    }
    if(p.life<=0)prints.splice(i,1);
  }
}
function drawPrints(){
  prints.forEach(function(p){
    ctx.globalAlpha=p.life<4?.45+.55*Math.abs(Math.sin(t*9)):1;
    ctx.fillStyle='#80ffe0';ctx.fillRect(p.x-3,p.y-4,6,8);
    ctx.fillStyle='#16322c';ctx.fillRect(p.x-2,p.y-2,4,1);ctx.fillRect(p.x-2,p.y,3,1);
  });ctx.globalAlpha=1;
}
function finishRun(){
  var result={score:xp,prints:printCount};
  if(!localBest||result.score>localBest.score){
    localBest=result;try{localStorage.setItem('cmp-best-v23',JSON.stringify(result));}catch(e){storageOK=false;}
  }
}

// ---------- физика ----------
function tileAt(px,py){
  var c=Math.floor(px/TILE), r=Math.floor(py/TILE);
  if(r<0||r>=MAPH||c<0||c>=MAPW)return '#';
  return MAP[r][c];
}
function wallAt(px,py){
  var ch=tileAt(px,py);
  if(ch==='#')return true;
  if(ch==='D'&&!doorOpen)return true;
  return false;
}
function los(x1,y1,x2,y2){
  var d=Math.hypot(x2-x1,y2-y1), steps=Math.ceil(d/3);
  for(var i=1;i<steps;i++){
    if(wallAt(x1+(x2-x1)*i/steps, y1+(y2-y1)*i/steps))return false;
  }
  return true;
}
function moveR(e,dx,dy,r){
  if(dx!==0){
    var sx=Math.sign(dx);
    if(!wallAt(e.x+dx+sx*r,e.y-r)&&!wallAt(e.x+dx+sx*r,e.y+r))e.x+=dx;
  }
  if(dy!==0){
    var sy=Math.sign(dy);
    if(!wallAt(e.x-r,e.y+dy+sy*r)&&!wallAt(e.x+r,e.y+dy+sy*r))e.y+=dy;
  }
}
function moveBounceR(e,dx,dy,r){
  var hitX=false, hitY=false;
  if(dx!==0){
    var sx=Math.sign(dx);
    if(!wallAt(e.x+dx+sx*r,e.y-r)&&!wallAt(e.x+dx+sx*r,e.y+r))e.x+=dx;
    else hitX=true;
  }
  if(dy!==0){
    var sy=Math.sign(dy);
    if(!wallAt(e.x-r,e.y+dy+sy*r)&&!wallAt(e.x+r,e.y+dy+sy*r))e.y+=dy;
    else hitY=true;
  }
  return {x:hitX,y:hitY};
}
function turnPlayerTowards(targetAngle,rate,dt){
  if(aimStickActive && Math.hypot(aimDX,aimDY)>0.18){
    targetAngle=Math.atan2(aimDY,aimDX);
    rate=PLAYER_AIM_SPEED;
  }
  var cur=Math.atan2(player.fy,player.fx);
  var diff=((targetAngle-cur+Math.PI*3)%(Math.PI*2))-Math.PI;
  var next=cur+diff*(1-Math.exp(-rate*dt));
  player.fx=Math.cos(next);
  player.fy=Math.sin(next);
}

