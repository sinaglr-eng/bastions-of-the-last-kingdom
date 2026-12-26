import {GAME_VERSION} from '../release.js';
import {supportBonuses,towerStats,distance,offensiveAuraRange} from './math.js';
import {slowAuraApplies} from './combat-rules.js';
import {skyHuntAura,skyHuntSlow} from './sky-hunt.js';
import {immunityAuraCoverage} from './immunity-auras.js';

const number=n=>Math.round((Number(n)||0)*100)/100;
const unit=t=>({id:t.id,family:t.family,tier:t.tier,x:t.x,z:t.z});
const commanderSkill=p=>typeof p.commanderSkill==='string'?p.commanderSkill:p.source?.kind==='commander'?p.source.skill||'decisive-strike':p.commanderSkill?'decisive-strike':null;
const commanderPerformance=()=>({damage:0,hits:0,kills:0,bossKills:0,activations:0});

const localReports=new WeakMap();
export function restoreLocalReport(game,report){
  if(report?.version===1&&Array.isArray(report.waves))localReports.set(game,report);
}
export function localReportSnapshot(game){
  const report=localReports.get(game);
  if(!report)return undefined;
  if(report.version===1&&typeof report.event!=='function')return report;
  return {version:1,waves:report.waves,current:report.current};
}
export class RunStatistics {
  constructor(game,{id=crypto.randomUUID(),clock=()=>Date.now(),version=GAME_VERSION}={}){
    this.game=game;this.factionId=game.factionId;this.rulesetRevision=game.data.rulesetRevision;this.contentManifestId=game.data.contentManifestId;this.clock=clock;this.id=id;this.startedAt=clock();this.version=version;this.sequence=0;this.waves=[];this.draws=[];this.decisions=[];this.current=null;this.outcome='playing';this.lastSources=new Map();this.sampleClock=0;this.commander=game.data.fr010?{loadout:structuredClone(game.general?.loadout||{}),maxLives:game.maxLives??game.data.balance.startingLives,actions:[]}:null;this.unsubscribe=game.on((type,payload)=>this.event(type,payload));
    const saved=localReports.get(game);
    if(saved?.version===1){
      this.waves=saved.waves;
      if(game.phase==='combat'&&saved.current?.index===game.round){
        this.current=saved.current;
        this.waveUnits=new Map(this.current.towers.map(row=>[row.id,row]));
      }
    }
    localReports.set(game,this);
  }
  event(type,p){
    if(this.game.developerMode)return;
    const g=this.game,t=p.tower;
    // A returning Reserve keeps its original identity. Draw rows record its
    // birth once; decisions and wave performance record later use and position.
    if(type==='place'&&!this.draws.some(draw=>draw.id===t.id))this.draws.push({...unit(t),wave:g.round});
    if(type==='keep'||type==='combine')this.decisions.push({...unit(t),wave:g.round,action:type,rank:t.tier});
    if(this.commander&&type==='general-promoted')this.commander.actions.push({skill:'field-promotion',wave:g.round,phase:g.phase,cost:p.cost??3,reroll:!!p.reroll,drawIds:g.draft.draws.filter(d=>d.placed).map(d=>d.towerId),upgrades:(p.upgrades||[]).map(u=>({towerId:u.towerId??u.tower?.id,family:u.tower?.family??g.towers.find(t=>t.id===u.towerId)?.family,from:u.from,to:u.to,x:u.x??u.tower?.x,z:u.z??u.tower?.z}))});
    if(this.commander&&type==='general-strike')this.commander.actions.push({skill:'decisive-strike',wave:g.round,phase:g.phase,cost:0,targets:(p.targets||[]).map(t=>({id:t.enemy?.id??t.id,type:t.enemy?.type??t.type,boss:!!(t.enemy?.boss??t.boss),visible:t.visible??t.visibleBeforeDeath??null}))});
    if(type==='wave'){
      this.current={index:g.round,boss:!!g.wave.boss,completed:false,observedFrom:g.combat.elapsed||0,startHealth:g.lives,endHealth:g.lives,healthLost:0,kills:0,bossKills:0,leaks:0,spawned:0,durationMs:0,routeLength:g.grid.route.length-1,kingdomLevel:g.economy.level,mastery:g.economy.mastery,enemyTypes:{},towers:g.towers.filter(t=>t.state==='active').map(t=>({...unit(t),damage:0,hits:0,shots:0,kills:0,controlSeconds:0,supportSeconds:0})),effects:{},...(this.commander?{commander:commanderPerformance()}:{} )};
      this.waveUnits=new Map(this.current.towers.map(t=>[t.id,t]));
    }
    const w=this.current;
    if(w&&type==='spawn'){w.spawned++;const key=p.enemy.type;w.enemyTypes[key]??={spawned:0,kills:0,leaks:0};w.enemyTypes[key].spawned++;}
    if(w&&type==='shot'){const row=this.waveUnits.get(p.source?.id);if(row)row.shots++;}
    if(w&&type==='melancholy')w.effects.melancholyTriggers=(w.effects.melancholyTriggers||0)+1;
    if(w&&type==='hit'){const skill=commanderSkill(p),row=this.waveUnits.get(p.source?.id),damage=Number.isFinite(p.effectiveDamage)?p.effectiveDamage:Math.min(p.damage,Math.max(0,p.enemy.hp+p.damage));if(skill&&w.commander){w.commander.damage+=damage;w.commander.hits++;}else if(!skill&&row){row.damage+=damage;row.hits++;}}
    if(w&&type==='death'){w.kills++;if(p.enemy.boss)w.bossKills++;if(w.enemyTypes[p.enemy.type])w.enemyTypes[p.enemy.type].kills++;const source=this.lastSources.get(p.enemy.id),skill=commanderSkill(p)||(typeof source==='object'?source?.commanderSkill:null),row=this.waveUnits.get(source);if(skill&&w.commander){w.commander.kills++;if(p.enemy.boss)w.commander.bossKills++;}else if(!skill&&row)row.kills++;this.lastSources.delete(p.enemy.id);}
    // hit precedes death in CombatManager; remember the actual finishing source.
    if(w&&type==='hit')this.lastSources.set(p.enemy.id,commanderSkill(p)?{commanderSkill:commanderSkill(p)}:p.source?.id);
    if(w?.commander&&type==='general-strike')w.commander.activations++;
    if(w&&type==='leak'){w.leaks++;w.healthLost+=p.healthLost??(p.enemy.leak||1);if(w.enemyTypes[p.enemy.type])w.enemyTypes[p.enemy.type].leaks++;}
    if(type==='wave-complete'||type==='reward')this.finishWave(true);
    if(type==='won'){this.finishWave(true);this.outcome='won';this.finishedAt=this.clock();}
    if(type==='lost'){this.finishWave(false);this.outcome='lost';this.finishedAt=this.clock();}
  }
  sample(dt){
    if(this.game.developerMode)return;
    if(!this.current||this.game.phase!=='combat'||this.game.paused||dt<=0)return;
    this.sampleClock+=dt*this.game.speed;if(this.sampleClock<.25)return;
    const w=this.current,slice=this.sampleClock;this.sampleClock=0;
    const auras=this.game.towers.filter(t=>t.state==='active').map(t=>({tower:t,stats:towerStats(t,this.game.data)})).filter(t=>t.stats.slowAura||skyHuntAura(t.stats));
    for(const enemy of this.game.combat.enemies){if(enemy.dead)continue;
      const skyContext={data:this.game.data,towers:this.game.towers,immunityCoverage:this.game.data.fr008&&enemy.flying&&enemy.physicalImmune?immunityAuraCoverage(enemy,this.game.towers,this.game.data):null};
      for(const [key,status] of Object.entries(enemy.statuses||{}))if(status.time>0){const seconds=Math.min(slice,status.time);w.effects[key]=(w.effects[key]||0)+seconds;}
      let effect=enemy.statuses.petrify||enemy.statuses.freeze||enemy.statuses.stun||enemy.statuses.root;
      if(!effect){effect=[enemy.statuses.slow,enemy.statuses.gazeSlow].filter(s=>s?.time>0).sort((a,b)=>b.amount-a.amount)[0];
        for(const {tower,stats} of auras){const ordinary=!tower.attackPaused&&slowAuraApplies(stats,enemy)&&distance(tower,enemy)<=offensiveAuraRange(stats,'slow')?stats.slowAura:0,amount=Math.max(ordinary,skyHuntSlow(stats,tower,enemy,skyContext));if(amount>(effect?.amount||0))effect={amount,time:slice,source:tower,aura:true};}
      }
      const row=this.waveUnits.get(effect?.source?.id);if(row){const seconds=Math.min(slice,effect.time);row.controlSeconds+=seconds;if(effect.aura)w.effects.slowAura=(w.effects.slowAura||0)+seconds;}
    }
    for(const tower of this.game.towers){
      const row=this.waveUnits.get(tower.id);if(!row)continue;
      const bonus=supportBonuses(tower,this.game.towers,this.game.data);if(bonus.haste>1||bonus.damage>1||bonus.range>0||bonus.trueStrike||bonus.controlResistance)row.supportSeconds+=slice;
      const until=tower.melancholyUntil||0,duration=towerStats(tower,this.game.data).melancholyDuration||0,elapsed=this.game.combat.elapsed;
      const seconds=duration?Math.max(0,Math.min(elapsed,until)-Math.max(elapsed-slice,until-duration)):0;
      if(seconds)w.effects.melancholy=(w.effects.melancholy||0)+seconds;
    }
  }
  finishWave(completed){if(!this.current)return;this.current.completed=completed;this.current.endHealth=this.game.lives;this.current.durationMs=Math.round(this.game.combat.elapsed*1000);this.waves.push(this.current);if(this.game.data.fr010){this.draws=this.draws.slice(-1000);this.decisions=this.decisions.slice(-1000);}this.current=null;this.lastSources.clear();this.sampleClock=0;}
  snapshot({abandoned=false}={}){
    const g=this.game;let waves=this.waves.map(w=>structuredClone(w));
    if(this.current)waves.push({...structuredClone(this.current),endHealth:g.lives,durationMs:Math.round(g.combat.elapsed*1000)});
    waves=waves.map(w=>({...w,effects:Object.fromEntries(Object.entries(w.effects).map(([k,v])=>[k,number(v)])),towers:w.towers.map(t=>({...t,damage:number(t.damage),controlSeconds:number(t.controlSeconds),supportSeconds:number(t.supportSeconds)})),...(w.commander?{commander:{...w.commander,damage:number(w.commander.damage)}}:{})}));
    // durationMs retains its historical browser-wall-time interpretation.
    // The optional elapsed-run clock comes only from Game, never from an
    // old timestamp or a sum of speed-scaled combat waves.
    const duration=Number.isFinite(g.elapsedSeconds)&&g.elapsedSeconds>=0?{durationSeconds:g.elapsedSeconds}:{};
    return {id:this.id,...(this.factionId?{factionId:this.factionId,rulesetRevision:this.rulesetRevision,contentManifestId:this.contentManifestId}:{}),version:this.version,mode:g.waveLimit,seed:g.seed,sequence:++this.sequence,outcome:abandoned&&this.outcome==='playing'?'abandoned':this.outcome,score:g.score,wavesSurvived:waves.filter(w=>w.completed).length,durationMs:Math.max(0,(this.finishedAt??this.clock())-this.startedAt),...duration,kingdomLevel:g.economy.level,health:g.lives,gold:g.economy.gold,draws:structuredClone(this.draws),decisions:structuredClone(this.decisions),waves,...(this.commander?{commander:structuredClone(this.commander)}:{})};
  }
  dispose(){this.unsubscribe();}
}
