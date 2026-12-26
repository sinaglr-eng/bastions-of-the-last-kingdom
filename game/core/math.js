import {factionPrimaryBonuses} from './faction-combat.js';
export function seededRandom(seed = 1) {
  let a = seed >>> 0;
  const random = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  random.getState=()=>a;
  random.setState=value=>{if(!Number.isInteger(value)||value<0||value>0xffffffff)throw Error('Invalid random state.');a=value;};
  return random;
}
export function weightedIndex(weights, rng = Math.random) {
  const total = weights.reduce((sum, n) => sum + n, 0);
  if (total <= 0 || weights.some(n => n < 0 || !Number.isFinite(n))) throw new Error('Invalid probability weights');
  let value = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    value -= weights[i];
    if (value < 0) return i;
  }
  return weights.findLastIndex(n => n > 0);
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
import {damageType,canonicalCombatStats,scaleDamageStats} from './combat-rules.js';
import {mvpDamageBonus} from './mvp.js';
// Kept as a compatibility export for old integrations; no current damage
// class or Ranger can bypass all airborne defenses.
export const bypassesAirDefenses = () => false;
export function damageDefenseBreakdown(amount,type,enemy,stats,balance,immunityAuras=null,artifactReduction=0){
  const canonical=damageType(type,stats.type),armor=Math.max(0,(enemy.armor||0)+(enemy.reactiveStacks||0)*(enemy.reactiveArmor||0)-(enemy.armorShred||0))*(1-Math.max(0,Math.min(1,stats.penetration||0)));
  const constant=balance.armorConstant||30,multiplier=constant/(constant+armor);
  const immune=canonical==='physical'&&enemy.physicalImmune||canonical==='magical'&&enemy.magicImmune;
  const breach=canonical==='physical'?enemy.statuses?.breachPhysical:enemy.statuses?.breachMagic;
  const nativeMultiplier=!immune?1:immunityAuras?Math.max(0,Math.min(1,immunityAuras[canonical]?.multiplier||0)):breach?.time>0?breach.multiplier:0;
  const immunityMultiplier=immune?Math.max(nativeMultiplier,Math.max(0,Math.min(.30,artifactReduction))):nativeMultiplier;
  const blockReason=immune&&!(immunityMultiplier>0)?canonical==='physical'?'physical-immunity':'magic-immunity':null;
  return {type:canonical,effectiveArmor:armor,armorMultiplier:multiplier,afterArmor:blockReason?0:immunityAuras?amount*immunityMultiplier*multiplier:amount*multiplier*immunityMultiplier,blockReason,...(immunityAuras?{immunityMultiplier}:{})};
}
export function damageAfterDefense(amount, type, enemy, stats, balance) {
  return damageDefenseBreakdown(amount,type,enemy,stats,balance).afterArmor;
}
export function towerStats(tower, data) {
  const stats = data.towers[tower.family];
  if(!stats.advanced&&stats.levels)return canonicalCombatStats({...stats,...stats.levels[tower.tier-1]});
  const multiplier = stats.advanced ? 1 : data.balance.tierDamage[tower.tier - 1];
  const aura=stats.aura?{...stats.aura,...(stats.aura.hasteGroups?{hasteGroups:{...stats.aura.hasteGroups}}:{})}:null;
  return canonicalCombatStats({...scaleDamageStats(stats,multiplier),...(aura?{aura}:{}),range:stats.range+(stats.advanced?0:data.balance.tierRange[tower.tier-1])});
}
// A synchronous simulation/render pass reads immutable base definitions many
// times. Share only that derived base within the pass. Live positions, support,
// MVP, targets, statuses and RNG are still evaluated by their normal handlers.
// towerStats itself retains its fresh, mutable return-value contract.
const statPasses=new WeakMap();
export function withTowerStatSnapshot(data,read){
  if(statPasses.has(data))return read();
  statPasses.set(data,{byTower:new WeakMap(),byRank:new Map()});try{return read();}finally{statPasses.delete(data);}
}
export function readTowerStats(tower,data){
  const pass=statPasses.get(data);if(!pass)return towerStats(tower,data);
  const definition=data.towers[tower.family],profile=definition?.levels?.[tower.tier-1];
  let row=pass.byTower.get(tower);
  if(!row||row.family!==tower.family||row.tier!==tower.tier||row.definition!==definition||row.profile!==profile){
    const key=`${tower.family}:${tower.tier}`;
    row=pass.byRank.get(key);
    if(!row||row.definition!==definition||row.profile!==profile){
      row={family:tower.family,tier:tower.tier,definition,profile,value:towerStats(tower,data)};
      pass.byRank.set(key,row);
    }
    pass.byTower.set(tower,row);
  }
  return row.value;
}
export function supportBonuses(tower,towers,data) {
  const haste=new Map();let damage=0,range=0,trueStrike=false,controlResistance=0;
  for(const other of towers){
    if(other.state!=='active')continue;
    const definition=readTowerStats(other,data);
    if(definition.factionProfile){for(const a of definition.abilities||[]){if(distance(tower,other)>(a.radius||0))continue;switch(a.familyId){case'attack-speed-aura':haste.set('standard',Math.max(haste.get('standard')||0,a.bonusPercent/100));break;case'damage-aura':damage=Math.max(damage,a.bonusPercent/100);break;case'range-aura':range=Math.max(range,a.rangeBonus);break;case'protection-aura':controlResistance=Math.max(controlResistance,a.protectionPercent/100);break;case'true-strike-aura':trueStrike||=a.evasionIgnorePercent===100;break;}}continue;}
    const aura=definition.aura;
    if(!aura||distance(tower,other)>aura.range)continue;
    if(aura.haste){const key=aura.stackKey==='otomad'?'otomad':'standard';haste.set(key,Math.max(haste.get(key)||0,aura.haste));}
    for(const [key,value]of Object.entries(aura.hasteGroups||{})){const group=key==='otomad'?'otomad':'standard';haste.set(group,Math.max(haste.get(group)||0,value));}
    damage=Math.max(damage,aura.damageBonus||0);range=Math.max(range,aura.rangeBonus||0);
    trueStrike||=!!aura.trueStrike;controlResistance=Math.max(controlResistance,aura.controlResistance||0);
  }
  return {haste:1+[...haste.values()].reduce((a,b)=>a+b,0),damage:1+damage,range,...(trueStrike?{trueStrike}:{}),...(controlResistance?{controlResistance}:{})};
}
export function combatTowerStats(tower,towers,data){
  const bonuses=supportBonuses(tower,towers,data),multiplier=(1+mvpDamageBonus(tower))*bonuses.damage;
  bonuses.haste*=(towers.general?.multiplier('morale-boost')||1)*(1+(tower.state==='active'?towers.artifactEffects?.speed||0:0));
  const stats=factionPrimaryBonuses(scaleDamageStats(readTowerStats(tower,data),multiplier),tower,towers);
  if(stats.damage>0||stats.continuousAttack){const extra=tower.state==='active'?towers.artifactEffects?.range||0:0,tiles=tower.state==='active'?towers.artifactEffects?.rangeTiles||0:0;if(extra||tiles){for(const [effect,radius]of [['burnAura','burnAuraRange'],['slowAura','slowAuraRange'],['armorShredAura','effectRange']])if(stats[effect]&&stats[radius]===undefined)stats[radius]=stats.range;stats.range=Math.max(.5,stats.range*(1+extra)+tiles);}stats.range+=bonuses.range;}
  const commanderRange=tower.state==='active'?towers.general?.rangeBonus||0:0;
  if(commanderRange){
    // A legacy offensive aura may fall back to direct range. Freeze that
    // footprint before extending attacks, without changing support definitions.
    for(const [effect,radius]of [['burnAura','burnAuraRange'],['slowAura','slowAuraRange'],['armorShredAura','effectRange']])if(stats[effect]&&stats[radius]===undefined)stats[radius]=stats.range;
    bonuses.commanderRange=commanderRange;stats.range+=commanderRange;
  }
  if(stats.continuousAttack)stats.continuousAttack={...stats.continuousAttack,dps:stats.continuousAttack.dps*multiplier,...((commanderRange||towers.artifactEffects?.range||towers.artifactEffects?.rangeTiles)?{range:stats.range}:{})};
  const gearResistance=tower.state==='active'?towers.artifactEffects?.controlResistance||0:0;stats.trueStrike||=!!bonuses.trueStrike;
  if(stats.berserkHaste)bonuses.haste*=stats.berserkHaste;if(stats.berserkResistance)bonuses.controlResistance=Math.max(bonuses.controlResistance||0,stats.berserkResistance);if(gearResistance)bonuses.controlResistance=1-(1-(bonuses.controlResistance||0))*(1-gearResistance);return {stats,bonuses,multiplier};
}

// Offensive effect footprints are independent of direct targeting and range support.
export const offensiveAuraRange=(stats,kind)=>kind==='burn'?stats.burnAuraRange??stats.range:kind==='slow'?stats.slowAuraRange??stats.range:stats.effectRange??stats.range;
