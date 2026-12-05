"use strict";

// ---------- Local recovery, including mobile tab eviction ----------
var SAVE_KEY='cmp-progress-v28',gamePaused=false,saveClock=0,lastSavedState='',lastSavedLevel='',saveWarnDismissed=false;
var saveFields=["level", "state", "player", "enemy", "candles", "shells", "bullets", "balls", "traps", "shockerPickups", "shockBolts", "healPickups", "healPlan", "healCount", "levelStartHealCount", "inv", "levelStartInv", "activeSlot", "deathCause", "t", "battery", "doorOpen", "ammo", "hearts", "xp", "iframe", "shootCd", "shellT", "healPack", "healSpawnT", "boss", "whispT", "whisp", "whispShow", "stepT", "deadT", "idleT", "panicT", "prints", "printCount", "printRemaining", "printTimer", "combo", "comboTimer", "checkpoint", "papers", "roofMarks", "roofAttackT"];
var resumeLayer=document.getElementById('resumeLayer');
function clearHeldControls(){
  heldCodes={}; syncMoveKeys();
  joyId=null;stickTouchId=null;joyDX=joyDY=0;
  fireId=null;fireTouchId=null;fireHeld=false;mobileAimLock=null;mouse.down=false;
  player.vx=0; player.vy=0;
  if(extHeal) extHeal.classList.remove('pressed');
  resetExtStick(); resetAimStick(); updateCursorStyle();
}
function saveProgress(){
  if(state==='title')return false;
  try{
    var data={};saveFields.forEach(function(key){data[key]=window[key];});data.oldPresses=oldPresses;data.roofPaintHintT=roofPaintHintT;
    localStorage.setItem(SAVE_KEY,JSON.stringify({version:28,data:data}));
    saveWarnDismissed=false;
    document.getElementById('saveWarning').hidden=true;
    saveClock=0;lastSavedState=state;lastSavedLevel=level;return true;
  }catch(e){if(!saveWarnDismissed)document.getElementById('saveWarning').hidden=false;return false;}
}
function pauseGame(){
  clearHeldControls();
  if(state==='play'){
    gamePaused=true;resumeLayer.hidden=false;
    document.getElementById('resumeTitle').textContent='ИГРА НА ПАУЗЕ';
    document.getElementById('resumeText').textContent='Нажми «Продолжить», когда будешь готов.';
  }
  saveProgress();
}
function resumeGame(){
  if(document.hidden)return;
  clearHeldControls();gamePaused=false;resumeLayer.hidden=true;
  last=performance.now();initAudio();saveProgress();
}
var pendingSavedRun=null;
var gameMenuEl=document.getElementById('gameMenu');
var gameMenuMetaEl=document.getElementById('gameMenuMeta');
var menuStagesEl=document.getElementById('menuStages');
var menuStageBtns=Array.prototype.slice.call(document.querySelectorAll('.game-stage-btn'));
var menuContinueBtn=document.getElementById('menuContinueBtn');
var menuRestartBtn=document.getElementById('menuRestartBtn');
var menuNight2Btn=document.getElementById('menuNight2Btn');

