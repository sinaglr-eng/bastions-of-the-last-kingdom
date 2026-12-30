import {checkpointSnapshot,playableSnapshot} from './run-checkpoint.js';
import {RunStore} from './run-store.js';
import {localReportSnapshot,restoreLocalReport} from './core/run-statistics.js';
import {serializeRun,restoreRun} from './core/run-state.js';
import {currentFactionData} from './core/current-data.js';
import {Game} from './core/game.js';
import {COMMANDER_RULES_VERSION} from './core/general.js';
import {accountRank,newlyAvailableSkills,canonicalAchievementId} from './core/account-progression.js';
import {canonicalAchievementRows,achievementIdSet,sameAchievementSeason} from './achievement-client-state.js';

const terminal=phase=>phase==='lost'||phase==='won';
const battleSummary=game=>({runId:game.runId,owner:game.accountId,phase:game.phase,wave:game.round,score:game.scoreExact,bossLoot:Object.values(game.artifactState?.loot||{})});
const transientVerificationError=error=>!error.status||error.status>=500||[408,429].includes(error.status)||error.status===409&&/busy|Retry|not been verified/i.test(error.message);

// A restored legacy snapshot may already include unsent commands in the
// immutable outbox. Append the rules boundary after those batches; never edit
// their command bodies or replay old global promotion from the current UI.
function adoptCurrentRules(game){
 if(['lost','won'].includes(game.phase))return;
 if(game.general.commanderRulesVersion<COMMANDER_RULES_VERSION)game.adoptCommanderRules(COMMANDER_RULES_VERSION);
 if(game.factionId==='grove'&&!game.data.elfAirTargeting)game.adoptElfAirTargeting();
}

