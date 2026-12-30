import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {RunStore} from '../game/run-store.js';
import {PlayerClient} from '../game/player-client.js';
import {Game} from '../game/core/game.js';
import {currentFactionData} from '../game/core/current-data.js';
import {serializeRun,restoreRun} from '../game/core/run-state.js';
import {replayCommands} from '../game/core/run-journal.js';
const store=()=>new RunStore({indexedDB:new IDBFactory()}),guestFetch=async()=>Response.json({user:null,profile:null,mailMode:'local'});

test('account replay preserves the chosen draw slot through reroll',()=>{
 const data=currentFactionData('crown'),game=new Game(data,{seed:42}),snapshot=serializeRun(game);
 for(const [i,[x,z]]of [[18,18],[17,18],[19,18],[18,17],[18,19]].entries()){
  game.activeDraw=4-i;
  assert.equal(game.place(x,z),true);
 }
 assert.equal(game.reroll(),true);
 const replay=restoreRun(data,snapshot);
 replayCommands(replay,game.journal);
 const identities=g=>g.towers.map(({id,family,tier,x,z})=>({id,family,tier,x,z}));
 assert.deepEqual(identities(replay),identities(game));
 assert.deepEqual(replay.draft.draws.map(draw=>({...draw})),game.draft.draws);
});

function legacySnapshot(game){const snapshot=serializeRun(game),root=snapshot.graph.nodes[snapshot.graph.root.r].value;delete snapshot.commanderRulesVersion;delete snapshot.graph.nodes[root.general.r].value.commanderRulesVersion;return snapshot;}
test('current account run creation declares selected-recruit Commander rules explicitly',async()=>{
 const storage=store(),owner='current-rules-owner',requests=[],client=new PlayerClient({store:storage,fetcher:async(url,options)=>{assert.ok(url.endsWith('/player/runs'));const body=JSON.parse(options.body);requests.push(body);const game=new Game(currentFactionData(body.factionId),{seed:42,runId:crypto.randomUUID(),accountId:owner});return Response.json({run:{sequence:0,snapshot:serializeRun(game)}});}});client.user={id:owner};client.online=true;
 const result=await client.newRun('forge',{replace:true});assert.deepEqual(requests,[{factionId:'forge',replace:true,commanderRulesVersion:3,artifactVersion:4,balanceVersion:2,endlessRulesVersion:3,elfAirTargeting:true}]);assert.equal(result.game.general.commanderRulesVersion,3);storage.close();
});
test('resuming legacy local progress appends a rules boundary after immutable pending promotion batches',async()=>{
 const storage=store(),owner='legacy-commander-owner',initial=new Game(currentFactionData('forge'),{seed:42,runId:crypto.randomUUID(),accountId:owner,loadout:{'field-promotion':3,'field-logistics':3}}),g=restoreRun(initial.data,legacySnapshot(initial)),commands=[...[[18,18],[17,18],[19,18],[18,17],[18,19]].map(args=>({action:'place',args})),{action:'activateGeneral',args:['field-promotion']}];replayCommands(g,commands);
 const oldBatch={runId:g.runId,accountId:owner,batchId:crypto.randomUUID(),sequence:0,commands},envelope={revision:0,meta:{runId:g.runId,accountId:owner,progressionEpoch:'initial',factionId:'forge',round:1,phase:g.phase},snapshot:serializeRun(g),sync:{sequence:0,nextSequence:1}},saved=await storage.put(owner,envelope,[oldBatch]);
 const client=new PlayerClient({store:storage,fetcher:async()=>Response.json({receipts:[]})});client.user={id:owner};const resumed=await client.resume({local:saved});
 assert.equal(resumed.general.commanderRulesVersion,3);assert.ok(resumed.roundCandidates.every(c=>c.tower.tier===2));assert.equal(resumed.general.uses['field-promotion'],1);assert.deepEqual(await storage.batch(g.runId,1),oldBatch);const boundary=await storage.batch(g.runId,2);assert.deepEqual(boundary.commands,[{action:'adoptCommanderRules',args:[3]}]);assert.equal(client.sync.nextSequence,2);assert.equal((await storage.get(owner)).snapshot.commanderRulesVersion,3);storage.close();
});
test('resuming a legacy cloud snapshot journals the cutover before any new selected-recruit action',async()=>{
 const storage=store(),owner='legacy-cloud-owner',g=new Game(currentFactionData('crown'),{seed:42,runId:crypto.randomUUID(),accountId:owner}),client=new PlayerClient({store:storage,fetcher:async()=>Response.json({receipts:[]})});client.user={id:owner};const resumed=await client.resume({remote:{id:g.runId,factionId:'crown',sequence:7,snapshot:legacySnapshot(g)}});assert.equal(resumed.general.commanderRulesVersion,3);assert.deepEqual((await storage.batch(g.runId,8)).commands,[{action:'adoptCommanderRules',args:[3]}]);assert.equal(client.sync.sequence,7);assert.equal(client.sync.nextSequence,8);storage.close();
});

