import {chronicleArt} from './chronicle-art.js';
import {seasonOptions} from '../game/core/season-standings.js';
import {currentSeason,seasonPrizeLabel,seasonReward} from '../game/core/seasons.js';
import {commanderSkillArt,commanderUtilityArt} from './commander-art.js';
import {homelandArt,enamelSign} from './homeland-art.js';
import {siteUrl} from '../game/site-url.js';
import {currentFactionData} from '../game/core/current-data.js';
import {FACTIONS} from '../game/core/factions.js';
import {achievementCatalog,streakAchievement,BOSS_TYPES,canonicalAchievementId,isSharedAchievement} from '../game/core/achievements.js';
import {canonicalAchievementRows,sameAchievementSeason} from '../game/achievement-client-state.js';
import {killMilestone,killTargetFromId} from '../game/core/kill-milestones.js';
import {GENERAL_SKILLS} from '../game/core/general.js';
import {ownedSetPieces} from '../game/core/set-achievements.js';
import {featuredProgress} from './achievement-progress.js';

function achievementFrequency(goal){
 const permanent=goal.id.startsWith('set:global:');
 return '<span class="achievement-frequency"><span aria-hidden="true">'+(permanent?'◆':'↻')+'</span> '+(permanent?'One-time · per account':'Every season')+'</span>';
}
import {rankLabel} from '../game/core/recipes.js';
import {achievementPicture,medalAmount,escapeProgression as esc} from './progression-art.js';
import {achievementXP,eligibleChampion} from '../game/core/account-progression.js';
import {rankOverviewMarkup,xpAmount} from './account-progression.js';

