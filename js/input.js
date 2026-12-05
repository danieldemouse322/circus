"use strict";

// ---------- ввод ----------
var keys={w:false,a:false,s:false,d:false,space:false};
var heldCodes={};
function syncMoveKeys(){
  keys.w=!!(heldCodes.KeyW||heldCodes.ArrowUp);
  keys.a=!!(heldCodes.KeyA||heldCodes.ArrowLeft);
  keys.s=!!(heldCodes.KeyS||heldCodes.ArrowDown);
  keys.d=!!(heldCodes.KeyD||heldCodes.ArrowRight);
  keys.space=!!heldCodes.Space;
}
function setMoveKey(code,down){
  if(code==='KeyW'||code==='ArrowUp'||code==='KeyA'||code==='ArrowLeft'||code==='KeyS'||code==='ArrowDown'||code==='KeyD'||code==='ArrowRight'||code==='Space'){
    heldCodes[code]=!!down;
    syncMoveKeys();
  }
}
addEventListener('keydown',function(e){
  if(gamePaused){
    if(e.code==='Enter'||e.code==='Space'){e.preventDefault();if(!e.repeat)resumeGame();}
    return;
  }
  if(isOverlayBlocking()) return;
  if(state==='dead' && deadT>=1.1){
    if(handleStartPickKey(e)) return;
    if((e.code==='Enter'||e.code==='Space') && !e.repeat){
      e.preventDefault();
      continueRunFromMenu();
      return;
    }
  }
  if(e.code==='ArrowUp'||e.code==='ArrowDown'||e.code==='ArrowLeft'||e.code==='ArrowRight'||e.code==='Space')e.preventDefault();
  if(e.code==='Space' && state==='play'){
    if(activeSlot===1 && hasHeal()){
      if(!e.repeat) useHeal();
      return;
    }
    if(hasShocker()){
      if(!e.repeat) useShocker();
      return;
    }
  }
  setMoveKey(e.code,true);
  if(e.code==='Digit1') activeSlot=0;
  else if(e.code==='Digit2'){
    activeSlot=1;
    if(state==='play' && hasHeal() && !e.repeat){ useHeal(); return; }
  } else if((e.code==='KeyH'||e.code==='KeyE') && state==='play' && !e.repeat){
    if(hasHeal()){ activeSlot=1; useHeal(); return; }
  }
});
addEventListener('keyup',function(e){setMoveKey(e.code,false);});

// сенсор: левый джойстик (ходьба) + правый джойстик (прицел и авто-огонь)
var joyId=null,joyOX=0,joyOY=0,joyDX=0,joyDY=0,stickTouchId=null,fireTouchId=null;
var aimId=null,aimOX=0,aimOY=0,aimTouchId=null;
var extStickZone=document.getElementById('touchStickZone');
var extStick=document.getElementById('touchStick');
var extKnob=document.getElementById('touchKnob');
var extAimZone=document.getElementById('touchAimZone');
var extAimStick=document.getElementById('touchAimStick');
var extAimKnob=document.getElementById('touchAimKnob');
var extFire=null;
var extHeal=document.getElementById('touchHeal');
function bindMenuButton(btn, fn){
  if(!btn) return;
  var lastRun=0;
  function run(e){
    var now=performance.now();
    if(now-lastRun<350) return;
    lastRun=now;
    e.preventDefault();
    e.stopPropagation();
    fn();
  }
  btn.addEventListener('click', run);
  btn.addEventListener('touchend', run, {passive:false});
}
var restartGameBtn=document.getElementById('restartGame');
bindMenuButton(restartGameBtn,function(){
  startNewRunFromMenu();
  restartGameBtn.classList.remove('visible');
});
function syncRestartButton(){ if(restartGameBtn) restartGameBtn.classList.toggle('visible',state==='win'); }
function updateFireVisibility(){
  if(extStickZone){
    extStickZone.style.display=(state==='play') ? 'block' : 'none';
    if(state!=='play') resetExtStick();
  }
  if(extAimZone){
    extAimZone.style.display=(state==='play') ? 'block' : 'none';
    if(state!=='play') resetAimStick();
  }
  if(extAimStick){
    extAimStick.style.display=(state==='play') ? 'block' : 'none';
    extAimStick.classList.toggle('shocker', hasShocker());
  }
  if(extHeal){
    extHeal.style.display=(state==='play' && hasHeal()) ? 'flex' : 'none';
  }
  updateCursorStyle();
}