function readSavedRun(){
  try{
    var raw=localStorage.getItem(SAVE_KEY);if(!raw)return null;
    var saved=JSON.parse(raw),d=saved.data;
    if(saved.version!==28||!d||!['night','night2','arena','roof'].includes(d.level)||d.state!=='play')return null;
    if(saveFields.some(function(k){return !Object.prototype.hasOwnProperty.call(d,k);}))return null;
    if(!d.player||!d.boss||!d.enemy||!Number.isFinite(d.player.x)||!Number.isFinite(d.player.y)||!Number.isFinite(d.xp)||!Number.isFinite(d.t)||!Number.isFinite(d.hearts)||!Number.isFinite(d.battery)||!Number.isFinite(d.ammo)||!Number.isFinite(d.boss.hp)||!Number.isFinite(d.boss.maxhp)||d.boss.maxhp<=0||!Number.isFinite(d.enemy.x)||!Number.isFinite(d.enemy.y))return null;
    if(['candles','shells','bullets','balls','traps','shockerPickups','shockBolts','healPickups','inv','levelStartInv','prints','papers','roofMarks'].some(function(k){return !Array.isArray(d[k]);}))return null;
    return d;
  }catch(e){return null;}
}
function applySavedRun(d){
  if(!d) return false;
  saveFields.forEach(function(key){window[key]=d[key];});
  if(!Number.isFinite(player.vx))player.vx=0;
  if(!Number.isFinite(player.vy))player.vy=0;
  if(!Number.isFinite(enemy.pVx))enemy.pVx=0;
  if(!Number.isFinite(enemy.pVy))enemy.pVy=0;
  if(!Number.isFinite(enemy.loopT))enemy.loopT=0;
  if(!Number.isFinite(enemy.prevDist))enemy.prevDist=999;
  if(!Array.isArray(enemy.recentCells))enemy.recentCells=[];
  if(!enemy.aiMode)enemy.aiMode='hunt';
  if(!Number.isFinite(enemy.stepT))enemy.stepT=0.25;
  if(!Number.isFinite(enemy.stepFoot))enemy.stepFoot=0;
  resetHeartbeat();
  if(!healPlan||typeof healPlan!=='object')rollHealPlan();
  if(!Array.isArray(boss.stains))boss.stains=[];
  if(level==='arena'){
    if(!Number.isFinite(boss.splashCheck))boss.splashCheck=5;
    if(!Number.isFinite(boss.splashWindup))boss.splashWindup=0;
    if(!Number.isFinite(boss.splashActive))boss.splashActive=0;
    if(!Number.isFinite(boss.splashAngle))boss.splashAngle=0;
    if(typeof boss.splashHit!=='boolean')boss.splashHit=false;
    if(!Number.isFinite(boss.laserCd))boss.laserCd=6;
    if(!Number.isFinite(boss.laserWindup))boss.laserWindup=0;
    if(!Number.isFinite(boss.laserActive))boss.laserActive=0;
    if(!Number.isFinite(boss.laserAngle))boss.laserAngle=0;
    if(!Number.isFinite(boss.laserEndX))boss.laserEndX=boss.x;
    if(!Number.isFinite(boss.laserEndY))boss.laserEndY=boss.y;
    if(!Number.isFinite(boss.dodgeCd))boss.dodgeCd=0;
    if(!Number.isFinite(boss.dodgeWindup))boss.dodgeWindup=0;
    if(!Number.isFinite(boss.dodgeT))boss.dodgeT=0;
    if(!Number.isFinite(boss.dodgeDx))boss.dodgeDx=0;
    if(!Number.isFinite(boss.dodgeDy))boss.dodgeDy=0;
    if(!Number.isFinite(boss.dodgeLabelT))boss.dodgeLabelT=0;
  } else if(level==='roof'){
    if(!Number.isFinite(boss.noHitT))boss.noHitT=0;
    if(!Number.isFinite(boss.steam))boss.steam=0;
    if(typeof boss.steamOn!=='boolean')boss.steamOn=false;
    if(typeof boss.steamTriggered!=='boolean')boss.steamTriggered=!!boss.steamOn;
    if(!Number.isFinite(boss.steamEmitT))boss.steamEmitT=0;
    roofPaintHintT=Number.isFinite(d.roofPaintHintT)?d.roofPaintHintT:0;
    steamParticles=[];
  }
  Assets.loadStage(isNightLevel()?'night':level);
  setMap(level==='night'?RAW_NIGHT:(level==='night2'?RAW_NIGHT2:(level==='arena'?RAW_ARENA:RAW_ROOF)));
  if(isNightLevel()){MAP[10]=MAP[10].slice(0,39)+'D';if(Array.isArray(d.oldPresses)&&d.oldPresses.length)oldPresses=d.oldPresses;else initOldPresses();}else oldPresses=[];
  roofValid=null;decals=[];sparks=[];shake=0;muzzleFlash=0;banner='';bannerT=0;deathMsg='';resetFlashlightFlicker();
  if(isNightLevel()&&battery<=0){darkNotice.active=true;darkNotice.popT=1;darkNotice.alpha=1;}
  state='play';gamePaused=false;resumeLayer.hidden=true;
  clearHeldControls();syncTitleInfo();syncRestartButton();updateFireVisibility();syncGameMenu();
  last=performance.now();lastSavedState=state;lastSavedLevel=level;
  saveProgress();
  return true;
}
function restoreProgress(){
  // При заходе в игру всегда показываем стартовое меню; активный забег (если не умер в прошлом) храним для кнопки «Продолжить».
  pendingSavedRun=readSavedRun();
  state='title';
  gamePaused=false;
  resumeLayer.hidden=true;
  syncTitleInfo();
  syncRestartButton();
  updateFireVisibility();
  syncGameMenu();
  return !!pendingSavedRun;
}
var lastMenuKey='';
function syncGameMenu(){
  if(!gameMenuEl) return;
  var showTitle=(state==='title');
  var showDead=(state==='dead' && deadT>=1.1);
  var canContinue=showDead || (showTitle && !!pendingSavedRun);
  var selectedStage=showDead ? currentStartChoice() : '';
  var metaText='';
  if(showTitle && pendingSavedRun){
    var mapName={night:'КАРТА 1',night2:'NIGHT 2',arena:'КАРТА 2',roof:'КАРТА 3'}[pendingSavedRun.level]||'КАРТА 1';
    metaText=mapName+' • ОЧКИ: '+pendingSavedRun.xp;
  }
  var menuKey=(showTitle?'T':(showDead?'D':'N'))+'|'+(canContinue?'1':'0')+'|'+selectedStage+'|'+metaText;
  if(menuKey===lastMenuKey) return;
  lastMenuKey=menuKey;

  if(!showTitle && !showDead){
    gameMenuEl.classList.remove('visible','mode-title','mode-dead');
    return;
  }
  gameMenuEl.classList.add('visible');
  gameMenuEl.classList.toggle('mode-title', showTitle);
  gameMenuEl.classList.toggle('mode-dead', showDead);

  if(menuStagesEl){
    menuStagesEl.hidden=!showDead;
    if(showDead){
      menuStageBtns.forEach(function(btn){
        btn.classList.toggle('active', btn.getAttribute('data-stage')===selectedStage);
      });
    }
  }

  menuContinueBtn.hidden=!canContinue;
  var restartLabel=canContinue ? 'НАЧАТЬ ЗАНОВО' : 'НАЧАТЬ';
  if(menuRestartBtn.textContent!==restartLabel) menuRestartBtn.textContent=restartLabel;
  menuRestartBtn.classList.toggle('primary', !canContinue);
  if(menuNight2Btn) menuNight2Btn.hidden=!showTitle;

  if(metaText){
    if(gameMenuMetaEl.textContent!==metaText) gameMenuMetaEl.textContent=metaText;
    gameMenuMetaEl.hidden=false;
  } else {
    gameMenuMetaEl.hidden=true;
  }
}
function continueRunFromMenu(){
  if(isOverlayBlocking()) return;
  initAudio();
  if(state==='title' && pendingSavedRun){
    var d=pendingSavedRun;
    pendingSavedRun=null;
    applySavedRun(d);
    return;
  }
  if(state==='dead' && deadT>=1.1){
    startRunAt(currentStartChoice());
    state='play';
    gamePaused=false;
    resumeLayer.hidden=true;
    syncTitleInfo();
    updateFireVisibility();
    syncGameMenu();
    last=performance.now();
    saveProgress();
  }
}
function startNight2FromMenu(){
  if(isOverlayBlocking()) return;
  initAudio();
  pendingSavedRun=null;
  startChoice=null;
  buildNight2();
  state='play';
  gamePaused=false;
  resumeLayer.hidden=true;
  syncTitleInfo();
  updateFireVisibility();
  syncGameMenu();
  last=performance.now();
  saveProgress();
}
function startNewRunFromMenu(){
  if(isOverlayBlocking()) return;
  initAudio();
  pendingSavedRun=null;
  startChoice=null;
  buildNight();
  state='play';
  gamePaused=false;
  resumeLayer.hidden=true;
  syncTitleInfo();
  updateFireVisibility();
  syncGameMenu();
  last=performance.now();
  saveProgress();
}
menuStageBtns.forEach(function(btn){
  var stageId=btn.getAttribute('data-stage');
  bindMenuButton(btn, function(){
    if(isOverlayBlocking()) return;
    initAudio();
    pickStart(stageId);
  });
});
bindMenuButton(menuContinueBtn, continueRunFromMenu);
bindMenuButton(menuRestartBtn, startNewRunFromMenu);
bindMenuButton(menuNight2Btn, startNight2FromMenu);
document.getElementById('resumeButton').addEventListener('click',function(e){e.preventDefault();e.stopPropagation();resumeGame();});
document.addEventListener('visibilitychange',function(){if(document.hidden)pauseGame();else last=performance.now();});
window.addEventListener('pagehide',pauseGame);
window.addEventListener('blur',pauseGame);
window.addEventListener('pageshow',function(){last=performance.now();});

