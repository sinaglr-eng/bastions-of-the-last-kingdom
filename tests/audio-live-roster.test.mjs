import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Game} from '../game/core/game.js';
import {currentFactionData} from '../game/core/current-data.js';
import {towerStats} from '../game/core/math.js';
import {AudioManager} from '../game/audio/audio.js';
import {recordedCatalogue} from '../game/audio/recorded-attacks.js';
import {CURRENT_ATTACK_CATALOGUE} from '../game/audio/current-attack-assets.js';
import {CURRENT_DEFENDER_VOICE_CATALOGUE} from '../game/audio/current-voice-assets.js';
import {attackGain,quietClipGain} from '../game/audio/clip-gain.js';

test('quiet recordings receive bounded gain without boosting silent or already mastered clips',()=>{
  const clip={id:'runic_bolt'},pcm=(...channels)=>({numberOfChannels:channels.length,getChannelData:i=>channels[i]});
  assert.equal(attackGain(clip,pcm([0,-.025])),26);
  assert.equal(attackGain(clip,pcm([.002])),28);
  assert.equal(attackGain(clip,pcm([0])),1);
  assert.equal(attackGain(clip,pcm([.025],[-.8])),1);
  assert.equal(attackGain({id:'axe',gain:.78},pcm([.025])),.78);
  assert.equal(quietClipGain(pcm([.05]),.35,4),4);
});

const asset=file=>new URL('../public/'+file,import.meta.url);
const json=url=>JSON.parse(readFileSync(url,'utf8'));
const voices=asset(CURRENT_DEFENDER_VOICE_CATALOGUE),pairs=json(voices);
const attacks=asset(CURRENT_ATTACK_CATALOGUE),bank=recordedCatalogue(json(attacks),attacks.href);
const factions=['crown','forge','grove'];

test('every live family owns two different generated lines with the approved MP3 bytes',()=>{
  const roster=new Set(factions.flatMap(id=>Object.keys(currentFactionData(id).towers)));
  const records=json(new URL('manifest.json',voices)).characters;
  assert.deepEqual(new Set(Object.keys(pairs)),roster);
  assert.deepEqual(new Set(records.map(c=>c.unitId)),roster);
  const hashes=new Set();
  for(const {unitId,lines} of records){
    assert.equal(pairs[unitId].length,2,unitId);
    assert.equal(lines.length,2,unitId);
    assert.equal(new Set(lines.map(l=>l.text.trim().toLowerCase())).size,2,unitId);
    for(const clip of pairs[unitId]){
      const line=lines.find(l=>l.id===clip.id);
      assert.ok(line?.generationId&&line.text.trim(),clip.id);
      const bytes=readFileSync(new URL(clip.url,voices));
      assert.equal(bytes.length,line.bytes,clip.id);
      assert.equal(createHash('sha256').update(bytes).digest('hex'),line.sha256,clip.id);
      hashes.add(line.sha256);
    }
  }
  assert.equal(hashes.size,roster.size*2);
});

for(const faction of factions)test(faction+' Keep and Craft emit exactly one final voice and every rank has a live battle sound',()=>{
  const data=currentFactionData(faction);
  const audio=new AudioManager();
  audio.currentCampaign=true;
  audio.recordedDefenders=bank.defenders;
  audio.gameState={phase:'combat'};
  audio.context={state:'running'};
  const sounds=[];
  audio.battleMix.oneShot=name=>sounds.push(name);
  audio.battleMix.sustain=name=>sounds.push(name);
  let checked=0;
  for(const [family,def] of Object.entries(data.towers))for(let tier=1;tier<=(def.advanced?1:6);tier++){
    const label=family+' '+tier,game=new Game(data,{seed:42}),commits=[];
    game.on((event,p)=>{if(event==='defender-committed')commits.push(p);});
    for(let x=3;x<8;x++)assert.ok(game.place(x,3));
    const recipe=game.recipes.find(r=>r.id===family);
    if(def.advanced)recipe.ingredients.forEach((v,i)=>Object.assign(game.towers[i],v));
    else Object.assign(game.towers[0],{family,tier});
    game.select(game.towers[0].id);
    assert.equal(commits.length,0,label);
    assert.ok(def.advanced?game.craft(recipe.id):game.keep(),label);
    const tower=game.selection;
    assert.equal(commits.length,1,label);
    assert.equal(commits[0].action,def.advanced?'craft':'keep',label);
    assert.equal(commits[0].tower,tower);
    assert.deepEqual([tower.family,tower.tier],[family,tier]);
    assert.ok(pairs[tower.family],label);

    game.phase='combat';
    const {x,z}=tower,enemy=game.combat.spawn('host_01');
    Object.assign(enemy,{x,z:z+1,hp:1e9,maxHp:1e9,speed:0,armor:0,route:[{x,z:z+1},{x,z:z+15}]});
    const stats=towerStats(tower,data),event=stats.damage>0?'shot':'aura-attack';
    const cue=bank.defenders.get(family).cues.find(c=>c.ranks.includes(tier));
    sounds.length=0;
    game.on((type,p)=>{
      if(p.source!==tower)return;
      if((type===event&&!sounds.length)||type==='impact')audio.play(type,p);
    });
    for(let i=0;i<100&&!sounds.length;i++)game.combat.update(.05);
    assert.ok(sounds.length,label);
    if(cue.impact)for(let i=0;i<60&&sounds.length===1;i++)game.combat.update(.05);
    assert.deepEqual(sounds,cue.impact?[cue.shot,'explosion']:[event==='shot'?cue.shot:cue.auraAttack],label);
    assert.ok(bank.effects.has(sounds[0]),label);
    checked++;
  }
  assert.equal(checked,86);
});
