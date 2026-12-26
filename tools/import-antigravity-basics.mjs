import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {gzipSync} from 'node:zlib';

const source='Antigravity_3Dmodels_V01';
const revision='antigravity-basics-v8';
const catalog=JSON.parse(readFileSync(join(source,'gallery/catalog.json')));
const registry=JSON.parse(readFileSync('data/factions-v060.json'));
const sizing=JSON.parse(readFileSync('data/defender-presentation-v3.json'));
const sha=b=>createHash('sha256').update(b).digest('hex');
// Names refer to the authored meshes. Some weapon heads change with rank.
const equipment={
  soldier:['Spear_Head','Sword_Blade'],archer:['Arrow_Fletch_1'],mage:['Staff_ArcaneCrystal'],
  druid:['Staff_Leaf_Main','Staff_Leaf_Center','Staff_GoldTip'],cleric:['Staff_Cross_V'],runebreaker:['Hammer_Head'],
  frostwarden:['Ice_Spearhead','Ice_SpearCollar'],stormcaller:['Lightning_Bolt_Main','Lightning_Bolt_Center'],
  dw_shieldguard:['Axe_Blade'],dw_musketeer:['Musket_MuzzleCollar'],dw_runesmith:['RuneHammer_Head'],
  dw_boarrider:['Spear_Blade'],dw_grenadier:['MainBomb_Sphere'],dw_engineer:['Pickaxe_Blade_R'],
  dw_griffinhandler:['Griffin_UpperBeak'],dw_furnacetender:['ForgeHammer_Head'],
  el_moonblade:['Saber_Blade'],el_grove_archer:['Elven_Bow_Grip'],el_spark_adept:['StormSpear_CenterBlade'],
  el_sealweaver:['ShamanStaff_BoneMoon'],el_drow_cinder:['Spider_Fang_+1'],
  el_drow_blade:['Dagger_Blade','Scimitar_Blade','Katana_Blade','Moonblade_ScytheBlade'],el_drow_acolyte:['MoonStaff_Crystal'],el_dragon_keeper:['Dragon_Egg_Core','Crook_Hook']
};
const units=catalog.units.filter(u=>u.group==='Basic Defenders');
const byId=new Map(units.map(u=>[u.subjectId,u]));
assert.equal(units.length,144);
assert.equal(byId.size,144);
const models={},scale={};
for(const faction of registry.factions){
  const heights=[];
  for(const entry of faction.assets.filter(a=>faction.units.some(u=>u.id===a.family&&u.kind==='basic'))){
    const key=faction.id+'__'+entry.family+'-'+entry.tier,unit=byId.get(key);
    assert.ok(unit?.generated&&unit.facing==='+Z',key);
    const raw=readFileSync(join(source,unit.glbPath));
    assert.equal(raw.length,unit.glbBytes,key);
    const gltf=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
    assert.ok(gltf.skins?.length&&['Attack','Idle'].every(name=>gltf.animations.some(c=>c.name===name)),key);
    const socket=equipment[unit.familyId].find(name=>gltf.nodes.some(n=>n.name===name&&n.mesh!=null));
    assert.ok(socket,'No weapon surface for '+key);
    const release=unit.animations.find(a=>a.name==='Attack').releasePhase;
    assert.ok(release>0&&release<1,key);
    const file='assets/factions/'+revision+'/'+faction.id+'/'+entry.family+'-'+unit.rank+'.glb';
    const packed=gzipSync(raw,{level:9,mtime:0});
    mkdirSync(dirname(join('public',file)),{recursive:true});
    writeFileSync(join('public',file+'.gz'),packed);
    models[key]={socket,release,sha256:sha(raw),bytes:raw.length,packedSha256:sha(packed),packedBytes:packed.length,source:unit.glbPath};
    heights.push(unit.metrics.boundsSize[2]);
  }
  assert.equal(heights.length,48,faction.id);
  heights.sort((a,b)=>a-b);
  const reference=sizing.references.find(r=>r.factionId===faction.id).median;
  scale[faction.id]=reference/((heights[23]+heights[24])/2);
}
writeFileSync('data/antigravity-basic-models.json',JSON.stringify({revision,scale,models},null,2)+'\n');
console.log('Packed',Object.keys(models).length,'Antigravity GLBs with their original skins, textures and animation clips.');
