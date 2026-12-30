import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {AudioManager} from '../game/audio/audio.js';
import {recordedCatalogue,recordedAttackCue,RECORDED_ATTACK_TYPES} from '../game/audio/recorded-attacks.js';
import {recordedAudioBankReview} from '../game/audio/audio-assets.js';
import {CURRENT_ATTACK_CATALOGUE,CURRENT_ATTACK_REVIEW,CURRENT_ATTACK_REVISION} from '../game/audio/current-attack-assets.js';
import {CONTACT_NAMES,CONTACT_OFFSETS,CONTACT_SLICE_SECONDS,directContact} from '../game/audio/contact-cues.js';
import {buildCurrentCombatAudio,currentCombatBindings,NEW_COMBAT_EFFECT_IDS,effectReview} from '../tools/build-current-combat-audio.mjs';
const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url))),raw=read('public/assets/audio/combat-effects-current/catalogue.json'),legacy=read('public/assets/audio/approved-20261011/catalogue.json');
const bankUrl='https://example.test/project/assets/audio/combat-effects-current/catalogue.json?v=test',bank=recordedCatalogue(raw,bankUrl),sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const shot=(family,tier=1)=>({source:{family,tier,state:'active',x:10,z:10},visible:true});
class Param{constructor(){this.value=1;}setValueAtTime(v){this.value=v;}linearRampToValueAtTime(v){this.value=v;}exponentialRampToValueAtTime(){}cancelScheduledValues(){}}
class AudioNode{constructor(kind){this.kind=kind;this.gain=new Param();this.playbackRate=new Param();this.frequency=new Param();this.Q=new Param();this.stops=[];}connect(to){this.connected=to;}disconnect(){this.disconnected=true;}start(){this.started=true;}stop(at){this.stops.push(at);}finish(){this.onended?.();}}
class Context{constructor(){this.state='running';this.currentTime=0;this.sampleRate=8;this.destination={};this.nodes=[];}node(kind){const n=new AudioNode(kind);this.nodes.push(n);return n;}createGain(){return this.node('gain');}createBufferSource(){return this.node('source');}createOscillator(){return this.node('oscillator');}createBiquadFilter(){return this.node('filter');}createBuffer(c,n){return {getChannelData:()=>new Float32Array(n)};}decodeAudioData(bytes){return Promise.resolve({id:new Uint8Array(bytes)[0],duration:1,sampleRate:44100,numberOfChannels:1,length:44100});}close(){return Promise.resolve();}}
function harness({fetchAudio}={}){let time=0;const context=new Context(),ids=new Map([...bank.effects].map(([id,clip],i)=>[clip.url,i+1])),requests=[];const audio=new AudioManager(false,{now:()=>time,contextFactory:()=>context,fetchAudio:fetchAudio||(async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>new Uint8Array([ids.get(url)]).buffer};})});audio.context=context;audio.recordedEffects=new Map(bank.effects);audio.recordedDefenders=new Map(bank.defenders);audio.syncGameState({phase:'combat'});return {audio,context,requests,advance:n=>time+=n,played:()=>context.nodes.filter(n=>n.started&&n.buffer),idFor:id=>ids.get(bank.effects.get(id).url)};}

