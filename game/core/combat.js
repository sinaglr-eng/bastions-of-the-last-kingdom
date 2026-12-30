import {activeAttackStatuses,newAttackStatuses} from './attack-feedback.js';
import {artifactEffects,artifactDamageMultiplier,updateArtifactDots,artifactDeath,artifactPrimaryContact,refreshArtifactTimedStatuses,applyArtifactTimedStatus,applyArtifactAwareNativeControl} from './artifact-combat.js';
import {usesArtifactRulesV3} from './artifacts.js';
import {updateFactionTower,factionImpact} from './faction-combat.js';
import {fr002DamageResolved,flushFr002Pulses,applyCanonicalControlContact} from './fr002-combat.js';
import {skyHuntAura,skyHuntSlow} from './sky-hunt.js';
import {immunityAuraCoverage} from './immunity-auras.js';
import {distance,damageDefenseBreakdown,readTowerStats as towerStats,combatTowerStats,offensiveAuraRange} from './math.js';
import {enemyRevealed} from './visibility.js';
import {enemyRulesFor,enemyDisarmActive} from './enemy-rules.js';
import {damageType,effectDamageType,statusEffectAllowed,statusImmunityTransmission,attackTargetAllowed,slowAuraApplies} from './combat-rules.js';

const poisonStatus=applications=>{
  return {dps:applications.reduce((sum,application)=>sum+application.dps,0),time:Math.max(...applications.map(application=>application.time)),stacks:applications.length,applications};
};

