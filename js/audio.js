"use strict";

// ---------- звук и процедурный музыкальный движок ----------
var AC=null, master=null, musicGain=null, droneGain=null;
var music={step:0,timer:0,mode:'',tension:0,pitchMul:1};

var audioUnlocked=false;
function initAudio(){
  try{
    if(!AC){
      var Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx) return;
      AC=new Ctx();
      master=AC.createGain(); master.gain.value=0.35; master.connect(AC.destination);
      musicGain=AC.createGain(); musicGain.gain.value=0.0001; musicGain.connect(master);
      var o=AC.createOscillator(),g=AC.createGain(),lfo=AC.createOscillator(),lg=AC.createGain();
      o.type='sawtooth'; o.frequency.value=48;
      lfo.frequency.value=0.13; lg.gain.value=0.02; g.gain.value=0.025;
      droneGain=g;
      lfo.connect(lg); lg.connect(g.gain); o.connect(g); g.connect(master); o.start(); lfo.start();
    }
    if(AC.state!=='running' && typeof AC.resume==='function'){
      var p=AC.resume();
      if(p && p.catch) p.catch(function(){});
    }
    if(!audioUnlocked){
      var sb=AC.createBuffer(1,1,22050), ss=AC.createBufferSource();
      ss.buffer=sb; ss.connect(AC.destination); ss.start(0);
      audioUnlocked=true;
    }
    Assets.decodeAllAudio();
  }catch(e){}
}
function unlockAudioOnce(){ initAudio(); }
['touchstart','touchend','pointerdown','click','keydown'].forEach(function(ev){
  window.addEventListener(ev,unlockAudioOnce,{passive:true});
});
function midiHz(m){ return 440*Math.pow(2,(m-69)/12); }
function mTone(freq,dur,type,vol,detune,filterHz){
  if(!AC||!musicGain||!freq||freq<20)return;
  try{
    var t0=AC.currentTime, o=AC.createOscillator(), g=AC.createGain();
    o.type=type||'square';
    o.frequency.setValueAtTime(freq,t0);
    if(detune) o.detune.setValueAtTime(detune,t0);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.linearRampToValueAtTime(vol||0.12,t0+0.008);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    if(filterHz){
      var f=AC.createBiquadFilter();
      f.type='lowpass'; f.frequency.setValueAtTime(filterHz,t0);
      o.connect(f); f.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(musicGain);
    o.start(t0); o.stop(t0+dur+0.02);
  }catch(e){}
}
function mPerc(dur,vol,hpHz){
  if(!AC||!musicGain)return;
  try{
    var n=Math.max(1,Math.floor(AC.sampleRate*dur));
    var buf=AC.createBuffer(1,n,AC.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,1.8);
    var src=AC.createBufferSource(); src.buffer=buf;
    var g=AC.createGain(); g.gain.value=vol||0.08;
    if(hpHz){
      var f=AC.createBiquadFilter(); f.type='highpass'; f.frequency.value=hpHz;
      src.connect(f); f.connect(g);
    } else {
      src.connect(g);
    }
    g.connect(musicGain); src.start();
  }catch(e){}
}

// Ноты паттернов (MIDI): 24 шага = 8 тактов вальса 3/4 (0 = пауза)
// Ночной цех: мрачный цирковой вальс в до-миноре (гармонический) с хроматикой и паузами
var WALTZ_BASS_DARK=[
  36,43,43,  36,43,43,  32,39,39,  31,38,38,
  36,43,43,  41,48,48,  38,44,44,  31,38,43
];
var WALTZ_CHORD_DARK=[
  0,51,51,   0,51,51,   0,48,48,   0,47,47,
  0,51,51,   0,53,53,   0,50,50,   0,47,47
];
var WALTZ_LEAD_DARK=[
  67,0,66,   67,63,60,  63,0,62,   59,0,62,
  60,63,67,  68,0,65,   62,63,62,  59,0,0
];
// 6 AM: чистый, светлый классический цирковой вальс (до-мажор)
var WALTZ_BASS_CALM=[
  48,55,55,  48,55,55,  53,57,57,  55,59,59,
  48,55,55,  53,57,57,  55,59,55,  48,55,52
];
var WALTZ_LEAD_CALM=[
  67,0,64,   67,72,67,  69,0,65,   62,0,67,
  64,67,72,  69,65,62,  67,64,62,  60,0,0
];
var ARENA_BASS=[38,38,50,38, 41,38,45,38, 46,46,58,46, 45,43,41,40];
var ARENA_LEAD=[62,0,65,62, 69,0,68,65, 62,65,67,65, 64,0,61,0];
var ROOF_BASS=[40,40,52,40, 41,40,47,40, 48,48,60,48, 47,45,43,41];
var ROOF_LEAD=[64,67,71,64, 72,71,67,64, 65,64,62,64, 67,65,64,63];

function updateMusic(dt){
  if(!AC||!musicGain) return;
  var playing=(state==='play' && !gamePaused && !document.hidden);
  var now=AC.currentTime;
  if(!playing){
    musicGain.gain.setTargetAtTime(0.0001,now,0.06);
    if(droneGain) droneGain.gain.setTargetAtTime(0.0001,now,0.06);
    if(BgmPlayer.src) BgmPlayer.pause();
    return;
  }
  musicGain.gain.setTargetAtTime(0.782,now,0.06); // громкость повышена на 15% (0.68 -> 0.782)
  if(droneGain) droneGain.gain.setTargetAtTime(0.025,now,0.08);
  var mode=isNightLevel() ? (doorOpen ? 'waltz_calm' : 'waltz_dark') : level;
  if(music.mode!==mode){
    music.mode=mode; music.step=0; music.timer=0;
  }

  if(isNightLevel()){
    var targetT=0;
    if(!doorOpen){
      var d=Math.hypot(enemy.x-player.x,enemy.y-player.y);
      var rawT=Math.max(0,Math.min(1,1-d/155));
      targetT=Math.pow(rawT,0.72);
    }
    var rate=doorOpen ? 3.0 : 5.5;
    music.tension+=(targetT-music.tension)*Math.min(1,dt*rate);
    var targetPitch=doorOpen ? 1.0 : Math.pow(2,(-0.4-4.6*music.tension)/12);
    music.pitchMul+=(targetPitch-music.pitchMul)*Math.min(1,dt*rate);
  }

  // Если загружен MP3-трек для текущего режима — играем его вместо процедурного чиптюна
  if(BgmPlayer.play(mode,music.pitchMul)) return;

  if(isNightLevel()){
    var stepDur=doorOpen ? 0.46 : (0.48-0.35*music.tension);
    music.timer-=dt;
    if(music.timer<=0){
      music.timer=stepDur;
      var s=music.step%24;
      var beat=s%3;
      if(doorOpen){
        // 6 AM: чистый, спокойный цирковой вальс
        var cb=WALTZ_BASS_CALM[s], cl=WALTZ_LEAD_CALM[s];
        mTone(midiHz(cb)*music.pitchMul, stepDur*(beat===0?0.9:0.55), 'triangle', beat===0?0.36:0.22, 0, 1600);
        if(cl) mTone(midiHz(cl)*music.pitchMul, stepDur*0.9, 'square', 0.18, 0, 2200);
        music.step=(music.step+1)%24;
      } else {
        var db=WALTZ_BASS_DARK[s], dc=WALTZ_CHORD_DARK[s], dl=WALTZ_LEAD_DARK[s];
        var wobble=Math.sin(t*3.6+s*1.3)*(20+55*music.tension);

        // «Ум-па-па» вальсовый бас + глухой аккорд на 2-й и 3-й доле
        mTone(midiHz(db+12)*music.pitchMul, stepDur*(beat===0?0.95:0.5), 'triangle', beat===0?0.42:0.22, wobble*0.45, 980-240*music.tension);
        if(dc){
          mTone(midiHz(dc)*music.pitchMul, stepDur*0.48, 'triangle', 0.14, wobble*0.6, 820-180*music.tension);
        }
        // Мелодия «сломанной музыкальной шкатулки / шарманки» с паузами
        if(dl){
          mTone(midiHz(dl)*music.pitchMul, stepDur*0.92, 'sawtooth', 0.18+0.08*music.tension, wobble, 1300-340*music.tension);
          mTone(midiHz(dl+12)*music.pitchMul, stepDur*0.42, 'sine', 0.08+0.04*music.tension, wobble*1.3, 2100);
          if(music.tension>0.42 && beat===0){
            mTone(midiHz(dl+6)*music.pitchMul, stepDur*0.55, 'square', 0.08*music.tension, wobble*1.2, 1100);
          }
        }
        // Напряжённый пульсирующий саб-бас
        if(beat===0 || music.tension>0.65){
          mTone(midiHz(db)*music.pitchMul, stepDur*0.75, 'sine', 0.28+0.18*music.tension, 0);
        }
        music.step=(music.step+1)%24;
      }
    }
  } else {
    // Боссы (arena / roof): быстрый, агрессивный 8-битный экшен-бас + напряжённая мелодия
    var isRoof=(level==='roof');
    var stepDur=isRoof ? (boss.phase>=3 ? 0.090 : 0.100) : 0.115;
    music.timer-=dt;
    if(music.timer<=0){
      music.timer=stepDur;
      var s16=music.step%16;
      var bArr=isRoof ? ROOF_BASS : ARENA_BASS;
      var lArr=isRoof ? ROOF_LEAD : ARENA_LEAD;
      var bn=bArr[s16], ln=lArr[s16];
      if(bn){
        mTone(midiHz(bn+12), stepDur*0.85, 'sawtooth', 0.24, 0, 1200);
        if(s16%4===0) mTone(midiHz(bn), stepDur*0.8, 'triangle', 0.34);
      }
      if(ln){
        mTone(midiHz(ln), stepDur*0.9, 'square', 0.20, (s16%2?4:-4), 2600);
      }
      if(s16%4===0) mPerc(0.05, 0.20, 140);
      else if(s16%4===2) mPerc(0.06, 0.18, 1400);
      else if(s16%2===1) mPerc(0.025, 0.09, 4500);
      music.step=(music.step+1)%16;
    }
  }
}
function beep(f,d,type,v,slide){
  if(!AC||!master||document.hidden||gamePaused)return;
  try{
    var o=AC.createOscillator(),g=AC.createGain(),t0=AC.currentTime;
    o.type=type||'square'; o.frequency.setValueAtTime(f,t0);
    if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,slide),t0+d);
    g.gain.setValueAtTime(v||0.12,t0);
    g.gain.exponentialRampToValueAtTime(0.001,t0+d);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0+d);
  }catch(e){}
}
function noiseBurst(dur,vol){
  if(!AC||!master||document.hidden||gamePaused)return;
  try{
    var n=Math.max(1,Math.floor(AC.sampleRate*dur)),buf=AC.createBuffer(1,n,AC.sampleRate),d=buf.getChannelData(0);
    for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    var src=AC.createBufferSource(); src.buffer=buf;
    var g=AC.createGain(); g.gain.value=vol||0.5;
    src.connect(g); g.connect(master); src.start();
  }catch(e){}
}
function steamHiss(dur,vol){
  if(!AC)return;
  try{
    var n=Math.max(1,Math.floor(AC.sampleRate*(dur||1.0)));
    var buf=AC.createBuffer(1,n,AC.sampleRate), d=buf.getChannelData(0);
    for(var i=0;i<n;i++){
      var env=Math.min(1,i/(n*0.08))*Math.pow(1-i/n,0.7);
      d[i]=(Math.random()*2-1)*env;
    }
    var src=AC.createBufferSource(); src.buffer=buf;
    var bp=AC.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=2200; bp.Q.value=0.7;
    var g=AC.createGain(); g.gain.value=vol||0.42;
    src.connect(bp); bp.connect(g); g.connect(master); src.start();
  }catch(e){}
}
function jingle(){
  beep(523,0.14,'square',0.15); setTimeout(function(){beep(659,0.14,'square',0.15);},150);
  setTimeout(function(){beep(784,0.3,'square',0.15);},300);
}
// Тихий направленный скрип/стук ботинок клоуна с панорамированием StereoPannerNode
function clownFootstep(dist,dx,isDash,occluded){
  if(!AC||!master)return;
  var maxDist=235;
  if(dist>=maxDist)return;
  try{
    var t0=AC.currentTime;
    var closeness=Math.max(0,1-dist/maxDist);
    var vol=Math.pow(closeness,1.35)*(isDash?0.34:0.22)*(occluded?0.72:1);
    if(vol<0.008)return;

    var panVal=Math.max(-1,Math.min(1,dx/105));
    if(playSfx('clown_step',{vol:Math.min(1,vol*2.2),pan:panVal,rate:isDash?1.18:1})) return;
    var out=master;
    if(typeof AC.createStereoPanner==='function'){
      var panner=AC.createStereoPanner();
      panner.pan.setValueAtTime(panVal,t0);
      panner.connect(master);
      out=panner;
    }

    var foot=(enemy.stepFoot=(enemy.stepFoot||0)^1);

    // 1) Глухой стук подошвы
    var thudOsc=AC.createOscillator(), thudGain=AC.createGain(), thudLp=AC.createBiquadFilter();
    thudOsc.type='triangle';
    var baseF=foot?112:98;
    thudOsc.frequency.setValueAtTime(baseF*(isDash?1.15:1),t0);
    thudOsc.frequency.exponentialRampToValueAtTime(46,t0+0.075);
    thudLp.type='lowpass';
    thudLp.frequency.setValueAtTime(occluded?240:420,t0);
    thudGain.gain.setValueAtTime(0.0001,t0);
    thudGain.gain.linearRampToValueAtTime(vol*0.85,t0+0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.0001,t0+0.085);
    thudOsc.connect(thudLp); thudLp.connect(thudGain); thudGain.connect(out);
    thudOsc.start(t0); thudOsc.stop(t0+0.095);

    // 2) Тихий резиновый скрип ботинка клоуна
    var sqOsc=AC.createOscillator(), sqGain=AC.createGain(), sqBp=AC.createBiquadFilter();
    sqOsc.type='sine';
    var sqStart=(foot?470:540)+(Math.random()-0.5)*70;
    var sqEnd=sqStart*(foot?1.28:0.78);
    sqOsc.frequency.setValueAtTime(sqStart,t0+0.01);
    sqOsc.frequency.exponentialRampToValueAtTime(sqEnd,t0+0.085);
    sqBp.type='bandpass';
    sqBp.frequency.setValueAtTime(occluded?680:1050,t0+0.01);
    sqBp.Q.value=3.2;
    sqGain.gain.setValueAtTime(0.0001,t0+0.01);
    sqGain.gain.linearRampToValueAtTime(vol*(isDash?0.52:0.42),t0+0.028);
    sqGain.gain.exponentialRampToValueAtTime(0.0001,t0+0.095);
    sqOsc.connect(sqBp); sqBp.connect(sqGain); sqGain.connect(out);
    sqOsc.start(t0+0.01); sqOsc.stop(t0+0.105);
  }catch(e){}
}
// Глухой удар сердцебиения (sine 55 Гц -> 42 Гц)
function playHeartbeatThump(vol,dur){
  if(!AC||!master)return;
  try{
    var t0=AC.currentTime;
    var o=AC.createOscillator(), g=AC.createGain(), lp=AC.createBiquadFilter();
    o.type='sine';
    o.frequency.setValueAtTime(55,t0);
    o.frequency.exponentialRampToValueAtTime(42,t0+dur);
    lp.type='lowpass';
    lp.frequency.setValueAtTime(140,t0);
    g.gain.setValueAtTime(0.0001,t0);
    g.gain.linearRampToValueAtTime(vol,t0+0.014);
    g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t0); o.stop(t0+dur+0.02);
  }catch(e){}
}
function isCriticalState(){
  return state==='play' && (hearts===1 || (isNightLevel() && battery<15));
}
function updateHeartbeat(dt){
  var crit=isCriticalState();
  heartbeat.active=crit;
  if(!crit){
    heartbeat.pulse=Math.max(0,heartbeat.pulse-dt*4.2);
    heartbeat.stage=0;
    heartbeat.t=0.15;
    return;
  }
  heartbeat.pulse=Math.max(0,heartbeat.pulse-dt*3.3);
  heartbeat.t-=dt;
  if(heartbeat.t<=0){
    var severe=(hearts===1 && isNightLevel() && battery<15);
    if(heartbeat.stage===0){
      playHeartbeatThump(0.32,0.16);
      heartbeat.pulse=1.0;
      heartbeat.stage=1;
      heartbeat.t=severe?0.19:0.22;
    } else {
      playHeartbeatThump(0.22,0.14);
      heartbeat.pulse=0.76;
      heartbeat.stage=0;
      heartbeat.t=severe?0.56:0.74;
    }
  }
}

