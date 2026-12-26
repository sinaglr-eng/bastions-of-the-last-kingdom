import {rankLabel} from '../game/core/recipes.js';
import {fieldGlyph} from './field-heraldry.js';

const format = new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const metrics = {damage:'Damage',dps:'DPS',perHit:'Damage / hit',kills:'Kills'};
const escape = text => String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function wavePerformance(wave,seconds,sort='damage',ascending=false){
  const elapsed=Math.max(0,seconds-(wave.observedFrom||0));
  return wave.towers.map(t=>({...t,dps:elapsed?t.damage/elapsed:0,perHit:t.hits?t.damage/t.hits:0}))
    .sort((a,b)=>(ascending?1:-1)*(a[sort]-b[sort])||a.id-b.id);
}

export function mountBattleStatistics(host,game,tracker,images){
  const waves=tracker.current?[...tracker.waves,tracker.current]:tracker.waves;
  if(!waves.length){
    host.innerHTML='<p class="statistics-empty">Defender statistics appear when a wave starts.</p>';
    return;
  }
  let wave=waves.at(-1),metric='damage',ascending=false;
  host.innerHTML='<div class="statistics-filters"><label>Wave <select data-stat-wave>'+
    waves.map(w=>'<option value="'+w.index+'" '+(w===wave?'selected':'')+'>Wave '+w.index+(w===tracker.current?' · In progress':w.completed?'':' · Defeat')+'</option>').join('')+
    '</select></label><label>Rank by <select data-stat-metric>'+Object.entries(metrics).map(([v,label])=>'<option value="'+v+'">'+label+'</option>').join('')+
    '</select></label><button type="button" class="text-button" data-stat-order>Highest first ↓</button></div><div class="statistics-wave"></div>';
  const content=host.querySelector('.statistics-wave');
  function render(){
    const seconds=wave===tracker.current?game.combat.elapsed:wave.durationMs/1000;
    const rows=wavePerformance(wave,seconds,metric,ascending);
    const max=Math.max(1,...rows.map(row=>row[metric]));
    const cells=row=>'<td>'+format.format(row.damage)+'</td><td>'+format.format(row.dps)+'</td><td>'+(row.hits?format.format(row.perHit):'—')+'</td><td>'+format.format(row.kills)+'</td>';
    const total=rows.reduce((sum,row)=>sum+row.damage,wave.commander?.damage||0);
    content.innerHTML='<div class="statistics-totals"><div><small>Damage dealt</small><strong>'+format.format(total)+'</strong></div><div><small>Enemies killed</small><strong>'+wave.kills+'</strong></div><div><small>Reached the keep</small><strong>'+wave.leaks+'</strong></div></div>'+
      '<table><caption>Wave '+wave.index+' · Defender performance</caption><thead><tr><th scope="col">Defender</th>'+Object.entries(metrics).map(([key,label])=>'<th scope="col"'+(key===metric?' aria-sort="'+(ascending?'ascending':'descending')+'"':'')+'>'+label+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(row=>{
        const profile=game.data.towers[row.family],name=profile.name+(profile.advanced?'':' '+rankLabel(row.tier)),portrait=images[row.family+':'+row.tier]||images[row.family];
        return '<tr><th scope="row"><div class="statistics-unit">'+(portrait?'<img alt="" src="'+escape(portrait)+'">':fieldGlyph('ward'))+'<span>'+escape(name)+' <small>#'+row.id+'</small><i style="width:'+Math.max(0,100*row[metric]/max)+'%"></i></span></div></th>'+cells(row)+'</tr>';
      }).join('')+'</tbody></table>'+
      (wave.commander?.damage||wave.commander?.kills?'<p>Commander skills · '+format.format(wave.commander.damage)+' damage · '+wave.commander.kills+' kills</p>':'')+
      '<p class="minor-note">Damage counts enemy health actually removed. DPS is averaged over observed combat time.'+(wave.observedFrom?' Recording started when this wave was resumed.':'')+'</p>';
  }
  host.querySelector('[data-stat-wave]').onchange=e=>{wave=waves.find(w=>w.index===Number(e.target.value));render();};
  host.querySelector('[data-stat-metric]').onchange=e=>{metric=e.target.value;render();};
  host.querySelector('[data-stat-order]').onclick=e=>{ascending=!ascending;e.currentTarget.textContent=ascending?'Lowest first ↑':'Highest first ↓';render();};
  render();
}