test('a conflicting progression epoch archives the old finished save and retains its outbox without submitting it',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'reset-owner'}),old=new PlayerClient({store:storage});old.user={id:'reset-owner'};game.place(18,18);game.end(false);await old.attach(game);assert.ok(await storage.batch(game.runId,1));let replayed=0;
 const current=new PlayerClient({store:storage,fetcher:async url=>{if(url.endsWith('/session'))return Response.json({user:{id:'reset-owner'},progressionEpoch:'fresh-reset',profile:{revision:10,xpTotal:0,balance:0,skills:{},equipped:[],progressionEpoch:'fresh-reset'}});replayed++;throw Error('Old commands must not replay');}});await current.initialize();assert.equal(replayed,0);assert.equal(await storage.get('reset-owner'),null);assert.equal((await storage.finished('reset-owner',game.runId)).meta.runId,game.runId);assert.ok(await storage.batch(game.runId,1));assert.equal(current.profile.xpTotal,0);assert.equal(current.progressionEpoch,'fresh-reset');storage.close();
});
test('post-reset continuations remain available offline using the cached epoch',async()=>{
 const storage=store(),values=new Map(),descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)}});
 try{const one=new PlayerClient({store:storage,fetcher:async()=>Response.json({user:{id:'new-era'},progressionEpoch:'new-era-epoch',profile:{revision:1,xpTotal:0,progressionEpoch:'new-era-epoch'}})});await one.initialize();const game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'new-era'});await one.attach(game);game.place(18,18);await one.save();
 const two=new PlayerClient({store:storage,fetcher:async()=>{throw Error('Offline');}});await two.initialize();assert.equal(two.progressionEpoch,'new-era-epoch');const choice=await two.continuation();assert.ok(choice.local);assert.equal((await two.resume(choice)).towers.length,1);
 }finally{storage.close();if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);else delete globalThis.localStorage;}
});