function openFloatingStick(clientX,clientY){
  joyOX=clientX; joyOY=clientY;
  joyDX=0; joyDY=0;
  if(extStick){
    extStick.style.left=joyOX+'px';
    extStick.style.top=joyOY+'px';
    extStick.classList.add('active');
  }
  if(extKnob){extKnob.style.left='50%';extKnob.style.top='50%';}
}
function resetExtStick(){
  stickTouchId=null;
  if(extStick){extStick.classList.remove('active');}
  if(extKnob){extKnob.style.left='50%';extKnob.style.top='50%';}
}
function openAimStick(clientX,clientY){
  aimOX=clientX; aimOY=clientY;
  aimDX=0; aimDY=0;
  aimStickActive=true;
  if(extAimStick){
    extAimStick.style.left=aimOX+'px';
    extAimStick.style.top=aimOY+'px';
    extAimStick.classList.add('active');
  }
  if(extAimKnob){extAimKnob.style.left='50%';extAimKnob.style.top='50%';}
}
function updateAimStickFromPoint(clientX,clientY){
  var ax=clientX-aimOX, ay=clientY-aimOY;
  var w=(extAimStick && extAimStick.offsetWidth) ? extAimStick.offsetWidth : 82;
  var l=Math.hypot(ax,ay), max=w*0.34, m=Math.min(l,max)/max;
  if(l>1){aimDX=ax/l*m; aimDY=ay/l*m;} else {aimDX=0; aimDY=0;}
  if(extAimKnob){
    extAimKnob.style.left=(50+aimDX*34)+'%';
    extAimKnob.style.top=(50+aimDY*34)+'%';
  }
}
function resetAimStick(){
  aimTouchId=null; aimId=null;
  aimDX=0; aimDY=0;
  aimStickActive=false; aimLockedOn=false;
  mobileAimLock=null;
  if(extAimStick){
    extAimStick.classList.remove('active','locked');
    extAimStick.style.left='';
    extAimStick.style.top='';
  }
  if(extAimKnob){extAimKnob.style.left='50%';extAimKnob.style.top='50%';}
}
function startTap(){
  // Старт и перезапуск выполняются через кнопки меню.
}
function onScreenTap(e){
  if(state==='play' || state==='win') return;
  if(isOverlayBlocking()) return;
}
var lastTouchEndTs=0;
document.addEventListener('click',function(e){
  if(performance.now()-lastTouchEndTs<450) return;
  onScreenTap(e);
});
document.addEventListener('touchend',function(e){
  lastTouchEndTs=performance.now();
  initAudio();
  onScreenTap(e);
},{passive:true});
cv.addEventListener('contextmenu',function(e){e.preventDefault();});

// Прицеливание и стрельба мышью (только на боссах)
if('PointerEvent' in window){
  cv.addEventListener('pointermove',function(e){
    if(e.pointerType!=='mouse') return;
    setMouseFromEvent(e); mouse.active=true; updateCursorStyle();
  });
  cv.addEventListener('pointerdown',function(e){
    if(e.pointerType==='touch' && isTouchDevice) return;
    if(isOverlayBlocking()) return;
    setMouseFromEvent(e);
    if(state==='play' && handleItemSlotTap(mouse.x,mouse.y)){
      e.preventDefault(); initAudio(); return;
    }
    if(e.pointerType!=='mouse' || e.button!==0) return;
    mouse.active=true;
    if(!isBossLevel()) return;
    e.preventDefault(); initAudio(); mouse.down=true; updateCursorStyle(); tryShoot();
  });
  window.addEventListener('pointerup',function(e){
    if(e.pointerType==='mouse' && e.button===0) mouse.down=false;
  });
  cv.addEventListener('pointerleave',function(e){
    if(e.pointerType==='mouse') mouse.down=false;
  });
} else {
  cv.addEventListener('mousemove',function(e){
    setMouseFromEvent(e); mouse.active=true; updateCursorStyle();
  });
  cv.addEventListener('mousedown',function(e){
    if(e.button!==0 || isOverlayBlocking()) return;
    setMouseFromEvent(e); mouse.active=true;
    if(state==='play' && handleItemSlotTap(mouse.x,mouse.y)){
      e.preventDefault(); initAudio(); return;
    }
    if(!isBossLevel()) return;
    e.preventDefault(); initAudio(); mouse.down=true; updateCursorStyle(); tryShoot();
  });
  window.addEventListener('mouseup',function(e){ if(e.button===0) mouse.down=false; });
  cv.addEventListener('mouseleave',function(){ mouse.down=false; });
}