test('the current combat bank uses only new attack recordings and retains all twelve music tracks',()=>{
  assert.equal(RECORDED_ATTACK_TYPES.size,15);assert.equal(raw.effects.length,34);assert.equal(raw.music.length,12);assert.ok(raw.effects.every(e=>!legacy.effects.some(l=>l.sha256===e.sha256)));assert.equal(new Set(raw.effects.map(e=>e.sha256)).size,34);assert.deepEqual(raw.music.slice(0,6),legacy.music);assert.equal(raw.revision,CURRENT_ATTACK_REVISION);assert.ok(CURRENT_ATTACK_CATALOGUE.endsWith(CURRENT_ATTACK_REVISION));
  const studioMusic=raw.music.slice(6);assert.equal(studioMusic.length,6);
  assert.deepEqual(studioMusic.map(t=>t.phase),['menu','menu','build','build','battle','battle']);
  for(const track of studioMusic){const bytes=readFileSync(new URL('../public/assets/audio/combat-effects-current/'+track.url,import.meta.url));assert.equal(sha(bytes),track.sha256);assert.equal(bytes.length,track.bytes);assert.equal(track.approved,true);assert.equal(track.status,'approved');}
  const selected=read('output/audio/attack-foley-current/selected-clips.json');assert.deepEqual(new Set(selected.clips.map(c=>c.id)),new Set(NEW_COMBAT_EFFECT_IDS));
  for(const clip of selected.clips){const entry=raw.effects.find(c=>c.id===clip.id),bytes=readFileSync(new URL('../public/assets/audio/combat-effects-current/'+entry.url,import.meta.url));assert.equal(sha(bytes),clip.sha256);assert.equal(bytes.length,clip.bytes);assert.equal(entry.gain,clip.gain);assert.equal(entry.prompt,clip.prompt);assert.equal(entry.approved,true);assert.equal(entry.status,'approved');assert.equal(clip.approved,entry.approved);assert.equal(clip.status,entry.status);assert.ok(entry.gain>0&&entry.gain<=16);}
  assert.equal(raw.effects.find(c=>c.id==='war_drum').gain,1,'The mastered war drum is normalized to unity mix gain');
});

test('owner approval applies only to the reviewed effect identity and bytes',()=>{
  const {effects}=read('docs/audio/approved-combat-sounds-20261226.json');
  assert.deepEqual(effectReview('arrow',effects.arrow),{approved:true,status:'approved'});
  for(const [id,hash] of [['arrow',effects.sword],['arrow','0'.repeat(64)],['unknown',effects.arrow]]){
    assert.deepEqual(effectReview(id,hash),{approved:false,status:'listening-review'});
  }
});

test('all 258 live faction/rank weapon contracts have declared cues and native source URLs resolve under every deployment base',()=>{
  assert.deepEqual(raw.defenders,currentCombatBindings());assert.equal(bank.defenders.size,136);assert.equal(raw.defenders.reduce((n,r)=>n+r.cues.length,0),256);
  for(const row of raw.defenders)for(const cue of row.cues)for(const tier of cue.ranks){assert.equal(recordedAttackCue('shot',shot(row.character_id,tier),bank.defenders),cue.shot);assert.ok(!cue.chain&&!cue.burnProc&&!cue.fireAura);}
  for(const [family,id]of Object.entries({dw_musketeer:'musket',dw_repeatercrew:'gatling',dw_grapeshotcart:'mortar',dw_grenadier:'grenade_throw',dw_boarstandard:'war_drum',el_elven_king:'ent_slam',el_spark_adept:'storm_spear',dw_griffinhandler:'claw',mechanicalgolem:'cannon',stormcitadel:'magic_arrow',royalarsenal:'magic_arrow',dw_furnacetender:'anvil',dw_dwarship:'cannon',el_moonwell_seer:'banshee',kingdomprotector:'hammer'}))assert.equal(recordedAttackCue('shot',shot(family),bank.defenders),id,family);
  for(let tier=1;tier<=6;tier++){
    assert.equal(recordedAttackCue('shot',shot('soldier',tier),bank.defenders),tier===1?'spear':'sword');
    assert.equal(recordedAttackCue('shot',shot('frostwarden',tier),bank.defenders),'ice_spear');
  }
  for(const family of ['thunderheart','phoenix','el_dragon_keeper'])assert.equal(recordedAttackCue('shot',shot(family),bank.defenders),'fire');
  assert.equal(recordedAttackCue('shot',shot('soldier',99),bank.defenders),null);
  for(const base of ['https://example.test/assets/audio/','https://example.test/project/assets/audio/','file:///C:/portable/assets/audio/']){const current=recordedCatalogue(raw,base+'combat-effects-current/catalogue.json?v=current');for(const clip of [...current.effects.values(),...current.music]){assert.equal(new URL(clip.url).searchParams.get('v'),'current');assert.ok(new URL(clip.url).pathname.includes('/assets/audio/'));}}
});