test('XP Client: closing after offline defeat recovers and settles the preserved command queue on the next session',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'xp-return'}),offline=new PlayerClient({store:storage,fetcher:async()=>{throw Error('Offline');}});offline.user={id:'xp-return'};offline.profile={revision:0,xpTotal:190};game.place(18,18);game.end(false);await offline.attach(game);const saved=await storage.get('xp-return');assert.ok(saved.sync.nextSequence>saved.sync.sequence);let replayed=0,settled=0;
 const receipt={receiptId:'recovered-end',status:'confirmed',kind:'end',xpBefore:190,xpAfter:202,amount:12,levelBefore:6,levelAfter:7},promotions=[],client=new PlayerClient({store:storage,onPromotion:r=>promotions.push(r),fetcher:async(url,options)=>{if(url.endsWith('/session'))return Response.json({user:{id:'xp-return'},profile:{revision:0,xpTotal:190}});if(url.endsWith('/commands')){replayed++;const b=JSON.parse(options.body);return Response.json({sequence:b.sequence+1,profile:{revision:1,xpTotal:202}});}if(url.endsWith('/results')){settled++;return Response.json({receipt,profile:{revision:2,xpTotal:202}});}throw Error('Unexpected request '+url);}});
 await client.initialize();assert.equal(replayed,1);assert.equal(settled,1);assert.equal(client.profile.xpTotal,202);assert.equal(promotions[0].xpAfter,202);assert.equal(promotions[0].levelAfter,7);assert.equal(await storage.batch(game.runId,1),null);assert.equal((await storage.get('xp-return')).sync.sequence,1);assert.equal(client.game,null);storage.close();
});
test('an offline account start preserves the ended defense and its command batch independently of the active slot',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'xp-pending'}),client=new PlayerClient({store:storage,fetcher:async()=>{throw Error('Offline');}});client.user={id:'xp-pending'};game.place(18,18);game.end(false);await client.attach(game);client.game=null;const before=await storage.get(client.owner);await assert.rejects(client.newRun('forge'),/Offline/);
 assert.equal(await storage.get(client.owner),null);assert.deepEqual(await storage.finished(client.owner,game.runId),before);assert.ok(await storage.batch(game.runId,1));
 client.fetcher=async()=>Response.json({run:{id:game.runId,sequence:0,outcome:'playing'}});assert.equal(await client.continuation(),null);storage.close();
});
test('startup opens before previous result verification and a replacement joins the same recovery',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'menu-recovery'}),local=new PlayerClient({store:storage});local.user={id:game.accountId};game.place(18,18);game.end(false);await local.attach(game);
 let release,posted=0;const waiting=new Promise(resolve=>{release=resolve;}),receipt={receiptId:'end-recovery',kind:'end',status:'confirmed',xpAfter:1,amount:1};
 const player=new PlayerClient({store:storage,fetcher:async(url,options)=>{
  if(url.endsWith('/session'))return Response.json({user:local.user,profile:{revision:0,xpTotal:0}});
  if(url.endsWith('/commands')){posted++;await waiting;return Response.json({sequence:JSON.parse(options.body).sequence+1,receipts:[receipt],profile:{revision:1,xpTotal:1}});}
  throw Error('Unexpected request '+url);
 }});
 await player.initialize({waitForRecovery:false});
 const pending=player.recoverFinishedRun({strict:true});
 assert.equal(player.profile.xpTotal,0);assert.equal((await storage.get(player.owner)).meta.result.phase,'lost');
 release();assert.equal((await pending).receiptId,receipt.receiptId);assert.equal(posted,1);assert.equal(player.profile.xpTotal,1);assert.equal(player.lastBattle.runId,game.runId);storage.close();
});

