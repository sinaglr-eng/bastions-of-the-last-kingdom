import {ENEMY_RULES,enemyRulesFor,enemyNumber,enemyRegenerationPerSecond} from './enemy-rules.js';

const percent=value=>`${enemyNumber(value*100)}%`;

// This is CombatManager.spawn's variant/modifier merge, without allocating a
// live enemy. The guide and upcoming-wave cards can display the same values.
export function configuredWarbandInfo(definition,modifiers={},rules=ENEMY_RULES){
  const selected={...definition,...modifiers.variant};
  const maxHp=selected.hp*(modifiers.hp||1);
  const enemy={...selected,hp:maxHp,maxHp,armor:selected.armor+(modifiers.armor||0),speed:selected.speed*(modifiers.speed||1)};
  delete enemy.resists;const traitDetails=warbandTraitDetails(enemy,rules);
  return {name:enemy.name,...(enemy.visualAsset?{visualAsset:enemy.visualAsset}:{}),maxHp,armor:enemy.armor,speed:enemy.speed,flying:!!enemy.flying,traits:traitDetails.map(trait=>trait.text),traitDetails};
}

export function warbandVariantInfo(definition,modifiers={}){
  return (definition.variants||[{}]).map(variant=>configuredWarbandInfo(definition,{...modifiers,variant}));
}

// Summarize actual live and queued invaders separately by their effective
// variant/stat profile. This is remaining composition, not a forced wave ratio.
export function currentWarbandInfo(game) {
  const rules=enemyRulesFor(game),rows=new Map(),types=new Set(game.wave.groups.map(group=>group.type));
  const add=(type,info,source)=>{
    const key=JSON.stringify([type,info.visualAsset,info.name,info.maxHp,info.armor,info.speed,info.flying,info.traitDetails]);
    if(!rows.has(key))rows.set(key,{type,count:0,liveCount:0,queuedCount:0,...info});
    const row=rows.get(key);row.count++;row[source+'Count']++;
  };
  for(const type of types){
    for(const enemy of game.combat.enemies)if(enemy.type===type&&!enemy.dead){
      const traitDetails=warbandTraitDetails(enemy,rules);
      add(type,{name:enemy.name,...(enemy.visualAsset?{visualAsset:enemy.visualAsset}:{}),maxHp:enemy.maxHp,armor:enemy.armor,speed:enemy.speed,flying:!!enemy.flying,traits:traitDetails.map(trait=>trait.text),traitDetails},'live');
    }
    for(const queued of game.combat.spawnQueue)if(queued.type===type)add(type,configuredWarbandInfo({...game.data.enemies[type],type},queued.modifiers,rules),'queued');
  }
  if(rows.size||game.phase==='combat')return [...rows.values()];
  // Before any actual selection exists, callers may request configured stats.
  return game.wave.groups.map(group=>({type:group.type,count:group.count,liveCount:0,queuedCount:0,...configuredWarbandInfo({...game.data.enemies[group.type],type:group.type},{...game.wave,...group},rules)}));
}

export function warbandTraits(enemy) {
  return warbandTraitDetails(enemy).map(trait=>trait.text);
}

