"use strict";

var TILE=8, MAPW=40;
// ---------- Архитектура внешних ресурсов (.png / .mp3) для GitHub Pages ----------
var ASSET_VER='29';
var ASSET_MANIFEST={
  img:{
    player:     {src:'./assets/img/player.png',     fw:16, fh:16, stage:'core'},
    clown:      {src:'./assets/img/clown.png',      fw:16, fh:16, stage:'night'},
    bear_boss:  {src:'./assets/img/bear_boss.png',  fw:32, fh:32, stage:'arena'},
    press_boss: {src:'./assets/img/press_boss.png', fw:40, fh:40, stage:'roof'},
    props:      {src:'./assets/img/props.png',      fw:16, fh:16, stage:'core'},
    tiles:      {src:'./assets/img/tiles.png',      fw:8,  fh:8,  stage:'core'}
  },
  sfx:{
    shot:        {src:'./assets/audio/sfx/shot.mp3',        vol:0.75, stage:'arena'},
    zap:         {src:'./assets/audio/sfx/zap.mp3',         vol:0.85, stage:'core'},
    hurt:        {src:'./assets/audio/sfx/hurt.mp3',        vol:0.80, stage:'core'},
    death:       {src:'./assets/audio/sfx/death.mp3',       vol:0.90, stage:'core'},
    press_grind: {src:'./assets/audio/sfx/press_grind.mp3', vol:0.90, stage:'night'},
    clown_step:  {src:'./assets/audio/sfx/clown_step.mp3',  vol:0.70, stage:'night'}
  },
  bgm:{
    waltz_dark: {src:'./assets/audio/bgm/night_dark.mp3', vol:0.65, loop:true, stage:'night'},
    waltz_calm: {src:'./assets/audio/bgm/night_calm.mp3', vol:0.55, loop:true, stage:'night'},
    arena:      {src:'./assets/audio/bgm/arena.mp3',      vol:0.70, loop:true, stage:'arena'},
    roof:       {src:'./assets/audio/bgm/roof.mp3',       vol:0.75, loop:true, stage:'roof'}
  }
};

var Assets={
  img:{}, sfxRaw:{}, sfx:{}, bgmRaw:{}, bgm:{},
  _started:{}, _decoding:{}, _stages:{},
  url:function(src){ return src+(src.indexOf('?')===-1?'?v=':'&v=')+ASSET_VER; },
  canFetchAudio:function(){
    try{ return window.location.protocol!=='file:'; }catch(e){ return false; }
  },
  loadImage:function(key,meta){
    var id='img:'+key;
    if(this._started[id]) return this._started[id];
    var self=this;
    this._started[id]=new Promise(function(resolve){
      var im=new Image();
      im.onload=function(){
        var done=function(){ self.img[key]=im; resolve(true); };
        if(typeof im.decode==='function') im.decode().then(done,done);
        else done();
      };
      im.onerror=function(){ self.img[key]=null; resolve(false); };
      im.src=self.url(meta.src);
    });
    return this._started[id];
  },
  loadAudioRaw:function(bucket,key,meta){
    var id=bucket+':'+key;
    if(this._started[id]) return this._started[id];
    if(!this.canFetchAudio()||typeof fetch!=='function'){
      this._started[id]=Promise.resolve(false);
      return this._started[id];
    }
    var self=this;
    var rawMap=(bucket==='bgm')?this.bgmRaw:this.sfxRaw;
    this._started[id]=fetch(this.url(meta.src)).then(function(res){
      if(!res.ok) return null;
      return res.arrayBuffer();
    }).then(function(buf){
      if(!buf||buf.byteLength<16) return false;
      rawMap[key]=buf;
      if(AC) self._decodeOne(bucket,key);
      return true;
    }).catch(function(){ return false; });
    return this._started[id];
  },
  _decodeOne:function(bucket,key){
    if(!AC) return;
    var id=bucket+':'+key;
    var rawMap=(bucket==='bgm')?this.bgmRaw:this.sfxRaw;
    var outMap=(bucket==='bgm')?this.bgm:this.sfx;
    if(outMap[key]||this._decoding[id]||!rawMap[key]) return;
    this._decoding[id]=true;
    var self=this;
    try{
      var copy=rawMap[key].slice(0);
      var onOk=function(audioBuf){
        outMap[key]=audioBuf;
        delete rawMap[key];
        self._decoding[id]=false;
      };
      var onErr=function(){
        delete rawMap[key];
        self._decoding[id]=false;
      };
      var p=AC.decodeAudioData(copy,onOk,onErr);
      if(p&&typeof p.catch==='function') p.catch(onErr);
    }catch(e){
      this._decoding[id]=false;
    }
  },
  decodeAllAudio:function(){
    if(!AC) return;
    var k;
    for(k in this.sfxRaw){ if(Object.prototype.hasOwnProperty.call(this.sfxRaw,k)) this._decodeOne('sfx',k); }
    for(k in this.bgmRaw){ if(Object.prototype.hasOwnProperty.call(this.bgmRaw,k)) this._decodeOne('bgm',k); }
  },
  loadStage:function(stageName){
    if(this._stages[stageName]) return this._stages[stageName];
    var tasks=[], k, m;
    for(k in ASSET_MANIFEST.img){
      m=ASSET_MANIFEST.img[k];
      if(m.stage===stageName) tasks.push(this.loadImage(k,m));
    }
    for(k in ASSET_MANIFEST.sfx){
      m=ASSET_MANIFEST.sfx[k];
      if(m.stage===stageName) tasks.push(this.loadAudioRaw('sfx',k,m));
    }
    for(k in ASSET_MANIFEST.bgm){
      m=ASSET_MANIFEST.bgm[k];
      if(m.stage===stageName) tasks.push(this.loadAudioRaw('bgm',k,m));
    }
    this._stages[stageName]=Promise.all(tasks);
    return this._stages[stageName];
  }
};