export class PlayerClient{
 constructor({store=new RunStore(),fetcher=globalThis.fetch,base='./api',onChange=()=>{},onNotice=()=>{},onAchievement=()=>{},onPromotion=()=>{},onReset=()=>{}}={}){this.store=store;this.fetcher=(...args)=>fetcher(...args);this.base=base.replace(/\/$/,'');this.onChange=onChange;this.onNotice=onNotice;this.onAchievement=onAchievement;this.onPromotion=onPromotion;this.onReset=onReset;this.progressionEpoch='initial';this.resetPromise=Promise.resolve();this.resultReceipts=new Map();this.user=null;this.profile=null;this.online=false;this.game=null;this.writeChain=Promise.resolve();this.profileWrites=Promise.resolve();this.sync={sequence:0,nextSequence:0};this.lastSave=0;this.busy=false;this.status='Guest · local continuation only';this.nextRetry=0;this.pendingNotices=new Set();globalThis.addEventListener?.('online',()=>{this.nextRetry=0;void this.recoverFinishedRun();void this.recoverArtifactMutation();});}
 get owner(){return this.user?.id||'guest';}
 get lastBattle(){return this.finishedBattle?.owner===this.owner&&this.finishedBattle.epoch===this.progressionEpoch?this.finishedBattle:null;}
 battleReceipt(runId){return this.resultReceipts.get(runId+':end')||null;}
 battleIssue(runId){return this.resultIssue?.runId===runId?this.resultIssue.message:null;}
 async request(path,body){
  const verification=body&&/\/(commands|checkpoint|results)$/.test(path);
  const bounded=verification||body&&path==='/player/runs';
  const r=await this.fetcher(this.base+path,{method:body?'POST':'GET',credentials:'include',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{}),...(bounded?{signal:AbortSignal.timeout?.(20000)}:{})});
  if(r.status>=500&&r.headers?.get('content-type')?.includes('text/html')){
   const text=(await r.text()).slice(0,16000);
   const code=text.match(/(?:Error(?: code)?\s*|<title>[^<]*?\b)(1[01]\d\d)\b/i)?.[1];
   const ray=r.headers.get('cf-ray');
   if(verification)console.warn('Account verification gateway error',{httpStatus:r.status,code,ray});
   throw Object.assign(Error(`Account service returned HTTP ${r.status}${code?' (edge '+code+')':''}. Your saved progress is kept.`),{status:r.status});
  }
  let data;
  try{data=await r.json();}catch{throw Object.assign(Error(`Account service returned HTTP ${r.status}. Your saved progress is kept.`),{status:r.ok?503:r.status});}
  if(!r.ok)throw Object.assign(Error(data.error||data.message||'Account request failed.'),{status:r.status});
  return data;
 }
 async initialize({localGuest=false,waitForRecovery=true}={}){
  this.localGuest=localGuest;
  if(localGuest){
   this.user=null;this.profile=null;this.online=false;
   this.progressionEpoch=(await this.store.get('guest'))?.meta.progressionEpoch||'initial';
   this.status='Local guest defense · saved on this device';this.onChange();return;
  }
  try{const s=await this.request('/player/session');this.user=s.user;this.profile=s.profile;this.checkpointProtocol=s.checkpointProtocol===1?1:null;this.progressionEpoch=s.progressionEpoch||s.profile?.progressionEpoch||'initial';this.authOptions=s.auth||{providers:[],emailPassword:!!s.mailMode};this.mailMode=s.mailMode;this.online=true;this.status=this.user?'Account connected':'Guest · local continuation only';this.cacheIdentity();await this.clearStaleProgressionSave();const recovery=this.recoverFinishedRun();if(waitForRecovery)await recovery;}catch{this.online=false;this.authOptions={providers:[],emailPassword:false};try{this.user=JSON.parse(localStorage.getItem('fr010.lastIdentity')||'null');if(this.user)this.profile=JSON.parse(localStorage.getItem('fr010.cachedProfile:'+this.user.id)||'null');this.progressionEpoch=this.profile?.progressionEpoch||localStorage.getItem('fr010.progressionEpoch')||'initial';}catch{}this.status=this.user?'Offline continuation · sign in to sync':'Account service unavailable · Guest play is available';}if(this.online&&this.user)await this.recoverArtifactMutation();this.onChange();}
 cacheIdentity(){try{localStorage.setItem('fr010.progressionEpoch',this.progressionEpoch);if(this.user){localStorage.setItem('fr010.lastIdentity',JSON.stringify(this.user));if(this.profile)localStorage.setItem('fr010.cachedProfile:'+this.user.id,JSON.stringify(this.profile));}else localStorage.removeItem('fr010.lastIdentity');}catch{}}
 async auth(action,body){const result=await this.request('/auth/'+action,body);if(action==='sign-out'){this.user=null;this.profile=null;this.cacheIdentity();this.game=null;this.status='Guest · local continuation only';}else if(action==='sign-in/email'){await this.initialize({waitForRecovery:false});}this.onChange();return result;}
 async beginSocial(provider,callbackURL){
  const host=provider==='google'?'accounts.google.com':provider==='apple'?'appleid.apple.com':null;
  if(!host||!this.authOptions?.providers.includes(provider))throw Error('This sign-in option is not available yet.');
  const result=await this.request('/auth/sign-in/social',{provider,callbackURL,errorCallbackURL:callbackURL,disableRedirect:true});
  const url=new URL(result.url);
  if(url.protocol!=='https:'||url.username||url.password||url.hostname!==host)throw Error('Invalid sign-in redirect.');
  return url.href;
 }
 async deleteAccount(){const owner=this.owner;await this.request('/player/delete-account',{confirmation:'DELETE'});await this.store.deleteOwner(owner);try{localStorage.removeItem('fr010.cachedProfile:'+owner);}catch{}this.user=null;this.profile=null;this.game=null;this.cacheIdentity();this.status='Account deleted · Guest play is available';this.onChange();}
 applyProfile(profile){if(!this.profile||profile.revision>=this.profile.revision){if((this.profile?.artifacts?.revision||0)>(profile.artifacts?.revision||0))profile={...profile,artifacts:this.profile.artifacts};this.profile=profile;this.cacheIdentity();if(profile.progressionEpoch&&profile.progressionEpoch!==this.progressionEpoch){this.progressionEpoch=profile.progressionEpoch;this.resetPromise=this.clearStaleProgressionSave();}}return this.profile;}
 get readyAchievements(){const claimed=achievementIdSet(this.profile?.grants);return canonicalAchievementRows(this.profile?.eligible).filter(g=>!claimed.has(g.id));}
 changeProfile(action,body={},onResponse=()=>{}){const operation=async()=>{if(!this.user||!this.online)throw Error('Connect and sign in to manage your general.');const requestId=crypto.randomUUID();for(let attempt=0;attempt<3;attempt++){try{const response=await this.request('/player/'+action,{...body,revision:this.profile.revision,requestId});onResponse(response);this.applyProfile(response);this.onChange();return this.profile;}catch(error){if(error.status!==409||attempt===2)throw error;this.applyProfile(await this.request('/player/profile'));}}};this.profileWrites=this.profileWrites.catch(()=>{}).then(operation);return this.profileWrites;}
 async claimAchievement(id,season=this.profile?.achievementSeason){
  if(season&&this.profile?.achievementSeason&&this.profile.achievementSeason!==season)throw Error('A new season has started. Reopen Achievements to see your current rewards.');
  id=canonicalAchievementId(id);if(achievementIdSet(this.profile?.grants).has(id))return this.profile;
  const claimKey=[this.owner,season,id].join(':');
  this.achievementClaims??=new Map();if(this.achievementClaims.has(claimKey))return this.achievementClaims.get(claimKey);
  const claim=(async()=>{const xpBefore=this.profile?.xpTotal||0,row=this.readyAchievements.find(g=>g.id===id),reward=row?.reward;let receipt=null;
   await this.changeProfile('achievements/claim',{achievementId:id,achievementSeason:season},response=>{receipt=response.claimReceipt||null;});
   if(achievementIdSet(this.profile?.grants).has(id)){const amount=receipt?.amount??row?.xp??0;this.onAchievement({type:'claimed',id,reward,xp:amount});this.onPromotion(receipt||{receiptId:'achievement:'+id,status:'confirmed',xpBefore,xpAfter:xpBefore+amount,amount,levelBefore:accountRank(xpBefore).level,levelAfter:accountRank(xpBefore+amount).level,newSkills:newlyAvailableSkills(xpBefore,xpBefore+amount)});}
   return this.profile;
  })();this.achievementClaims.set(claimKey,claim);
  try{return await claim;}finally{this.achievementClaims.delete(claimKey);}
 }
 announceAchievements(previous){
  const rollover=previous?.achievementSeason&&this.profile?.achievementSeason&&previous.achievementSeason!==this.profile.achievementSeason;
  if(rollover)this.pendingNotices.clear();
  const known=rollover?new Set():achievementIdSet([...(previous?.eligible||[]),...(previous?.grants||[])]);
  const ready=this.readyAchievements.filter(g=>!known.has(g.id)&&!this.pendingNotices.has(g.id));
  if(ready.length)this.onAchievement({type:'ready',rows:ready});
 }
 announceLocalAchievements(game=this.game){
  if(!game||this.game!==game||!this.user||game.accountId!==this.user.id||game.developerMode||!sameAchievementSeason(game,this.profile))return;
  const owner=[this.user.id,this.progressionEpoch,this.profile?.achievementSeason].filter(Boolean).join(':');if(this.noticeOwner!==owner){this.noticeOwner=owner;this.pendingNotices.clear();}
  const known=achievementIdSet([...(this.profile?.eligible||[]),...(this.profile?.grants||[])]),fresh=canonicalAchievementRows(game.progress.grants()).filter(g=>!known.has(g.id)&&!this.pendingNotices.has(g.id));
  for(const row of fresh)this.pendingNotices.add(row.id);
  if(fresh.length)this.onAchievement({type:'pending',rows:fresh});
 }
 async artifactMutation(action,body={},resume=null){
  const operation=async()=>{
   if(!this.user||!this.online)throw Error('Connect and sign in to manage artifacts.');
   const owner=this.owner,key='fr011.pending:'+owner;let pending=resume;
   if(!pending){try{pending=JSON.parse(localStorage.getItem(key)||'null');}catch{}if(pending&&(pending.action!==action||JSON.stringify(pending.body)!==JSON.stringify(body)))throw Error('Finish the pending artifact operation first. Reconnect or retry.');}
   pending??={action,body,requestId:crypto.randomUUID()};try{localStorage.setItem(key,JSON.stringify(pending));}catch{}
   for(let attempt=0;attempt<3;attempt++)try{
    const result=await this.request('/player/artifacts/'+pending.action,{...pending.body,requestId:pending.requestId,revision:this.profile?.artifacts?.revision||0});
    if(owner!==this.owner)throw Error('Account changed. Reopen your Commander.');const previous=this.profile;
    if(result.profile){this.applyProfile(result.profile);this.announceAchievements(previous);}
    else this.profile={...this.profile,artifacts:result.artifacts};
    this.lastArtifactReceipt=result.receipt;this.cacheIdentity();try{localStorage.removeItem(key);}catch{}this.onChange();return result;
   }catch(error){if(error.status===409&&attempt<2){this.applyProfile(await this.request('/player/profile'));continue;}if(error.status&&error.status<500){try{localStorage.removeItem(key);}catch{}}throw error;}
  };const result=this.profileWrites.catch(()=>{}).then(operation);this.profileWrites=result.catch(()=>{});return result;
 }
 async recoverArtifactMutation(){if(!this.user||!this.online)return;let pending;try{pending=JSON.parse(localStorage.getItem('fr011.pending:'+this.owner)||'null');}catch{}if(!pending)return;try{await this.artifactMutation(pending.action,pending.body,pending);}catch(error){this.status='Artifact operation pending · '+error.message;}}
 async newRun(factionId,{replace=false}={}){
  await this.resetPromise;await this.clearStaleProgressionSave();
  let pendingResults=[];
  if(this.user){
   const owner=this.owner;
   if(this.game?.accountId===owner&&terminal(this.game.phase))await this.save();
   await this.queueWrite(async()=>{
    const save=await this.store.get(owner);
    if(save?.meta.accountId===owner&&terminal(save.meta.phase)&&!save.meta.developerMode){
     await this.store.preserveFinished(owner,save.meta.runId);
     if(this.game?.runId===save.meta.runId){this.stopAchievementWatch?.();this.game=null;}
    }
    pendingResults=await this.store.pendingResults(owner);
   });
   if(pendingResults.length)void this.recoverFinishedRun();
  }
  if(this.game){await this.save({forceCheckpoint:true});if(this.game.accountId){await this.flush();if(this.sync.sequence<this.sync.nextSequence)throw Error('Sync the current account run before replacing it.');}}
  if(this.user){
   const {run,profile}=await this.request('/player/runs',{factionId,replace,...(this.checkpointProtocol?{checkpointProtocol:this.checkpointProtocol}:{}),...(pendingResults.length?{pendingResults}:{}),commanderRulesVersion:COMMANDER_RULES_VERSION,artifactVersion:4,balanceVersion:2,endlessRulesVersion:3,elfAirTargeting:true});
   if(profile)this.applyProfile(profile);
   this.online=true;
   return {game:restoreRun(currentFactionData(factionId),run.snapshot),sequence:run.sequence,nextSequence:run.sequence};
  }
  return {game:new Game(currentFactionData(factionId),{seed:Date.now(),mode:'endless',runId:crypto.randomUUID()}),sequence:0,nextSequence:0};
 }
 async attach(game,{sequence=0,nextSequence=sequence,revision=null,discardRun=null,fresh=false}={}){
  if(fresh)game.achievementOriginSeason=this.profile?.achievementSeason;
  await this.resetPromise;this.stopAchievementWatch?.();game.progressionEpoch=this.progressionEpoch;if(game.confirmationProtocol===1)game.recordCommands=false;this.game=game;this.stopAchievementWatch=game.on((type,payload)=>{
   const bossDefeated=type==='death'&&payload.enemy?.boss;
   if(type==='combine'||type==='wave-complete'||bossDefeated)this.announceLocalAchievements(game);
   if(game.accountId&&!game.developerMode&&(bossDefeated||game.confirmationProtocol===1&&type==='wave-complete'&&payload.round%10===0))queueMicrotask(()=>{
    if(this.game===game&&(game.confirmationProtocol===1||game.journal.length))void this.save().then(()=>this.flush()).catch(()=>{});
   });
  });this.sync={sequence,nextSequence};this.storageRevision=revision??(await this.store.get(this.owner))?.revision??0;this.lastSave=0;this.nextRetry=0;this.status=this.user?'Pending verification':'Guest · local continuation only';this.onChange();await this.save({discardRun});this.announceLocalAchievements(game);if(game.accountId&&!fresh)try{await this.refreshResultReceipts();}catch{}
 }
 prepareBatches(game){
  const batches=[];if(!game.accountId||game.developerMode){game.journal=[];return batches;}
  while(game.journal.length){const commands=[];let ticks=0;while(game.journal.length&&commands.length<400){const c=game.journal[0];if(c.action==='advance'){const take=Math.min(c.ticks,600-ticks);if(!take)break;commands.push({action:'advance',ticks:take});ticks+=take;if(take===c.ticks)game.journal.shift();else c.ticks-=take;}else commands.push(game.journal.shift());if(ticks>=600)break;}batches.push({runId:game.runId,accountId:game.accountId,batchId:crypto.randomUUID(),sequence:this.sync.nextSequence++,commands,elapsedSeconds:game.elapsedSeconds});}
  return batches;
 }
 queueWrite(operation){const next=this.writeChain.catch(()=>{}).then(operation);this.writeChain=next;return next;}
 async save({discardRun=null,forceCheckpoint=false}={}){
  const game=this.game;if(!game)return;
  return this.queueWrite(async()=>{if(this.game!==game)return;let batches=[];const previousMark=game.confirmationMark;
   try{
    const light=game.accountId&&game.confirmationProtocol===1&&!game.developerMode;
    const complete=terminal(game.phase),mark=[Math.floor(game.progress.highestWave/10),game.progress.bossKills,complete?game.phase:''].join(':');
    const milestone=light&&(forceCheckpoint&&!complete||mark!==previousMark&&(complete||game.progress.bossKills||game.progress.highestWave>=10));
    if(milestone)game.confirmationMark=mark;
    const snapshot=serializeRun(game);
    const fieldReport=structuredClone(localReportSnapshot(game));
    const result=complete&&game.accountId&&!game.developerMode?battleSummary(game):null;
    const meta={runId:game.runId,accountId:game.accountId,achievementOriginSeason:game.achievementOriginSeason,progressionEpoch:this.progressionEpoch,factionId:game.factionId,round:game.round,phase:game.phase,elapsedSeconds:game.elapsedSeconds,confirmationProtocol:game.confirmationProtocol,developerMode:!!game.developerMode,...(result?{result}:{})};
    if(milestone){
     const report=await checkpointSnapshot(snapshot,complete);
     batches=[{accountId:game.accountId,runId:game.runId,batchId:crypto.randomUUID(),sequence:this.sync.nextSequence++,snapshot:report}];
    }else if(!light)batches=this.prepareBatches(game);
    const envelope={revision:this.storageRevision||0,meta,snapshot,fieldReport,sync:{...this.sync}};
    const saved=await this.store.put(game.accountId||'guest',envelope,batches,{discardRun});this.storageRevision=saved.revision;this.lastSave=performance.now();if(result&&game.accountId===this.owner)this.finishedBattle={...result,epoch:this.progressionEpoch};return saved;}catch(error){game.confirmationMark=previousMark;game.journal.unshift(...batches.flatMap(b=>b.commands||[]));this.sync.nextSequence-=batches.length;this.status=error.message;this.onChange();throw error;}
  });
 }
 flush(){
  if(this.flushing&&this.flushing.game===this.game)return this.flushing.task;
  if(!this.user||this.user.id!==this.game?.accountId||this.game.developerMode||Date.now()<this.nextRetry)return Promise.resolve();
  const game=this.game,task=this.flushNow().finally(()=>{if(this.flushing?.task===task)this.flushing=null;});
  this.flushing={game,task};
  return task;
 }
 async flushNow(){
  const game=this.game,current=()=>this.game===game&&this.owner===game.accountId;this.busy=true;
  try{
   if(game.journal.length)await this.save();
   if(terminal(game.phase)&&game.confirmationProtocol!==1&&this.sync.sequence<this.sync.nextSequence&&(this.checkpointProtocol===1||(await this.store.get(game.accountId))?.recovery)){
    const recovered=await this.queueWrite(async()=>this.recoverLegacyCheckpoint(await this.store.get(game.accountId),game.accountId,this.progressionEpoch));
    if(current()){this.sync=recovered.saved.sync;this.storageRevision=recovered.saved.revision;this.online=true;this.syncError=null;this.status='Progress verified';this.onChange();}return;
   }
   let legacyReceipts=false;
   for(let i=0;i<8&&current()&&this.sync.sequence<this.sync.nextSequence;i++){
    const batch=await this.store.batch(game.runId,this.sync.sequence+1);
    if(!batch)throw Error('A saved command batch is missing.');
    const deferProfile=batch.sequence+1<this.sync.nextSequence;
    const result=await this.sendCommandBatch(batch,{owner:game.accountId,epoch:this.progressionEpoch,deferProfile,current});
    if(!result||!current())return;
    const previous=this.profile;if(result.profile)this.applyProfile(result.profile);
    if(!current())return;
    await this.queueWrite(async()=>{
     if(!current())return;
     const saved=await this.store.acknowledge(game.accountId,this.storageRevision,game.runId,result.sequence);
     if(current()){this.storageRevision=saved.revision;this.sync.sequence=result.sequence;}
    });
    if(!current())return;
    this.online=true;this.syncError=null;
    if(result.profile)this.announceAchievements(previous);
    if(result.receipts)this.rememberResultReceipts(game.runId,result.receipts);else legacyReceipts=true;
   }
   if(this.game!==game)return;
   if(legacyReceipts&&game.progress?.campaign&&!terminal(game.phase))await this.refreshResultReceipts();
   this.status=this.sync.sequence<this.sync.nextSequence?'Pending verification':'Progress verified';this.onChange();
  }catch(error){if(!current())return;if(error.status===410){await this.forgetClosedRun(game.accountId,game.runId);return;}if(error.status===409&&/Account progress reset/.test(error.message)){await this.initialize({waitForRecovery:false});this.onReset();return;}this.syncError=error;this.online=!!error.status&&error.status!==401&&error.status!==403;this.status=this.online?error.message:error.status===401?'Sign in again to sync this account run':'Offline · progress saved locally; rewards pending';this.nextRetry=Date.now()+10000;this.onChange();}finally{this.busy=false;}
 }
 update(){
  const game=this.game,now=performance.now();
  const interval=game?.accountId&&game.phase==='combat'&&game.journal?.length?2500:5000;
  if(now-this.lastSave<interval)return;
  this.lastSave=now;
  if(!game||terminal(game.phase)){
   const previous=this.lastBattle;
   if(this.user&&Date.now()>=this.nextRetry&&(!previous||(game&&game.runId!==previous.runId)||!this.hasConfirmedResult(this.battleReceipt(previous.runId))&&!this.battleIssue(previous.runId)))void this.recoverFinishedRun();
   return;
  }
  this.announceLocalAchievements();void this.save().then(()=>this.flush()).catch(()=>{});
 }
 resultReceipt(kind){return this.resultReceipts.get(this.game?.runId+':'+kind)||null;}
 async forgetClosedRun(owner,runId){
  if(!runId)return;
  await this.queueWrite(async()=>{
   await this.store.discardClosedRun(owner,runId);
   if(this.owner!==owner)return;
   this.resultReceipts.set(runId+':end',{status:'closed'});
   if(this.lastBattle?.runId===runId)this.finishedBattle=null;
   if(this.resultIssue?.runId===runId)this.resultIssue=null;
   this.status='Defense closed without additional rewards';
   if(this.game?.runId===runId){this.game=null;this.storageRevision=0;this.sync={sequence:0,nextSequence:0};this.onReset();}
   this.onChange();
  });
 }
 async clearStaleProgressionSave(){
  const owner=this.owner,epoch=this.progressionEpoch;
  if(this.game&&(this.game.progressionEpoch||'initial')!==epoch){this.game.paused=true;this.game=null;this.sync={sequence:0,nextSequence:0};this.resultReceipts.clear();this.onReset();}
  return this.queueWrite(async()=>{const saved=await this.store.get(owner);if(saved&&(saved.meta.progressionEpoch||'initial')!==epoch){if(terminal(saved.meta.phase)){await this.store.preserveFinished(owner,saved.meta.runId);this.storageRevision=0;this.status='Saved result has a different progression version · kept on this device';return;}await this.store.discardClosedRun(owner,saved.meta.runId);this.storageRevision=0;this.status='Progression reset · begin a new defense';}});
 }
 noteResultFailure(runId,error,retryAt=this.nextRetry){
  if(!runId)return;
  const retryable=transientVerificationError(error);
  this.resultIssue={runId,message:retryable?null:error.status===401?'Sign in again to sync this defense.':error.message};
  if(!retryable){this.onChange();return;}
  clearTimeout(this.resultRetryTimer);
  const owner=this.owner,epoch=this.progressionEpoch;
  this.resultRetryTimer=setTimeout(()=>{
   if(this.owner===owner&&this.progressionEpoch===epoch&&!this.hasConfirmedResult(this.battleReceipt(runId)))void this.recoverFinishedRun();
  },Math.max(1000,retryAt-Date.now()+100));
  this.resultRetryTimer.unref?.();
 }
 async recoverFinishedRun({strict=false,retry=false}={}){
  if(!this.user)return null;
  if(retry){this.nextRetry=0;this.resultIssue=null;}
  if(this.game?.accountId===this.owner&&terminal(this.game.phase)){
   try{return await this.settleResult('end',{retry});}catch(error){if(strict)throw error;return null;}
  }
  const owner=this.owner;
  if(this.recovery?.owner!==owner){
   const task=this.recoverSavedResult(owner).finally(()=>{if(this.recovery?.task===task){this.recovery=null;if(this.lastBattle?.owner===owner)this.onChange();}});
   this.recovery={owner,task};
  }
  try{return await this.recovery.task;}catch(error){if(strict)throw error;return null;}
 }
 async recoverSavedResult(owner){
  let runId,archived=false;
  try{
   let saved=await this.store.get(owner),confirmed=null;
   if(this.owner!==owner)return null;
   const eligible=save=>save?.meta.accountId===owner&&terminal(save.meta.phase)&&!save.meta.developerMode&&(save.meta.progressionEpoch||'initial')===this.progressionEpoch;
   if(!eligible(saved)){
    archived=true;
    saved=null;
    for(const id of await this.store.pendingResults(owner)){
     const finished=await this.store.finished(owner,id);
     if(eligible(finished)){saved=finished;break;}
    }
   }
   if(this.owner!==owner||!saved)return null;
   const id=runId=saved.meta.runId,epoch=this.progressionEpoch,beforeRecovery=this.profile?.xpTotal||0;
   const graph=saved.snapshot?.graph,root=graph?.nodes[graph.root.r]?.value,game=graph?.nodes[root?.game?.r]?.value;
   if(!this.lastBattle||!archived&&this.lastBattle.runId!==id){
    const battle={...(saved.meta.result||{runId:id,owner,phase:saved.meta.phase,wave:saved.meta.round,score:game?.scoreExact}),epoch};
    if(!battle.bossLoot){try{battle.bossLoot=battleSummary(restoreRun(currentFactionData(saved.meta.factionId),saved.snapshot)).bossLoot;}catch{battle.bossLoot=[];}}
    this.finishedBattle=battle;
   }
   if(this.hasConfirmedResult(this.battleReceipt(id))){await this.store.removeFinished(owner,id);return this.battleReceipt(id);}
   this.onChange();
   if((this.checkpointProtocol===1||saved.recovery)&&saved.meta.confirmationProtocol!==1&&saved.sync.sequence<saved.sync.nextSequence){
    const recovery=await this.recoverLegacyCheckpoint(saved,owner,epoch);
    saved=recovery.saved;confirmed=recovery.receipt;
   }
   for(let count=0;saved.sync.sequence<saved.sync.nextSequence;count++){
    if(count>=2000)throw Error('Your previous result is still syncing. Please retry before starting a new defense.');
    const batch=await this.store.batch(id,saved.sync.sequence+1);if(!batch)throw Error('Your saved result has a missing command batch. Keep this save and retry recovery.');
    const result=await this.sendCommandBatch(batch,{owner,epoch,deferProfile:batch.sequence+1<saved.sync.nextSequence});if(!result||this.owner!==owner||this.progressionEpoch!==epoch)return null;
    const previous=this.profile;if(result.profile)this.applyProfile(result.profile);saved=await this.store.acknowledge(owner,saved.revision,id,result.sequence);if(result.profile)this.announceAchievements(previous);
    if(result.receipts){this.rememberResultReceipts(id,result.receipts);confirmed=result.receipts.find(r=>r.kind==='end')||confirmed;}
    if(this.game?.runId===id){this.sync.sequence=result.sequence;this.storageRevision=saved.revision;}
    if(result.profile)this.onChange();
   }
   const result=this.hasConfirmedResult(confirmed)?{receipt:confirmed,profile:this.profile}:await this.request('/player/runs/'+id+'/results',{kind:'end'});if(this.owner!==owner||this.progressionEpoch!==epoch)return null;
   this.rememberResultReceipts(id,[result.receipt]);this.applyProfile(result.profile);
   if(this.hasConfirmedResult(result.receipt))await this.store.removeFinished(owner,id);
   this.online=true;if(!this.game||terminal(this.game.phase)){this.nextRetry=0;this.status='Previous result verified · rewards synced';}
   this.onPromotion({...result.receipt,receiptId:'recovery:'+id,xpBefore:beforeRecovery,xpAfter:this.profile.xpTotal,levelBefore:accountRank(beforeRecovery).level,levelAfter:accountRank(this.profile.xpTotal).level});return result.receipt;
  }catch(error){if(error.status===410){await this.forgetClosedRun(owner,runId);return null;}if(this.owner===owner){const retryAt=Date.now()+10000;if(!this.game||terminal(this.game.phase)){this.nextRetry=retryAt;this.status='Previous result verification pending · saved locally';}this.noteResultFailure(runId,error,retryAt);}throw error;}
 }
 async recoverLegacyCheckpoint(saved,owner,epoch){
  const id=saved?.meta.runId;
  if(!id||saved.meta.accountId!==owner||!terminal(saved.meta.phase)||(saved.meta.progressionEpoch||'initial')!==epoch)throw Error('Saved result identity changed.');
  // The run UUID is a stable recovery request ID, including across reloads or archival.
  const batchId=saved.recovery?.batchId||id;
  if(!saved.recovery){
   saved=await this.store.updateRecovery(owner,saved,{batchId,sequence:saved.sync.sequence});
   if(this.game?.runId===id)this.storageRevision=saved.revision;
  }
  const snapshot=await checkpointSnapshot(saved.snapshot,true);
  const result=await this.request('/player/runs/'+id+'/checkpoint',{runId:id,accountId:owner,batchId,sequence:saved.sync.sequence,snapshot,recover:true});
  const receipt=result.receipts?.find(r=>r.kind==='end'&&r.runId===id&&r.status==='confirmed');
  if(this.owner!==owner||this.progressionEpoch!==epoch||!receipt||result.batchId!==batchId||!Number.isSafeInteger(result.sequence)||result.sequence<saved.sync.sequence||result.profile?.xpTotal<receipt.xpAfter||!result.profile)throw Error('Waiting for confirmation of this saved result.');
  saved=await this.store.updateRecovery(owner,saved,saved.recovery,result.sequence);
  this.applyProfile(result.profile);this.rememberResultReceipts(id,result.receipts);
  return {saved,receipt};
 }
 async sendCommandBatch(batch,{owner,epoch,deferProfile,current=()=>true}){
  if(batch.snapshot){
   if(batch.accountId!==owner||!current())throw Error('Checkpoint belongs to another defense.');
   const result=await this.request('/player/runs/'+batch.runId+'/checkpoint',batch);
   if(result.batchId!==batch.batchId||result.sequence!==batch.sequence+1)throw Error('Waiting for the checkpoint acknowledgement.');
   return result;
  }
  const path='/player/runs/'+batch.runId+'/commands',payload={...batch,...(deferProfile?{deferProfile:true}:{})};
  const delays=[350,750,1600,2500];
  let limit=36,failures=0,parts=0;
  while(this.owner===owner&&this.progressionEpoch===epoch&&current()){
   try{
    const result=await this.request(path,{...payload,replayLimit:limit});
    if(!result.pending)return result;
    if(result.batchId!==batch.batchId||++parts>1000)throw Error('Invalid replay checkpoint. The saved batch is retained.');
    failures=0;
   }catch(error){
    if(![502,503,504].includes(error.status)||failures>=delays.length)throw error;
    limit=Math.max(1,Math.floor(limit/2));
    await new Promise(resolve=>setTimeout(resolve,delays[failures++]));
   }
  }
  return null;
 }
 get campaignPending(){const r=this.resultReceipt('campaign');return !!r&&!r.acknowledged&&!this.game?.campaignResultAcknowledged;}
 rememberResultReceipts(runId,receipts){
  for(const receipt of receipts||[]){
   const key=runId+':'+receipt.kind,prior=this.resultReceipts.get(key);
   this.resultReceipts.set(key,{...receipt,acknowledged:receipt.acknowledged||prior?.acknowledged||false});
   if(receipt.kind==='end'&&receipt.status==='confirmed'&&this.resultIssue?.runId===runId)this.resultIssue=null;
  }
 }
 async refreshResultReceipts(){
  const game=this.game;if(!game?.accountId||game.developerMode)return;
  const {receipts}=await this.request('/player/runs/'+game.runId+'/results');
  this.rememberResultReceipts(game.runId,receipts);
  let ack=false;try{ack=localStorage.getItem('account-campaign-ack:'+game.accountId+':'+game.runId)==='1';}catch{}
  if(ack&&receipts?.some(r=>r.kind==='campaign'&&!r.acknowledged)){const r=await this.request('/player/runs/'+game.runId+'/results',{kind:'campaign',acknowledge:true});this.resultReceipts.set(game.runId+':campaign',r.receipt);this.applyProfile(r.profile);}
 }
 hasConfirmedResult(receipt){return receipt?.status==='confirmed'&&(this.profile?.xpTotal||0)>=receipt.xpAfter&&(this.profile?.revision||0)>=(receipt.revision||0);}
 settleResult(kind,{saved=false,retry=false}={}){
  const key=this.game?.runId+':'+kind,receipt=this.resultReceipt(kind);if(this.hasConfirmedResult(receipt))return Promise.resolve(receipt);
  if(retry){this.nextRetry=0;this.syncError=null;this.resultIssue=null;}
  this.pendingSettlements??=new Map();if(this.pendingSettlements.has(key))return this.pendingSettlements.get(key);
  const game=this.game;
  const pending=this.settleResultNow(kind,saved).catch(error=>{
   if(kind==='end'&&game===this.game&&this.owner===game?.accountId)this.noteResultFailure(game.runId,error);
   throw error;
  }).finally(()=>this.pendingSettlements.delete(key));this.pendingSettlements.set(key,pending);return pending;
 }
 async settleResultNow(kind,saved){
  const game=this.game;if(!game?.accountId||game.developerMode)return null;
  const current=()=>this.game===game&&this.owner===game.accountId;
  if(!current())return null;
  if(!saved)await this.save();
  for(let attempt=0;attempt<2000;attempt++){
   if(!current())return null;
   if(Date.now()>=this.nextRetry)await this.flush();
   if(!current())return null;
   if(this.sync.sequence>=this.sync.nextSequence)break;
   if(Date.now()<this.nextRetry)throw this.syncError?.status?this.syncError:Error('Verification pending. Progress is saved locally; reconnect to receive your rewards.');
   if(attempt===1999)throw Error('Verification pending. Your saved command queue is still syncing.');
  }
  const confirmed=this.resultReceipts.get(game.runId+':'+kind);
  if(this.hasConfirmedResult(confirmed))return confirmed;
  if(Date.now()<this.nextRetry)throw Error('Verification pending. Progress is saved locally; reconnect to receive your rewards.');
  try{
   const result=await this.request('/player/runs/'+game.runId+'/results',{kind});
   if(!current())return null;
   this.rememberResultReceipts(game.runId,[result.receipt]);this.applyProfile(result.profile);this.online=true;this.status='Progress verified';this.onChange();return result.receipt;
  }catch(error){if(error.status===410){await this.forgetClosedRun(game.accountId,game.runId);return null;}if(current())this.nextRetry=Date.now()+10000;throw error;}
 }
 acknowledgeCampaign(){
  const game=this.game;if(!game)return;game.campaignResultAcknowledged=true;
  try{localStorage.setItem('account-campaign-ack:'+(game.accountId||'guest')+':'+game.runId,'1');}catch{}
  const receipt=this.resultReceipt('campaign');if(receipt)this.resultReceipts.set(game.runId+':campaign',{...receipt,acknowledged:true});
  if(game.accountId&&this.online)void this.request('/player/runs/'+game.runId+'/results',{kind:'campaign',acknowledge:true}).then(r=>{this.resultReceipts.set(game.runId+':campaign',r.receipt);this.applyProfile(r.profile);}).catch(()=>{});
 }

 async continuation(){
  await this.resetPromise;await this.clearStaleProgressionSave();
  const local=await this.store.get(this.owner);let remote=null;
  if(this.user)try{remote=(await this.request('/player/active')).run;this.online=true;}catch{this.online=false;}
  // A finished save is a durable verification queue, never a playable defense.
  const terminal=local&&['lost','won','abandoned','reset'].includes(local.meta.phase);
  if(remote&&(terminal&&remote.id===local.meta.runId||await this.store.finished(this.owner,remote.id)))remote=null;
  const usable=local&&!terminal;
  if(!this.user)return usable?{local}:null;
  if(usable&&this.online&&remote?.id!==local.meta.runId)try{
   await this.request('/player/runs/'+local.meta.runId+'/results');
  }catch(error){if(error.status===410){await this.forgetClosedRun(this.owner,local.meta.runId);return remote?{remote}:null;}}
  if(!remote)return usable?{local}:null;
  if(!usable)return {remote};
  if(local.meta.runId===remote.id){if(remote.sequence===local.sync.sequence)return {local};const match=await this.store.batch(remote.id,remote.sequence);if(remote.sequence>local.sync.sequence&&match?.batchId===remote.lastBatch)return {local:{...local,sync:{...local.sync,sequence:remote.sequence}}};}
  return {conflict:true,local,remote};
 }
 async resume(choice){
  const e=choice.local;if(e){if((e.meta.accountId||'guest')!==this.owner)throw Error('Sign in to the owner of this save.');const game=restoreRun(currentFactionData(e.meta.factionId),e.snapshot);restoreLocalReport(game,e.fieldReport);game.achievementOriginSeason=e.meta.achievementOriginSeason;if((game.progressionEpoch||'initial')!==this.progressionEpoch)throw Error('Account progress reset. Start a new defense.');adoptCurrentRules(game);game.paused=true;await this.attach(game,{...e.sync,revision:e.revision});return game;}
  const remote=choice.remote;if(!remote)throw Error('No saved run.');const game=restoreRun(currentFactionData(remote.factionId),await playableSnapshot(remote.snapshot));if((game.progressionEpoch||'initial')!==this.progressionEpoch)throw Error('Account progress reset. Start a new defense.');adoptCurrentRules(game);game.paused=true;await this.attach(game,{sequence:remote.sequence,discardRun:remote.id});return game;
 }
 async excludeDeveloper(){if(!this.game?.accountId)return;try{await this.request(`/player/runs/${this.game.runId}/developer`,{});}catch{this.onNotice('Developer exclusion pending. This run cannot submit further commands.');}this.game.journal=[];}
}
