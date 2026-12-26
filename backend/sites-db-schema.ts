import {sql} from 'drizzle-orm';
export const progressionResets=sqliteTable('progression_resets',{id:text('id').primaryKey().notNull(),completedAt:integer('completed_at').notNull().default(0),scopeJson:text('scope_json').notNull()});
import {sqliteTable,text,integer,index,primaryKey,uniqueIndex,check} from 'drizzle-orm/sqlite-core';
export const rankChests=sqliteTable('rank_chests',{
 id:text('id').primaryKey().notNull(),
 userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),
 rankLevel:integer('rank_level').notNull(),
 ordinal:integer('ordinal').notNull(),
 tier:integer('tier').notNull(),
 seed:integer('seed').notNull(),
 earnedAt:integer('earned_at').notNull(),
 openedAt:integer('opened_at'),
},t=>[
 uniqueIndex('rank_chests_reward').on(t.userId,t.rankLevel,t.ordinal),
 index('rank_chests_owner').on(t.userId,t.openedAt,t.tier,t.earnedAt,t.id),
 check('rank_chests_level',sql`${t.rankLevel} BETWEEN 2 AND 15`),
 check('rank_chests_ordinal',sql`${t.ordinal} BETWEEN 1 AND 3`),
 check('rank_chests_tier',sql`${t.tier} BETWEEN 1 AND 5`),
]);
export const runs=sqliteTable('runs',{
  id:text('id').primaryKey().notNull(),tokenHash:text('token_hash').notNull(),version:text('version').notNull(),mode:integer('mode').notNull(),seed:text('seed').notNull(),startedAt:integer('started_at').notNull(),updatedAt:integer('updated_at').notNull(),finishedAt:integer('finished_at'),sequence:integer('sequence').notNull().default(0),outcome:text('outcome').notNull().default('playing'),score:integer('score').notNull().default(0),wavesSurvived:integer('waves_survived').notNull().default(0),durationMs:integer('duration_ms').notNull().default(0),health:integer('health').notNull().default(30),kingdomLevel:integer('kingdom_level').notNull().default(1),gold:integer('gold').notNull().default(0),name:text('name'),summaryJson:text('summary_json').notNull().default('{"draws":[],"decisions":[]}')
},t=>[index('idx_runs_leaderboard').on(t.mode,t.version,sql`${t.score} DESC`,t.finishedAt,t.id).where(sql`${t.name} IS NOT NULL`)]);
export const runWaves=sqliteTable('run_waves',{runId:text('run_id').notNull().references(()=>runs.id),wave:integer('wave').notNull(),snapshotJson:text('snapshot_json').notNull(),sequence:integer('sequence').notNull()},t=>[primaryKey({columns:[t.runId,t.wave]})]);
export const requestLimits=sqliteTable('request_limits',{key:text('key').primaryKey().notNull(),period:integer('period').notNull(),hits:integer('hits').notNull()});