test('only the release plays, with the Sounds slider controlling attack gain',async()=>{
  const h=harness();try{await h.audio.play('shot',shot('dw_musketeer'));assert.equal(h.played().at(-1).buffer.id,h.idFor('musket'));await h.audio.play('impact',shot('dw_cinderhowitzer'));assert.equal(h.played().length,1);
    await h.audio.play('shot',shot('dw_boarstandard'));const drum=[...h.audio.voices].at(-1);const drumGain=bank.effects.get('war_drum').gain;assert.equal(drum.gain.gain.value,h.audio.channels.Attacks*drumGain);assert.equal(drum.gain.connected,h.audio.soundsMaster);h.audio.setCategoryVolume('sounds',0);assert.equal(h.audio.soundsMaster.gain.value,0);assert.equal(drum.gain.gain.value,h.audio.channels.Attacks*drumGain);assert.equal(drum.source.playbackRate.value,1);
  }finally{h.audio.dispose();}
});

test('only bombs and grenades detonate, with no secondary hit or proc sounds',()=>{
  const bombs=new Set(['royalmarshal','dw_grenadier','dw_fuserunner','dw_firebomber','dw_griffinbomber','dw_dwarship']);
  for(const row of raw.defenders)for(const cue of row.cues)for(const event of ['impact','hit','damage-trace','chain','burn-proc']){
    const p={...shot(row.character_id,cue.ranks[0]),effectiveDamage:7,directHit:true,amount:7,effect:'lightning'};
    const explosion=event==='impact'&&bombs.has(row.character_id);
    assert.equal(recordedAttackCue(event,p,bank.defenders),explosion?'explosion':null);
    if(explosion)for(const secondary of [{aura:true},{abilityId:'heat'},{visible:false}]){
      assert.equal(recordedAttackCue(event,{...p,...secondary},bank.defenders),null);
    }
  }
});

test('muted, hidden, stale or paused new downloads remain silent',async()=>{
  for(const change of [h=>h.audio.syncGameState({phase:'combat',paused:true}),h=>h.audio.resetRun(),h=>{h.audio.muted=true;},h=>h.advance(251),h=>h.audio.dispose()]){let release;const gate=new Promise(resolve=>release=resolve),h=harness({fetchAudio:()=>gate});const playing=h.audio.play('shot',shot('dw_musketeer'));change(h);release({ok:true,arrayBuffer:async()=>new Uint8Array([1]).buffer});assert.equal(await playing,false);assert.equal(h.played().length,0);h.audio.dispose();}
});

test('explicit current bank review requires all current effects plus twelve music and leaves legacy defaults strict',async()=>{
  const buffer={duration:1,sampleRate:44100,numberOfChannels:1,length:44100},audio={recordedEffects:bank.effects,music:{tracks:bank.music,cache:new Map(),reviewBuffer:async()=>buffer},context:{state:'running'},preloadRecordedEffects:async()=>Array(bank.effects.size).fill(buffer)};
  const current=await recordedAudioBankReview(audio,CURRENT_ATTACK_REVIEW);assert.equal(current.status,'passed');assert.equal(current.expected,46);assert.equal(current.decoded,46);assert.equal(current.revision,CURRENT_ATTACK_REVISION);assert.equal((await recordedAudioBankReview(audio)).status,'failed');
  audio.recordedEffects=new Map([...bank.effects].slice(0,15));audio.preloadRecordedEffects=async()=>Array(15).fill(buffer);assert.equal((await recordedAudioBankReview(audio,CURRENT_ATTACK_REVIEW)).status,'failed');
  for(const options of [{revision:''},{expectedEffects:0},{expectedMusic:NaN}])await assert.rejects(()=>recordedAudioBankReview(audio,options),TypeError);
});

