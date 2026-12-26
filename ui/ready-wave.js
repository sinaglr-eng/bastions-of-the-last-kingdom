import {rankLabel} from '../game/core/recipes.js';
import {fieldGlyph} from './field-heraldry.js';
import {commandPointsMarkup} from './command-points.js';
import {warbandVariantComparison} from './warband-cards.js';
import {enemyHealthNumber, enemyNumber} from '../game/core/enemy-rules.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const portrait = src => src ? `<img src="${escape(src)}" alt="">` : '';

function statRange(profiles, field, format = enemyNumber) {
  const values = profiles.map(profile => profile[field]);
  const low = Math.min(...values), high = Math.max(...values);
  return low === high ? format(low) : format(low) + '–' + format(high);
}

function waveGroup(game, group, images) {
  const enemy = game.data.enemies[group.type];
  const {variants, commonTraits, differences} = warbandVariantComparison(game.wave, group, enemy, {balance:game.data.balance});
  const shared = commonTraits.map(trait => trait.compact || trait.text);
  const possible = new Set(differences.flatMap(variant => variant.traits.map(trait => trait.compact || trait.text)));
  const traits = [...shared, ...Array.from(possible, label => 'Possible ' + label)].join(' · ');
  const movementTypes = new Set(variants.map(profile => profile.flying ? 'fly' : 'ground'));
  const movement = Array.from(movementTypes, type => fieldGlyph(type)).join('');
  const hp = statRange(variants, 'maxHp', value => enemyHealthNumber(value, group.healthScaleLog ?? game.wave.healthScaleLog));
  return `<article class="ready-enemy">${portrait(images['enemy:' + group.type])}<div>
    <strong>${movement} ${group.count} × ${escape(enemy.name)}</strong>
    <div class="ready-enemy-stats"><span>${fieldGlyph('vitality')} ${hp} HP</span><span>${fieldGlyph('plate')} ${statRange(variants,'armor')} armor</span></div>
    <p>${escape(traits || 'No special abilities')}</p></div></article>`;
}

export function readyWaveMarkup(game, images) {
  const tower = game.selection?.state === 'active' ? game.selection : game.draft.finalDefender;
  const unit = tower && game.data.towers[tower.family];
  const groups = game.wave?.groups || [];
  const keeper = unit
    ? portrait(images[tower.family + ':' + tower.tier] || images[tower.family]) + `<div><small>Selected defender</small><strong>${escape(unit.name)} ${unit.advanced ? '' : rankLabel(tower.tier)}</strong></div>`
    : '<div><small>Recruitment</small><strong>No defender kept</strong></div>';
  const move = game.commandMove.active || (game.selection?.state === 'active' && game.commandActions.move.available)
    ? commandPointsMarkup(game,{context:'sidebar'}).replace('data-action="move"', `data-action="move" data-tower-id="${game.selected}"`) : '';
  const orders = game.selection?.state === 'active'
    ? `<section class="ready-orders" aria-label="Defender orders"><button type="button" class="icon-button defender-heading-pause" data-action="tower-pause" data-tower-id="${tower.id}" aria-pressed="${!!tower.attackPaused}">${fieldGlyph(tower.attackPaused?'playRune':'holdOrders')}${tower.attackPaused?'Resume fire':'Hold fire'}</button><div class="targeting"><label for="targeting">Target priority</label><select id="targeting" data-tower-id="${tower.id}">${['first','last','strongest','weakest','fastest','slowest'].map(p=>`<option value="${p}" ${p===tower.priority?'selected':''}>${p[0].toUpperCase()+p.slice(1)}</option>`).join('')}</select></div></section>` : '';
  return `<div class="ready-keeper"><div class="ready-identity">${keeper}</div><div class="ready-commands">${move}${orders}</div></div>
    <div class="ready-formation"><small>Wave ${game.round}${game.wave?.boss ? ' · Boss' : ''}</small><div class="ready-enemies">${groups.map(group => waveGroup(game, group, images)).join('')}</div></div>`;
}