export class CombatManager {
  constructor(game) {this.game=game;this.enemies=[];this.projectiles=[];this.spawnQueue=[];this.elapsed=0;this.serial=0;this.shotSerial=0;this.spawned=0;this.total=0;}
  get rules(){return enemyRulesFor(this.game);}
  start(wave) {
    this.fr002Pulses?.clear();
    this.enemies=[];this.projectiles=[];this.spawnQueue=[];this.elapsed=0;this.spawned=0;
    this.game.mvp?.startWave();
    let time=0.25;
    for(const group of wave.groups) {
      const variants=this.game.data.enemies[group.type].variants;
      const modifiers={...wave,...group};
      for(let i=0;i<group.count;i++){
        // Each queued invader gets its own seeded choice. An explicit preview
        // or scenario variant is preserved without consuming another roll.
        const variant=Object.hasOwn(modifiers,'variant')?modifiers.variant:variants?.[Math.floor(this.game.rng()*variants.length)];
        this.spawnQueue.push({time,type:group.type,modifiers:{...modifiers,variant:variant?structuredClone(variant):variant}});time+=group.interval;
      }
    }
    this.total=this.spawnQueue.length;
    if(wave.interleave){
      let offset=0;
      const queues=wave.groups.map(group=>{const start=offset;offset+=group.count;return this.spawnQueue.slice(start,offset);});
      this.spawnQueue=[];
      let at=.25;
      const longest=Math.max(0,...queues.map(queue=>queue.length));
      for(let i=0;i<longest;i++)for(const queue of queues){
        const item=queue[i];if(!item)continue;
        item.time=at;at+=item.modifiers.interval;this.spawnQueue.push(item);
      }
    }
    for(const t of this.game.towers){t.cooldown=0;t.melancholy=0;t.melancholyUntil=0;delete t.dread;delete t.weaponCycleState;delete t.factionClocks;delete t.executionReadyAt;t.factionReleases=0;}
  }
  spawn(type,modifiers={}) {
    const base={...this.game.data.enemies[type],...modifiers.variant};
    const route=(base.flying?this.game.grid.checkpoints:this.game.grid.route).map(p=>({...p}));
    let pathLength=0;for(let i=1;i<route.length;i++)pathLength+=distance(route[i-1],route[i]);
    const enemy={...structuredClone(base),id:++this.serial,type,maxHp:base.hp*(modifiers.hp||1),hp:base.hp*(modifiers.hp||1),speed:base.speed*(modifiers.speed||1),armor:base.armor+(modifiers.armor||0),...route[0],route,pathLength,pathIndex:1,traveled:0,statuses:{},dead:false,hit:0,shields:base.refraction||0,shieldReadyAt:null,shieldClock:null,rechargeClock:this.rules.recharge.period,blinkClock:this.rules.blink.period,reactiveStacks:0,cloaked:!!(base.stealth||base.cloakDaggers)};
    if(modifiers.healthScaleLog)enemy.healthScaleLog=modifiers.healthScaleLog;
    delete enemy.resists;
    this.enemies.push(enemy);this.spawned++;this.game.emit('spawn',{enemy});return enemy;
  }
  isRevealed(enemy){return enemyRevealed(enemy,this.game);}
  canSee(enemy,tower){return enemyRevealed(enemy,this.game,tower);}
  targetList(tower,stats) {
    const candidates=this.enemies.filter(e=>!e.dead&&this.canSee(e,tower)&&attackTargetAllowed(stats,e)&&distance(tower,e)<=stats.range);
    const priority=tower.priority||'first';
    const sorters={first:(a,b)=>b.traveled/b.pathLength-a.traveled/a.pathLength,last:(a,b)=>a.traveled/a.pathLength-b.traveled/b.pathLength,strongest:(a,b)=>b.hp-a.hp,weakest:(a,b)=>a.hp-b.hp,fastest:(a,b)=>b.speed-a.speed,slowest:(a,b)=>a.speed-b.speed};
    const ordered=candidates.sort(sorters[priority]||sorters.first),effect=stats.spreadEffect;
    if(!effect)return ordered;
    // Pending projectiles reserve their effect so rapid or allied shots spread first.
    const unmarked=ordered.filter(e=>!(e.statuses?.[effect]?.time>0)&&this.statusTransmission(e,effect)>0);
    const untouched=unmarked.filter(e=>!this.projectiles.some(s=>s.progress<1&&s.target===e&&(effect==='poison'?(s.stats.poisonDps||s.stats.poison):effect==='regenReduction'?s.stats.abilities?.some(a=>a.familyId==='anti-regeneration'):s.stats.shred)));
    if(untouched.length)return [...untouched,...ordered.filter(e=>!untouched.includes(e))];
    // Wait for the last unmarked targets' shots to land before ordinary targeting.
    return unmarked.length?[]:ordered;
  }
  statusTransmission(enemy,key){
    if(statusEffectAllowed(enemy,key))return 1;
    const {data,towers}=this.game;
    return data.fr013?statusImmunityTransmission(enemy,key,immunityAuraCoverage(enemy,towers,data),data):0;
  }
  effectiveSlow(enemy,{skyAuras=null}={}){
    refreshArtifactTimedStatuses(this,enemy);
    const transmission=this.statusTransmission(enemy,'slow');
    let slow=Math.max(enemy.statuses.slow?.time>0?enemy.statuses.slow.amount:0,enemy.statuses.gazeSlow?.time>0?enemy.statuses.gazeSlow.amount:0);
    for(const tower of this.game.towers)if(tower.state==='active'&&!tower.attackPaused){const stats=towerStats(tower,this.game.data);if(slowAuraApplies(stats,enemy,transmission)&&distance(tower,enemy)<=offensiveAuraRange(stats,'slow'))slow=Math.max(slow,stats.slowAura*transmission);}
    const coverage=this.game.data.fr008&&enemy.flying&&enemy.physicalImmune?immunityAuraCoverage(enemy,this.game.towers,this.game.data):null,context={data:this.game.data,towers:this.game.towers,immunityCoverage:coverage};
    const sky=skyAuras||(this.game.data.fr005?this.game.towers.filter(t=>t.state==='active').map(tower=>({tower,stats:towerStats(tower,this.game.data)})).filter(({stats})=>skyHuntAura(stats)):[]);
    for(const {tower,stats}of sky)slow=Math.max(slow,skyHuntSlow(stats,tower,enemy,context));
    if(enemy.boss)slow*=this.game.data.balance.bossSlowMultiplier??.5;
    return Math.max(slow,this.game.general?.slow||0);
  }
  prepareArmor(enemy){
    refreshArtifactTimedStatuses(this,enemy);
    enemy.armorShred=Math.max(enemy.statuses.shred?.amount||0,enemy.statuses.artifactShred?.amount||0);
    for(const tower of this.game.towers)if(tower.state==='active'){
      const stats=towerStats(tower,this.game.data);
      if(!tower.attackPaused&&stats.armorShredAura&&distance(tower,enemy)<=offensiveAuraRange(stats,'armor'))enemy.armorShred=Math.max(enemy.armorShred,stats.armorShredAura);
    }
    // Old test setups or integrations cannot restore the removed MVP armor aura.
    delete enemy.mvpArmorReduction;
  }
  damage(enemy,amount,type,stats={},source){return this.resolveDamage(enemy,amount,type,stats,source).appliedDamage;}
  finishDeath(enemy,{type,visible,source,commanderSkill,artifactTransfer=false}={}){
    if(enemy.dead||enemy.hp>0)return false;
    enemy.dead=true;this.game.economy.reward(0,enemy.xp);this.game.kills++;this.game.rewardBossCommandPoints(enemy);
    this.game.awardWaveScore(enemy.boss?500:10);if(source&&source.kind!=='commander')source.kills++;
    artifactDeath(this,enemy,{transfer:artifactTransfer});this.game.emit('death',{enemy,type,visible,...(commanderSkill?{source,commanderSkill}:{})});return true;
  }
  resolveCommanderDamage(enemy,amount,commanderSkill='decisive-strike'){
    const source={kind:'commander',skill:commanderSkill};
    const result={enemy,source,commanderSkill,type:'true',effect:'commander',requestedDamage:amount,beforeDefense:amount,effectiveArmor:0,armorMultiplier:1,afterArmor:amount,shellBlock:0,afterShell:amount,appliedDamage:0,effectiveDamage:0,blockReason:null,directHit:false,critical:false,visible:this.isRevealed(enemy),contact:false};
    if(this.game.phase!=='combat'||enemy.dead||!(enemy.hp>0)||!Number.isFinite(amount)||amount<=0){result.blockReason='invalid';return result;}
    // This run-level intervention is already expressed in the enemy's actual
    // stored HP space, including Endless normalization. No defense, proc,
    // attacker multiplier, status application or combat RNG participates.
    result.contact=true;result.appliedDamage=amount;result.effectiveDamage=Math.min(amount,enemy.hp);
    enemy.hp=Math.max(0,enemy.hp-amount);enemy.hit=.16;
    this.game.emit('hit',{enemy,source,commanderSkill,type:'true',effect:'commander',damage:amount,effectiveDamage:result.effectiveDamage,directHit:false,visible:result.visible});
    this.game.emit('damage-trace',result);
    this.finishDeath(enemy,{type:'true',visible:result.visible,source,commanderSkill});return result;
  }
  resolveDamage(enemy,amount,type,stats={},source){
    type=damageType(type,stats.type);
    const result={enemy,source,type,effect:stats.effect||stats.projectileEffect||type,requestedDamage:amount,beforeDefense:0,effectiveArmor:0,armorMultiplier:1,afterArmor:0,shellBlock:0,afterShell:0,appliedDamage:0,effectiveDamage:0,blockReason:null,directHit:!!stats.directHit,critical:!!stats.critical,visible:this.isRevealed(enemy),contact:false};
    const presentationAbility=stats._fr002Lineage?.at(-1)||stats._fr002Slice?.key;
    if(presentationAbility)result.presentationAbility=presentationAbility;
    const finish=()=>{this.game.emit('damage-trace',result);return result;};
    if(['won','lost'].includes(this.game.phase)){result.blockReason='run-ended';return result;}
    if(enemy.dead){result.blockReason='dead';return finish();}
    if(!Number.isFinite(amount)||amount<=0){result.blockReason='invalid';return finish();}
    if(stats.directHit){
      if(enemy.evasion&&!stats.trueStrike&&this.game.rng()<enemy.evasion*(1-(stats.evasionIgnore||0))){result.blockReason='evasion';return finish();}
      if(enemy.shields>0){
        enemy.shields--;
        if(enemy.shields===0){enemy.shieldClock=this.rules.refraction.period;enemy.shieldReadyAt=this.elapsed+enemy.shieldClock;}
        this.game.emit('deflect',{enemy,source,visible:result.visible});result.blockReason='shield';return finish();
      }
    }
    result.contact=true;
    const frozen=enemy.statuses.freeze&&type==='physical'?1.25:1;
    let bonus=1;if(stats.beastBonus&&enemy.beast)bonus*=stats.beastBonus;
    if(stats.bossBonus&&(enemy.boss||enemy.type==='shaman'))bonus*=stats.bossBonus;
    const petrified=enemy.statuses.petrify&&type==='physical'?1+(enemy.statuses.petrify.physicalBonus||0):1;
    const artifactDot=!!stats._artifactDot,ownedSource=source&&source.kind!=='commander'&&this.game.towers.includes(source);result.beforeDefense=amount*frozen*bonus*petrified*(artifactDot?1:source?this.game.general?.multiplier('blood-wrath')||1:1)*(ownedSource&&!artifactDot?artifactDamageMultiplier(this.game,enemy):1);
    this.prepareArmor(enemy);
    Object.assign(result,damageDefenseBreakdown(result.beforeDefense,type,stats._transmittedDot&&enemy.magicImmune?{...enemy,magicImmune:false}:enemy,stats,this.game.data.balance,immunityAuraCoverage(enemy,this.game.towers,this.game.data),ownedSource?artifactEffects(this.game).immunityReduction||0:0));
    result.shellBlock=stats.directHit?Math.min(result.afterArmor,Math.max(0,enemy.krakenShell||0)):0;
    result.afterShell=Math.max(0,result.afterArmor-result.shellBlock);
    if(enemy.healthScaleLog&&!stats._artifactStoredHP){result.afterShell*=Math.exp(-enemy.healthScaleLog);if(stats._scaledExecution&&!result.blockReason)result.afterShell=Math.max(result.afterShell,enemy.hp);}
    if(!result.blockReason&&result.afterShell<=0)result.blockReason='shell';
    if(stats.directHit&&enemy.reactiveArmor)enemy.reactiveStacks=Math.min(this.rules.reactive.maxStacks,enemy.reactiveStacks+1);
    if(result.afterShell<=0)return finish();
    result.appliedDamage=result.afterShell;result.effectiveDamage=Math.min(result.appliedDamage,Math.max(0,enemy.hp));
    enemy.hp-=result.appliedDamage;enemy.hit=.16;
    // Every real, owned HP loss can provoke Dread, including DOT, auras and
    // in-flight/secondary hits. A block or mere proximity never triggers it.
    if(result.effectiveDamage>0&&enemy.untouchable>0&&source?.state==='active'&&this.game.towers.includes(source)){
      const previous=source.dread?.until>this.elapsed?source.dread:null,amount=Math.max(0,Math.min(1,enemy.untouchable));
      source.dread={amount:Math.max(amount,previous?.amount||0),until:this.elapsed+this.rules.dread.duration,source:previous?.amount>amount?previous.source:enemy,visible:previous?.amount>amount?previous.visible:result.visible};
    }
    this.game.emit('hit',{enemy,source,type,effect:result.effect,damage:result.appliedDamage,effectiveDamage:result.effectiveDamage,directHit:result.directHit,visible:result.visible});
    if(stats.critical&&result.effectiveDamage>0)this.game.emit('critical-hit',{enemy,source,type,effect:result.effect,amount:result.appliedDamage,effectiveDamage:result.effectiveDamage,multiplier:stats.critMultiplier,directHit:result.directHit,visible:result.visible});
    finish();
    if(enemy.hp<=0)this.finishDeath(enemy,{type,visible:result.visible,source,artifactTransfer:!!stats._artifactTransfer});
    if(!stats._artifactDot&&(stats.fr002||stats._fr002Stats||this.game.data.fr002))fr002DamageResolved(this,result,stats,source);
    return result;
  }
  applyEffects(enemy,stats,source,{landedDamage=true}={}) {
    if(enemy.dead)return;
    if(enemy.flying)stats={...stats,shred:Math.max(stats.shred||0,stats.antiAirShred||0),slow:Math.max(stats.slow||0,stats.antiAirSlow||0)};
    const physical=this.statusTransmission(enemy,'slow'),magic=this.statusTransmission(enemy,'poison');
    if(physical<1)stats={...stats,slow:(stats.slow||0)*physical,freeze:physical>=.65?stats.freeze:0};
    if(magic<1&&stats.healingBlockDuration)stats={...stats,healingBlockDuration:stats.healingBlockDuration*magic};
    if(!magic)stats={...stats,burn:0,burnDps:0,poison:0,poisonDps:0,healingBlockDuration:0};
    if(!landedDamage)stats={...stats,burn:0,burnDps:0,poison:0,poisonDps:0};
    if(stats.slow){if(usesArtifactRulesV3(this.game))applyArtifactTimedStatus(this,enemy,'slow',{amount:stats.slow,time:stats.slowDuration||2,source});else{const previous=enemy.statuses.slow;enemy.statuses.slow={amount:Math.max(stats.slow,previous?.amount||0),time:stats.slowDuration||2,source:stats.slow>=(previous?.amount||0)?source:previous.source};}}
    if(stats.fr005CanonicalControl)applyCanonicalControlContact(this,source,enemy,stats);
    else if(stats.freeze&&this.elapsed>=(enemy.stunRecoveryUntil||0)&&this.game.rng()<stats.freeze){applyArtifactAwareNativeControl(this,enemy,'freeze',(stats.freezeDuration||.8)*physical*(enemy.boss ? .5 : 1),source);enemy.stunRecoveryUntil=this.elapsed+(stats.stunRecovery||0);}
    for(const key of ['burn','poison','bleed'])if(stats[key]||(key==='poison'&&stats.poisonDps)||(key==='burn'&&stats.burnDps)) {
      const previous=enemy.statuses[key];
      const dps=key==='poison'&&stats.poisonDps?stats.poisonDps:key==='burn'&&stats.burnDps?stats.burnDps:stats.damage*stats[key];
      if(key==='poison'||(key==='burn'&&this.game.data.fr013)){
        const applications=(previous?.applications||(previous?.time>0?[previous]:[])).filter(application=>application.time>0);
        const application={dps:dps*magic,time:key==='poison'?5:3,source,damageType:effectDamageType(stats,key)};
        if(this.game.data.fr013){
          if(stats.fr002Packet)application.fr002Packet=stats.fr002Packet;
          const limit=key==='poison'?4:3;
          if(applications.length>=limit){
            const weakest=applications.reduce((a,b)=>a.dps*a.time<=b.dps*b.time?a:b);
            if(application.dps*application.time<weakest.dps*weakest.time)continue;
            applications.splice(applications.indexOf(weakest),1);
          }
        }
        enemy.statuses[key]=poisonStatus([...applications,application]);
      }else enemy.statuses[key]={dps:Math.max(dps,previous?.dps||0),time:stats.dotDuration||3,source:dps>=(previous?.dps||0)?source:previous.source,damageType:effectDamageType(stats,key)};
    }
    if(stats.shred){if(usesArtifactRulesV3(this.game))applyArtifactTimedStatus(this,enemy,'shred',{amount:stats.shred,time:stats.shredDuration||4,source});else{const previous=enemy.statuses.shred;enemy.statuses.shred={amount:Math.max(stats.shred,previous?.amount||0),time:4,source:stats.shred>=(previous?.amount||0)?source:previous.source};}}
    this.prepareArmor(enemy);
    if(stats.healingBlockDuration)enemy.statuses.healBlock={time:stats.healingBlockDuration,source};
  }
  updatePoison(enemy,status,dt,key='poison'){
    let applications=status.applications,remaining=dt;
    // Split at actual expiry boundaries, including when one coarse tick spans
    // the transition from a stronger poison to a still-active weaker source.
    while(remaining>0&&applications.length&&!enemy.dead){
      const slice=Math.min(remaining,...applications.map(application=>application.time));
      for(const application of applications){if(enemy.dead)break;this.damage(enemy,application.dps*slice,application.damageType||'magical',{effect:key==='burn'?'fire':'poison',_transmittedDot:this.game.data.fr013,...application.fr002Packet,...(application.fr002Packet?{_fr002Slice:{key:'dot:'+key,dt:slice,endAt:this.elapsed-remaining+slice}}:{})},application.source);}
      for(const application of applications)application.time-=slice;
      applications=applications.filter(application=>application.time>1e-9);remaining-=slice;
    }
    if(applications.length&&!enemy.dead)enemy.statuses[key]=poisonStatus(applications);
    else delete enemy.statuses[key];
  }
  landedProcs(stats,source,{landedDamage=true}={}) {
    if(['won','lost'].includes(this.game.phase))return;
    if(landedDamage&&stats.recoverChance&&this.game.rng()<stats.recoverChance)this.game.recoverLives(stats.recoverLives||1,source);
    if(stats.stoneGazeChance&&this.game.rng()<stats.stoneGazeChance)source.stoneGaze={remaining:stats.stoneGazeDuration||6,facing:new Map(),petrified:new Set(),stats};
  }
  updateStoneGazes(dt) {
    for(const tower of this.game.towers){
      const gaze=tower.stoneGaze;if(!gaze)continue;
      if(tower.state!=='active'){delete tower.stoneGaze;continue;}
      const slice=Math.min(dt,gaze.remaining),s=gaze.stats;
      for(const e of this.enemies){
        if(e.dead||(!s.petrifyIgnoresImmunity&&e.magicImmune)||!this.canSee(e,tower)||distance(tower,e)>(s.stoneGazeRange||10)){gaze.facing.delete(e.id);continue;}
        const m=this.statusTransmission(e,'gazeSlow');if(m){const row={amount:(s.stoneGazeSlow||.8)*m,time:slice+.05,source:tower};if(usesArtifactRulesV3(this.game))applyArtifactTimedStatus(this,e,'gazeSlow',row,'gaze');else e.statuses.gazeSlow=row;}
        if(gaze.petrified.has(e.id))continue;
        const next=e.route[e.pathIndex],dx=(next?.x??e.x)-e.x,dz=(next?.z??e.z)-e.z;
        const toward=dx*(tower.x-e.x)+dz*(tower.z-e.z)>0;
        const facing=toward?(gaze.facing.get(e.id)||0)+slice:0;gaze.facing.set(e.id,facing);
        if(facing>=(s.stoneGazeFacingTime||2)){e.statuses.petrify={time:s.petrifyDuration||3,physicalBonus:s.petrifyPhysicalBonus??1,source:tower};gaze.petrified.add(e.id);}
      }
      gaze.remaining-=dt;if(gaze.remaining<=0)delete tower.stoneGaze;
    }
  }
  bounceFrost(target,stats,source) {
    let previous=target;
    for(let i=0;i<stats.bouncingFrost;i++){
      const next=this.enemies.filter(e=>!e.dead&&this.canSee(e,source)&&e!==previous&&distance(e,previous)<=(stats.bouncingFrostRange||10)).sort((a,b)=>distance(a,previous)-distance(b,previous))[0];
      if(!next)break;
      if(this.damage(next,stats.bouncingFrostDamage||stats.damage,effectDamageType(stats,'frost'),{...stats,effect:'frost',directHit:true},source)>0)this.applyEffects(next,stats,source);
      this.game.emit('chain',{from:previous,to:next,color:stats.color,effect:'frost',source,visible:this.canSee(previous,source)&&this.canSee(next,source)});previous=next;
    }
  }
  nearbyMagicProcs(caster,target,stats) {
    if(damageType(stats.type)==='physical')return;
    for(const ally of this.game.towers){
      if(ally===caster||ally.state!=='active'||ally.attackPaused)continue;
      const {stats:s}=combatTowerStats(ally,this.game.towers,this.game.data);
      if(s.bouncingFrostTrigger!=='nearby-ally-magic-hit'||distance(ally,caster)>(s.bouncingFrostTriggerRange||6))continue;
      if(this.game.rng()<s.bouncingFrostChance)this.bounceFrost(target,s,ally);
    }
  }
  impact(shot) {
    if(shot.faction)return factionImpact(this,shot);
    const {target,stats,source}=shot;
    // A target that recloaks before impact cannot be struck or disclose its
    // hidden position through impact particles. Existing damage-over-time stays.
    if(!this.canSee(target,source)||!attackTargetAllowed(stats,target))return;
    const victims=stats.splash ? this.enemies.filter(e=>!e.dead&&attackTargetAllowed(stats,e)&&(!stats.melee||distance(e,source)<=stats.range+.25)&&distance(e,target)<=stats.splash) : target.dead||(stats.melee&&(target.flying||distance(source,target)>stats.range+.25))?[]:[target];
    const critical=!!(stats.critChance&&this.game.rng()<stats.critChance);
    const hitDamage=stats.damage*(critical?stats.critMultiplier:1),hitStats={...stats,directHit:true,critical};
    const previousStatuses=activeAttackStatuses(target);
    let primaryResult=null;
    const landed=[],contacted=[];
    for(const enemy of victims)if(this.canSee(enemy,source)){
      const result=this.resolveDamage(enemy,enemy!==target&&stats.splashFraction?hitDamage*stats.splashFraction:hitDamage,stats.type,hitStats,source);
      if(enemy===target)primaryResult=result;
      if(result.contact){contacted.push(enemy);this.applyEffects(enemy,stats,source,{landedDamage:result.appliedDamage>0});}
      if(enemy===target)artifactPrimaryContact(this,result,stats,source);
      if(result.appliedDamage>0)landed.push(enemy);
    }
    for(const enemy of landed)this.nearbyMagicProcs(source,enemy,stats);
    if(landed.length||(contacted.length&&stats.petrifyIgnoresImmunity))this.landedProcs(stats,source,{landedDamage:landed.length>0});
    if(stats.cleave&&victims.length)for(const e of this.enemies)if(e!==target&&!e.dead&&(!this.game.data.fr013||attackTargetAllowed(stats,e))&&this.canSee(e,source)&&distance(e,target)<=stats.cleaveRadius)this.damage(e,hitDamage*stats.cleave,stats.cleaveType||stats.type,{...stats,critical},source);
    if(landed.length&&stats.effectsRadius)for(const e of this.enemies)if(!e.dead&&this.canSee(e,source)&&distance(e,target)<=stats.effectsRadius)this.applyEffects(e,{type:stats.type,slow:stats.slow,slowDuration:stats.slowDuration,healingBlockDuration:stats.healingBlockDuration},source);
    if(stats.chain&&(!stats.chainSequential||landed.length)&&(!stats.chainChance||this.game.rng()<stats.chainChance)) {
      if(stats.chainSequential){
        const used=new Set(victims);let previous=target;
        for(let i=0;i<stats.chain;i++){
          const next=this.enemies.filter(e=>!e.dead&&this.canSee(e,source)&&!used.has(e)&&distance(e,previous)<=(stats.chainRange||4)).sort((a,b)=>distance(a,previous)-distance(b,previous))[0];
          if(!next)break;
          used.add(next);
          if(this.damage(next,stats.chainDamage||stats.damage*.55,stats.type,{...stats,effect:'lightning',directHit:true},source)>0)this.applyEffects(next,stats,source);
          this.game.emit('chain',{from:previous,to:next,color:stats.color,effect:'lightning',source,visible:this.canSee(previous,source)&&this.canSee(next,source)});previous=next;
        }
      }else{
        const chained=this.enemies.filter(e=>!e.dead&&this.canSee(e,source)&&!victims.includes(e)&&distance(e,target)<(stats.chainRange||4)).sort((a,b)=>distance(a,target)-distance(b,target)).slice(0,stats.chain);
        for(const e of chained){if(this.damage(e,stats.chainDamage||stats.damage*0.55,stats.type,{...stats,directHit:true},source)>0)this.applyEffects(e,stats,source);this.game.emit('chain',{from:target,to:e,color:stats.color,effect:'lightning',source,visible:this.canSee(target,source)&&this.canSee(e,source)});}
      }
    }
    if(landed.length&&stats.forkedTargets&&this.game.rng()<(stats.forkedChance||1)){
      const forked=this.enemies.filter(e=>!e.dead&&this.canSee(e,source)&&distance(e,target)<=(stats.forkedRange||10)).sort((a,b)=>distance(a,target)-distance(b,target)).slice(0,stats.forkedTargets);
      for(const e of forked){this.damage(e,stats.forkedDamage,effectDamageType(stats,'lightning'),{...stats,effect:'lightning'},source);this.game.emit('chain',{from:source,to:e,color:stats.color,effect:'lightning',source,visible:this.canSee(e,source)});}
    }
    if(landed.length&&stats.bouncingFrost&&stats.bouncingFrostTrigger!=='nearby-ally-magic-hit'&&this.game.rng()<(stats.bouncingFrostChance||1))this.bounceFrost(target,stats,source);
    if(landed.length&&stats.burnedChance&&this.game.rng()<stats.burnedChance){
      const victims=[],type=effectDamageType(stats,'fire');let amount=0;
      for(const e of this.enemies)if(!e.dead&&this.canSee(e,source)&&distance(e,target)<=stats.burnedRadius){const damage=this.damage(e,stats.damage*stats.burnedMultiplier,type,{...stats,effect:'fire'},source);if(damage>0){victims.push(e);amount+=damage;}}
      if(victims.length)this.game.emit('burn-proc',{source,target,victims,amount,type,effect:'fire',visible:this.canSee(target,source)});
    }
    const area=stats.splash?{familyId:'splash',radius:stats.splash}:stats.cleave?{familyId:'cleave',radius:stats.cleaveRadius}:null;
    this.game.emit('impact',{source,target,stats,area,result:primaryResult,appliedStatuses:newAttackStatuses(target,previousStatuses),effect:stats.projectileEffect,x:target.x,z:target.z,color:stats.color,heavy:stats.damage>160,radius:stats.splash||stats.cleaveRadius||0.4,melee:stats.melee});
  }
  update(dt) {
    if(['won','lost'].includes(this.game.phase))return;
    const R=this.rules;
    const frameStart=this.elapsed,dreadAtStart=new Map(this.game.towers.filter(t=>t.dread?.until>frameStart).map(t=>[t,{...t.dread}]));
    this.elapsed+=dt;for(const tower of this.game.towers)tower.factionNow=this.elapsed;
    while(this.spawnQueue.length && this.spawnQueue[0].time<=this.elapsed) {const item=this.spawnQueue.shift();this.spawn(item.type,item.modifiers);}
    this.updateStoneGazes(dt);
    const skyAuras=this.game.data.fr005?this.game.towers.filter(t=>t.state==='active').map(t=>({tower:t,stats:towerStats(t,this.game.data)})).filter(({stats})=>skyHuntAura(stats)):[];
    for(const enemy of this.enemies) {
      if(enemy.dead)continue;
      refreshArtifactTimedStatuses(this,enemy);
      updateArtifactDots(this,enemy);if(enemy.dead)continue;
      for(const key of ['slow','freeze','stun','root','gazeSlow','poison','burn','healBlock','regenReduction'])if(enemy.statuses[key]&&!this.statusTransmission(enemy,key))delete enemy.statuses[key];
      enemy.hit=Math.max(0,enemy.hit-dt);
      enemy.cloaked=!!(enemy.stealth||(enemy.cloakDaggers&&this.elapsed%R.cloak.period<R.cloak.hiddenDuration));
      enemy.reactiveStacks=Math.max(0,enemy.reactiveStacks-dt*R.reactive.decayPerSecond);
      if(enemy.refraction&&enemy.shields===0&&Number.isFinite(enemy.shieldReadyAt)){
        enemy.shieldClock=Math.max(0,enemy.shieldReadyAt-this.elapsed);
        if(this.elapsed+1e-9>=enemy.shieldReadyAt){enemy.shields=enemy.refraction;enemy.shieldClock=null;enemy.shieldReadyAt=null;}
      }
      let blinkTravel=0;
      if(enemy.blink){enemy.blinkClock-=dt;while(enemy.blinkClock<=1e-9){blinkTravel+=enemy.blink;enemy.blinkClock+=R.blink.period;}}

      let haste=1;
      for(const supporter of this.enemies)if(!supporter.dead&&distance(enemy,supporter)<R.support.radius) {
        if(supporter.type==='shaman')haste=Math.max(haste,R.support.shamanHaste);
        if(supporter.hasteAura&&this.elapsed%R.support.hastePeriod<R.support.hasteDuration)haste=Math.max(haste,supporter.hasteAura);
      }
      this.prepareArmor(enemy);
      const healingBlockedFor=Math.max(0,enemy.statuses.healBlock?.time||0),regenReduction={...enemy.statuses.regenReduction};
      const artifactPoisonTime=enemy.statuses.artifactPoison?.time||0,poisonTime=usesArtifactRulesV3(this.game)?Math.max(artifactPoisonTime,enemy.statuses.poison?.time||0):artifactPoisonTime;
      if(poisonTime>0&&this.statusTransmission(enemy,'healBlock')){
        if(usesArtifactRulesV3(this.game))regenReduction.applications=[{amount:regenReduction.amount||0,time:regenReduction.time||0},{amount:artifactEffects(this.game).healingReduction||0,time:poisonTime}];
        else{regenReduction.amount=Math.max(regenReduction.amount||0,artifactEffects(this.game).healingReduction||0);regenReduction.time=Math.max(regenReduction.time||0,poisonTime);}
      }
      for(const [key,status] of Object.entries(enemy.statuses)) {
        if(status._artifactTimed)continue;
        if((key==='poison'||key==='burn')&&status.applications){this.updatePoison(enemy,status,dt,key);continue;}
        if(status.dps){const slice=Math.min(dt,status.time);this.damage(enemy,status.dps*slice,status.damageType||(key==='bleed'?'physical':'magical'),{effect:key==='burn'?'fire':key,...status.fr002Packet,...(status.fr002Packet?{_fr002Slice:{key:'dot:'+key,dt:slice,endAt:this.elapsed-dt+slice}}:{})},status.source);}
        status.time-=dt;if(status.time<=0)delete enemy.statuses[key];
      }
      if(enemy.dead)continue;
      this.updateEnemyHealing(enemy,dt,healingBlockedFor,regenReduction);
      if(enemy.type==='sapper')for(const ruin of this.game.towers)if(ruin.state==='ruin'&&distance(ruin,enemy)<R.sapper.radius)ruin.weakened=R.sapper.duration;
      const frenzy=enemy.rush&&this.elapsed%R.rush.period<R.rush.duration?enemy.rush:enemy.type==='berserker'&&enemy.hp<enemy.maxHp*R.rush.berserkerThreshold?R.rush.berserkerSpeed:1;
      let slow=usesArtifactRulesV3(this.game)?this.effectiveSlow(enemy,{skyAuras}):Math.max(enemy.statuses.slow?.amount||0,enemy.statuses.gazeSlow?.amount||0);
      this.prepareArmor(enemy);
      if(!usesArtifactRulesV3(this.game)){
        for(const t of this.game.towers)if(t.state==='active'&&!t.attackPaused){const s=towerStats(t,this.game.data);if(s.slowAura&&slowAuraApplies(s,enemy,this.statusTransmission(enemy,'slow'))&&distance(t,enemy)<=offensiveAuraRange(s,'slow'))slow=Math.max(slow,s.slowAura*this.statusTransmission(enemy,'slow'));}
        const skyContext={data:this.game.data,towers:this.game.towers,immunityCoverage:this.game.data.fr008&&enemy.flying&&enemy.physicalImmune?immunityAuraCoverage(enemy,this.game.towers,this.game.data):null};
        for(const {tower,stats} of skyAuras)slow=Math.max(slow,skyHuntSlow(stats,tower,enemy,skyContext));
        if(enemy.boss)slow*=this.game.data.balance.bossSlowMultiplier??.5;
        slow=Math.max(slow,this.game.general?.slow||0);
      }
      const move=amount=>{
        let travel=amount;
        while(travel>0 && enemy.pathIndex<enemy.route.length) {
          const to=enemy.route[enemy.pathIndex],length=distance(enemy,to);
          if(length<=travel){enemy.x=to.x;enemy.z=to.z;enemy.pathIndex++;enemy.traveled+=length;travel-=length;}
          else {enemy.x+=(to.x-enemy.x)/length*travel;enemy.z+=(to.z-enemy.z)/length*travel;enemy.traveled+=travel;travel=0;}
        }
      };
      if(blinkTravel&&!enemy.statuses.petrify){
        const from={x:enemy.x,z:enemy.z},visible=this.isRevealed(enemy);
        move(blinkTravel);
        if(enemy.x!==from.x||enemy.z!==from.z)this.game.emit('teleport',{enemy,from,to:{x:enemy.x,z:enemy.z},visible:visible&&this.isRevealed(enemy)});
      }
      // Inspection reports the movement rate actually used in this game tick.
      const stopped=enemy.statuses.petrify||enemy.statuses.freeze||enemy.statuses.stun||enemy.statuses.root;
      enemy.currentSpeed=stopped?0:enemy.speed*haste*frenzy*(1-slow);
      move(stopped?0:enemy.speed*dt*haste*frenzy*(1-slow));
      if(enemy.pathIndex>=enemy.route.length){
        const terminal=this.game.data.fr006&&enemy.type==='host_50'&&(this.game.mode==='endless'||this.game.waveLimit===50&&this.game.round===50);
        const healthLost=terminal?this.game.lives:Math.min(this.game.lives,enemy.leak||1);
        enemy.dead=true;enemy.escaped=true;this.game.lives=Math.max(0,this.game.lives-healthLost);this.game.leaks++;
        if(enemy.thief)this.game.economy.gold=Math.max(0,this.game.economy.gold-enemy.thief);
        this.game.emit('leak',{enemy,...(this.game.data.fr010||terminal?{healthLost}:{}),...(terminal?{terminal:true}:{})});
        if(terminal){
          // No healing proc, queued hit, MVP award or wave reward may follow
          // the final boss crossing the exit, even within this same update.
          this.spawnQueue=[];this.projectiles=[];this.fr002Pulses?.clear();
          this.enemies=this.enemies.filter(e=>!e.dead);this.game.end(false);return;
        }
      }
    }
    for(const tower of this.game.towers) {
      tower.weakened=Math.max(0,(tower.weakened||0)-dt);
      if(tower.state!=='active')continue;
      const melancholySlice=Math.min(dt,Math.max(0,(tower.melancholyUntil||0)-(this.elapsed-dt)));
      tower.melancholy=Math.max(0,(tower.melancholyUntil||0)-this.elapsed);
      const {stats,bonuses}=combatTowerStats(tower,this.game.towers,this.game.data);
      let boost=bonuses.haste;
      const fear=dreadAtStart.get(tower),dreadSlice=Math.min(dt,Math.max(0,(fear?.until||0)-frameStart));
      const dread=Math.max(0,Math.min(1,fear?.amount||0))*(1-Math.max(0,Math.min(1,bonuses.controlResistance||0)));
      if(tower.dread?.until<=this.elapsed)delete tower.dread;
      tower.disarmed=tower.melancholy>0;
      for(const enemy of this.enemies)if(!enemy.dead){
        const range=distance(tower,enemy);
        if(range<R.disarm.radius&&enemyDisarmActive(enemy,this.elapsed,bonuses.controlResistance||0,R))tower.disarmed=true;
      }
      for(const other of this.game.towers) {
        // Sapper-scorched barricades briefly disrupt adjacent defensive positions.
        if(other.state==='ruin'&&other.weakened>0&&distance(tower,other)<R.sapper.defenderRadius)boost*=1-R.sapper.attackPenalty;
      }
      if(tower.attackPaused)continue;
      if(stats.factionProfile){if(!tower.disarmed)updateFactionTower(this,tower,stats,dt,boost*(1-dread));continue;}
      if(stats.burnAura){
        const victims=this.enemies.filter(e=>!e.dead&&this.canSee(e,tower)&&distance(e,tower)<=offensiveAuraRange(stats,'burn'));
        for(const e of victims)this.damage(e,stats.burnAura*dt,effectDamageType(stats,'fire'),{...stats,effect:'fire'},tower);
        tower.auraPulse=(tower.auraPulse||0)-dt;
        if(victims.length&&tower.auraPulse<=0){this.game.emit('aura-attack',{source:tower,target:victims[0],stats,effect:'fire'});this.game.emit('impact',{source:tower,target:victims[0],stats,effect:'fire',aura:true,x:tower.x,z:tower.z,color:stats.color,radius:offensiveAuraRange(stats,'burn')});tower.auraPulse=.7;}
      }
      if(stats.damage<=0||tower.disarmed)continue;
      tower.cooldown-=((dt-melancholySlice)-Math.max(0,dreadSlice-melancholySlice)*dread)*boost;
      // Preserve overshoot: Mythic rapid fire and stacked blessings must survive 3× speed.
      while(tower.cooldown<=0) {
        const targets=this.targetList(tower,stats).slice(0,stats.multishot||1);
        if(!targets.length){tower.cooldown=0;break;}
        // Melancholy triggers at attack start, cancelling this attack. Its
        // combat-time deadline is independent of attack-speed blessings.
        if(stats.melancholyChance&&this.game.rng()<stats.melancholyChance){
          tower.melancholy=stats.melancholyDuration||5;tower.melancholyUntil=this.elapsed+tower.melancholy;tower.disarmed=true;tower.cooldown=0;
          this.game.emit('melancholy',{source:tower,duration:tower.melancholy});break;
        }
        tower.cooldown+=stats.interval;
        for(const target of targets) {
          const shot={id:++this.shotSerial,source:tower,target,stats,effect:stats.projectileEffect,start:{x:tower.x,z:tower.z},x:tower.x,z:tower.z,progress:0,duration:stats.melee ? .14 : Math.max(0.08,distance(tower,target)/stats.projectileSpeed)};
          this.projectiles.push(shot);this.game.emit('shot',shot);
        }
      }
    }
    for(const shot of this.projectiles) {
      shot.progress+=dt/shot.duration;
      shot.x=shot.start.x+(shot.target.x-shot.start.x)*Math.min(1,shot.progress);
      shot.z=shot.start.z+(shot.target.z-shot.start.z)*Math.min(1,shot.progress);
      if(shot.progress>=1)this.impact(shot);
    }
    this.projectiles=this.projectiles.filter(s=>s.progress<1);
    flushFr002Pulses(this,{all:this.game.lives<=0});
    this.enemies=this.enemies.filter(e=>!e.dead);
    if(this.game.lives<=0)this.game.end(false);
    else if(!this.spawnQueue.length&&!this.enemies.length)this.game.completeWave();
  }
  updateEnemyHealing(enemy,dt,blockedFor,reduction={}){
    const R=this.rules;
    const clockEpsilon=1e-9;
    const independent=usesArtifactRulesV3(this.game)&&reduction.applications,amountAt=at=>independent?Math.max(0,...independent.filter(row=>at<row.time).map(row=>row.amount||0)):at<(reduction.time||0)?reduction.amount||0:0;
    const heal=(value,cause)=>{
      const before=enemy.hp;enemy.hp=Math.min(enemy.maxHp,enemy.hp+value);
      const amount=enemy.hp-before;
      if(amount>0)this.game.emit('enemy-heal',{enemy,cause,amount,visible:this.isRevealed(enemy)});
    };
    const regenerate=(from,to)=>{
      if(independent){
        const begin=Math.max(from,blockedFor),boundaries=[begin,...independent.map(row=>row.time).filter(at=>at>begin&&at<to),to].sort((a,b)=>a-b);
        if(enemy.regen>0&&to>begin)for(let i=1;i<boundaries.length;i++){const left=boundaries[i-1],right=boundaries[i];if(right>left)heal(enemy.maxHp*enemy.regen*(right-left)*(1-amountAt((left+right)/2)),'regeneration');}
        return;
      }
      const active=Math.max(0,to-Math.max(from,blockedFor));
      const reduced=Math.max(0,Math.min(to,reduction.time||0)-Math.max(from,blockedFor));if(enemy.regen>0&&active>0)heal(enemy.maxHp*enemy.regen*(active-reduced*(reduction.amount||0)),'regeneration');
    };
    let cursor=0;
    if(enemy.recharge>0){
      let deadline=enemy.rechargeClock??R.recharge.period;
      while(deadline<=dt+clockEpsilon){
        const at=Math.min(dt,Math.max(0,deadline));regenerate(cursor,at);
        // Compare each real deadline with expiry, instead of sampling a block
        // at the beginning/end of a large tick and losing eligible pulses.
        if(at+clockEpsilon>=blockedFor)heal(Math.max(0,enemy.maxHp-enemy.hp)*enemy.recharge*(1-amountAt(at)),'recharge');
        cursor=at;deadline+=R.recharge.period;
      }
      enemy.rechargeClock=deadline-dt;
    }
    regenerate(cursor,dt);
  }
  get remaining(){return this.spawnQueue.length+this.enemies.filter(e=>!e.dead).length;}
}
