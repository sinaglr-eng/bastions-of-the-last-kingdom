import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';
import {achievementCatalog, BOSS_TYPES, commanderMasteryAchievements} from '../game/core/achievements.js';
import {canonicalAchievementId} from '../game/core/account-progression.js';
import {currentFactionData} from '../game/core/current-data.js';
import {currentSeason} from '../game/core/seasons.js';
import {nextKillTarget, killTargetFromId} from '../game/core/kill-milestones.js';
import {ownedSetPieces, SET_ACHIEVEMENTS} from '../game/core/set-achievements.js';
import {verifiedRunProgress} from '../backend/verified-run-progress.js';
import {PROGRESSION_RESET_ID} from '../backend/progression-reset.js';

const factions = ['crown', 'forge', 'grove'];
const catalog = new Map(factions.flatMap(f => achievementCatalog(currentFactionData(f)).map(row => [row.id, row])));
const challenges = new Set(['first-expedition', 'boss-hunter', 'allied-forges', 'double-victory', 'alliance-strength', 'two-endless-banners'].map(id => 'seasonal:' + id));
const permanent = id => !/^(?:streak|kills|endless|seasonal):/.test(id);
const roster = () => Object.fromEntries(factions.map(f => [f, new Set()]));
const isValidId = id => catalog.has(id) || challenges.has(id) || killTargetFromId(id) !== null ||
  /^streak:global:[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id.split(':')[2])) && Number(id.split(':')[2]) % 10 === 0;

// Reads only the supplied database. The result is a proposal, without monetary writes.
export function previewAchievementScopes(db, {completePaymentHistory = false} = {}) {
  const reset = db.prepare('SELECT completed_at FROM progression_resets WHERE id=?').get(PROGRESSION_RESET_ID)?.completed_at || 0;
  const proposals = [], exceptions = [];
  for (const profile of db.prepare('SELECT user_id, skills_json FROM fr010_profiles ORDER BY user_id').iterate()) {
    const user = profile.user_id, rows = new Map(), seasons = new Map(), champions = roster(), bosses = new Set();
    const priority = {review: 0, eligible: 1, claimed: 2};
    function record(raw, season, status) {
      const id = canonicalAchievementId(raw);
      if (!isValidId(id)) { exceptions.push({user, id, reason:'Unrecognized historical ID'}); return; }
      const scope = permanent(id) ? 'account' : season, key = scope + '/' + id;
      if (!rows.has(key) || priority[rows.get(key).status] < priority[status]) rows.set(key, {user, scope, id, status});
      const [kind, faction, subject] = id.split(':');
      if (kind === 'champion') champions[faction].add(subject);
      if (kind === 'boss') bosses.add(subject);
    }
    const earned = completePaymentHistory ? 'eligible' : 'review';
    const query = sql => db.prepare(sql).iterate(user, reset);
    const entitlements = [...query('SELECT e.achievement_id,e.verified_at,r.started_at FROM fr010_eligible e LEFT JOIN fr010_runs r ON r.id=e.run_id AND r.user_id=e.user_id WHERE e.user_id=? AND e.verified_at>=?')];
    const paidScopes = new Map();
    for (const row of entitlements) {
      if (row.started_at == null) continue;
      paidScopes.set(currentSeason(row.verified_at) + '/' + canonicalAchievementId(row.achievement_id), currentSeason(row.started_at));
    }
    // Older receipts carry the verification month. A surviving entitlement identifies the actual run.
    function recordPayment(id, receiptSeason) {
      record(id, paidScopes.get(receiptSeason + '/' + canonicalAchievementId(id)) ?? receiptSeason, 'claimed');
    }
    for (const row of query('SELECT achievement_id,created_at FROM fr010_grants WHERE user_id=? AND created_at>=?'))
      recordPayment(row.achievement_id, currentSeason(row.created_at));
    for (const row of query("SELECT entry_id,detail,created_at FROM fr010_ledger WHERE user_id=? AND created_at>=? AND kind='achievement'")) {
      const key = row.entry_id.match(/^achievement:(?:(\d{4}-\d{2}):)?(.+)$/);
      if (key) recordPayment(key[2], key[1] || currentSeason(row.created_at));
    }
    for (const row of query("SELECT source_id,created_at FROM account_xp_ledger WHERE user_id=? AND created_at>=? AND source_id LIKE 'achievement:%'")) {
      const key = row.source_id.match(/^achievement:(?:(\d{4}-\d{2}):)?(.+)$/);
      if (key) recordPayment(key[2], key[1] || currentSeason(row.created_at));
    }
    for (const row of entitlements)
      record(row.achievement_id, currentSeason(row.started_at ?? row.verified_at), earned);
    const skills = JSON.parse(profile.skills_json);
    const unlocked = db.prepare('SELECT permanent_json FROM account_progression WHERE user_id=?').get(user);
    for (const mapping of [skills, JSON.parse(unlocked?.permanent_json || '{}')])
      for (const row of commanderMasteryAchievements(mapping)) record(row.id, null, earned);
    const pieces = new Set(JSON.parse(db.prepare('SELECT owned_json FROM artifact_accounts WHERE user_id=?').get(user)?.owned_json || '[]'));
    const setReceipts = new Set(db.prepare("SELECT DISTINCT s.value FROM artifact_receipts r, json_each(r.receipt_json,'$.newSets') s WHERE r.user_id=?").all(user).map(row=>row.value));
    for (const row of SET_ACHIEVEMENTS) if (ownedSetPieces(row, pieces) === row.target || setReceipts.has(row.setId)) record(row.id, null, earned);
    // Stream verified runs one at a time. Each database run ID contributes once, regardless of retries.
    for (const run of query("SELECT id,faction_id,ruleset,outcome,highest_wave,started_at,progress_json,snapshot_json FROM fr010_runs WHERE user_id=? AND started_at>=? AND outcome NOT IN ('developer','closed','reset')")) {
      const f = run.faction_id;
      if (!factions.includes(f) || run.ruleset !== currentFactionData(f).rulesetRevision) { exceptions.push({user,run:run.id,reason:'Unknown ruleset or faction'}); continue; }
      const p = verifiedRunProgress(run);
      if (p.excluded || p.epoch !== (reset ? PROGRESSION_RESET_ID : 'initial')) continue;
      const season = currentSeason(run.started_at);
      if (!seasons.has(season)) seasons.set(season, {kills:0, champions:roster(), bosses:new Set(), winners:new Set(), banners:new Set()});
      const s = seasons.get(season), summary = JSON.parse(run.progress_json || '{}');
      const snapshot = JSON.parse(run.snapshot_json || '{}'), graph = snapshot.graph;
      const oldProgress = graph?.nodes?.[graph.nodes[graph.root?.r]?.value?.progress?.r]?.value;
      const kills = summary.kills ?? oldProgress?.kills;
      if (Number.isSafeInteger(kills) && kills >= 0) s.kills += kills;
      for (const boss of p.bosses) { s.bosses.add(boss); record('boss:global:' + boss,null,earned); }
      for (const family of p.champions) {
        const id = 'champion:' + f + ':' + family;
        if (catalog.has(id)) { s.champions[f].add(family); record(id,null,earned); }
      }
      if ((summary.mythic ?? oldProgress?.mythic) === true) record('mythic:' + f,null,earned);
      if (p.waves >= 20) record('seasonal:first-expedition',season,earned);
      if (p.waves >= 50) { s.winners.add(f); record('campaign:' + f,null,earned); }
      if (snapshot.mode === 'endless') {
        for (const wave of [60,75,100]) if (p.waves >= wave) record('endless:' + wave,season,earned);
        if (p.waves >= 100) s.banners.add(f);
      }
      for (let wave=10; wave<=p.streakBest; wave+=10) record('streak:global:' + wave,season,earned);
    }
    for (const [season,s] of seasons) {
      if (s.bosses.size >= 3) record('seasonal:boss-hunter',season,earned);
      if (factions.filter(f=>s.champions[f].size>=3).length>=2) record('seasonal:allied-forges',season,earned);
      if (s.winners.size>=2) record('seasonal:double-victory',season,earned);
      if (s.winners.size===3) record('seasonal:alliance-strength',season,earned);
      if (s.banners.size>=2) record('seasonal:two-endless-banners',season,earned);
      let claimed=0;
      for (const row of rows.values()) if (row.scope===season && row.status==='claimed') claimed=Math.max(claimed,killTargetFromId(row.id)||0);
      const next=nextKillTarget(claimed);
      if (s.kills>=next) record('kills:global:'+next,season,earned);
    }
    for (const row of catalog.values()) {
      if (row.kind!=='collection' && row.kind!=='faction-collection') continue;
      const owned=champions[row.factionId];
      if (row.requiredChampions ? row.requiredChampions.every(id=>owned.has(id)) : owned.size>=row.target) record(row.id,null,earned);
    }
    if (BOSS_TYPES.every(id=>bosses.has(id))) record('boss-collection:global',null,earned);
    proposals.push(...rows.values());
  }
  return {proposals:proposals.sort((a,b)=>a.user.localeCompare(b.user)||a.scope.localeCompare(b.scope)||a.id.localeCompare(b.id)),exceptions};
}