const authDate=(name:string)=>integer(name,{mode:'timestamp_ms'});
export const user=sqliteTable('user',{id:text('id').primaryKey().notNull(),name:text('name').notNull(),email:text('email').unique().notNull(),emailVerified:integer('emailVerified',{mode:'boolean'}).notNull(),image:text('image'),createdAt:authDate('createdAt').notNull(),updatedAt:authDate('updatedAt').notNull()});
export const session=sqliteTable('session',{id:text('id').primaryKey().notNull(),expiresAt:authDate('expiresAt').notNull(),token:text('token').unique().notNull(),createdAt:authDate('createdAt').notNull(),updatedAt:authDate('updatedAt').notNull(),ipAddress:text('ipAddress'),userAgent:text('userAgent'),userId:text('userId').notNull().references(()=>user.id,{onDelete:'cascade'})},t=>[index('session_userId_idx').on(t.userId)]);
export const account=sqliteTable('account',{id:text('id').primaryKey().notNull(),accountId:text('accountId').notNull(),providerId:text('providerId').notNull(),userId:text('userId').notNull().references(()=>user.id,{onDelete:'cascade'}),accessToken:text('accessToken'),refreshToken:text('refreshToken'),idToken:text('idToken'),accessTokenExpiresAt:authDate('accessTokenExpiresAt'),refreshTokenExpiresAt:authDate('refreshTokenExpiresAt'),scope:text('scope'),password:text('password'),createdAt:authDate('createdAt').notNull(),updatedAt:authDate('updatedAt').notNull()},t=>[index('account_userId_idx').on(t.userId)]);
export const verification=sqliteTable('verification',{id:text('id').primaryKey().notNull(),identifier:text('identifier').notNull(),value:text('value').notNull(),expiresAt:authDate('expiresAt').notNull(),createdAt:authDate('createdAt').notNull(),updatedAt:authDate('updatedAt').notNull()},t=>[index('verification_identifier_idx').on(t.identifier)]);
export const fr010Profiles=sqliteTable('fr010_profiles',{userId:text('user_id').primaryKey().notNull().references(()=>user.id),revision:integer('revision').notNull().default(0),balance:integer('balance').notNull().default(0),skillsJson:text('skills_json').notNull().default('{}'),equippedJson:text('equipped_json').notNull().default('[]')},t=>[check('fr010_nonnegative_balance',sql`${t.balance} >= 0`)]);
export const fr010Grants=sqliteTable('fr010_grants',{userId:text('user_id').notNull().references(()=>user.id),achievementId:text('achievement_id').notNull(),factionId:text('faction_id'),reward:integer('reward').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.userId,t.achievementId]}),check('fr010_positive_reward',sql`${t.reward}>0`)]);
export const fr010Ledger=sqliteTable('fr010_ledger',{userId:text('user_id').notNull().references(()=>user.id),entryId:text('entry_id').notNull(),amount:integer('amount').notNull(),kind:text('kind').notNull(),detail:text('detail').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.userId,t.entryId]})]);
export const fr010Eligible=sqliteTable('fr010_eligible',{userId:text('user_id').notNull().references(()=>user.id),achievementId:text('achievement_id').notNull(),factionId:text('faction_id'),reward:integer('reward').notNull(),verifiedAt:integer('verified_at').notNull(),runId:text('run_id')},t=>[primaryKey({columns:[t.userId,t.achievementId]}),check('fr010_eligible_positive_reward',sql`${t.reward}>0`)]);
export const fr010Runs=sqliteTable('fr010_runs',{id:text('id').primaryKey().notNull(),userId:text('user_id').notNull().references(()=>user.id),factionId:text('faction_id').notNull(),ruleset:text('ruleset').notNull(),seed:integer('seed').notNull(),sequence:integer('sequence').notNull().default(0),lastBatch:text('last_batch'),outcome:text('outcome').notNull().default('playing'),snapshotJson:text('snapshot_json').notNull(),loadoutJson:text('loadout_json').notNull(),artifactLoadoutJson:text('artifact_loadout_json').notNull().default('{}'),scoreText:text('score_text').notNull().default('0'),scoreDigits:integer('score_digits').notNull().default(1),highestWave:integer('highest_wave').notNull().default(0),progressJson:text('progress_json').notNull().default('{}'),startedAt:integer('started_at').notNull(),updatedAt:integer('updated_at').notNull(),finishedAt:integer('finished_at')},t=>[index('fr010_standings').on(t.ruleset,t.factionId,t.outcome,sql`${t.scoreDigits} DESC`,sql`${t.scoreText} DESC`,sql`${t.highestWave} DESC`,t.finishedAt,t.id),index('fr010_season_finish').on(sql`COALESCE(finished_at,updated_at)`).where(sql`${t.outcome} IN ('lost','won')`),uniqueIndex('fr010_one_active_run').on(t.userId).where(sql`${t.outcome}='playing'`)]);
export const fr010Active=sqliteTable('fr010_active',{userId:text('user_id').primaryKey().notNull().references(()=>user.id),runId:text('run_id').notNull().references(()=>fr010Runs.id)});
export const fr010Batches=sqliteTable('fr010_batches',{runId:text('run_id').notNull().references(()=>fr010Runs.id),sequence:integer('sequence').notNull(),batchId:text('batch_id').notNull(),digest:text('digest').notNull(),commandsJson:text('commands_json').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.runId,t.sequence]}),uniqueIndex('fr010_batch_identity').on(t.runId,t.batchId)]);
export const fr010ReplayWork=sqliteTable('fr010_replay_work',{
  runId:text('run_id').primaryKey().notNull().references(()=>fr010Runs.id,{onDelete:'cascade'}),
  sequence:integer('sequence').notNull(),batchId:text('batch_id').notNull(),digest:text('digest').notNull(),
  cursor:integer('cursor').notNull(),stateJson:text('state_json').notNull(),
});
export const accountProgression=sqliteTable('account_progression',{userId:text('user_id').primaryKey().notNull().references(()=>user.id),xpTotal:integer('xp_total').notNull().default(0),creditedWaves:integer('credited_waves').notNull().default(0),permanentJson:text('permanent_json').notNull().default('{}'),migrated:integer('migrated').notNull().default(0),diagnosticsJson:text('diagnostics_json').notNull().default('[]')},t=>[check('account_xp_nonnegative',sql`${t.xpTotal}>=0`),check('account_waves_nonnegative',sql`${t.creditedWaves}>=0`)]);
export const accountRunProgression=sqliteTable('account_run_progression',{userId:text('user_id').notNull().references(()=>user.id),runId:text('run_id').notNull().references(()=>fr010Runs.id),paidWaves:integer('paid_waves').notNull().default(0),paidBossesJson:text('paid_bosses_json').notNull().default('[]')},t=>[primaryKey({columns:[t.userId,t.runId]})]);
export const accountXpLedger=sqliteTable('account_xp_ledger',{userId:text('user_id').notNull().references(()=>user.id),sourceId:text('source_id').notNull(),amount:integer('amount').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.userId,t.sourceId]})]);
export const accountXpReceipts=sqliteTable('account_xp_receipts',{userId:text('user_id').notNull().references(()=>user.id),receiptId:text('receipt_id').notNull(),runId:text('run_id').notNull().references(()=>fr010Runs.id),receiptJson:text('receipt_json').notNull(),acknowledged:integer('acknowledged').notNull().default(0)},t=>[primaryKey({columns:[t.userId,t.receiptId]})]);