test('current catalogue rejects ambiguous rank cues, unknown effects and unsafe gains',()=>{
  for(const mutate of [x=>x.defenders[0].cues.push(x.defenders[0].cues[0]),x=>x.defenders[0].cues[0].ranks=[1,1],x=>x.defenders[0].cues[0].impact='missing',x=>x.effects.at(-1).gain=17,x=>x.effects.at(-1).gain=Infinity,x=>x.defenders[0].cues[0].shot='unknown']){const copy=structuredClone(raw);mutate(copy);assert.throws(()=>recordedCatalogue(copy,bankUrl));}
});

test('builder rejects an incomplete selection before replacing the existing output',async()=>{
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'bastions-combat-audio-test-'));try{const target=path.join(directory,'public/assets/audio/combat-effects-current/catalogue.json'),selection=path.join(directory,'selection.json');await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,'preserved');await fs.writeFile(selection,JSON.stringify({clips:[]}));await assert.rejects(()=>buildCurrentCombatAudio({workspace:directory,selectionFile:selection}),/selected attack identities/);assert.equal(await fs.readFile(target,'utf8'),'preserved');}finally{assert.ok(path.resolve(directory).startsWith(path.resolve(os.tmpdir())+path.sep+'bastions-combat-audio-test-'));await fs.rm(directory,{recursive:true,force:true});}
});

test('all current weapons have a contact, with independent damage, immunity and evasion outcomes',()=>{
  for(const row of raw.defenders)for(const cue of row.cues){
    for(const type of ['physical','magical','holy']){
      const result={type,directHit:true,effectiveDamage:15,visible:true};
      assert.ok(CONTACT_NAMES.includes(directContact(cue,result)),row.character_id);
      for(const [reason,expected] of [['shield','block'],['shell','block'],['evasion','dodge'],['magic-immunity','ward'],['physical-immunity','ward'],['dead',null],['invalid',null]]){
        assert.equal(directContact(cue,{...result,effectiveDamage:0,blockReason:reason}),expected);
      }
      assert.equal(directContact(cue,{...result,immunityMultiplier:.15}),'breach');
      assert.equal(directContact(cue,{...result,visible:false}),null);
      assert.equal(directContact(cue,{...result,directHit:false}),null);
    }
  }
  const sound=(family,type)=>directContact(bank.defenders.get(family).cues[0],{type,directHit:true,effectiveDamage:5});
  assert.equal(sound('frostwarden','physical'),'frost');assert.equal(sound('runebreaker','physical'),'anvil');
  assert.equal(sound('ladyclaire','holy'),'holy');assert.equal(sound('el_drow_blade','magical'),'pierce');
  assert.equal(sound('el_drow_ember_matron','magical'),'talon');
  assert.equal(sound('royalarsenal','magical'),'storm');assert.equal(sound('el_drow_cinder','magical'),'silk');
});

test('each authored contact slice decodes to a distinct, bounded mono waveform and decays to silence',()=>{
  const bytes=readFileSync(new URL('../public/assets/audio/combat-effects-current/contact-atlas-1.wav',import.meta.url));
  assert.equal(bytes.toString('ascii',8,12),'WAVE');assert.equal(bytes.readUInt16LE(22),1);
  const frames=bytes.readUInt32LE(24)*CONTACT_SLICE_SECONDS;
  assert.equal(bytes.length,44+2*CONTACT_NAMES.length*frames);const hashes=new Set();
  for(let i=0;i<CONTACT_NAMES.length;i++){
    const slice=bytes.subarray(44+i*frames*2,44+(i+1)*frames*2);hashes.add(sha(slice));
    let peak=0,power=0;for(let n=0;n<slice.length;n+=2){const v=slice.readInt16LE(n);peak=Math.max(peak,Math.abs(v));power+=(v/32768)**2;}
    assert.ok(peak<27000&&peak>20000&&power/frames>.001,CONTACT_NAMES[i]);
    assert.equal(slice.readInt16LE(0),0);assert.ok(slice.subarray(slice.length-200).every(x=>x===0));
  }
  assert.equal(hashes.size,CONTACT_NAMES.length);
});

