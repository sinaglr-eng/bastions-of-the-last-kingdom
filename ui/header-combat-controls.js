import {fieldGlyph} from './field-heraldry.js';

// Header buttons stay mounted through inspection, hit and modal updates.
export function updateHeaderCombatControls(host,game){
  if(!host.querySelector('[data-action="pause"]'))host.innerHTML=`<button type="button" class="text-button" data-action="pause" aria-label="Pause game"><span class="header-pause-icon">${fieldGlyph('pauseRune')}</span><span class="header-pause-label">Pause</span></button><button type="button" class="text-button gold" data-action="speed" aria-label="Game speed 1×">1×</button><span class="wave-remaining"></span>`;
  host.hidden=game.phase!=='combat';
  const pause=host.querySelector('[data-action="pause"]'),speed=host.querySelector('[data-action="speed"]'),label=game.paused?'Resume':'Pause';
  if(pause.getAttribute('aria-label')!==`${label} game`){pause.setAttribute('aria-label',`${label} game`);pause.querySelector('.header-pause-label').textContent=label;pause.querySelector('.header-pause-icon').innerHTML=fieldGlyph(game.paused?'playRune':'pauseRune');}
  pause.setAttribute('aria-pressed',String(!!game.paused));pause.title=`${label} game · Space`;
  const rate=`${game.speed}×`;if(speed.textContent!==rate)speed.textContent=rate;speed.setAttribute('data-rate',String(game.speed));speed.setAttribute('aria-label',`Game speed ${rate}`);speed.title=`${rate} game speed · click to cycle 1×, 2×, 3×, 5×`;
  const remaining=host.querySelector('.wave-remaining');
  if(remaining&&game.phase==='combat'){const n=game.combat.remaining;remaining.textContent=`${n} ${n===1?'enemy':'enemies'} left`;}
  pause.disabled=host.hidden;speed.disabled=host.hidden;
}
