import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {loadCurrentDatasets} from './current-datasets.mjs';
import {towerStats} from '../game/core/math.js';
import {attackVisualStyle} from '../game/render/combat-effects.js';
import {recordedCatalogue} from '../game/audio/recorded-attacks.js';
import basics from '../data/antigravity-basic-models.json' with {type:'json'};
import approval from '../docs/audio/approved-combat-sounds-20261226.json' with {type:'json'};

export function effectReview(id,sha256){
  const approved=Object.hasOwn(approval.effects,id)&&approval.effects[id]===sha256;
  return {approved,status:approved?'approved':'listening-review'};
}

export const NEW_COMBAT_EFFECT_IDS=Object.freeze(["sword","spear","axe","hammer","pickaxe","arrow","heavy_bolt","stone","grenade_throw","musket","cannon","mortar","gatling","claw","ent_slam","web_spit","war_drum","fire_breath","nozzle","fire","electric_arc","storm_spear","nature","arcane","holy","runic_bolt","dagger","fist","dual_blade","ice_spear","magic_arrow","anvil","banshee","explosion"]);
const root=fileURLToPath(new URL('../',import.meta.url)),sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const primary={arrow:'arrow',venomArrow:'arrow',melee:'sword',thrust:'spear',axe:'axe',pick:'pickaxe',hammer:'hammer',runic:'runic_bolt',forge:'hammer',bullet:'musket',bulletRapid:'gatling',shell:'mortar',cannon:'cannon',grenade:'grenade_throw',drum:'war_drum',treeSlam:'ent_slam',web:'web_spit',claw:'claw',flame:'fire_breath',lightning:'electric_arc',stormSpear:'storm_spear',moon:'arcane',roots:'nature',frost:'frost',holy:'holy',arcane:'arcane',stone:'stone',dart:'toxic_canister'};
const byWeapon={'smith-hammer':'anvil','bomb-and-airship':'cannon','ice-spear':'ice_spear','armored-fist':'fist','paired-crescent-blades':'dual_blade',
  dagger:'dagger','flame-nozzle':'nozzle','paired-flame-nozzles':'nozzle','forge-tongs-and-hearth':'nozzle','furnace-and-ground-receivers':'nozzle'};
// The v8 model can carry a different weapon from the family's original animation.
function rankedWeapon(faction,family,tier,stats){
  const style=attackVisualStyle(family,stats);
  const socket=basics.models[`${faction}__${family}-${tier}`]?.socket;
  if(socket==='Sword_Blade')return {...style,weapon:'sword',motion:'sword-slash',kind:'melee'};
  if(socket?.startsWith('Ice_Spear'))return {...style,weapon:'ice-spear',motion:'spear-thrust',kind:'thrust'};
  if(socket==='Dagger_Blade')return {...style,weapon:'dagger'};
  if(socket==='Moonblade_ScytheBlade')return {...style,weapon:'scythe'};
  if(socket==='Dragon_Egg_Core')return {...style,weapon:'dragon-egg'};
  return style;
}
export function currentCombatBindings(datasets=loadCurrentDatasets()){
  const rows=new Map();let rankBindings=0;
  for(const [factionId,data]of Object.entries(datasets))for(const [family,definition]of Object.entries(data.towers)){
    const cues=[];
    for(let tier=1;tier<=(definition.advanced?1:6);tier++){
      const stats=towerStats({family,tier},data),style=rankedWeapon(factionId,family,tier,stats);
      const shot=family==='el_moonwell_seer'?'banshee':style.weapon==='bow'&&stats.type==='magical'?'magic_arrow':
        byWeapon[style.weapon]??(style.kind==='siege'?(style.motion==='catapult-shot'?'stone':'heavy_bolt'):
        style.kind==='arcane'&&style.element==='fire'?'fire':primary[style.kind]);
      assert.ok(shot,`Unmapped authored attack kind ${family}:${tier}:${style.kind}`);
      const cue={ranks:[tier],shot,kind:style.kind,weapon:style.weapon,motion:style.motion,element:style.element};
      if(stats.continuousAttack||style.kind==='flame'||stats.burnAura>0||stats.abilities?.some(a=>a.familyId==='fire-aura')){
        cue.auraAttack=stats.continuousAttack?shot:'fire';
      }
      if(style.kind==='grenade')cue.impact='explosion';
      cues.push(cue);rankBindings++;
    }
    if(rows.has(family)){
      assert.equal(family,'ladyclaire','Only the shared secret character may appear in multiple factions');
      assert.deepEqual(rows.get(family).cues,cues,'Shared Claire must use one stable weapon/voice identity');rows.get(family).factions.push(factionId);continue;
    }
    const effects=[...new Set(cues.flatMap(c=>[c.shot,c.auraAttack,c.impact]).filter(Boolean))];
    rows.set(family,{character_id:family,factions:[factionId],effects,cues});
  }
  assert.equal(rows.size,136);assert.equal(rankBindings,258);
  return [...rows.values()];
}

