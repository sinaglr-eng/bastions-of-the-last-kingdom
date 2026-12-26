import {attackVisualKind} from '../render/combat-effects.js';
import {recordedCatalogue,recordedAttackCue} from './recorded-attacks.js';
import {RecordedMusic} from './recorded-music.js';
import {BattleMix} from './battle-mix.js';

const INTERVALS={attack:.065,impact:.09,hit:.10,death:.12,build:.045,magic:.12,ui:.07};
const soundKind=payload=>attackVisualKind(payload.source?.family||payload.tower?.family,payload.stats||{type:payload.type});
export const DEFAULT_AUDIO_VOLUMES=Object.freeze({music:80,sounds:40});
const volumePercent=(value,fallback)=>Number.isFinite(value)?Math.round(Math.max(0,Math.min(100,value))):fallback;
export class AudioManager{
  constructor(muted=false,{contextFactory=null,now=()=>globalThis.performance?.now?.()??Date.now(),random=Math.random,voiceRandom=Math.random,musicRandom=Math.random,selectionCatalogue={},fetchAudio=globalThis.fetch?.bind(globalThis),musicTimers={},categoryVolumes={}}={}){
    this._muted=!!muted;this.context=null;this.contextFactory=contextFactory;this.now=now;this.random=random;
    this.channels={Music:.18,Ambience:.12,Attacks:.12,Impacts:.07,Magic:.075,UI:.12,Boss:.12,Victory:.025,Defeat:.12,Voices:.08};
    this.categoryVolumes={music:volumePercent(categoryVolumes?.music,DEFAULT_AUDIO_VOLUMES.music),sounds:volumePercent(categoryVolumes?.sounds,DEFAULT_AUDIO_VOLUMES.sounds)};this.soundsMaster=null;
    this.last=new Map();this.recent=[];this.voices=new Set();this.maxVoices=28;this.maxEventsPerSecond=16;this.noiseBuffer=null;this.disposed=false;
    this.voiceRandom=voiceRandom;this.fetchAudio=fetchAudio;this.selectionCatalogue=new Map();this.audioBuffers=new Map();this.audioLoads=new Set();
    this.selectionVoice=null;this.selectionRequest=0;this.selectionKey=null;this.committedVoiceKeys=new WeakMap();this.catalogueRequest=0;this.resumePromise=null;this.setSelectionCatalogue(selectionCatalogue);
    this.bossVoiceCatalogue=new Map();this.bossVoice=null;this.bossVoiceRequest=0;this.bossCatalogueRequest=0;
    this.recordedEffects=new Map();this.recordedDefenders=new Map();this.recordedCatalogueRequest=0;this.attackGeneration=0;this.gameState=null;this.effectFailures=new Map();
    this.battleMix=new BattleMix(this);
    this.music=new RecordedMusic({getContext:()=>this.context,fetchAudio,random:musicRandom,now,volume:()=>this.channels.Music*this.categoryVolumes.music/100,celebrationVolume:()=>this.channels.Victory,...musicTimers});this.music.setMuted(this._muted);
  }
  getCategoryVolume(category){
    if(!Object.hasOwn(DEFAULT_AUDIO_VOLUMES,category))throw new TypeError('Unknown audio category.');
    return this.categoryVolumes[category];
  }
  setCategoryVolume(category,value){
    const previous=this.getCategoryVolume(category),next=volumePercent(value,previous);
    if(this.disposed||next===previous)return previous;
    this.categoryVolumes[category]=next;
    // Downstream gain nodes keep active voices, envelope shapes and the music
    // transport intact while a slider changes. No audio context is unlocked here.
    if(category==='music')this.music.refreshVolume();
    else if(this.soundsMaster){const t=this.context.currentTime;this.soundsMaster.gain.cancelScheduledValues(t);this.soundsMaster.gain.setValueAtTime(next/100,t);}
    return next;
  }
  effectOutput(category){
    if(category!=='sounds')return this.context.destination;
    if(!this.soundsMaster){this.soundsMaster=this.context.createGain();this.soundsMaster.gain.setValueAtTime(this.categoryVolumes.sounds/100,this.context.currentTime);this.soundsMaster.connect(this.context.destination);}
    return this.soundsMaster;
  }
  get muted(){return this._muted;}
  set muted(value){
    this._muted=!!value;
    this.music?.setMuted(this._muted);this.attackGeneration++;
    if(this._muted){this.cancelSelectionVoice();this.cancelBossVoice();}
    if(this._muted&&this.context)for(const voice of [...this.voices]){
      voice.gain.gain.cancelScheduledValues(this.context.currentTime);
      voice.gain.gain.setValueAtTime(.0001,this.context.currentTime);
      try{voice.source.stop(this.context.currentTime+.012);}catch{/* A source may already have ended. */}
    }
  }
  unlock(){
    if(this.disposed||this.muted)return;
    if(!this.context){
      const Context=globalThis.AudioContext||globalThis.webkitAudioContext||globalThis.window?.AudioContext||globalThis.window?.webkitAudioContext;
      try{this.context=this.contextFactory?this.contextFactory():(Context?new Context():null);}catch{return;}
    }
    // Resume inside the accepted pointer/keyboard gesture, before fetching or
    // decoding. Safari can report an interrupted context after backgrounding.
    if(this.context&&['suspended','interrupted'].includes(this.context.state)){
      try{this.resumePromise=Promise.resolve(this.context.resume()).then(()=>{void this.music?.ensure();void this.music?.ensureCelebration();void this.preloadRecordedEffects();return true;},()=>false);}catch{this.resumePromise=Promise.resolve(false);}
    }
    else if(this.context?.state==='running'){void this.music?.ensure();void this.music?.ensureCelebration();void this.preloadRecordedEffects();}
  }
  // Only real recorded assets enter this boundary. Display names and ranks do
  // not choose a voice: each stable family ID owns exactly two A/B recordings.
  setSelectionCatalogue(catalogue={}){
    if(this.disposed)return false;
    if(!catalogue||typeof catalogue!=='object'||Array.isArray(catalogue))throw new TypeError('Selection catalogue must map family IDs to two clips.');
    const next=new Map();
    for(const [family,clips] of Object.entries(catalogue)){
      if(!Array.isArray(clips)||clips.length!==2)throw new TypeError(`Selection family ${family} requires two A/B clips.`);
      const pair=clips.map((clip,index)=>{
        const url=typeof clip==='string'?clip:clip?.url;
        if(typeof url!=='string'||!url.trim())throw new TypeError(`Selection family ${family} has a clip without an asset URL.`);
        return {id:typeof clip?.id==='string'?clip.id:`${family}_${index===0?'a':'b'}`,url};
      });
      if(pair[0].url===pair[1].url||pair[0].id===pair[1].id)throw new TypeError(`Selection family ${family} requires two distinct clips.`);
      next.set(family,pair);
    }
    this.catalogueRequest++;this.cancelSelectionVoice();this.selectionCatalogue=next;return next.size;
  }
  async loadSelectionCatalogue(url){
    if(this.disposed||!this.fetchAudio)return false;
    const request=++this.catalogueRequest,controller=new AbortController();this.audioLoads.add(controller);
    try{
      const response=await this.fetchAudio(String(url),{signal:controller.signal});
      if(!response?.ok||this.disposed||controller.signal.aborted||request!==this.catalogueRequest)return false;
      const raw=await response.json(),base=response.url||String(url),revision=new URL(base).searchParams.get('v');
      const catalogue=Object.fromEntries(Object.entries(raw).map(([family,clips])=>[family,clips.map(clip=>{
        const reference=typeof clip==='string'?{url:clip}:clip;
        if(typeof reference?.url!=='string'||!reference.url.trim())throw new TypeError('Selection clip has no asset URL.');
        const asset=new URL(reference.url,base);
        if(revision&&!asset.searchParams.has('v'))asset.searchParams.set('v',revision);
        return {...reference,url:asset.href};
      })]));
      if(this.disposed||controller.signal.aborted||request!==this.catalogueRequest)return false;
      return this.setSelectionCatalogue(catalogue);
    }catch{return false;}finally{this.audioLoads.delete(controller);}
  }
  async loadRecordedCatalogue(url){
    if(this.disposed||!this.fetchAudio)return false;
    const request=++this.recordedCatalogueRequest,controller=new AbortController();this.audioLoads.add(controller);
    try{
      const response=await this.fetchAudio(String(url),{signal:controller.signal});
      if(!response?.ok||this.disposed||controller.signal.aborted||request!==this.recordedCatalogueRequest)return false;
      const bank=recordedCatalogue(await response.json(),response.url||String(url));
      if(this.disposed||controller.signal.aborted||request!==this.recordedCatalogueRequest)return false;
      this.attackGeneration++;this.recordedEffects=bank.effects;this.recordedDefenders=bank.defenders;this.music.configure(bank.music,bank.policy);
      if(this.context?.state==='running'&&!this.muted)void this.preloadRecordedEffects();return true;
    }catch{return false;}finally{this.audioLoads.delete(controller);}
  }
  syncGameState(game,{musicPaused=game?.paused}={}){
    // A dialog can suspend combat while the accepted music/selection line keeps
    // playing. The caller supplies the actual player/background pause state.
    const paused=!!game?.paused&&!['won','lost'].includes(game?.phase);
    const transportPaused=!!musicPaused&&!['won','lost'].includes(game?.phase);
    this.currentCampaign=!!game?.data?.fr010;
    if(this.gameState?.phase==='combat'&&game?.phase!=='combat'){this.battleMix.clear();this.cancelBossVoice();this.stopGameVoices({preserveSelectionVoice:true});}
    if(game?.phase!==this.gameState?.phase||paused&&!this.gameState?.paused)this.attackGeneration++;
    if(transportPaused&&!this.gameState?.musicPaused){this.cancelSelectionVoice();this.cancelBossVoice();this.stopGameVoices();}
    else if(paused&&!this.gameState?.paused)this.stopGameVoices({preserveSelectionVoice:true});
    this.gameState={phase:game?.phase,paused,musicPaused:transportPaused,round:game?.round,waveLimit:game?.waveLimit,bossWave:!!(game?.bossWave??game?.wave?.boss)};this.music.sync({...this.gameState,paused:transportPaused});
  }
  resetRun({keepOpening=false}={}){
    this.battleMix.clear();this.currentCampaign=false;
    this.attackGeneration++;this.cancelSelectionVoice();this.cancelBossVoice();this.committedVoiceKeys=new WeakMap();this.music.reset({keepOpening});this.gameState=null;this.last.clear();this.recent=[];
    this.stopGameVoices();
  }
  stopGameVoices({preserveSelectionVoice=false}={}){
    for(const voice of [...this.voices]){
      if(preserveSelectionVoice&&(voice===this.selectionVoice||voice===this.bossVoice))continue;
      try{voice.source.stop(this.context.currentTime);}catch{/* An ended source can already be stopped. */}
      voice.source.onended?.();voice.source.onended=null;
    }
  }
  async preloadRecordedEffects(){
    if(this.disposed||this.muted||this.context?.state!=='running'||!this.recordedEffects.size)return [];
    const clips=[...this.recordedEffects.values()],out=Array(clips.length);let next=0;
    const worker=async()=>{while(next<clips.length){const index=next++,clip=clips[index];if(this.disposed||this.muted)break;out[index]=await this.loadSelectionClip(clip);}};
    await Promise.all(Array.from({length:Math.min(3,clips.length)},worker));return out;
  }
  async playRecordedEffect(effect,{channel='Attacks'}={}){
    const clip=this.recordedEffects.get(effect),context=this.context;
    if(!clip||this.muted||this.disposed||context?.state!=='running'||this.gameState?.paused)return false;
    if(this.now()-(this.effectFailures.get(clip.url)??-Infinity)<5000)return false;
    const generation=this.attackGeneration,time=this.now();
    const buffer=await this.loadSelectionClip(clip);
    if(!buffer){this.effectFailures.set(clip.url,this.now());return false;}
    // A late download must not play an attack from a previous wave/pause/run.
    if(generation!==this.attackGeneration||this.now()-time>250||this.muted||this.disposed||this.gameState?.paused||context!==this.context||context.state!=='running'||this.voices.size>=this.maxVoices)return false;
    const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;source.playbackRate.setValueAtTime(1,context.currentTime);
    const clipGain=Number.isFinite(clip.gain)?Math.max(0,Math.min(16,clip.gain)):1;
    gain.gain.setValueAtTime(this.channels[channel==='Impacts'?'Impacts':'Attacks']*clipGain,context.currentTime);source.connect(gain);gain.connect(this.effectOutput('sounds'));this.register(source,gain);source.start(context.currentTime);return true;
  }
  cancelSelectionVoice(){
    this.selectionRequest++;this.selectionKey=null;
    const voice=this.selectionVoice;this.selectionVoice=null;
    this.music?.duck(!!this.bossVoice);
    if(!voice)return;
    try{voice.source.stop(this.context.currentTime);}catch{/* It may already have ended. */}
    voice.source.onended?.();voice.source.onended=null;
  }
  setBossVoiceCatalogue(catalogue={}){
    if(this.disposed)return false;
    if(!catalogue||typeof catalogue!=='object'||Array.isArray(catalogue))throw new TypeError('Boss voice catalogue must map boss IDs to clip lists.');
    const next=new Map();
    for(const [bossId,clips]of Object.entries(catalogue)){
      if(!Array.isArray(clips)||!clips.length)continue;
      const list=clips.map((clip,index)=>{
        const url=typeof clip==='string'?clip:clip?.url;
        if(typeof url!=='string'||!url.trim())throw new TypeError(`Boss ${bossId} has a clip without an asset URL.`);
        return {id:typeof clip?.id==='string'?clip.id:`${bossId}_${index}`,cue:clip?.cue||(index===0?'arrive':'taunt'),url};
      });
      next.set(bossId,list);
    }
    this.bossCatalogueRequest++;this.cancelBossVoice();this.bossVoiceCatalogue=next;return next.size;
  }
  async loadBossVoiceCatalogue(url){
    if(this.disposed||!this.fetchAudio)return false;
    const request=++this.bossCatalogueRequest,controller=new AbortController();this.audioLoads.add(controller);
    try{
      const response=await this.fetchAudio(String(url),{signal:controller.signal});
      if(!response?.ok||this.disposed||controller.signal.aborted||request!==this.bossCatalogueRequest)return false;
      const raw=await response.json(),base=response.url||String(url),revision=new URL(base).searchParams.get('v');
      const catalogue=Object.fromEntries(Object.entries(raw).map(([bossId,clips])=>[bossId,clips.map(clip=>{
        const ref=typeof clip==='string'?{url:clip}:clip;
        if(typeof ref?.url!=='string'||!ref.url.trim())throw new TypeError('Boss voice clip has no asset URL.');
        const asset=new URL(ref.url,base);
        if(revision&&!asset.searchParams.has('v'))asset.searchParams.set('v',revision);
        return {...ref,url:asset.href};
      })]));
      if(this.disposed||controller.signal.aborted||request!==this.bossCatalogueRequest)return false;
      return this.setBossVoiceCatalogue(catalogue);
    }catch{return false;}finally{this.audioLoads.delete(controller);}
  }
  cancelBossVoice(){
    this.bossVoiceRequest++;
    const voice=this.bossVoice;this.bossVoice=null;
    this.music?.duck(!!this.selectionVoice);
    if(!voice)return;
    try{voice.source.stop(this.context.currentTime);}catch{/* It may already have ended. */}
    voice.source.onended?.();voice.source.onended=null;
  }
  async playBossVoice(bossId){
    const clips=this.bossVoiceCatalogue.get(bossId),context=this.context;
    if(!clips?.length||this.muted||this.disposed||!context||this.gameState?.musicPaused)return false;
    this.cancelBossVoice();
    const request=this.bossVoiceRequest;
    const clip=clips[Math.min(clips.length-1,Math.max(0,Math.floor(this.voiceRandom()*clips.length)))];
    try{
      const [buffer]=await Promise.all([this.loadSelectionClip(clip),this.resumePromise]);
      if(!buffer||this.muted||this.disposed||this.gameState?.musicPaused||request!==this.bossVoiceRequest||context!==this.context||context.state!=='running')return false;
      if(this.voices.size>=this.maxVoices)return false;
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
      source.playbackRate.setValueAtTime(1,context.currentTime);
      gain.gain.setValueAtTime(Math.max(this.channels.Voices,this.channels.Boss),context.currentTime);source.connect(gain);gain.connect(context.destination);
      const voice=this.register(source,gain);this.bossVoice=voice;
      this.music.duck(true);
      const ended=source.onended;source.onended=()=>{ended();if(this.bossVoice===voice){this.bossVoice=null;this.music.duck(!!this.selectionVoice);}};
      source.start(context.currentTime);return true;
    }catch{
      if(request===this.bossVoiceRequest)this.cancelBossVoice();
      return false;
    }
  }
  loadSelectionClip(clip){
    if(this.audioBuffers.has(clip.url))return this.audioBuffers.get(clip.url);
    if(this.disposed||!this.context||!this.fetchAudio)return Promise.resolve(null);
    const context=this.context,controller=new AbortController();this.audioLoads.add(controller);
    const pending=(async()=>{
      try{
        const response=await this.fetchAudio(clip.url,{signal:controller.signal});
        if(!response?.ok||this.disposed||controller.signal.aborted)return null;
        const bytes=await response.arrayBuffer();
        if(this.disposed||controller.signal.aborted)return null;
        // Support both Promise and callback forms of decodeAudioData.
        return await new Promise((resolve,reject)=>{const decoded=context.decodeAudioData(bytes,resolve,reject);decoded?.then?.(resolve,reject);});
      }catch{return null;}finally{this.audioLoads.delete(controller);}
    })();
    this.audioBuffers.set(clip.url,pending);
    void pending.then(buffer=>{if(!buffer&&this.audioBuffers.get(clip.url)===pending)this.audioBuffers.delete(clip.url);});
    return pending;
  }
  preloadSelectionClips(){
    // Preloading never creates or resumes an AudioContext outside a gesture.
    if(this.disposed||!this.context)return Promise.resolve([]);
    return Promise.all([...this.selectionCatalogue.values()].flat().map(clip=>this.loadSelectionClip(clip)));
  }
  async playSelectionVoice(payload={}){
    const tower=payload.tower;
    if(!tower?.family||tower.state!=='active'||payload.visible===false)return false;
    const family=tower.family,tier=tower.tier,key=JSON.stringify([payload.round??tower.round,family,tier]);
    // Only the final committed result announces itself. Remember the real
    // defender independently of the current transport so duplicate delivery
    // cannot replay a line after mute or a newer commit interrupts it.
    if(this.committedVoiceKeys.get(tower)===key)return false;
    this.committedVoiceKeys.set(tower,key);
    this.cancelSelectionVoice();this.selectionKey=key;
    const pair=this.selectionCatalogue.get(family),context=this.context;
    if(!pair||this.muted||this.disposed||!context||this.gameState?.musicPaused)return false;
    const request=this.selectionRequest;
    // A fresh independent 50/50 choice; repeated B or A is allowed.
    const clip=pair[this.voiceRandom()<.5?0:1];
    try{
      const [buffer]=await Promise.all([this.loadSelectionClip(clip),this.resumePromise]);
      if(!buffer||this.muted||this.disposed||this.gameState?.musicPaused||request!==this.selectionRequest||context!==this.context||context.state!=='running'||tower.state!=='active'||tower.family!==family||tower.tier!==tier)return false;
      if(this.voices.size>=this.maxVoices)return false;
      const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;
      source.playbackRate.setValueAtTime(1,context.currentTime);
      gain.gain.setValueAtTime(this.channels.Voices,context.currentTime);source.connect(gain);gain.connect(context.destination);
      const voice=this.register(source,gain);this.selectionVoice=voice;
      this.music.duck(true);
      const ended=source.onended;source.onended=()=>{ended();if(this.selectionVoice===voice){this.selectionVoice=null;this.music.duck(!!this.bossVoice);}};
      source.start(context.currentTime);return true;
    }catch{
      if(request===this.selectionRequest)this.cancelSelectionVoice();
      return false;
    }
  }
  allow(key,interval){
    if(this.muted||this.disposed||!this.context)return false;
    const now=this.now()/1000,previous=this.last.get(key)??-Infinity;
    if(now-previous<interval)return false;
    this.recent=this.recent.filter(time=>now-time<1);
    if(this.recent.length>=this.maxEventsPerSecond||this.voices.size>=this.maxVoices)return false;
    this.last.set(key,now);this.recent.push(now);return true;
  }
  register(source,gain,nodes=[]){
    const voice={source,gain,nodes};this.voices.add(voice);
    source.onended=()=>{if(!this.voices.delete(voice))return;source.disconnect();gain.disconnect();nodes.forEach(node=>node.disconnect());};return voice;
  }
  tone(freq,duration=.12,channel='UI',shape='sine',end=null,{delay=0,gain=.8,category=null}={}){
    if(this.muted||this.disposed||!this.context||this.voices.size>=this.maxVoices)return;
    const c=this.context,start=c.currentTime+delay,osc=c.createOscillator(),envelope=c.createGain();
    osc.type=shape;osc.frequency.setValueAtTime(Math.max(20,freq),start);
    if(end)osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),start+duration);
    envelope.gain.setValueAtTime(.0001,start);envelope.gain.linearRampToValueAtTime((this.channels[channel]||.08)*gain,start+.006);envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    osc.connect(envelope);envelope.connect(this.effectOutput(category));this.register(osc,envelope);osc.start(start);osc.stop(start+duration+.012);
  }
  noise(duration=.1,channel='Impacts',frequency=800,{delay=0,gain=.8,type='bandpass',category=null}={}){
    if(this.muted||this.disposed||!this.context||this.voices.size>=this.maxVoices)return;
    const c=this.context;
    if(!this.noiseBuffer){this.noiseBuffer=c.createBuffer(1,c.sampleRate,c.sampleRate);const samples=this.noiseBuffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=this.random()*2-1;}
    const start=c.currentTime+delay,source=c.createBufferSource(),filter=c.createBiquadFilter(),envelope=c.createGain();
    source.buffer=this.noiseBuffer;filter.type=type;filter.frequency.setValueAtTime(frequency,start);filter.Q.setValueAtTime(.7,start);
    envelope.gain.setValueAtTime(.0001,start);envelope.gain.linearRampToValueAtTime((this.channels[channel]||.08)*gain,start+.004);envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
    source.connect(filter);filter.connect(envelope);envelope.connect(this.effectOutput(category));this.register(source,envelope,[filter]);source.start(start);source.stop(start+duration+.012);
  }
  attack(kind){
    if(['bullet','bulletRapid','cannon','shell'].includes(kind)){const heavy=kind==='cannon'||kind==='shell';this.noise(heavy?.16:.045,'Attacks',heavy?380:2400,{category:'sounds',gain:heavy?1.1:.8,type:heavy?'lowpass':'highpass'});this.tone(heavy?95:230,heavy?.18:.055,'Attacks','triangle',heavy?42:75,{category:'sounds',gain:heavy?.65:.4});}
    else if(['axe','pick','hammer','forge','thrust','claw'].includes(kind)){this.noise(kind==='hammer'?.13:.075,'Attacks',kind==='pick'?2600:kind==='claw'?1500:900,{category:'sounds',gain:.75});this.tone(kind==='pick'?470:kind==='thrust'?250:120,.10,'Attacks','triangle',65,{category:'sounds',gain:.48});}
    else if(kind==='drum'||kind==='treeSlam'){this.noise(.13,'Attacks',kind==='drum'?180:320,{category:'sounds',gain:.8,type:'lowpass'});this.tone(kind==='drum'?110:75,.2,'Attacks','sine',38,{category:'sounds',gain:.8});}
    else if(kind==='grenade'){this.noise(.08,'Attacks',700,{category:'sounds',gain:.65});this.tone(240,.08,'Attacks','triangle',120,{category:'sounds',gain:.3});}
    else if(kind==='web'){this.noise(.11,'Attacks',1300,{category:'sounds',gain:.65});this.tone(420,.12,'Magic','triangle',160,{category:'sounds',gain:.3});}
    else if(kind==='stormSpear'){this.noise(.055,'Magic',3700,{category:'sounds',gain:.7,type:'highpass'});this.tone(1600,.13,'Magic','sawtooth',190,{category:'sounds',gain:.35});}
    else if(kind==='runic'||kind==='moon'){this.tone(kind==='runic'?260:520,.15,'Magic','triangle',kind==='runic'?650:1040,{category:'sounds',gain:.6});this.tone(780,.10,'Magic','sine',390,{category:'sounds',gain:.25});}
    else if(kind==='stone'){this.noise(.16,'Attacks',260,{category:'sounds',gain:1,type:'lowpass'});this.tone(85,.14,'Attacks','triangle',38,{category:'sounds',gain:.55});}
    else if(kind==='roots'){this.noise(.16,'Attacks',480,{category:'sounds',gain:.9,type:'lowpass'});this.tone(170,.13,'Magic','triangle',78,{category:'sounds',gain:.55});}
    else if(kind==='flame'){this.noise(.31,'Attacks',750,{category:'sounds',gain:1.15,type:'lowpass'});this.tone(78,.30,'Attacks','sawtooth',43,{category:'sounds',gain:.26});}
    else if(kind==='lightning'){this.noise(.045,'Magic',3600,{category:'sounds',gain:.75,type:'highpass'});this.tone(1450,.11,'Magic','sawtooth',160,{category:'sounds',gain:.3});}
    else if(kind==='melee'){this.noise(.095,'Attacks',1900,{category:'sounds',gain:.7});this.tone(190,.09,'Attacks','triangle',82,{category:'sounds',gain:.4});}
    else if(kind==='siege'){this.noise(.15,'Attacks',340,{category:'sounds',gain:1.05,type:'lowpass'});this.tone(100,.20,'Attacks','triangle',47,{category:'sounds',gain:.7});}
    else if(kind==='holy'){this.tone(660,.18,'Magic','sine',880,{category:'sounds',gain:.6});this.tone(990,.21,'Magic','sine',null,{category:'sounds',gain:.28});}
    else if(kind==='frost'){this.noise(.07,'Magic',4200,{category:'sounds',gain:.4,type:'highpass'});this.tone(1180,.18,'Magic','sine',1560,{category:'sounds',gain:.4});}
    else if(kind==='arcane'){this.tone(350,.16,'Magic','triangle',1150,{category:'sounds',gain:.6});this.tone(700,.12,'Magic','sine',400,{category:'sounds',gain:.28});}
    else{this.noise(.035,'Attacks',1200,{category:'sounds',gain:.65});this.tone(210,.055,'Attacks','triangle',90,{category:'sounds',gain:.5});}
  }
  impact(kind){
    if(['cannon','shell','grenade'].includes(kind)){this.noise(.23,'Impacts',380,{category:'sounds',gain:1.25,type:'lowpass'});this.tone(70,.23,'Impacts','sine',32,{category:'sounds',gain:.7});}
    else if(kind==='stormSpear'){this.noise(.08,'Impacts',3400,{category:'sounds',gain:.8,type:'highpass'});this.tone(360,.09,'Magic','sawtooth',90,{category:'sounds',gain:.25});}
    else if(kind==='treeSlam'){this.noise(.19,'Impacts',220,{category:'sounds',gain:1,type:'lowpass'});this.tone(70,.16,'Impacts','triangle',35,{category:'sounds',gain:.5});}
    else if(kind==='roots'){this.noise(.19,'Impacts',260,{category:'sounds',gain:1,type:'lowpass'});this.tone(95,.12,'Impacts','triangle',42,{category:'sounds',gain:.4});}
    else if(kind==='flame'||kind==='siege'){this.noise(.21,'Impacts',kind==='flame'?850:420,{category:'sounds',gain:1.25,type:'lowpass'});this.tone(75,.21,'Impacts','sine',35,{category:'sounds',gain:.65});}
    else if(kind==='frost'){this.noise(.12,'Impacts',4000,{category:'sounds',gain:.7,type:'highpass'});this.tone(1600,.13,'Magic','sine',760,{category:'sounds',gain:.23});}
    else if(kind==='holy'){this.tone(1046,.16,'Magic','sine',null,{category:'sounds',gain:.42});this.tone(1568,.17,'Magic','sine',null,{category:'sounds',gain:.18});}
    else if(kind==='lightning'){this.noise(.075,'Impacts',3300,{category:'sounds',gain:.75,type:'highpass'});this.tone(290,.08,'Impacts','sawtooth',80,{category:'sounds',gain:.25});}
    else if(kind==='arcane'){this.noise(.08,'Impacts',1500,{category:'sounds',gain:.6});this.tone(520,.13,'Magic','triangle',130,{category:'sounds',gain:.4});}
    else{this.noise(.065,'Impacts',1200,{category:'sounds',gain:.75});this.tone(140,.08,'Impacts','triangle',68,{category:'sounds',gain:.35});}
  }
  commandCue(event,payload={}){
    if(event==='general-promoted'&&!payload.upgrades?.length||event==='general-fortified'&&![5,10,15].includes(payload.amount)||event==='general-range'&&![1,1.5,2].includes(payload.bonus))return false;
    const stamp=this.now()/1000,key='commander:'+event;if(stamp-(this.last.get(key)??-Infinity)<.2)return false;this.last.set(key,stamp);
    // A single command cue has priority over a crowded volley. Keep the
    // existing voice cap and selection voice; never create one cue per victim.
    for(const voice of [...this.voices]){
      if(this.voices.size<=this.maxVoices-4)break;if(voice===this.selectionVoice||voice===this.bossVoice)continue;
      try{voice.source.stop(this.context.currentTime);}catch{/* An ended voice is harmless. */}
      voice.source.onended?.();voice.source.onended=null;
    }
    const options={category:'sounds',gain:.65};
    if(event==='general-promoted'){
      this.noise(.09,'UI',2200,{...options,gain:.35,type:'highpass'});
      [523,659,784].forEach((frequency,index)=>this.tone(frequency,.25,'Magic','triangle',null,{...options,delay:index*.055}));
    }else if(event==='general-strike'){
      this.tone(180,.22,'Magic','triangle',720,{...options,gain:.5});
      this.noise(.26,'Impacts',480,{...options,delay:.06,gain:.9,type:'lowpass'});
      this.tone(85,.35,'Impacts','sine',35,{...options,delay:.06,gain:.8});
      this.tone(1046,.26,'Magic','sine',784,{...options,delay:.07,gain:.28});
    }else if(event==='general-fortified'){
      [392,523,659].forEach((frequency,index)=>this.tone(frequency,.36,'Magic','sine',null,{...options,delay:index*.065,gain:.45}));
    }else if(event==='general-range'){
      this.noise(.15,'UI',1800,{...options,gain:.22,type:'highpass'});
      [659,988].forEach((frequency,index)=>this.tone(frequency,.3,'Magic','sine',null,{...options,delay:index*.08,gain:.4}));
    }
    return true;
  }
  play(event,payload={}){
    // Completion is recorded even while muted/locked. The subsequent won HUD
    // shares this round key, so the last wave never starts a second celebration.
    if(this.disposed)return;
    if(event==='wave-complete'){this.attackGeneration++;this.music.onWaveComplete(payload);return;}
    if(event==='defender-committed')return this.playSelectionVoice(payload);
    if(this.muted||this.disposed||!this.context||payload.visible===false||this.gameState?.paused&&['shot','aura-attack','damage-trace','chain','burn-proc','impact','hit','death','leak'].includes(event))return;
    if(['general-promoted','general-strike','general-fortified','general-range'].includes(event))return this.commandCue(event,payload);
    if(event==='damage-trace'&&this.gameState?.phase!=='combat')return;
    if(event==='defender-select')return;
    if(['won','lost','reroll','reserve','move'].includes(event))this.cancelSelectionVoice();
    if(['won','lost'].includes(event))this.cancelBossVoice();
    if(['wave','reward','won','lost'].includes(event))this.attackGeneration++;
    if(this.currentCampaign){
      const playback=this.battleMix.play(event,payload);
      if(playback!==undefined)return playback;
    }
    const cue=recordedAttackCue(event,payload,this.recordedDefenders);
    if(cue&&this.recordedEffects.has(cue)){
      const current=this.recordedDefenders.get((payload.source||payload.tower)?.family)?.cues;
      const interval=(event==='damage-trace'||event==='aura-attack'&&current)?.35:event==='aura-attack'?.28:event==='impact'?INTERVALS.impact:event==='chain'||event==='burn-proc'?.12:INTERVALS.attack;
      if(this.allow('recorded-attack:'+cue,interval))return this.playRecordedEffect(cue,{channel:event==='impact'?'Impacts':'Attacks'});return;
    }
    if(event==='shot'||event==='aura-attack'){
      const kind=soundKind(payload);if(this.allow('attack:'+kind,INTERVALS.attack))this.attack(kind);return;
    }
    if(event==='impact'){if(this.allow('impact',INTERVALS.impact))this.impact(soundKind(payload));return;}
    if(event==='hit'){
      // Damage-over-time ticks must not generate a continuous hit-sound storm.
      if(payload.directHit&&payload.damage>0&&this.allow('hit',INTERVALS.hit))this.noise(.04,'Impacts',500,{gain:.24,type:'lowpass',category:'sounds'});return;
    }
    if(event==='death'){
      if(this.allow('death',INTERVALS.death)){this.noise(payload.enemy?.boss ? .42 : .20,'Voices',190,{gain:.8,type:'lowpass'});this.tone(payload.enemy?.boss?95:150,.24,'Voices','triangle',45,{gain:.45});}return;
    }
    if(['place','keep','remove'].includes(event)){
      if(this.allow('build',INTERVALS.build)){this.noise(.07,'UI',event==='remove'?350:700,{gain:.6,type:'lowpass'});this.tone(event==='keep'?520:310,event==='keep' ? .20 : .08,'UI','triangle',event==='keep'?660:130,{gain:.6});}return;
    }
    if(event==='combine'||event==='upgrade'){
      if(this.allow('combine',INTERVALS.magic)){[440,554,659,880].forEach((freq,i)=>this.tone(freq,.32,'Magic','sine',null,{delay:i*.065,gain:.7}));}return;
    }
    if(event==='wave'){if(payload?.bossId&&this.bossVoiceCatalogue.has(payload.bossId))return this.playBossVoice(payload.bossId);if(this.allow('wave',1))this.tone(110,.65,'Boss','triangle',82,{gain:.7});}
    if(event==='leak'&&this.allow('leak',.12))this.tone(90,.20,'Impacts','sawtooth',45,{gain:.5});
    if(event==='reward'&&!this.music.tracks.length&&this.allow('reward',.5))this.tone(660,.30,'Victory','sine',null,{gain:.6});
    if(event==='won'&&!this.music.tracks.length&&this.allow('won',2))[440,554,659,880,1108].forEach((freq,i)=>this.tone(freq,.45,'Victory','sine',null,{delay:i*.13,gain:.7}));
    if(event==='lost'&&this.allow('lost',2))this.tone(160,.9,'Defeat','triangle',55,{gain:.65});
  }
  dispose(){
    if(this.disposed)return;this.muted=true;this.music.dispose();this.recordedCatalogueRequest++;
    for(const controller of this.audioLoads)controller.abort();this.audioLoads.clear();this.audioBuffers.clear();this.selectionCatalogue.clear();this.bossVoiceCatalogue.clear();
    for(const voice of [...this.voices]){voice.source.onended=null;voice.source.disconnect();voice.gain.disconnect();voice.nodes.forEach(node=>node.disconnect());}
    this.voices.clear();this.last.clear();this.recent=[];this.noiseBuffer=null;this.recordedEffects.clear();this.recordedDefenders.clear();this.effectFailures.clear();this.disposed=true;
    this.soundsMaster?.disconnect();this.soundsMaster=null;
    try{this.context?.close?.()?.catch?.(()=>{});}catch{/* Closing a closed context is harmless. */}
  }
}