test('XP Client: a confirmed result receipt drives rank state; closing and retrying cannot grant client-side XP',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'xp-account'});game.phase='lost';let requests=0;const receipt={receiptId:'fixed',kind:'end',status:'confirmed',xpBefore:190,xpAfter:202,levelBefore:6,levelAfter:7};
 const client=new PlayerClient({store:storage,fetcher:async url=>{if(url.endsWith('/results')){requests++;return Response.json({receipt,profile:{revision:2,xpTotal:202},receipts:[receipt]});}return Response.json({});}});client.user={id:'xp-account'};client.online=true;client.profile={revision:1,xpTotal:190};await client.attach(game);await client.settleResult('end');assert.equal(client.profile.xpTotal,202);assert.equal(client.resultReceipt('end').receiptId,'fixed');await client.settleResult('end');assert.equal(client.profile.xpTotal,202);assert.ok(requests>=2);storage.close();
});
test('XP Client: offline results retain their command batches and never pretend a promotion is confirmed',async()=>{
 const storage=store(),game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:'xp-offline'});game.place(18,18);const client=new PlayerClient({store:storage,fetcher:async()=>{throw Error('Network unavailable');}});client.user={id:'xp-offline'};client.online=false;client.profile={revision:0,xpTotal:190};await client.attach(game);await assert.rejects(client.settleResult('end'),/Verification pending/);assert.equal(client.profile.xpTotal,190);assert.equal(client.resultReceipt('end'),null);assert.ok(await storage.batch(game.runId,1));assert.ok((await storage.get(client.owner)).snapshot);storage.close();
});
test('a rejected terminal batch stays on disk and a manual retry reuses it without a duplicate payment',async()=>{
 const storage=store(),owner='result-retry',game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:owner});
 let reject=true,unavailable=true,pending=true,submitted=[];
 const receipt={receiptId:'end-retry',kind:'end',status:'confirmed',xpAfter:5,amount:5,revision:1};
 const f=async(url,options)=>{
  if(url.endsWith('/results'))return Response.json({receipts:[]});
  const batch=JSON.parse(options.body);submitted.push(batch);
  if(reject)return Response.json({error:'Invalid player command stream.'},{status:400});
  if(unavailable){unavailable=false;return new Response('<!DOCTYPE html>Unavailable',{status:503});}
  if(pending){pending=false;return Response.json({batchId:batch.batchId,pending:true});}
  return Response.json({sequence:1,profile:{revision:1,xpTotal:5},receipts:[receipt]});
 };
 try{
  const client=new PlayerClient({store:storage,fetcher:f});
  client.user={id:owner};client.profile={revision:0,xpTotal:0};
  game.place(18,18);game.end(false);await client.attach(game);
  await assert.rejects(client.settleResult('end'),/Invalid player command stream/);
  assert.equal(client.battleIssue(game.runId),'Invalid player command stream.');
  assert.equal(client.online,true);
  const original=(await storage.batch(game.runId,1));assert.equal(original.batchId,submitted[0].batchId);
  reject=false;
  assert.equal((await client.recoverFinishedRun({retry:true,strict:true})).amount,5);
  assert.deepEqual(submitted.map(({replayLimit,...batch})=>batch),Array(4).fill(original));
  assert.deepEqual(submitted.map(batch=>batch.replayLimit),[36,36,18,18]);
  assert.equal(client.battleIssue(game.runId),null);
  assert.equal(await storage.batch(game.runId,1),null);
 }finally{storage.close();}
});
test('XP Client: a manually claimed achievement announces its confirmed XP and one promotion event',async()=>{
 const storage=store(),events=[],promotions=[];let profile={revision:0,xpTotal:198,eligible:[{id:'champion:crown:fixture',reward:1,xp:2}],grants:[]};const client=new PlayerClient({store:storage,onAchievement:e=>events.push(e),onPromotion:e=>promotions.push(e),fetcher:async()=>{profile={...profile,revision:1,xpTotal:200,grants:[{id:'champion:crown:fixture',reward:1}]};return Response.json(profile);}});client.user={id:'xp-claim'};client.online=true;client.profile=profile;await client.claimAchievement('champion:crown:fixture');await client.claimAchievement('champion:crown:fixture');assert.equal(events.length,1);assert.equal(events[0].xp,2);assert.equal(promotions.length,1);assert.equal(promotions[0].levelAfter,7);storage.close();
});
test('XP Client: concurrent account gains are excluded from the achievement notification amount',async()=>{
 const storage=store(),events=[],promotions=[],claimReceipt={receiptId:'achievement:champion:crown:fixture',status:'confirmed',amount:2,xpBefore:198,xpAfter:200,levelBefore:6,levelAfter:7};
 const client=new PlayerClient({store:storage,onAchievement:e=>events.push(e),onPromotion:e=>promotions.push(e),fetcher:async()=>Response.json({revision:3,xpTotal:230,eligible:[],grants:[{id:'champion:crown:fixture',reward:1}],claimReceipt})});client.user={id:'xp-race'};client.online=true;client.profile={revision:1,xpTotal:198,eligible:[{id:'champion:crown:fixture',reward:1,xp:2}],grants:[]};await client.claimAchievement('champion:crown:fixture');assert.equal(client.profile.xpTotal,230);assert.equal(events[0].xp,2);assert.equal(promotions[0].xpAfter,200);storage.close();
});

