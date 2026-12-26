import {currentPortrait,chronicleArt} from './chronicle-art.js';
import {commanderSkillArt} from './commander-art.js';
import {GENERAL_SKILLS} from '../game/core/general.js';
import {skillSummary} from './general-page.js';
import {rankLabel} from '../game/core/recipes.js';

export function updateFieldCommander(host,game,player){
  if(game.phase!=='combat')return;
  const loadout=game.general?.loadout||{};
  const key=JSON.stringify([player?.user?.id,player?.profile?.xpTotal,loadout]);
  if(host.dataset.loadout===key)return;
  host.dataset.loadout=key;
  const commander=currentPortrait(player?.user?.id,player?.profile);
  const skills=Object.entries(loadout).filter(([id])=>GENERAL_SKILLS[id]);
  host.innerHTML=`<small>Commander</small><header><img src="${chronicleArt(commander.badge)}" alt=""><div><h2>${commander.name}</h2><p>Level ${commander.level}</p></div></header><h3>Equipped skills <small>${skills.length} / 3</small></h3>${skills.map(([id,level])=>`<div class="field-skill"><img src="${commanderSkillArt(id)}" alt=""><div><b>${GENERAL_SKILLS[id].name} ${rankLabel(level)}</b><p>${skillSummary(id,level)}</p></div></div>`).join('')||'<p>No commander skills equipped for this defense.</p>'}`;
}

