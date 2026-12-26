import {draftSeal} from './field-heraldry.js';
import {rankLabel} from '../game/core/recipes.js';

const decisions = [
  ['keep-draw', 'Keep', 'shield'],
  ['merge', 'Merge', 'merge'],
  ['craft-dock', 'Forge', 'spark'],
  ['downgrade', 'Downgrade', 'down'],
  ['refit-selected', null, 'double'],
  ['general-promotion', null, 'up']
];

function appendLabel(button, className, value) {
  if (!value) return;
  const span = button.ownerDocument.createElement('span');
  span.className = className;
  span.textContent = value;
  button.append(span);
}

export function arrangeBench(host, game) {
  if (!['build', 'select'].includes(game.phase)) return;
  const grid = host.querySelector('.folio-decision-row');
  if (!grid) return;
  for (const action of ['keep-draw', 'downgrade']) {
    const mounted = grid.querySelector(`[data-action="${action}"]:not([data-bench-placeholder])`);
    const placeholder = grid.querySelector(`[data-bench-placeholder="${action}"]`);
    if (mounted) {
      placeholder?.remove();
      if (action === 'downgrade' && game.commandMove.active) mounted.disabled = true;
      continue;
    }
    if (placeholder) continue;
    const button = host.ownerDocument.createElement('button');
    button.type = 'button';
    button.disabled = true;
    button.dataset.action = action;
    button.dataset.benchPlaceholder = action;
    button.title = action === 'keep-draw' ? 'Choose a recruit after placement.' : 'Choose a basic recruit of rank II or higher after placement.';
    if (action === 'downgrade') appendLabel(button, 'decision-price', game.data.balance.downgradeCost + ' gold');
    grid.append(button);
  }
  const selected = game.selection;
  const unit = selected && game.data.towers[selected.family];
  const basic = unit && !unit.advanced && selected.state === 'draft';
  const rank = selected?.tier;
  const name = unit && ['draft','reserved'].includes(selected.state) ? unit.name + (unit.advanced ? '' : ' ' + rankLabel(rank)) : '';
  const descriptions = {
    'keep-draw': name ? 'Keep ' + name : 'Choose a recruit',
    merge: name ? '2 × ' + name + ' → ' + rankLabel(rank + 1) : '',
    downgrade: basic && rank > 1 ? 'Keep at ' + rankLabel(rank - 1) : 'Requires rank II',
    'refit-selected': basic && rank > 2 ? 'Keep at ' + rankLabel(rank - 2) : 'Requires rank III',
    'general-promotion': basic && rank < 6 ? 'To ' + rankLabel(rank + 1) : 'Raise one rank'
  };
  for (const [index, [action, label, seal]] of decisions.entries()) {
    for (const button of grid.querySelectorAll(`[data-action="${action}"]`)) {
      // The folio already admits legal targets and calculates the price for this run.
      // Keep that original button, including its command key and accessible target name.
      if (button.dataset.benchAction && !button.hasAttribute('data-bench-placeholder')) continue;
      const title = label ?? button.querySelector('span').textContent;
      const price = button.querySelector('.decision-price,.bench-cost')?.textContent;
      const result = action === 'craft-dock' ? button.textContent.trim().replace(/^Create\s+/, '') : '';
      const detail = result ? 'Create ' + result : button.getAttribute('aria-pressed') === 'true' ? 'Cancel selection' : descriptions[action];
      button.dataset.benchAction = action;
      button.style.order = index + 1;
      button.innerHTML = draftSeal(seal);
      appendLabel(button, 'bench-name', title);
      const caption = button.ownerDocument.createElement('span');
      caption.className = 'bench-detail';
      caption.textContent = detail || '';
      if (detail && price) caption.append(' · ');
      appendLabel(caption, 'bench-cost', price);
      button.append(caption);
      if (result) button.setAttribute('aria-label', 'Forge ' + result);
    }
  }
  const free = grid.querySelectorAll('[data-bench-action="keep-draw"],[data-bench-action="merge"],[data-bench-action="craft-dock"]').length;
  const paid = grid.querySelectorAll('[data-bench-action="downgrade"],[data-bench-action="refit-selected"],[data-bench-action="general-promotion"],.command-move-panel').length;
  host.closest('#app')?.style.setProperty('--extra-bench-rows', Math.max(0, Math.ceil(free / 3) + Math.ceil(paid / 3) - 2));
  for (const [action, seal] of [['reroll', 'repeat'], ['reserve', 'mark']]) {
    const button = host.querySelector(`[data-action="${action}"]`);
    if (button && !button.querySelector('.seal')) button.insertAdjacentHTML('afterbegin', draftSeal(seal));
  }
}