test('FR010 IndexedDB Guest continuation preserves exact draft and does not create account batches',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});await a.initialize();const context=await a.newRun('crown');await a.attach(context.game,context);a.game.place(18,18);await a.save();const state=serializeRun(a.game);const b=new PlayerClient({store:storage,fetcher:guestFetch});await b.initialize();const choice=await b.continuation();assert.ok(choice.local);const game=await b.resume(choice);game.paused=state.graph.nodes.find(n=>n.type==='object'&&n.value?.phase)?.value.paused??false;assert.equal(game.draft.draws[0].family,a.game.draft.draws[0].family);assert.equal(game.rng(),a.game.rng());assert.equal(await storage.batch(a.game.runId,1),null);storage.close();
});
test('FR010 a stale second tab cannot overwrite the latest save',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});await a.initialize();const context=await a.newRun('forge');await a.attach(context.game,context);const b=new PlayerClient({store:storage,fetcher:guestFetch});await b.initialize();await b.resume(await b.continuation());a.game.place(18,18);await assert.rejects(a.save(),/another tab/);const saved=await storage.get('guest');assert.equal(saved.revision,b.storageRevision);storage.close();
});
test('FR010 signing in while a Guest game exists does not put Guest state in the account slot',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});await a.initialize();const context=await a.newRun('grove');await a.attach(context.game,context);a.user={id:'account-id',name:'Commander'};a.game.place(18,18);await a.save();assert.ok(await storage.get('guest'));assert.equal(await storage.get('account-id'),null);storage.close();
});
test('FR010 offline command batches are atomically saved and split into bounded replay budgets',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:async()=>{throw Error('Offline');}});a.user={id:'account-id'};const g=new Game(currentFactionData('crown'),{seed:42,accountId:'account-id',runId:crypto.randomUUID()});await a.attach(g);g.journal.push({action:'advance',ticks:1800});await a.save();for(let sequence=1;sequence<=3;sequence++){const b=await storage.batch(g.runId,sequence);assert.equal(b.sequence,sequence-1);assert.equal(b.commands[0].ticks,600);}assert.equal(g.journal.length,0);await a.flush();assert.equal(a.sync.sequence,0);assert.equal(a.status,'Offline · progress saved locally; rewards pending');assert.ok(await storage.batch(g.runId,1));storage.close();
});
test('FR010 lost response retries one immutable batch and then acknowledges it',async()=>{
 const storage=store();let attempts=0,payloads=[];const a=new PlayerClient({store:storage,fetcher:async(_url,options)=>{payloads.push(JSON.parse(options.body));if(++attempts===1)throw Error('Lost response');return Response.json({sequence:1,profile:{balance:0,skills:{},equipped:[],grants:[]},outcome:'playing'});}});a.user={id:'account-id'};const g=new Game(currentFactionData('crown'),{seed:1,accountId:'account-id',runId:crypto.randomUUID()});await a.attach(g);g.place(18,18);await a.flush();assert.equal(a.sync.sequence,0);a.nextRetry=0;await a.flush();assert.equal(a.sync.sequence,1);assert.equal(payloads[0].batchId,payloads[1].batchId);assert.equal(await storage.batch(g.runId,1),null);assert.equal(a.status,'Progress verified');storage.close();
});
test('FR010 local and cloud branches are exposed as a conflict without silently merging',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});a.user={id:'account-id'};const g=new Game(currentFactionData('crown'),{accountId:'account-id',runId:crypto.randomUUID()});await a.attach(g);a.fetcher=async()=>Response.json({run:{id:crypto.randomUUID(),sequence:0,lastBatch:null,factionId:'crown',snapshot:serializeRun(g)}});const c=await a.continuation();assert.equal(c.conflict,true);assert.equal(c.local.meta.runId,g.runId);storage.close();
});

test('FR010 a serialization failure preserves every pending command for a later save',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});a.user={id:'account-id'};const g=new Game(currentFactionData('crown'),{accountId:'account-id',runId:crypto.randomUUID()});await a.attach(g);g.place(18,18);const commands=structuredClone(g.journal);g.draft.invalidFixture=Infinity;await assert.rejects(a.save(),/Non-finite/);assert.deepEqual(g.journal,commands);assert.equal(a.sync.nextSequence,0);delete g.draft.invalidFixture;await a.save();assert.equal((await storage.batch(g.runId,1)).commands[0].action,'place');storage.close();
});

test('FR010 rapid profile actions queue against the newly returned revision',async()=>{
 const revisions=[],a=new PlayerClient({fetcher:async(_url,options)=>{const b=JSON.parse(options.body);revisions.push(b.revision);await new Promise(r=>setTimeout(r,1));return Response.json({revision:b.revision+1,balance:100,skills:{},equipped:[]});}});a.user={id:'account-id'};a.online=true;a.profile={revision:0};await Promise.all(['field-logistics','quartermaster','morale-boost'].map(skill=>a.changeProfile('purchase',{skill})));assert.deepEqual(revisions,[0,1,2]);assert.equal(a.profile.revision,3);
});