test('a real campaign plays once on release and never for contacts or additional targets',async()=>{
  const h=harness();
  h.audio.syncGameState({phase:'combat',data:{fr010:true}});
  const p={...shot('el_drow_blade',2),type:'magical',enemy:{},target:{},to:{},effectiveDamage:4,directHit:true,visible:true};
  try{
    await h.audio.play('shot',p);await h.audio.play('shot',{...p,firstPrimary:false});
    assert.equal(h.played().length,1);
    for(const event of ['damage-trace','hit','impact','burn-proc','chain']){
      h.advance(500);
      await h.audio.play(event,{...p,critical:true,execution:true,result:p,appliedStatuses:['freeze'],effect:'lightning'});
      await h.audio.play(event,{...p,effectiveDamage:0,blockReason:'evasion'});
    }
    assert.equal(h.played().length,1);
    assert.equal(h.requests.length,1);
    assert.match(h.requests[0],/foley_.*mp3/);
  }finally{h.audio.dispose();}
});

test('rapid recorded volleys are rate limited and capped',async()=>{
  const h=harness();h.audio.syncGameState({phase:'combat',data:{fr010:true}});
  try{
    for(let i=0;i<100;i++)await h.audio.play('shot',shot('stormcaller'));
    assert.equal(h.played().length,1);
    for(let i=0;i<100;i++){h.advance(70);await h.audio.play('shot',shot('stormcaller'));assert.ok(h.audio.voices.size<=h.audio.maxVoices);}
    assert.ok(h.audio.recent.length<=h.audio.maxEventsPerSecond);
  }finally{h.audio.dispose();}
});

test('all four dragons keep the short breath envelope and original loop independently of nozzles',async()=>{
  const h=harness();
  h.audio.syncGameState({phase:'combat',data:{fr010:true}});
  try{
    const dragons=raw.defenders.filter(row=>row.cues.some(c=>c.auraAttack==='fire_breath'));
    assert.equal(dragons.length,4);
    for(const row of dragons){
      h.advance(500);
      h.context.currentTime+=.5;
      await h.audio.play('aura-attack',{...shot(row.character_id),stats:{continuousAttack:{}}});
      const src=h.played().at(-1);
      assert.equal(src.buffer.id,h.idFor('fire_breath'));
      assert.equal(src.loopStart,.2);
      assert.equal(src.loopEnd,.74);
      assert.ok(Math.abs(src.stops.at(-1)-h.context.currentTime-.194)<.001);
    }
  }finally{h.audio.dispose();}
});

test('a channel shares one sustained voice, releases when input expires and is cut on pause',async()=>{
  const h=harness();const state={phase:'combat',data:{fr010:true}};
  h.audio.syncGameState(state);
  const flame={...shot('dw_flamewarden'),stats:{continuousAttack:{angleDegrees:35}}};
  try{
    await h.audio.play('aura-attack',flame);
    for(let i=0;i<15;i++){h.context.currentTime+=.016;h.advance(16);await h.audio.play('aura-attack',flame);}
    assert.equal(h.played().length,1);const src=h.played()[0];
    assert.equal(src.loop,true);
    assert.ok(src.loopStart>0&&src.loopStart<src.loopEnd&&src.loopEnd<.5,'loop stays in the flame before the quiet tail');
    const tail=src.stops.at(-1)-h.context.currentTime;
    assert.ok(tail>.4&&tail<.48,'flame voice has one extended tail after the last pulse');
    h.audio.syncGameState({...state,paused:true});assert.equal(h.audio.voices.size,0);
    h.audio.syncGameState(state);h.advance(500);await h.audio.play('aura-attack',flame);assert.equal(h.played().length,2);
  }finally{h.audio.dispose();}
});