export const warArt=name=>GENERAL_SKILLS[name]?commanderSkillArt(name):siteUrl(`assets/ui/war-table/${name}.webp`);
export const factionMark=id=>`<span class="faction-mark faction-${id}" aria-hidden="true">${['crown','forge','grove'].includes(id)?`<img src="${siteUrl(`assets/ui/ornate/faction-${({crown:'human',forge:'dwarves',grove:'elves'})[id]}.webp`)}" alt="">`:`<img src="${siteUrl('assets/ui/commander-feedback/champions.webp')}" alt="">`}</span>`;
export const exactNumber=n=>{try{return BigInt(n||0).toLocaleString('en-US');}catch{return '0';}};
export function achievementData(player,faction='crown'){
 const factionIds=faction==='all'?FACTIONS.map(row=>row.id):[FACTIONS.some(row=>row.id===faction)?faction:'crown'],dataByFaction=Object.fromEntries(factionIds.map(id=>[id,currentFactionData(id)])),data=dataByFaction[factionIds[0]],profile=player.profile||{};
 const dataFor=row=>dataByFaction[row.factionId]||data,owned=new Map(canonicalAchievementRows(profile.grants).map(g=>[g.id,g])),eligible=new Map(canonicalAchievementRows(profile.eligible).map(g=>[g.id,g]));
 const game=player.game,run=game?.accountId&&!game.developerMode&&sameAchievementSeason(game,profile)&&(!player.user||game.accountId===player.user.id)&&
   (!profile.progressionEpoch||(game.progressionEpoch||'initial')===profile.progressionEpoch)?game.progress:null;
 // Shared milestones appear once. Each faction discovery remains attached to its own roster.
 const pending=new Set(canonicalAchievementRows(run?.grants()||[]).filter(g=>isSharedAchievement(g.id)||g.id.startsWith('endless:')||factionIds.includes(g.factionId)||factionIds.some(id=>g.id.split(':')[1]===id)).map(g=>g.id)),verified=new Set([...owned.keys(),...eligible.keys()]);
 const best=Math.max(0,...Object.values(profile.progress||{}).map(p=>p?.streakBest||0),run?.streakBest||0),catalog=canonicalAchievementRows(factionIds.flatMap(id=>achievementCatalog(dataByFaction[id],{streakBest:best,seasonalKills:profile.seasonalKills})));
 for(const id of verified){if(id.startsWith('streak:global:')&&!catalog.some(a=>a.id===id))catalog.push(streakAchievement('global',Number(id.split(':').at(-1))/10));}
 const ids=new Set([...verified,...pending]);
 const artifacts=new Set(profile.artifacts?.owned||[]);
 const championState=(f,id)=>{
  const key='champion:'+f+':'+id;
  if(verified.has(key)||profile.discoveries?.[f]?.includes(id))return 'discovered';
  return pending.has(key)?'pending':'missing';
 };
 const highestWave=f=>Math.max(profile.progress?.[f]?.highestWave||0,game?.factionId===f?run?.highestWave||0:0);
 const progress=a=>{
  if(a.kind==='kills')return Math.min(a.target,profile.seasonalKills?.total||0);
  const id=canonicalAchievementId(a.id);if(verified.has(id)||pending.has(id))return a.target;
  const roster=dataFor(a),owner=a.factionId;
  if(a.kind==='set')return ownedSetPieces(a,artifacts);
  if(a.requiredChampions)return Math.min(a.target,a.requiredChampions.filter(family=>championState(owner,family)!=='missing').length);
  if(a.kind==='skill-mastery')return Math.min(a.target,(profile.seasonalSkillRanks??profile.skills)?.[a.skillId]||0);
  if(a.kind==='collection')return Math.min(a.target,Object.entries(roster.towers).filter(([family,unit])=>eligibleChampion(unit)&&championState(owner,family)!=='missing').length);
  if(id==='boss-collection:global')return Math.min(a.target,BOSS_TYPES.filter(type=>ids.has(`boss:global:${type}`)).length);
  if(a.kind==='streak')return Math.min(a.target,best);
  if(a.kind==='endless')return Math.min(a.target,Math.max(0,...Object.values(profile.progress||{}).map(p=>p?.highestWave||0),run?.highestWave||0));
  return 0;
 };
 const state=a=>{const id=canonicalAchievementId(a.id);return owned.has(id)?'claimed':eligible.has(id)?'ready':pending.has(id)||progress(a)>=a.target?'pending':'progress';};
 return {data,dataFor,catalog,owned,eligible,pending,progress,state,artifacts,highestWave,championState,verifiedOrPending:ids};
}
export function achievementById(id){
 id=canonicalAchievementId(id);const faction=id.split(':')[1],data=currentFactionData(['crown','forge','grove'].includes(faction)?faction:'crown');
 let row=achievementCatalog(data).find(a=>a.id===id);
 if(!row&&id.startsWith('kills:'))row=killMilestone(killTargetFromId(id));
 if(!row&&id.startsWith('streak:global:'))row=streakAchievement('global',Number(id.split(':').at(-1))/10);
 return {data,row};
}
export function factionTabs(current,{all=false,attribute='filter-faction'}={}){
 return `<div class="war-faction-tabs" role="group" aria-label="Faction">${[...(all?[{id:'all',name:'All factions'}]:[]),...FACTIONS].map(f=>`<button type="button" data-${attribute}="${f.id}" aria-pressed="${current===f.id}">${attribute==='new-faction'?enamelSign(f.id,esc(f.name),current===f.id):factionMark(f.id)+esc(f.name)}</button>`).join('')}</div>`;
}
export function goalMarkup(player,faction='crown'){
 if(!player.user)return `<section class="war-goal"><img src="${warArt('collection')}" alt=""><div><h2>Your legacy starts here</h2><p>Sign in to collect achievements and strengthen your commander.</p><button data-nav="sign-in">Sign In</button></div></section>`;
 const ready=player.readyAchievements||[],total=ready.reduce((s,g)=>s+g.reward,0);
 if(ready.length)return `<section class="war-goal is-ready"><img src="${warArt('collection')}" alt=""><div><h2>Rewards ready <span class="war-count">${ready.length}</span></h2><p>Claim each achievement to add its medals to your treasury.</p><button data-ready-rewards>View rewards</button></div>${medalAmount(total)}</section>`;
 const a=achievementData(player,faction),goals=a.catalog.filter(g=>!['claimed','ready','pending'].includes(a.state(g))&&!g.secret);
 goals.sort((x,y)=>a.progress(y)/y.target-a.progress(x)/x.target);
 const g=goals[0];if(!g)return `<section class="war-goal"><div><h2>A legacy worth forging</h2><p>Your collection is complete. Push further into Endless.</p></div></section>`;
 const value=a.progress(g);return `<section class="war-goal"><div><h2>Your next medal</h2><p>${esc(g.name)}</p><div class="war-progress" role="progressbar" aria-label="${esc(g.name)}" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${g.target}"><i style="width:${value/g.target*100}%"></i><span>${value} / ${g.target}</span></div></div>${medalAmount(g.reward)}</section>`;
}
const factionFeat=row=>row.kind==='campaign'||row.kind==='faction-collection'||row.id===`collection:${row.factionId}:all`;
const achievementOrder=row=>row.kind==='kills'?-1:row.kind==='campaign'?0:row.id===`collection:${row.factionId}:all`?1:row.kind==='faction-collection'?2:row.kind==='set'?3:4;
function claimLedger(queue,catalog){
 const byId=new Map(catalog.map(row=>[row.id,row]));
 const groups=new Map();
 let medals=0,xp=0;
 for(const grant of queue){
  const row=byId.get(grant.id)||achievementById(grant.id).row;
  const faction=FACTIONS.find(f=>f.id===row?.factionId);
  const scope=faction?.name||'Shared achievements';
  const data=currentFactionData(faction?.id||'crown');
  const name=(row?.secret&&data.towers[grant.id.split(':').at(-1)]?.name)||row?.name||grant.name||'Achievement';
  const reward=grant.reward??row?.reward??0;
  const experience=grant.xp??row?.xp??achievementXP(data,grant.id);
  if(!groups.has(scope))groups.set(scope,[]);
  groups.get(scope).push({name,reward,experience});
  medals+=reward;
  xp+=experience;
 }
 const list=[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([scope,items])=>`
  <details class="claim-group"${queue.length<=8?' open':''}>
   <summary>${esc(scope)} <span>${items.length}</span></summary>
   <ul>${items.sort((a,b)=>a.name.localeCompare(b.name)).map(item=>`<li><strong>${esc(item.name)}</strong><small>${numRewards(item.reward,item.experience)}</small></li>`).join('')}</ul>
  </details>`).join('');
 return {list,total:numRewards(medals,xp)};
}
function numRewards(medals,xp){
 return `${exactNumber(medals)} ${medals===1?'medal':'medals'} · ${exactNumber(xp)} XP`;
}
export function achievementsView(player,{faction='all',kind='all',status='all',offset=0,focusId=null,selectedId=null,pageSize=8}={}){
 const a=achievementData(player,faction),milestones=new Set(['collection','mastery','campaign','faction-collection','streak','endless','kills','set']);
 const rows=a.catalog.filter(g=>(kind==='all'||kind==='faction'&&factionFeat(g)||kind==='milestone'&&milestones.has(g.kind)||g.kind===kind)&&(status==='all'||status===a.state(g)||status==='progress'&&['progress','pending'].includes(a.state(g))));
 const priority=row=>a.owned.has(row.id)?0:a.eligible.has(row.id)?2:a.pending.has(row.id)?1:0;
 rows.sort((x,y)=>priority(y)-priority(x)||achievementOrder(x)-achievementOrder(y));
 offset=Math.floor(Math.min(offset,Math.max(0,rows.length-1))/pageSize)*pageSize;
 if(focusId){const i=rows.findIndex(g=>g.id===focusId);if(i>=0)offset=Math.floor(i/pageSize)*pageSize;}
 const ready=(player.readyAchievements||[]).length;
 const visible=rows.slice(offset,offset+pageSize);
 const featured=visible.find(g=>g.id===selectedId)||visible.find(g=>a.state(g)==='ready')||visible[0];
 const featureArt=featured?achievementPicture(featured,a.dataFor(featured),!featured.secret||a.eligible.has(featured.id)||a.owned.has(featured.id),{format:'banner',lazy:false,width:2172,height:543}):'';
 const featuredName=featured?.secret&&(a.eligible.has(featured.id)||a.owned.has(featured.id))?a.dataFor(featured).towers[featured.id.split(':').at(-1)]?.name||featured.name:featured?.name;
 const queue=player.readyAchievements||[];
 const claims=claimLedger(queue,a.catalog);
 return `<section class="war-collection-heading rc-feature" aria-label="Selected achievement"><div class="rc-deed-image">${featureArt}</div><div class="rc-deed-copy"><h2 tabindex="-1">${esc(featuredName||'Achievements')}</h2>${featured?`${achievementFrequency(featured)}<p>${esc(featured.description||'')}</p>${featuredProgress(featured,a,player.profile||{})}`:''}</div></section>
 <section class="rc-claim-ledger" aria-label="Claimable achievements"><div><h3>Ready to claim · ${ready}</h3>${ready?`<small class="homeland-claim-value">${claims.total}</small>`:''}</div><button type="button" class="war-claim-all" data-claim-season="${esc(player.profile?.achievementSeason||'')}" data-claim-all ${ready&&player.online?'':'disabled'} aria-label="Claim all ${ready} available achievements">Claim all</button>${ready?`<div class="claim-groups">${claims.list}</div>`:''}</section><div class="war-album"><div class="war-album-content"><div class="war-filter-row">${factionTabs(faction,{all:true})}<label class="war-status-filter war-select-control"><span class="sr-only">Achievement status</span><span class="rc-select-field"><select name="achievement-state">${[['all','All achievements'],['ready','Ready to claim'],['progress','In progress'],['claimed','Claimed']].map(([id,label])=>`<option value="${id}" ${status===id?'selected':''}>${label}</option>`).join('')}</select></span></label></div><div class="war-achievement-grid">${visible.map(g=>{
  const roster=a.dataFor(g),state=a.state(g),reveal=!g.secret||a.eligible.has(g.id)||a.owned.has(g.id),name=g.secret&&reveal?roster.towers[g.id.split(':').at(-1)]?.name||g.name:g.name,value=a.progress(g),grant=a.owned.get(g.id),factionName=FACTIONS.find(row=>row.id===g.factionId)?.name;
  const members=g.kind==='faction-collection'?(g.requiredChampions||[]):[];
  const memberState=family=>{const id=`champion:${g.factionId}:${family}`;return a.owned.has(g.id)||a.eligible.has(g.id)||a.owned.has(id)||a.eligible.has(id)?'discovered':a.pending.has(id)?'pending':'missing';};
  const art=achievementPicture(g,roster,reveal,{format:'thumb',label:name,width:160,height:160});
  return `<article class="war-achievement is-${state} ${factionFeat(g)?'is-faction-feat':''} ${focusId===g.id?'is-target':''}" data-achievement="${esc(g.id)}"${g.factionId?` data-achievement-faction="${g.factionId}"`:''}><button type="button" class="war-achievement-art" data-inspect-achievement="${esc(g.id)}" aria-pressed="${g.id===featured?.id}" aria-label="Inspect ${esc(name)}">${art}</button><div class="war-achievement-copy"><div class="achievement-description" tabindex="0" aria-label="Achievement conditions"><h2>${esc(name)}</h2>${achievementFrequency(g)}${factionName?`<span class="war-achievement-scope is-faction">${factionMark(g.factionId)}${esc(factionName)} · Faction achievement</span>`:isSharedAchievement(g.id)?'<span class="war-achievement-scope">Shared across factions</span>':''}<p title="${esc(g.description||g.name)}">${esc(g.description||g.name)}</p>${members.length?`<ul class="war-achievement-requirements" aria-label="Required ${esc(factionName)} champions">${members.map(family=>{const current=memberState(family);return `<li data-required-champion="${family}" data-discovery="${current}"><span aria-hidden="true">${current==='discovered'?'✓':current==='pending'?'◷':'○'}</span><span>${esc(roster.towers[family]?.name||'Champion')}<small>${current==='discovered'?'Discovered':current==='pending'?'Verification pending':'Not discovered'}</small></span></li>`;}).join('')}</ul>`:''}</div><div class="war-achievement-bottom"><span class="war-achievement-state">${state==='claimed'?'✓ Claimed':state==='ready'?'Ready to claim':state==='pending'?'Verification pending':'In progress'}</span>${medalAmount(grant?grant.reward:g.reward,'')}${g.xp?xpAmount(g.xp):''}</div>${state==='progress'||state==='pending'||factionFeat(g)||g.kind==='kills'?`<div class="war-progress" role="progressbar" aria-label="${esc(name)} progress" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${g.target}"><i style="width:${value/g.target*100}%"></i><span>${g.kind==='kills'?`${exactNumber(player.profile?.seasonalKills?.total)} this season · Target ${exactNumber(g.target)}`:`${exactNumber(value)} / ${exactNumber(g.target)}`}</span></div>`:''}${state==='ready'?`<button class="war-claim" data-claim-season="${esc(player.profile?.achievementSeason||'')}" data-claim="${esc(g.id)}" ${player.online?'':'disabled'}>Claim · ${g.reward} ${g.reward===1?'medal':'medals'}${g.xp?' + '+g.xp+' XP':''}</button>${!player.online?'<small>Connect to claim your reward.</small>':''}`:state==='claimed'?`<time datetime="${new Date(grant.createdAt).toISOString()}">${new Date(grant.createdAt).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</time>`:''}</div></article>`;
 }).join('')||'<div class="war-empty"><h2>No achievements match these filters</h2><p>Try another faction or show all achievements.</p><button data-clear-filters>Show all achievements</button></div>'}</div><nav class="menu-pagination"><button data-page="${Math.max(0,offset-pageSize)}" ${offset?'':'disabled'}>Previous</button><span>${rows.length?offset+1:0}–${Math.min(offset+pageSize,rows.length)} / ${rows.length}</span><button data-page="${offset+pageSize}" ${offset+pageSize<rows.length?'':'disabled'}>Next</button></nav><p class="war-helper">Set achievements carry over between seasons. Other achievement progress resets each monthly season. You carry 20% of your Commander XP into the new season. Each kill milestone awards its own reward. Faction feats use that faction's own verified champions and victories; the full roster includes all 38 champions, from Basic through Secret. Boss victories and flawless milestones are shared across factions. Flawless waves must be consecutive in one run; any keep health loss resets the current streak.</p></div></div>`;
}
export {generalView} from './commander-skills.js';
function seasonRewardCell(rank,showDescription=false){
 const label=seasonPrizeLabel(rank);
 if(!label)return '<td class="season-rank-reward">&mdash;</td>';
 const {legendary,epic,gems,dust}=seasonReward(rank);
 const icon=src=>`<img src="${src}" alt="" width="34" height="34">`;
 const item=(count,art)=>count?`<span class="rank-prize-item">${art}<b>${count}</b></span>`:'';
 const pictures=item(legendary,icon(chronicleArt('chest-5')))+item(epic,icon(chronicleArt('chest-4')))+
   item(gems,`<span class="rank-prize-gems">${icon(commanderUtilityArt('emerald'))}${icon(commanderUtilityArt('aquamarine'))}</span>`)+
   item(dust,icon(commanderUtilityArt('dust')));
 if(showDescription)return `<td class="season-rank-reward"><div class="rc-prize-description"><span aria-hidden="true">${pictures}</span><span>${esc(label)}</span></div></td>`;
 return `<td class="season-rank-reward"><div class="rank-prize"><details name="season-reward"><summary aria-label="${label}">${pictures}</summary></details><span class="rank-prize-caption" aria-hidden="true">${label}</span></div></td>`;
}
export function hallView(result,{guest=false,view='top'}={}){
 const rows=result.top||[],own=result.own;
 const season=result.season,current=result.currentSeason||currentSeason();
 const row=r=>`<tr data-place="${Number(r.rank)}" class="${own?.id===r.id?'is-own':''}"><td>${[1,2,3].includes(r.rank)?`<img class="homeland-medal" src="${homelandArt('medal'+r.rank)}" alt="Place ${r.rank}">`:r.rank}</td><td>${factionMark(r.factionId)}<span>${esc(r.name)}</span></td><td>${exactNumber(r.score)}${own?.id===r.id&&result.next&&result.gap==='0'?'<small class="rc-score-tie">Score tied · wave and finish order decide rank</small>':''}</td><td>${r.highestWave}</td>${season?seasonRewardCell(r.rank):''}</tr>`;
 const modes=[['top','Season standings'],['own','My ranking'],...(season?[['rewards','Season rewards']]:[])];
 const nav=`<nav class="rc-hall-tabs" aria-label="Hall of Fame views">${modes.map(([id,label])=>`<button data-hall-mode="${id}" aria-pressed="${view===id}" ${(id==='own'&&(!own||guest))?'disabled':''}>${label}</button>`).join('')}</nav>`;
 const selector=`<label class="war-select-control"><span>Season</span><span class="rc-select-field"><select name="hall-season">${seasonOptions(current,season?.key)}<option value="all-time" ${season?'':'selected'}>All-time records</option></select></span></label>`;
 if(view==='rewards'&&season)return `<p class="rc-hall-motto">The greatest commanders of Forged Alliances.</p><div class="rc-rule" aria-hidden="true"></div>${nav}<div class="rc-hall-page"><img class="rc-hall-art" src="${chronicleArt('statue')}" alt=""><div>${selector}<h2>Season rewards</h2><table class="war-leaderboard rc-prize-table"><thead><tr><th>Rank</th><th>Season reward</th></tr></thead><tbody>${Array.from({length:10},(_,i)=>`<tr data-place="${i+1}"><th scope="row">${i+1}</th>${seasonRewardCell(i+1,true)}</tr>`).join('')}</tbody></table></div></div>`;
 return `<p class="rc-hall-motto">The greatest commanders of Forged Alliances.</p><div class="rc-rule" aria-hidden="true"></div>${nav}<div class="rc-hall-page"><img class="rc-hall-art" src="${chronicleArt('statue')}" alt=""><div><div class="war-hall-controls">${selector}${season?'':factionTabs(result.factionId,{all:true})}</div><h2>${view==='own'?'My ranking':season?'Season standings':'All-time records'}</h2>${rows.length?`<div class="menu-table-wrap"><table class="war-leaderboard"><thead><tr><th>Rank</th><th>Commander</th><th>Score</th><th>Wave</th>${season?'<th scope="col">Season reward</th>':''}</tr></thead><tbody>${rows.map(row).join('')}${own&&!rows.some(r=>r.id===own.id)?row(own):''}</tbody></table></div><nav class="menu-pagination"><button data-page="${Math.max(0,result.offset-25)}" ${result.offset?'':'disabled'}>Previous</button><span>${result.offset+1}–${result.offset+rows.length} / ${result.total}</span><button data-page="${result.offset+25}" ${result.offset+rows.length<result.total?'':'disabled'}>Next</button></nav>`:`<section class="war-empty"><h2>${season && season.key<current?'No ranked finishes':'Set the first record'}</h2><p>${season && season.key<current?'No account recorded a verified finish this month.':'Finish a verified account run to enter the standings.'}</p></section>`}</div></div>`;
}
