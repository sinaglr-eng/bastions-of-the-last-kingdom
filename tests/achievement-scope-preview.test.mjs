import test from 'node:test';
import assert from 'node:assert/strict';
import {sqliteDatabase} from '../backend/sqlite-adapter.js';
import {migrateFr010} from '../backend/migrate-fr010.js';
import {currentFactionData} from '../game/core/current-data.js';
import {previewAchievementScopes,rehearseScopeMigration} from '../tools/preview-achievement-scopes.mjs';

const december = Date.parse('2026-12-31T23:59:58Z'), january = december + 4000;
const canonicalBoss = 'boss:global:host_10', banners = 'seasonal:two-endless-banners';

function fixture(t) {
  const adapter = sqliteDatabase();
  migrateFr010(adapter);
  const db = adapter.sqlite;
  t.after(() => db.close());
  db.prepare('INSERT INTO user(id,name,email,emailVerified,createdAt,updatedAt) VALUES(?,?,?,?,?,?)')
    .run('qa','Fixture','qa@example.test',1,december,december);
  db.prepare('INSERT INTO fr010_profiles(user_id,balance) VALUES(?,?)').run('qa',18);
  db.prepare('INSERT INTO account_progression(user_id,xp_total) VALUES(?,?)').run('qa',42);
  const run = (id,faction,started,completed,{bosses=[],champions=[],mode='endless',mythic=false}={}) => {
    const data=currentFactionData(faction);
    db.prepare(`INSERT INTO fr010_runs(id,user_id,faction_id,ruleset,seed,outcome,snapshot_json,loadout_json,highest_wave,started_at,updated_at,finished_at,progress_json)
      VALUES(?,?,?,?,?,'lost',?,'{}',?,?,?,?,?)`).run(id,'qa',faction,data.rulesetRevision,11,JSON.stringify({mode}),completed,started,january,january,
      JSON.stringify({progressionEpoch:'initial',bosses,champions,mythic,startedRound:completed+1,kills:30}));
  };
  const rows = () => previewAchievementScopes(db,{completePaymentHistory:true}).proposals;
  return {db,run,rows};
}

test('scope preview assigns late confirmations to server start and requires two distinct Endless wave-100 clears',t=>{
  const {db,run,rows}=fixture(t);
  const has=(id,scope)=>rows().some(r=>r.id===id&&r.scope===scope);
  run('a','crown',december,100);
  run('b','crown',december,101);
  run('c','forge',december,99);
  run('d','grove',january,100);
  assert.ok(has('endless:100','2026-12'));
  assert.equal(has(banners,'2026-12'),false);
  assert.equal(has(banners,'2027-01'),false);
  db.prepare("UPDATE fr010_runs SET highest_wave=100 WHERE id='c'").run();
  const first=rows();
  assert.equal(first.filter(r=>r.id===banners&&r.scope==='2026-12').length,1);
  assert.equal(has(banners,'2027-01'),false);
  assert.deepEqual(rows(),first);
  assert.equal(has('seasonal:clean-skies','2026-12'),false);
  assert.equal(has('seasonal:first-expedition','2026-12'),true);
  assert.equal(has('seasonal:double-victory','2026-12'),true);
  assert.equal(has('seasonal:alliance-strength','2026-12'),false);
});

test('scope preview reuses prior paid aliases, preserves unpaid eligibility and keeps uncertain historical payments under review',t=>{
  const {db,run,rows}=fixture(t);
  run('a','crown',december,50,{bosses:['host_10'],mythic:true});
  run('b','crown',january,50,{bosses:['host_10'],mythic:true});
  db.prepare('INSERT INTO fr010_ledger VALUES(?,?,?,?,?,?)').run('qa','achievement:2026-12:boss:crown:host_10',2,'achievement','boss:crown:host_10',december);
  db.prepare('INSERT INTO fr010_eligible VALUES(?,?,?,?,?,?)').run('qa',canonicalBoss,null,2,december,'a');
  const paid=rows().filter(r=>r.id===canonicalBoss);
  assert.deepEqual(paid,[{user:'qa',scope:'account',id:canonicalBoss,status:'claimed'}]);
  assert.ok(rows().some(r=>r.id==='mythic:crown'&&r.scope==='account'&&r.status==='eligible'));
  assert.ok(previewAchievementScopes(db).proposals.some(r=>r.id==='mythic:crown'&&r.status==='review'));
  assert.equal(db.prepare('SELECT balance FROM fr010_profiles').get().balance,18);
  assert.equal(db.prepare('SELECT xp_total FROM account_progression').get().xp_total,42);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM artifact_chests').get().n,0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fr010_runs').get().n,2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fr010_ledger').get().n,1);
  const trial=rehearseScopeMigration(db,{completePaymentHistory:true});
  assert.deepEqual(trial.passes,[trial.proposals.length,0]);
});

test('a late seasonal receipt follows its original run without paying it twice or consuming the next season',t=>{
  const {db,run,rows}=fixture(t);
  run('previous','crown',december,100);
  run('next','forge',january,100);
  const id='endless:100';
  db.prepare('INSERT INTO fr010_eligible VALUES(?,?,?,?,?,?)').run('qa',id,null,8,january,'previous');
  db.prepare('INSERT INTO fr010_ledger VALUES(?,?,?,?,?,?)').run('qa','achievement:2027-01:'+id,8,'achievement',id,january);
  assert.deepEqual(rows().filter(r=>r.id===id).map(r=>[r.scope,r.status]),[
    ['2026-12','claimed'],['2027-01','eligible']
  ]);
});

test('seasonal challenges count verified distinct crafts, bosses and campaign factions again each season',t=>{
  const {run,rows}=fixture(t);
  const crafts=f=>Object.entries(currentFactionData(f).towers).filter(([,u])=>u.advanced).slice(0,3).map(([id])=>id);
  run('1','crown',december,50,{champions:crafts('crown'),bosses:['host_10','host_20']});
  run('2','forge',december,50,{champions:crafts('forge'),bosses:['host_20','host_30']});
  run('3','grove',december,50);
  run('4','crown',january,19,{champions:crafts('crown'),bosses:['host_10']});
  const has=(id,scope)=>rows().some(r=>r.id==='seasonal:'+id&&r.scope===scope);
  for(const name of ['boss-hunter','allied-forges','alliance-strength','double-victory','first-expedition'])
    assert.ok(has(name,'2026-12'));
  assert.equal(has('allied-forges','2027-01'),false);
  assert.equal(has('first-expedition','2027-01'),false);
  run('5','forge',january,20,{champions:crafts('forge')});
  assert.ok(has('allied-forges','2027-01'));
  assert.ok(has('first-expedition','2027-01'));
  assert.equal(has('boss-hunter','2027-01'),false);
});
