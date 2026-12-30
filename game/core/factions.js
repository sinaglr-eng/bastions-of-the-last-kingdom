import {fr002HumanStats} from './fr002-registry.js';
import {fr003HumanStats} from './fr003-registry.js';
import {fr005HumanStats} from './fr005-registry.js';
import {fr013HumanStats} from './fr013-registry.js';
export const FACTIONS=Object.freeze([
 {id:'crown',name:'Human',specialty:'Versatile',sceneWidth:1660,sceneHeight:948,scene:'assets/ui/faction-scenes-v062/crown-march.webp',description:'Versatile defenders combining Physical, Magical and Holy damage. Flexible champions adapt to many threats.'},
 {id:'forge',name:'Dwarves',specialty:'Physical damage',sceneWidth:1660,sceneHeight:948,scene:'assets/ui/faction-scenes-v062/forge-march.webp',description:'Physical damage specialists. Heavy weapons, sturdy warriors and powerful machines break through enemy lines.'},
 {id:'grove',name:'Elves',specialty:'Magical damage',sceneWidth:1659,sceneHeight:948,scene:'assets/ui/faction-scenes-v062/grove-march.webp',description:'Magical damage specialists. Elemental spells, lunar magic and battlefield control overwhelm the enemy.'}
]);
export const factionName=id=>FACTIONS.find(f=>f.id===id)?.name||'Faction not recorded';
export function factionProfile(profile){
 const s={...profile,factionProfile:true,description:profile.abilities.map(a=>a.text).join(' '),listedDamage:profile.damage,projectileSpeed:18,projectileEffect:profile.type,abilities:profile.abilities||[]};
 const get=id=>s.abilities.find(a=>a.familyId===id),aura={range:0};
 for(const [id,key,param,scale]of [['armor-penetration','penetration','armorIgnorePercent',.01],['armor-reduction','shred','armorReduction',1],['slow','slow','slowPercent',.01],['visibility','detectionRange','radius',1],['multishot','multishot','targets',1],['slow-aura','slowAura','slowPercent',.01],['armor-reduction-aura','armorShredAura','armorReduction',1]]){const a=get(id);if(a)s[key]=a[param]*scale;}
 if(get('slow'))s.slowDuration=get('slow').duration;
 if(get('slow-aura'))s.slowAuraRange=get('slow-aura').radius;
 if(profile.fr002&&get('slow-aura'))s.slowAuraGroundOnly=!!get('slow-aura').groundOnly;
 if(get('armor-reduction-aura'))s.effectRange=get('armor-reduction-aura').radius;
 for(const [id,key,param,scale]of [['attack-speed-aura','haste','bonusPercent',.01],['damage-aura','damageBonus','bonusPercent',.01],['range-aura','rangeBonus','rangeBonus',1],['protection-aura','controlResistance','protectionPercent',.01]]){const a=get(id);if(a){aura[key]=a[param]*scale;aura.range=Math.max(aura.range,a.radius);}}
 if(aura.range)s.aura=aura;
 const aim=get('true-strike-aura');if(aim)s.aura={...s.aura,range:Math.max(s.aura?.range||0,aim.radius),trueStrike:aim.evasionIgnorePercent===100};
 return s;
}
export function createFactionData(current,registry,id,{elfAirTargeting=!!registry.fr008}={}){
 const f=registry.factions.find(f=>f.id===id);if(!f||!FACTIONS.some(f=>f.id===id))throw Error('Choose a valid faction.');
 const towers={};
 for(const u of f.units){
  const original=current.towers[u.id],human=id==='crown'||u.id==='ladyclaire';
  if(human&&!original)throw Error('Human combat identity missing: '+u.id);
  const advanced=u.kind!=='basic',levels=human?structuredClone(original.levels):u.profiles.map(factionProfile);
  towers[u.id]={...(human?structuredClone(original):factionProfile(u.profiles[0])),name:u.name,short:u.name,unitCode:u.code,advanced,weight:advanced?0:1,classification:u.classification,factionId:id,role:u.role,description:human?original.description:u.profiles[0].abilities.map(a=>a.text).join(' '),color:human?original.color:id==='forge'?'#b27b45':'#679882',icon:human?original.icon:'shield',...(advanced?{}:{levels})};
 }
 if(registry.fr002)for(const u of f.units){const t=towers[u.id];if(id==='crown'||u.id==='ladyclaire'){if(t.levels)t.levels=t.levels.map((s,i)=>fr002HumanStats(s,u.profiles[i]));else Object.assign(t,fr002HumanStats(t,u.profiles[0]));}}
 if(registry.fr003)for(const u of f.units){const t=towers[u.id];if(id==='crown'||u.id==='ladyclaire'){if(t.levels)t.levels=t.levels.map((s,i)=>fr003HumanStats(s,u.profiles[i]));else Object.assign(t,fr003HumanStats(t,u.profiles[0]));}}
 if(registry.fr005)for(const u of f.units){const t=towers[u.id];if(id==='crown'||u.id==='ladyclaire'){if(t.levels)t.levels=t.levels.map((s,i)=>fr005HumanStats(s,u.profiles[i]));else{const updated=fr005HumanStats(t,u.profiles[0]);if(updated!==t){for(const key of Object.keys(t))if(!Object.hasOwn(updated,key))delete t[key];Object.assign(t,updated);}}}}
 if(registry.fr013&&id==='crown')for(const u of f.units){
  const t=towers[u.id];
  if(t.levels)t.levels=t.levels.map((s,i)=>fr013HumanStats(s,u.profiles[i]));
  else towers[u.id]=fr013HumanStats(t,u.profiles[0]);
 }
 if(id==='grove'&&elfAirTargeting){
  for(const tower of Object.values(towers)){
   if(tower.groundOnly)tower.groundOnly=false;
   for(const level of tower.levels||[])if(level.groundOnly)level.groundOnly=false;
  }
 }
 const recipes=id==='crown'?structuredClone(current.recipes):f.units.filter(u=>u.kind!=='basic').map(u=>({id:u.id,level:1,stage:u.classification,currentRoundOnly:u.id==='ladyclaire'||!!u.currentRoundOnly,ingredients:u.recipe.map(i=>({family:i.id,tier:i.rank}))}));
 if(registry.fr013&&id==='crown')for(const recipe of recipes){
  const unit=f.units.find(u=>u.id===recipe.id);
  recipe.ingredients=unit.recipe.map(i=>({family:i.id,tier:i.rank}));
 }
 for(const r of recipes){if(!towers[r.id]||!r.ingredients?.length)throw Error('Invalid faction recipe.');for(const i of r.ingredients)if(!towers[i.family]||!Number.isInteger(i.tier)||i.tier<1||i.tier>(towers[i.family].advanced?1:6))throw Error('Foreign or invalid ingredient.');}
 if(Object.values(towers).filter(t=>!t.advanced).length!==8||recipes.length!==38||f.assets.length!==86)throw Error('Incomplete faction package.');
 return {...current,...(registry.fr013?{fr013:true}:{}),towers,recipes,factionId:id,factionName:factionName(id),rulesetRevision:registry.revision,...(id==='grove'&&elfAirTargeting?{elfAirTargeting:true}:{}),...(registry.fr002?{fr002:true}:{}),...(registry.fr003?{fr003:true}:{}),...(registry.fr004?{fr004:true}:{}),...(registry.fr005?{fr005:true}:{}),...(registry.fr006?{fr006:true}:{}),...(registry.fr007?{fr007:true}:{}),...(registry.fr008?{fr008:true}:{}),contentManifestId:'approved-faction-models-v3-20261030',defenderAssets:f.assets};
}