function updateStickFromPoint(clientX,clientY){
  var ax=clientX-joyOX, ay=clientY-joyOY;
  var w=(extStick && extStick.offsetWidth) ? extStick.offsetWidth : 82;
  var l=Math.hypot(ax,ay), max=w*0.34, m=Math.min(l,max)/max;
  if(l>1){joyDX=ax/l*m;joyDY=ay/l*m;}else{joyDX=joyDY=0;}
  if(extKnob){
    extKnob.style.left=(50+joyDX*34)+'%';
    extKnob.style.top=(50+joyDY*34)+'%';
  }
}
function extStickStart(e){
  if(e && e.pointerType==='touch' && isTouchDevice) return;
  if(state==='win' || isOverlayBlocking()) return;
  e.preventDefault(); initAudio();
  if(e.pointerType && e.pointerType!=='mouse'){mouse.active=false;mouse.down=false;updateCursorStyle();}
  if(state!=='play'){startTap();return;}
  if(joyId!==null) return;
  joyId=(e.pointerId!==undefined)?e.pointerId:'ext';
  if(e.pointerId!==undefined){try{extStickZone.setPointerCapture(e.pointerId);}catch(err){}}
  openFloatingStick(e.clientX,e.clientY);
}
function extStickMove(e){
  if(joyId===null) return;
  if(e.pointerId!==undefined && e.pointerId!==joyId) return;
  e.preventDefault();
  updateStickFromPoint(e.clientX,e.clientY);
}
function extStickEnd(e){
  if(e && e.pointerId!==undefined && e.pointerId!==joyId) return;
  joyId=null;joyDX=joyDY=0;resetExtStick();
}
extStickZone.addEventListener('pointerdown',extStickStart);
extStickZone.addEventListener('pointermove',extStickMove);
extStickZone.addEventListener('pointerup',extStickEnd);
extStickZone.addEventListener('pointercancel',extStickEnd);
extStickZone.addEventListener('lostpointercapture',extStickEnd);

function extAimStart(e){
  if(e && e.pointerType==='touch' && isTouchDevice) return;
  if(state==='win' || isOverlayBlocking()) return;
  e.preventDefault(); initAudio();
  if(e.pointerType && e.pointerType!=='mouse'){mouse.active=false;mouse.down=false;updateCursorStyle();}
  if(state!=='play'){startTap();return;}
  if(aimId!==null) return;
  aimId=(e.pointerId!==undefined)?e.pointerId:'aim';
  if(e.pointerId!==undefined){try{extAimZone.setPointerCapture(e.pointerId);}catch(err){}}
  openAimStick(e.clientX,e.clientY);
}
function extAimMove(e){
  if(aimId===null) return;
  if(e.pointerId!==undefined && e.pointerId!==aimId) return;
  e.preventDefault();
  updateAimStickFromPoint(e.clientX,e.clientY);
}
function extAimEnd(e){
  if(e && e.pointerId!==undefined && e.pointerId!==aimId) return;
  resetAimStick();
}
if(extAimZone){
  extAimZone.addEventListener('pointerdown',extAimStart);
  extAimZone.addEventListener('pointermove',extAimMove);
  extAimZone.addEventListener('pointerup',extAimEnd);
  extAimZone.addEventListener('pointercancel',extAimEnd);
  extAimZone.addEventListener('lostpointercapture',extAimEnd);
  extAimZone.addEventListener('contextmenu',function(e){e.preventDefault();});
}
extStickZone.addEventListener('contextmenu',function(e){e.preventDefault();});
if(extHeal){
  extHeal.addEventListener('pointerdown',function(e){
    if(e && e.pointerType==='touch' && isTouchDevice) return;
    if(state!=='play' || isOverlayBlocking()) return;
    e.preventDefault(); initAudio();
    extHeal.classList.add('pressed');
    activeSlot=1; useHeal();
  });
  var extHealEnd=function(){ extHeal.classList.remove('pressed'); };
  extHeal.addEventListener('pointerup',extHealEnd);
  extHeal.addEventListener('pointercancel',extHealEnd);
  extHeal.addEventListener('lostpointercapture',extHealEnd);
  extHeal.addEventListener('contextmenu',function(e){e.preventDefault();});
}
// Полноэкранный режим отключён: оставляем только заставку «РАЗВЕРНИ ЭКРАН».