// Explicit keys pair a description with the same silhouette used in combat.
export function warbandTraitDetails(enemy,R=ENEMY_RULES) {
  const traits=[];
  const add=(text,kind,compact)=>traits.push({text,kind,compact});
  if(enemy.magicImmune)add('Immune to Magical damage, poison, burning and healing block; only Holy damage bypasses this immunity','magicImmune','Magical immunity');
  if(enemy.physicalImmune)add('Immune to Physical damage, slowing and freezing; only Holy damage bypasses this immunity','physicalImmune','Physical immunity');
  if(enemy.regen>0)add(`Regenerates ${percent(enemy.regen)} maximum health/s (${enemyNumber(enemyRegenerationPerSecond(enemy))} HP/s) · healing block prevents regeneration`,'regen',`Regeneration – ${percent(enemy.regen)} max HP/s`);
  if(enemy.evasion>0)add(`${percent(enemy.evasion)} chance to evade Physical, Magical and Holy direct hits · True Strike bypasses evasion`,'evasion',`Evasion – ${percent(enemy.evasion)} dodge chance`);
  if(enemy.refraction>0)add(`${enemyNumber(enemy.refraction)} hit-blocking shields · regenerate ${R.refraction.period}s after the final charge is spent · damage-over-time and auras bypass shields`,'refraction',`Refraction – blocks ${enemyNumber(enemy.refraction)} ${enemy.refraction===1?'hit':'hits'}`);
  if(enemy.krakenShell>0)add(`Shell blocks ${enemyNumber(enemy.krakenShell)} damage per direct hit, including Holy damage`,'krakenShell',`Kraken Shell – blocks ${enemyNumber(enemy.krakenShell)} damage/hit`);
  if(enemy.reactiveArmor>0)add(`Reactive armor · +${enemyNumber(enemy.reactiveArmor)} armor per direct hit · maximum ${R.reactive.maxStacks} stacks (${enemyNumber(enemy.reactiveArmor*R.reactive.maxStacks)} armor) · decays ${R.reactive.decayPerSecond} stacks/s`,'reactive',`Reactive Armor – +${enemyNumber(enemy.reactiveArmor)} armor/hit`);
  if(enemy.recharge>0)add(`Restores ${percent(enemy.recharge)} missing health every ${R.recharge.period}s · healing block prevents recharge`,'recharge',`Health Recharge – ${percent(enemy.recharge)} missing HP/${R.recharge.period}s`);
  if(enemy.stealth||enemy.cloakDaggers){
    const cloak=enemy.stealth?'Cloaked continuously':`Cloaked for ${R.cloak.hiddenDuration}s, visible for ${R.cloak.period-R.cloak.hiddenDuration}s, every ${R.cloak.period}s`;
    add(`${cloak} · revealed within ${R.reveal.checkpointRadius} tiles of checkpoints, ${R.reveal.defenderRadius} of defenders, or ${R.reveal.clericRadius} of Clerics (detector abilities may reach farther)`,'stealth',enemy.stealth?'Stealth – permanent cloak':`Cloak – hidden ${R.cloak.hiddenDuration}s/${R.cloak.period}s`);
  }
  if(enemy.disarm)add(`Disarms defenders within ${R.disarm.radius} tiles for ${R.disarm.duration}s every ${R.disarm.period}s · control resistance shortens duration`,'disarm',`Disarm – ${R.disarm.duration}s`);
  if(enemy.blink>0)add(`Blinks ${enemyNumber(enemy.blink)} tiles every ${R.blink.period}s`,'blink',`Blink – ${enemyNumber(enemy.blink)} tiles`);
  if(enemy.rush>0)add(`Blood rush · ×${enemyNumber(enemy.rush)} speed for ${R.rush.duration}s every ${R.rush.period}s`,'rush',`Blood Rush – ×${enemyNumber(enemy.rush)} speed`);
  if(enemy.hasteAura>1)add(`Invaders within ${R.support.radius} tiles gain ${percent(enemy.hasteAura-1)} movement speed for ${R.support.hasteDuration}s every ${R.support.hastePeriod}s`,'hasteAura',`Haste Aura – +${percent(enemy.hasteAura-1)}`);
  if(enemy.untouchable>0)add(`Dread · a defender dealing actual HP damage loses ${percent(enemy.untouchable)} attack speed for ${R.dread.duration}s, regardless of range · owned DOT and secondary hits refresh it; no stacking · control resistance reduces slowing`,'untouchable',`Dread – −${percent(enemy.untouchable)} attack speed`);
  if(enemy.thief>0)add(`Steals ${enemyNumber(enemy.thief)} gold on reaching the keep`,'thief',`Gold Theft – steals ${enemyNumber(enemy.thief)} gold`);
  if(enemy.type==='shaman')add(`Invaders within ${R.support.radius} tiles gain ${percent(R.support.shamanHaste-1)} movement speed continuously`,'hasteAura',`Haste Aura – +${percent(R.support.shamanHaste-1)}`);
  if(enemy.type==='berserker')add(`Below ${percent(R.rush.berserkerThreshold)} health · ×${R.rush.berserkerSpeed} movement speed`,'berserk',`Berserk – low HP: ×${R.rush.berserkerSpeed} speed`);
  if(enemy.type==='sapper')add(`Scorches barricades within ${R.sapper.radius} tiles for ${R.sapper.duration}s · defenders within ${R.sapper.defenderRadius} tiles of each scorched barricade lose ${percent(R.sapper.attackPenalty)} attack speed`,'scorch',`Scorch – −${percent(R.sapper.attackPenalty)} attack speed`);
  return traits;
}

export function bossHealth(game) {
  if(!game.wave.boss)return null;
  const living=game.combat.enemies.filter(e=>e.boss&&!e.dead);
  let hp=living.reduce((sum,e)=>sum+Math.max(0,e.hp),0),maxHp=living.reduce((sum,e)=>sum+e.maxHp,0);
  for(const queued of game.combat.spawnQueue){
    const enemy={...game.data.enemies[queued.type],...queued.modifiers?.variant};
    if(!enemy.boss)continue;
    const health=enemy.hp*(queued.modifiers?.hp||1);hp+=health;maxHp+=health;
  }
  return {hp:Math.ceil(hp),maxHp:Math.ceil(maxHp),approaching:!living.length&&hp>0};
}

export function builtTowerCount(towers,family,tier=null) {
  return towers.filter(t=>t.state==='active'&&t.family===family&&(tier===null||t.tier===tier)).length;
}
