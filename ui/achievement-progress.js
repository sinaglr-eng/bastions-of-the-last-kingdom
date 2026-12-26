import {ARTIFACTS} from '../game/core/artifacts.js';
import {eligibleChampion} from '../game/core/account-progression.js';
import {BOSS_TYPES} from '../game/core/achievements.js';
import {escapeProgression as esc} from './progression-art.js';

const units = {
  kills: ['enemy defeated', 'enemies defeated'],
  campaign: ['wave cleared', 'waves cleared'],
  endless: ['wave cleared', 'waves cleared'],
  streak: ['consecutive flawless wave', 'consecutive flawless waves'],
  collection: ['champion forged', 'champions forged'],
  'faction-collection': ['champion forged', 'champions forged'],
  'skill-mastery': ['skill rank purchased', 'skill ranks purchased'],
  set: ['set piece collected', 'set pieces collected'],
  boss: ['warlord defeated', 'warlords defeated'],
  champion: ['champion forged', 'champions forged'],
  mastery: ['rank-VI recruit forged', 'rank-VI recruits forged'],
};
const format = n => n.toLocaleString('en-US');

function requirements(row, album, complete) {
  const data = album.dataFor(row);
  if(row.requiredPieces)return row.requiredPieces.map(id=>({name:ARTIFACTS[id].name,done:complete||album.artifacts.has(id)}));
  const champions=row.requiredChampions || (row.kind==='collection' ? Object.keys(data.towers).filter(id=>eligibleChampion(data.towers[id])) : null);
  if(champions)return champions.map(id=>{
    const state=album.championState(row.factionId,id), unit=data.towers[id];
    const verified=Boolean(complete&&row.requiredChampions)||state==='discovered';
    const pending=!verified&&state==='pending';
    return {name:unit.classification?.toLowerCase()==='secret'&&!verified?'Secret champion':unit.name,done:verified||pending,pending};
  });
  if(row.id==='boss-collection:global')return BOSS_TYPES.map(id=>({name:data.enemies[id]?.name||id,done:complete||album.verifiedOrPending.has('boss:global:'+id)}));
  return [];
}

export function featuredProgress(row, album, profile={}) {
  const state=album.state(row);
  const complete=state==='claimed'||state==='ready';
  let target=row.target, value=complete?target:album.progress(row), total=value;
  if(row.kind==='campaign'){
    target=50;
    value=complete||state==='pending'?target:Math.min(target,album.highestWave(row.factionId));
    total=value;
  }
  if(row.kind==='kills')total=Math.max(value,profile.seasonalKills?.total||0);
  const left=Math.max(0,target-value);
  const statusLabels = {claimed:'Reward claimed', ready:'Ready to claim', pending:'Awaiting verification'};
  const status = statusLabels[state] || (left ? format(left)+' remaining' : statusLabels.pending);
  const unitNames = units[row.kind] || ['objective completed','objectives completed'];
  const unit = unitNames[target===1 ? 0 : 1];
  const members=requirements(row,album,complete);
  const checklist = members.map(item=>{
    const label = item.pending ? statusLabels.pending : item.done ? 'Completed' : 'Still needed';
    return `<li><span aria-hidden="true">${item.done?'✓':'○'}</span> ${esc(item.name)} <small>${label}</small></li>`;
  }).join('');
  const doneCount = members.filter(item=>item.done).length;
  const title = row.kind==='collection' ? 'Champion roster' : 'View requirements';
  const list = members.length ? `<details class="deed-requirements"><summary>${title} (${doneCount} of ${members.length})</summary><ul>${checklist}</ul></details>` : '';
  return `<div class="deed-progress" data-progress-state="${state}"><div class="deed-progress-count"><strong>${format(total)} / ${format(target)} ${unit}</strong><span>${status}</span></div><progress aria-label="${esc(row.name)} progress" max="${target}" value="${value}"></progress>${list}</div>`;
}