// Keep the trial destination in memory. Upserts must never reopen a prior claim.
export function rehearseScopeMigration(source, options) {
  const {proposals,exceptions}=previewAchievementScopes(source,options);
  const scratch=new DatabaseSync(':memory:');
  try {
    scratch.exec(`CREATE TABLE badges(user TEXT NOT NULL, scope TEXT NOT NULL, id TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('claimed','eligible','review')),PRIMARY KEY(user,scope,id)) WITHOUT ROWID`);
    const apply=scratch.prepare(`INSERT INTO badges VALUES(?,?,?,?) ON CONFLICT(user,scope,id)
      DO UPDATE SET status=excluded.status WHERE (badges.status='review' AND excluded.status='eligible')
      OR (badges.status!='claimed' AND excluded.status='claimed')`);
    const passes=[];
    for(let n=0;n<2;n++){
      scratch.exec('BEGIN');
      let changed=0;
      for(const row of proposals) changed+=Number(apply.run(row.user,row.scope,row.id,row.status).changes);
      scratch.exec('COMMIT');
      passes.push(changed);
    }
    return {proposals,exceptions,passes};
  } finally { scratch.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length!==3) throw Error('Usage: node tools/preview-achievement-scopes.mjs <isolated-sqlite-copy>');
  const db=new DatabaseSync(process.argv[2],{readOnly:true});
  try {
    const {proposals,exceptions,passes}=rehearseScopeMigration(db);
    const counts=Object.groupBy(proposals,r=>r.status);
    console.log(JSON.stringify({accounts:new Set(proposals.map(r=>r.user)).size,rows:proposals.length,
      states:Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v.length])),exceptions:exceptions.length,changedPerPass:passes},null,2));
  } finally { db.close(); }
}