test('FR010 choosing a divergent cloud save atomically discards stale local commands',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});a.user={id:'account-id'};const g=new Game(currentFactionData('crown'),{accountId:'account-id',runId:crypto.randomUUID()}),snapshot=serializeRun(g);await a.attach(g);g.place(18,18);await a.save();assert.ok(await storage.batch(g.runId,1));await a.resume({remote:{id:g.runId,sequence:0,factionId:'crown',snapshot}});assert.equal(a.game.towers.length,0);assert.equal(await storage.batch(g.runId,1),null);a.game.place(17,18);await a.save();assert.deepEqual((await storage.batch(g.runId,1)).commands[0].args,[17,18,0]);storage.close();
});

test('FR010 account removal clears only its local continuation and pending batches',async()=>{
 const storage=store(),a=new PlayerClient({store:storage,fetcher:guestFetch});await a.initialize();const guest=await a.newRun('crown');await a.attach(guest.game,guest);a.user={id:'delete-owner'};const g=new Game(currentFactionData('grove'),{accountId:'delete-owner',runId:crypto.randomUUID()});await a.attach(g);g.place(18,18);await a.save();assert.ok(await storage.batch(g.runId,1));a.fetcher=async()=>Response.json({deleted:true});await a.deleteAccount();assert.equal(await storage.get('delete-owner'),null);assert.equal(await storage.batch(g.runId,1),null);assert.ok(await storage.get('guest'));assert.equal(a.user,null);storage.close();
});

test('Checkpoint outbox survives an outage and retries the same final result without transmitting journal commands',async()=>{
 const storage=store(),calls=[],owner='checkpoint-owner';let online=false;
 const game=new Game(currentFactionData('crown'),{runId:crypto.randomUUID(),accountId:owner});
 const receipt={kind:'end',status:'confirmed',xpAfter:8,revision:7};
 game.confirmationProtocol=1;game.phase='lost';
 const player=new PlayerClient({store:storage,fetcher:async(url,options)=>{
  if(url.endsWith('/results')&&!options.body)return Response.json({receipts:[]});
  calls.push([url,JSON.parse(options.body)]);
  if(!online)throw Error('Network offline');
  return Response.json({batchId:calls.at(-1)[1].batchId,sequence:1,profile:{revision:7,xpTotal:8,grants:[]},receipts:[receipt]});
 }});
 player.user={id:owner};player.profile={revision:0,xpTotal:0,grants:[]};
 await player.attach(game,{fresh:true});await player.save();
 const pending=await storage.batch(game.runId,1);
 assert.ok(pending.snapshot);assert.equal(pending.commands,undefined);
 await player.flush();assert.ok(await storage.batch(game.runId,1));assert.equal(player.profile.xpTotal,0);
 online=true;player.nextRetry=0;await player.flush();
 assert.ok(calls.every(([url])=>url.endsWith('/checkpoint')));
 assert.deepEqual(calls[0][1],calls[1][1]);assert.equal(await storage.batch(game.runId,1),null);
 assert.deepEqual(player.resultReceipt('end'),{...receipt,acknowledged:false});
 assert.equal(player.profile.xpTotal,8);storage.close();
});
test('Checkpoint: legacy recovery does not discard unsent commands until the new server acknowledges the result',async()=>{
 const storage=store(),owner='legacy-checkpoint',sent=[];let online=false;
 const game=new Game(currentFactionData('forge'),{runId:crypto.randomUUID(),accountId:owner});
 game.place(18,18);game.end(false);
 const player=new PlayerClient({store:storage,fetcher:async(url,options)=>{
  assert.ok(url.endsWith('/checkpoint'));sent.push(JSON.parse(options.body));if(!online)throw Error('Offline');
  return Response.json({batchId:sent.at(-1).batchId,sequence:1,profile:{revision:2,xpTotal:8,grants:[]},receipts:[{runId:game.runId,kind:'end',status:'confirmed',xpAfter:8,amount:8,revision:2}]});
 }});
 player.user={id:owner};player.checkpointProtocol=1;await player.attach(game,{fresh:true});player.game=null;
 assert.equal(await player.recoverFinishedRun(),null);assert.ok(await storage.batch(game.runId,1));
 online=true;assert.equal((await player.recoverFinishedRun({strict:true})).status,'confirmed');
 assert.deepEqual(sent[0],sent[1]);assert.equal(await storage.batch(game.runId,1),null);
 assert.equal((await storage.get(owner)).meta.phase,'lost');storage.close();
});
