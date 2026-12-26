import {seasonKeys,seasonName,seasonPrizeLabel,seasonWindow} from './seasons.js';

export function seasonOptions(current,selected) {
  return seasonKeys(current).map(key => {
    const value = key === current ? 'current' : key;
    return `<option value="${value}" ${key === selected ? 'selected' : ''}>${seasonName(key)}${key === current ? ' · Current season' : ''}</option>`;
  }).join('');
}

const utcDate = new Intl.DateTimeFormat('en-GB', {day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const utcTime = new Intl.DateTimeFormat('en-GB', {hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'UTC'});
function seasonTime(timestamp) {
  const date = new Date(timestamp);
  return `<time datetime="${date.toISOString()}">${utcDate.format(date)} <span>${utcTime.format(date)} UTC</span></time>`;
}

export function seasonIntro(season,current) {
  const active = season.key === current;
  const start = season.start ?? seasonWindow(season.key).start;
  return `<div class="season-summary-header">
    <div><span class="season-summary-status${active?' is-current':''}">${active?'Current season':'Past season'}</span><h2 id="hall-season-title">${seasonName(season.key)}</h2></div>
    <dl class="season-summary-dates">
      <div><dt>${active?'Starts':'Started'}</dt><dd>${seasonTime(start)}</dd></div>
      <div><dt>${active?'Ends':'Ended'}</dt><dd>${seasonTime(season.end)}</dd></div>
    </dl>
  </div><p>Each account holds one place with its best verified finish across all factions and equipment.</p>`;
}

export function seasonRules(season,current) {
  return `<section class="season-summary" aria-labelledby="hall-season-title">${seasonIntro(season,current)}
    <details class="season-prizes"><summary>Top 10 rewards</summary><p>Rewards are added to the Commander vault when the season closes. Legendary chests are Tier V and Epic chests are Tier IV.</p>
    <ol>${Array.from({length:10},(_,i)=>`<li>${seasonPrizeLabel(i+1)}</li>`).join('')}</ol></details></section>`;
}
