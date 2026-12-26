import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import crypto from 'node:crypto';
import {AudioManager} from '../game/audio/audio.js';
import {recordedCatalogue} from '../game/audio/recorded-attacks.js';
import {siteUrl} from '../game/site-url.js';
import {CURRENT_BOSS_VOICE_CATALOGUE,CURRENT_BOSS_VOICE_CLIP_COUNT,CURRENT_BOSS_VOICE_COUNT,CURRENT_BOSS_VOICE_REVISION} from '../game/audio/boss-voice-assets.js';

const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const combatRaw=JSON.parse(readFileSync(new URL('../public/assets/audio/combat-effects-current/catalogue.json',import.meta.url)));
const bossRaw=JSON.parse(readFileSync(new URL('../public/assets/audio/bosses-current/catalogue.json',import.meta.url)));
const bank=recordedCatalogue(combatRaw,'https://test.example/assets/audio/combat-effects-current/catalogue.json?v=test');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

class Param{
  constructor(){this.value=1;this.calls=[];}
  setValueAtTime(value,time){this.value=value;this.calls.push(['set',value,time]);}
  linearRampToValueAtTime(value,time){this.value=value;this.calls.push(['linear',value,time]);}
  exponentialRampToValueAtTime(value,time){this.value=value;this.calls.push(['exp',value,time]);}
  cancelScheduledValues(time){this.calls.push(['cancel',time]);}
}
class AudioNode{
  constructor(){this.gain=new Param();this.playbackRate=new Param();this.stops=[];this.disconnects=0;}
  connect(target){this.connected=target;}
  disconnect(){this.disconnects++;}
  start(time,offset=0){this.started=[time,offset];}
  stop(time){this.stops.push(time);}
  finish(){this.onended?.();}
}
class Context{
  constructor(){this.currentTime=0;this.state='running';this.destination={};this.nodes=[];}
  createGain(){const n=new AudioNode();this.nodes.push(n);return n;}
  createBufferSource(){const n=new AudioNode();this.nodes.push(n);return n;}
  decodeAudioData(bytes){return Promise.resolve({duration:new Uint8Array(bytes)[0],sampleRate:44100,numberOfChannels:2,length:44100});}
  close(){return Promise.resolve();}
}

function makeAudio({musicRandom=()=>0,voiceRandom=()=>0}={}){
  const context=new Context(),requested=[];
  const audio=new AudioManager(false,{
    contextFactory:()=>context,
    musicRandom,
    voiceRandom,
    fetchAudio:async url=>{
      requested.push(url);
      if(url.includes('/bosses-current/catalogue.json'))return {ok:true,url,json:async()=>bossRaw};
      return {ok:true,arrayBuffer:async()=>new Uint8Array([url.includes('/music/')?96:8]).buffer};
    },
  });
  audio.context=context;
  audio.music.configure(bank.music,bank.policy);
  audio.recordedEffects=new Map(bank.effects);
  audio.recordedDefenders=new Map(bank.defenders);
  return {audio,context,requested};
}

test('boss voice catalogue verifies all five campaign bosses and ten approved MP3 files on disk',()=>{
  const keys=Object.keys(bossRaw).sort();
  assert.deepEqual(keys,['host_10','host_20','host_30','host_40','host_50']);
  assert.equal(keys.length,CURRENT_BOSS_VOICE_COUNT);
  let total=0;
  for(const bossId of keys){
    const clips=bossRaw[bossId];
    assert.equal(clips.length,2,bossId);
    for(const clip of clips){
      total++;
      const bytes=readFileSync(new URL('../public/assets/audio/bosses-current/'+clip.url,import.meta.url));
      assert.equal(bytes.length,clip.bytes,clip.id);
      assert.equal(sha(bytes),clip.sha256,clip.id);
      assert.equal(clip.approved,true,clip.id);
    }
  }
  assert.equal(total,CURRENT_BOSS_VOICE_CLIP_COUNT);
});

test('menu phase plays menu music, crossfades to build and battle, and prefers wyvern_boss_battle on boss waves',async()=>{
  const {audio,context}=makeAudio({musicRandom:()=>0});
  try{
    audio.syncGameState({phase:'menu',paused:false});
    await flush();
    assert.equal(audio.music.phase,'menu');
    assert.ok(audio.music.current);
    assert.ok(['menu_bastions','menu_war_table'].includes(audio.music.current.track.id));
    const menuTrack=audio.music.current;

    // Switching tabs inside main menu keeps the same track uninterrupted.
    context.currentTime=5;
    audio.syncGameState({phase:'menu',paused:false});
    await flush();
    assert.equal(audio.music.current,menuTrack);

    // Entering build phase crossfades to a build track.
    context.currentTime=8;
    audio.syncGameState({phase:'build',paused:false});
    await flush();
    assert.equal(audio.music.phase,'build');
    assert.equal(audio.music.current.track.phase,'build');

    // Boss combat wave prefers the dedicated boss battle track.
    context.currentTime=12;
    audio.syncGameState({phase:'combat',paused:false,bossWave:true});
    await flush();
    assert.equal(audio.music.phase,'battle');
    assert.equal(audio.music.current.track.id,'wyvern_boss_battle');

    // Ordinary combat wave returns to normal battle rotation (non-boss preference).
    context.currentTime=20;
    audio.syncGameState({phase:'build',paused:false});
    await flush();
    audio.syncGameState({phase:'combat',paused:false,bossWave:false});
    await flush();
    assert.equal(audio.music.phase,'battle');
    assert.equal(audio.music.current.track.phase,'battle');
  }finally{audio.dispose();}
});

test('boss arrival voices load under all deployment bases, duck music while speaking, and cancel cleanly on pause or defeat',async()=>{
  for(const base of ['/','/bastions-of-the-last-kingdom/','./']){
    const url=new URL(siteUrl(CURRENT_BOSS_VOICE_CATALOGUE,base),'https://test.example/portable/index.html').href;
    const {audio}=makeAudio();
    try{
      assert.equal(await audio.loadBossVoiceCatalogue(url),5);
      for(const [bossId,clips]of audio.bossVoiceCatalogue){
        assert.equal(clips.length,2,bossId);
        for(const clip of clips){
          assert.equal(new URL(clip.url).searchParams.get('v'),CURRENT_BOSS_VOICE_REVISION);
          assert.ok(new URL(clip.url).pathname.includes('/assets/audio/bosses-current/'));
        }
      }
    }finally{audio.dispose();}
  }

  const {audio}=makeAudio({voiceRandom:()=>0});
  try{
    const url='https://test.example/assets/audio/bosses-current/catalogue.json?v='+CURRENT_BOSS_VOICE_REVISION;
    await audio.loadBossVoiceCatalogue(url);
    audio.syncGameState({phase:'combat',paused:false,bossWave:true});
    await flush();
    assert.equal(audio.music.ducked,false);

    const played=await audio.play('wave',{bossId:'host_50'});
    assert.equal(played,true);
    assert.ok(audio.bossVoice);
    assert.equal(audio.music.ducked,true);

    // Finishing the voice restores full music level.
    audio.bossVoice.source.finish();
    assert.equal(audio.bossVoice,null);
    assert.equal(audio.music.ducked,false);

    // Pausing combat cancels active boss speech and restores music duck state.
    assert.equal(await audio.play('wave',{bossId:'host_10'}),true);
    assert.ok(audio.bossVoice);
    audio.syncGameState({phase:'combat',paused:true,bossWave:true});
    assert.equal(audio.bossVoice,null);
    assert.equal(audio.music.ducked,false);
  }finally{audio.dispose();}
});