export const artifactAccounts=sqliteTable('artifact_accounts',{userId:text('user_id').primaryKey().notNull().references(()=>user.id,{onDelete:'cascade'}),revision:integer('revision').notNull().default(0),dust:integer('dust').notNull().default(0),gemsJson:text('gems_json').notNull().default('{}'),ownedJson:text('owned_json').notNull().default('[]'),equipmentJson:text('equipment_json').notNull().default('{}'),presetsJson:text('presets_json').notNull().default('[]'),pityJson:text('pity_json').notNull().default('{}'),highestTier:integer('highest_tier').notNull().default(0)},t=>[check('artifact_dust_nonnegative',sql`${t.dust}>=0`)]);
export const artifactChests=sqliteTable('artifact_chests',{id:text('id').primaryKey().notNull(),userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),runId:text('run_id').notNull().references(()=>fr010Runs.id,{onDelete:'cascade'}),bossSpawnId:integer('boss_spawn_id').notNull(),bossId:text('boss_id').notNull(),wave:integer('wave').notNull(),tier:integer('tier').notNull(),seed:integer('seed').notNull(),status:text('status').notNull(),earnedAt:integer('earned_at').notNull(),openedAt:integer('opened_at')},t=>[uniqueIndex('artifact_chest_spawn').on(t.runId,t.bossSpawnId),index('artifact_chests_owner').on(t.userId,t.status,t.tier,t.earnedAt,t.id),check('artifact_chest_tier',sql`${t.tier} BETWEEN 1 AND 5`),check('artifact_chest_status',sql`${t.status} IN ('locked','ready','opened')`)]);
export const artifactReceipts=sqliteTable('artifact_receipts',{userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),requestId:text('request_id').notNull(),signature:text('signature').notNull(),receiptJson:text('receipt_json').notNull(),createdAt:integer('created_at').notNull()},t=>[primaryKey({columns:[t.userId,t.requestId]})]);

export const seasonSettlements=sqliteTable('season_settlements',{
 season:text('season').primaryKey().notNull(),
 token:text('token').notNull(),
 settledAt:integer('settled_at').notNull(),
});
export const seasonRewards=sqliteTable('season_rewards',{
 season:text('season').notNull().references(()=>seasonSettlements.season),
 userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),
 rank:integer('rank').notNull(),
 runId:text('run_id').notNull(),
 legendary:integer('legendary').notNull(),
 epic:integer('epic').notNull(),
 aquamarine:integer('aquamarine').notNull(),
 emerald:integer('emerald').notNull(),
 dust:integer('dust').notNull(),
},t=>[
 primaryKey({columns:[t.season,t.userId]}),
 uniqueIndex('season_rewards_rank').on(t.season,t.rank),
 check('season_rewards_top_ten',sql`${t.rank} BETWEEN 1 AND 10`),
]);
export const seasonChests=sqliteTable('season_chests',{
 id:text('id').primaryKey().notNull(),
 season:text('season').notNull().references(()=>seasonSettlements.season),
 userId:text('user_id').notNull().references(()=>user.id,{onDelete:'cascade'}),
 tier:integer('tier').notNull(),
 seed:integer('seed').notNull(),
 earnedAt:integer('earned_at').notNull(),
 openedAt:integer('opened_at'),
},t=>[
 index('season_chests_owner').on(t.userId,t.openedAt,t.tier,t.earnedAt,t.id),
 check('season_chests_tier',sql`${t.tier} IN (4,5)`),
]);

export const bugReports=sqliteTable('bug_reports',{
 id:text('id').primaryKey().notNull(),
 version:text('version').notNull(),
 message:text('message').notNull(),
 createdAt:integer('created_at').notNull(),
});