/** Validate real selections and all preserved bytes before replacing any output. */
export async function buildCurrentCombatAudio({workspace=root,selectionFile=path.join(workspace,'output/audio/attack-foley-current/selected-clips.json'),bindingsOnly=false}={}){
  const directory=path.join(workspace,'public/assets/audio/combat-effects-current'),legacyFile=path.join(workspace,'public/assets/audio/approved-20261011/catalogue.json');
  const selected=JSON.parse(await fs.readFile(selectionFile,'utf8')),clips=selected.clips;
  assert.ok(Array.isArray(clips),'The selected-clip receipt must contain a clips array');
  assert.deepEqual(clips.map(c=>c.id).sort(),[...NEW_COMBAT_EFFECT_IDS].sort(),'All selected attack identities are required exactly once');
  const legacyBytes=await fs.readFile(legacyFile),legacy=JSON.parse(legacyBytes),verified=[],copies=[];
  for(const clip of clips){
    assert.match(clip.sha256||'',/^[a-f0-9]{64}$/);assert.ok(typeof clip.prompt==='string'&&clip.prompt.trim(),'Keep the exact generation prompt');
    assert.ok(Number.isFinite(clip.durationSeconds)&&clip.durationSeconds>0&&clip.durationSeconds<=8,'Require a short real selected SFX duration');
    assert.ok(Number.isFinite(clip.gain)&&clip.gain>0&&clip.gain<=16,'Require the measured finite mix gain without rewriting source audio');
    assert.equal(typeof clip.file,'string');const file=path.resolve(workspace,clip.file),expected=path.join(directory,`foley_${clip.id}.mp3`),relative=path.relative(workspace,file);assert.ok(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative)&&path.extname(file).toLowerCase()==='.mp3','Selected original must be an MP3 inside this workspace');
    const bytes=await fs.readFile(bindingsOnly?expected:file);assert.ok(bytes.length>1000);assert.equal(clip.bytes,bytes.length);assert.equal(sha(bytes),clip.sha256);
    assert.ok(bytes.subarray(0,3).toString()==='ID3'||bytes[0]===255&&(bytes[1]&224)===224,'Selected file must have an MP3 signature');
    verified.push({...clip,sourceFile:relative.replaceAll('\\','/'),url:path.basename(expected),file:path.relative(workspace,expected).replaceAll('\\','/'),...effectReview(clip.id,clip.sha256)});copies.push({file:expected,bytes});
  }
  for(const clip of [...legacy.effects,...legacy.music]){
    const bytes=await fs.readFile(fileURLToPath(new URL(clip.url,pathToFileURL(legacyFile))));assert.equal(sha(bytes),clip.sha256,'Original approved recording changed: '+clip.id);
  }
  const extraMusic=[];
  // The SFX-only receipt predates the studio additions. Keep their approved
  // metadata and verify the referenced bytes when regenerating weapon cues.
  const studio=JSON.parse(await fs.readFile(path.join(directory,'catalogue.json'),'utf8')).music.filter(track=>!legacy.music.some(old=>old.id===track.id));
  for(const track of studio){
    const trackFile=fileURLToPath(new URL(track.url,pathToFileURL(path.join(directory,'catalogue.json'))));
    const bytes=await fs.readFile(trackFile);assert.equal(sha(bytes),track.sha256,'Approved music recording changed: '+track.id);
    extraMusic.push({...track,approved:track.approved!==undefined?!!track.approved:true,status:track.status||'approved'});
  }
  const music=[...legacy.music,...extraMusic];
  const defenders=currentCombatBindings(),revision='attack-foley-'+sha(Buffer.from(JSON.stringify({legacy:sha(legacyBytes),clips:verified.map(c=>[c.id,c.sha256]),music:extraMusic.map(m=>[m.id,m.sha256]),defenders}))).slice(0,12);
  // Both catalogue folders share the same parent; exact legacy relative URLs
  // and every original metadata field remain valid without copying originals.
  const catalogue={schemaVersion:1,revision,music,effects:verified.map(({file,...clip})=>clip),defenders,policy:legacy.policy};
  recordedCatalogue(catalogue,pathToFileURL(path.join(directory,'catalogue.json')).href);
  assert.deepEqual(new Set(defenders.flatMap(row=>row.effects)),new Set(NEW_COMBAT_EFFECT_IDS));assert.equal(catalogue.music.length,music.length);
  const module=`// Current combat bank. Approved original recordings remain exact; includes\n// ${music.length} approved music tracks (menu/build/battle/victory) and ${verified.length} attack sounds with per-recording approval.\nexport const CURRENT_ATTACK_REVISION=${JSON.stringify(revision)};\nexport const CURRENT_ATTACK_CATALOGUE=\`assets/audio/combat-effects-current/catalogue.json?v=\${CURRENT_ATTACK_REVISION}\`;\nexport const CURRENT_ATTACK_TYPE_COUNT=${verified.length};\nexport const CURRENT_ATTACK_MUSIC_COUNT=${music.length};\nexport const CURRENT_ATTACK_REVIEW=Object.freeze({revision:CURRENT_ATTACK_REVISION,expectedEffects:CURRENT_ATTACK_TYPE_COUNT,expectedMusic:CURRENT_ATTACK_MUSIC_COUNT});\n`;
  if(bindingsOnly){
    const prior=JSON.parse(await fs.readFile(path.join(directory,'catalogue.json'),'utf8'));
    assert.deepEqual(catalogue.music,prior.music);
    assert.deepEqual(catalogue.effects,prior.effects);
  }else{
    await fs.mkdir(directory,{recursive:true});
    for(const copy of copies)await fs.writeFile(copy.file,copy.bytes);
  }
  await fs.writeFile(path.join(directory,'catalogue.json'),JSON.stringify(catalogue,null,2)+'\n');
  await fs.writeFile(path.join(workspace,'game/audio/current-attack-assets.js'),module);
  if(bindingsOnly)return {revision,characterFamilies:defenders.length};
  const report={status:'passed',revision,effects:verified.length,newEffects:verified.length,preservedEffects:0,music:music.length,characterFamilies:defenders.length,factionRankBindings:258,uniqueRankBindings:defenders.reduce((n,row)=>n+row.cues.length,0),legacyCatalogueSha256:sha(legacyBytes),catalogueSha256:sha(await fs.readFile(path.join(directory,'catalogue.json'))),selected:verified.map(({id,file,sha256,bytes,durationSeconds})=>({id,file,sha256,bytes,durationSeconds})),originalRecordingsUnchanged:true,newRecordingsHumanApproved:verified.every(c=>c.approved)};
  await fs.mkdir(path.join(workspace,'output/audio/attack-foley-current'),{recursive:true});await fs.writeFile(path.join(workspace,'output/audio/attack-foley-current/bank-build-report.json'),JSON.stringify(report,null,2)+'\n');
  return report;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await buildCurrentCombatAudio({bindingsOnly:process.argv.includes('--bindings-only')}),null,2));