// ---------- цикл ----------
setMap(RAW_NIGHT);
var last=performance.now();
restoreProgress();
Assets.loadStage('core');
Assets.loadStage('night');
setTimeout(function(){ Assets.loadStage('arena'); Assets.loadStage('roof'); }, 2000);
function loop(now){
  var dt=Math.min(0.05,(now-last)/1000); last=now;
  if(state==='play'&&!gamePaused&&!document.hidden){update(dt);updateMobileAimStick(dt);}
  updateMusic(dt);
  if(!document.hidden&&state!=='title'){
    saveClock+=dt;
    if(saveClock>=1||state!==lastSavedState||level!==lastSavedLevel)saveProgress();
  }
  if(state==='dead'&&!gamePaused&&!document.hidden)deadT+=dt;
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// iPhone / iOS viewport, orientation, zoom lock & independent multi-touch controls
(function(){
  var rp=document.getElementById('rotatePrompt');
  var pBtn=document.getElementById('portraitPlayBtn');
  var saveWarn=document.getElementById('saveWarning');
  if(saveWarn){
    saveWarn.addEventListener('click',function(){ saveWarnDismissed=true; saveWarn.hidden=true; });
  }

  function syncViewport(){
    var vv=window.visualViewport;
    var h=(vv && vv.height>0) ? vv.height : window.innerHeight;
    if(h>0) document.documentElement.style.setProperty('--vvh', Math.round(h)+'px');
    uiDirty=true;
    var land=isLandscape();
    if(land){
      document.body.classList.remove('portrait-play');
    } else if(allowPortrait){
      document.body.classList.add('portrait-play');
    }
    if(rp){
      var hide=(land || allowPortrait);
      rp.classList.toggle('hide', hide);
      if(!hide) clearHeldControls();
    }
  }
  syncViewport();
  window.addEventListener('resize',syncViewport);
  window.addEventListener('orientationchange',function(){
    syncViewport();
    setTimeout(syncViewport,160);
    setTimeout(syncViewport,420);
  });
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize',syncViewport);
    window.visualViewport.addEventListener('scroll',syncViewport);
  }
  if(pBtn){
    var enablePortrait=function(e){
      e.preventDefault(); e.stopPropagation();
      initAudio();
      allowPortrait=true;
      syncViewport();
    };
    pBtn.addEventListener('click',enablePortrait);
    pBtn.addEventListener('touchend',enablePortrait,{passive:false});
  }

  // Prevent Safari pinch-zoom and rubber-band scrolling during gameplay
  document.addEventListener('gesturestart',function(e){e.preventDefault();},{passive:false});
  document.addEventListener('gesturechange',function(e){e.preventDefault();},{passive:false});
  document.addEventListener('touchmove',function(e){
    if(e.target && e.target.closest && (e.target.closest('.browser-card') || e.target.closest('.game-menu'))) return;
    e.preventDefault();
  },{passive:false});
})();