function drawSprite(g,key,x,y,opts){
  var img=Assets.img[key], meta=ASSET_MANIFEST.img[key];
  if(!img||!meta||!img.naturalWidth) return false;
  opts=opts||{};
  var fw=meta.fw||img.naturalWidth, fh=meta.fh||img.naturalHeight;
  var cols=Math.max(1,Math.floor(img.naturalWidth/fw));
  var rows=Math.max(1,Math.floor(img.naturalHeight/fh));
  var col=((opts.frame||0)%cols+cols)%cols;
  var row=Math.max(0,Math.min(rows-1,opts.row||0));
  var scale=opts.scale||1;
  var dw=opts.dw||(fw*scale), dh=opts.dh||(fh*scale);
  g.save();
  g.imageSmoothingEnabled=false;
  g.translate(Math.round(x),Math.round(y));
  if(opts.angle) g.rotate(opts.angle);
  if(opts.flipX) g.scale(-1,1);
  if(opts.alpha!==undefined) g.globalAlpha=opts.alpha;
  g.drawImage(img,col*fw,row*fh,fw,fh,-dw/2,-dh/2,dw,dh);
  g.restore();
  return true;
}

function playSfx(key,opts){
  var buf=Assets.sfx[key];
  if(!buf||!AC||!master||document.hidden||gamePaused) return false;
  opts=opts||{};
  try{
    var src=AC.createBufferSource();
    src.buffer=buf;
    if(opts.rate) src.playbackRate.value=opts.rate;
    var g=AC.createGain();
    var meta=ASSET_MANIFEST.sfx[key];
    g.gain.value=Math.max(0.001,(opts.vol!==undefined?opts.vol:1)*(meta?meta.vol:1));
    var out=master;
    if(opts.pan!==undefined&&typeof AC.createStereoPanner==='function'){
      var p=AC.createStereoPanner();
      p.pan.value=Math.max(-1,Math.min(1,opts.pan));
      p.connect(master);
      out=p;
    }
    src.connect(g); g.connect(out);
    src.start(0);
    return true;
  }catch(e){ return false; }
}

var BgmPlayer={
  mode:'', src:null, gain:null, startedAt:0, offset:0, paused:false,
  stop:function(fadeSec){
    if(this.src){
      var oldSrc=this.src, oldGain=this.gain;
      this.src=null; this.gain=null;
      try{
        if(AC&&oldGain&&fadeSec>0){
          var now=AC.currentTime;
          oldGain.gain.cancelScheduledValues(now);
          oldGain.gain.setValueAtTime(Math.max(0.0001,oldGain.gain.value),now);
          oldGain.gain.exponentialRampToValueAtTime(0.0001,now+fadeSec);
          oldSrc.stop(now+fadeSec+0.02);
        } else {
          oldSrc.stop(0);
        }
      }catch(e){}
    }
    this.mode=''; this.offset=0; this.paused=false;
  },
  pause:function(){
    if(!this.src||!AC) return;
    var buf=Assets.bgm[this.mode];
    if(buf&&buf.duration>0){
      this.offset=(this.offset+(AC.currentTime-this.startedAt))%buf.duration;
    }
    try{ this.src.stop(0); }catch(e){}
    this.src=null; this.gain=null; this.paused=true;
  },
  play:function(mode,pitchMul){
    var buf=Assets.bgm[mode];
    if(!buf||!AC||!musicGain){
      if(this.src||this.paused) this.stop(0.15);
      return false;
    }
    var rate=(mode==='waltz_dark'&&pitchMul)?Math.max(0.5,Math.min(1.5,pitchMul)):1.0;
    if(this.mode===mode&&this.src){
      try{ this.src.playbackRate.setTargetAtTime(rate,AC.currentTime,0.06); }catch(e){}
      return true;
    }
    var resumeOff=(this.mode===mode&&this.paused)?this.offset:0;
    if(this.src) this.stop(0.25);
    try{
      var meta=ASSET_MANIFEST.bgm[mode]||{vol:0.65,loop:true};
      var now=AC.currentTime;
      var src=AC.createBufferSource();
      src.buffer=buf;
      src.loop=(meta.loop!==false);
      src.playbackRate.setValueAtTime(rate,now);
      var g=AC.createGain();
      g.gain.setValueAtTime(0.0001,now);
      g.gain.linearRampToValueAtTime(meta.vol||0.65,now+0.30);
      src.connect(g); g.connect(musicGain);
      src.start(now,resumeOff%Math.max(0.01,buf.duration));
      this.mode=mode; this.src=src; this.gain=g;
      this.startedAt=now; this.offset=resumeOff; this.paused=false;
      return true;
    }catch(e){
      return false;
    }
  }
};

