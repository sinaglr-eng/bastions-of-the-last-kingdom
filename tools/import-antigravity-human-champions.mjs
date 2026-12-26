import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {currentFactionData} from '../game/core/current-data.js';

const root='Antigravity_3Dmodels_V01/';
const manifest=readFileSync(root+'handoff/human-champions-codex-handoff.json');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {handoffId,status,faction,count,champions}=JSON.parse(manifest);
assert.equal(handoffId,'antigravity-human-champions-v7-20261226');
assert.equal(status,'approved_ready_for_integration');
assert.equal(faction,'crown');
const data=currentFactionData(faction);
const entries=data.defenderAssets.filter(a=>data.towers[a.family].advanced);
assert.equal(count,38);
assert.equal(entries.length,count);
assert.equal(champions.length,count);
const revision='antigravity-human-champions-v7';
const destination='public/assets/factions/'+revision+'/crown/';
// Resolve unique mesh prefixes to exact exported names before skin batching.
const sockets={
  rimewatch:'Frostsword_Blade',frostblade:'IceLance_Head',roseguard:'Lance_Head',
  highking:'IceGreatsword_Blade',crownofages:'RoyalBlade_IceBlade',
  thornwarden:'RecurveBow_Limbs',verdantguard:'Bow_Limbs',tempest:'Staff_MainCrystal',
  stormcitadel:'StormBow_Limbs',embercrown:'HeldBrazier_FlameMain',worldfire:'FireStaff_Crystal',
  starfall:'Beak_Hook_Tip',thunderheart:'Staff_MainCrystal',phoenix:'Staff_MainCrystal',
  greenheart:'Codex_076_Staff',eldergrove:'Codex_107_Staff',kingsreach:'Codex_020_Ballista',
  sunward:'Codex_053_Weapon',winterhold:'Hammer_Head',dawnspire:'Hammer_Head',
  royalmarshal:'Codex_002_Bomb',stonewarden:'Cat_WoodenBowl',wyvernhunter:'RecurveBow_Limbs',
  royalarsenal:'StormBow_Limbs',rangermentor:'Codex_050_Nature Spirit',kingdomprotector:'Hammer_Head',
  mothernature:'DruidStaff_Emerald',royalranger:'RecurveBow_Limbs',kingsrangerguard:'RecurveBow_Limbs',
  elvenking:'RecurveBow_Limbs',fireballista:'FireBolt_SurgeCore',emeraldgolem:'Codex_001_Golem',
  griffinbomber:'MainCannon_MuzzleGoldLip',mechanicalgolem:'Barrel_TopC_MuzzleGoldLip',
  monk:'Codex_088_Weapon',archbishop:'Crozier_SunCore_Glow',archangel:'FrostSword_Blade',ladyclaire:'Claire_ScepterCoreAmber'
};
const models={},files=[];
for(const {family,file} of entries){
  const key='crown__'+family;
  const unit=champions.find(c=>c.subjectId===key);
  assert.equal(unit?.approvalStatus,'approved',key);
  assert.equal(unit.familyId,family);
  assert.equal(unit.targetRegistryAsset,file);
  const source='models/Humans/'+key+'.glb';
  assert.equal(unit.sourceGlb,root+source);
  const raw=readFileSync(unit.sourceGlb);
  assert.equal(raw.length,unit.glbBytes,key);
  assert.equal(sha(raw),unit.sha256,key);
  assert.equal(raw.toString('ascii',0,4),'glTF');
  const gltf=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
  assert.ok(gltf.skins[0].joints.length>0,key);
  assert.deepEqual(gltf.animations.map(a=>a.name).sort(),['Attack','Idle'],key);
  const matches=gltf.nodes.filter(n=>n.mesh!=null&&n.skin!=null&&n.name.startsWith(sockets[family]));
  assert.equal(matches.length,1,key);
  const {attackReleasePhase:release,facing,magicGlowMaterials,fireFlickerMaterials,sha256}=unit;
  assert.ok(release>0&&release<1&&['+Z','-Z'].includes(facing),key);
  for(const name of [...magicGlowMaterials,...fireFlickerMaterials]){
    assert.ok(gltf.materials.some(m=>m.name===name&&m.emissiveFactor?.some(v=>v>0)),key+' '+name);
  }
  const packed=gzipSync(raw,{level:9,mtime:0});
  models[key]={socket:matches[0].name,release,facing,magicGlowMaterials,fireFlickerMaterials,
    sha256,bytes:raw.length,packedSha256:sha(packed),packedBytes:packed.length,source};
  files.push([destination+family+'.glb.gz',packed]);
}
assert.equal(Object.keys(models).length,count);
mkdirSync(destination,{recursive:true});
for(const [file,packed] of files)writeFileSync(file,packed);
writeFileSync('data/antigravity-human-champions.json',JSON.stringify({revision,handoffId,manifestSha256:sha(manifest),models},null,2)+'\n');
console.log('Verified and packed',files.length,'Human champions.');