// Native TouchEvent multi-touch for iOS Safari (avoids pointercancel drops)
(function(){
  if(!isTouchDevice) return;

  function findTouch(list,id){
    for(var i=0;i<list.length;i++){
      if(list[i].identifier===id) return list[i];
    }
    return null;
  }

  extStickZone.addEventListener('touchstart',function(e){
    if(state==='win' || isOverlayBlocking()) return;
    e.preventDefault(); initAudio();
    mouse.active=false; mouse.down=false; updateCursorStyle();
    if(state!=='play'){ startTap(); return; }
    if(stickTouchId!==null) return;
    var t0=e.changedTouches[0];
    if(!t0) return;
    stickTouchId=t0.identifier;
    joyId='t'+stickTouchId;
    openFloatingStick(t0.clientX,t0.clientY);
  },{passive:false});

  extStickZone.addEventListener('touchmove',function(e){
    if(stickTouchId===null) return;
    var t0=findTouch(e.touches,stickTouchId) || findTouch(e.changedTouches,stickTouchId);
    if(!t0) return;
    e.preventDefault();
    updateStickFromPoint(t0.clientX,t0.clientY);
  },{passive:false});

  function endStickTouch(e){
    if(stickTouchId===null) return;
    if(!findTouch(e.changedTouches,stickTouchId)) return;
    e.preventDefault();
    stickTouchId=null; joyId=null; joyDX=0; joyDY=0; resetExtStick();
  }
  extStickZone.addEventListener('touchend',endStickTouch,{passive:false});
  extStickZone.addEventListener('touchcancel',endStickTouch,{passive:false});

  if(extAimZone){
    extAimZone.addEventListener('touchstart',function(e){
      if(state==='win' || isOverlayBlocking()) return;
      e.preventDefault(); initAudio();
      mouse.active=false; mouse.down=false; updateCursorStyle();
      if(state!=='play'){ startTap(); return; }
      if(aimTouchId!==null) return;
      var t0=e.changedTouches[0];
      if(!t0) return;
      aimTouchId=t0.identifier;
      aimId='t'+aimTouchId;
      openAimStick(t0.clientX,t0.clientY);
    },{passive:false});

    extAimZone.addEventListener('touchmove',function(e){
      if(aimTouchId===null) return;
      var t0=findTouch(e.touches,aimTouchId) || findTouch(e.changedTouches,aimTouchId);
      if(!t0) return;
      e.preventDefault();
      updateAimStickFromPoint(t0.clientX,t0.clientY);
    },{passive:false});

    function endAimTouch(e){
      if(aimTouchId===null) return;
      if(!findTouch(e.changedTouches,aimTouchId)) return;
      e.preventDefault();
      resetAimStick();
    }
    extAimZone.addEventListener('touchend',endAimTouch,{passive:false});
    extAimZone.addEventListener('touchcancel',endAimTouch,{passive:false});
  }

  if(extHeal){
    extHeal.addEventListener('touchstart',function(e){
      if(state!=='play' || isOverlayBlocking()) return;
      e.preventDefault(); initAudio();
      extHeal.classList.add('pressed');
      activeSlot=1; useHeal();
    },{passive:false});
    var endHealTouch=function(){ extHeal.classList.remove('pressed'); };
    extHeal.addEventListener('touchend',endHealTouch,{passive:false});
    extHeal.addEventListener('touchcancel',endHealTouch,{passive:false});
  }

  cv.addEventListener('touchstart',function(e){
    if(state!=='play' || isOverlayBlocking()) return;
    var t0=e.changedTouches[0];
    if(!t0) return;
    setMouseFromEvent(t0);
    if(handleItemSlotTap(mouse.x,mouse.y)){
      e.preventDefault(); initAudio();
    }
  },{passive:false});
})();

// Resume iOS Safari audio (handles both 'suspended' and 'interrupted' states)
function resumeSafariAudio(){
  if(!document.hidden && AC && AC.state!=='running'){
    try{
      var p=AC.resume();
      if(p && p.catch) p.catch(function(){});
    }catch(e){}
  }
}
document.addEventListener('visibilitychange',resumeSafariAudio);
window.addEventListener('pageshow',resumeSafariAudio);
window.addEventListener('focus',resumeSafariAudio);

(function(){
  var ua=navigator.userAgent||'';
  var chromiumChrome=/(Chrome\/|CriOS\/)/i.test(ua) && !/(Edg|EdgiOS|OPR|Opera|SamsungBrowser|Brave|Vivaldi|DuckDuckGo)\//i.test(ua);
  var gate=document.getElementById('browserGate');
  var proceed=document.getElementById('browserContinue');
  if(!gate)return;
  // Browser choice is not blocked: the game also runs inside Telegram.
  if(proceed)proceed.addEventListener('click',function(){gate.classList.remove('show');});
})();
