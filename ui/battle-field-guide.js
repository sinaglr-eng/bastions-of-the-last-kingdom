import {recipeStatusIcon} from './recipe-navigation.js';
import {abilityIcon,abilityHue} from './guide-ability-art.js';
import {fieldGlyph as glyph} from './field-heraldry.js';
import {championCatalogModel} from './catalog-recipes.js';
import {basicCatalogProfiles} from './catalog-basics.js';
import {baseAttackDps,formatTowerNumber} from './grimoire.js';
import {warbandVariantComparison} from './warband-cards.js';
import {recipeCapabilities} from './recipe-filters.js';
import {rankLabel} from '../game/core/recipes.js';
import {championClassification,CLASSIFICATION_LEVELS} from '../game/render/champion-classification.js';
import {siteUrl} from '../game/site-url.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const figure = src => src ? `<img class="figure" src="${escape(src)}" alt="" draggable="false">` : '';
const button = (key, value, text, selected=false) => `<button type="button" class="chip" data-guide-${key}="${escape(value)}" aria-pressed="${selected}">${text}</button>`;
const section = (name, meta='') => `<div class="sect"><h3>${name}</h3><i></i><small>${escape(meta)}</small></div>`;
const statLine = stats => '<dl class="guide-profile-stats">'+[['Damage / hit',stats.damage],['Base DPS',baseAttackDps(stats)],['Range',stats.range],['Attack speed',stats.damage>0&&stats.interval>0?formatTowerNumber(1/stats.interval)+' / s':'—']].map(([key,value])=>`<div><dt>${key}</dt><dd>${escape(typeof value==='number'?formatTowerNumber(value):value)}</dd></div>`).join('')+'</dl>';
const classOf = row => championClassification(row.family) || 'Unclassified';
const classOrder = row => CLASSIFICATION_LEVELS[classOf(row)] ?? Infinity;
const skills = row => row.stats.abilities || [];
const normalized = text => String(text).toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();
const matchesQuery = (row,query,data) => {
  const searchable = normalized([row.name,...skills(row).map(a=>a.name+' '+a.text),...row.tree.map(i=>data.towers[i.family]?.name+' '+rankLabel(i.tier))].join(' '));
  return normalized(query).split(' ').every(word=>searchable.includes(word));
};
const traitGlyph = kind => ({magicImmune:'ward',physicalImmune:'armorstat',regen:'heal',recharge:'heal',stealth:'eye',evasion:'fly',reactive:'armor',refraction:'ward',krakenShell:'armorstat',disarm:'armorstat',blink:'route',rush:'wave',hasteAura:'fly',thief:'gold',untouchable:'eye',berserk:'breach',scorch:'breach'}[kind]||'vigil');
const factionNames={crown:'Human Alliance',forge:'Dwarven Alliance',grove:'Elven Alliance'};
export function battleGuideShell(game,view){
  const recipe=view==='recipes';
  return `<section class="battle-guide" data-guide-view="${view}"><header class="mast"><div><small>${escape(factionNames[game.factionId]||'Alliance')} · ${game.mode==='endless'&&game.round>50?'Endless':'Campaign'}</small><h1>${recipe?'Champion recipes':'Enemy waves'}</h1></div><i></i><button type="button" data-action="close">${glyph('return')} Back to battle</button></header><div class="guide-spread"><aside class="guide-index">${recipe?`<label class="guide-search">${glyph('search')}<input type="search" aria-label="Search champions, ingredients and effects" placeholder="Champion, ingredient or effect"></label><div class="guide-filters"><select aria-label="Filter by effect" data-guide-effects></select></div>`:'<h3>Campaign waves</h3><div class="guide-ranges"></div><div class="guide-filters"></div>'}<div class="guide-tally" role="status"></div><div class="guide-rows"></div></aside><article class="guide-detail"></article></div></section>`;
}
function hero(title,eyebrow,back,action,waveArt=''){
  return `<div class="guide-hero"${back?` style="background-image:url('${escape(back)}')"`:''}>${waveArt?`<img class="wave-art" src="${escape(waveArt)}" alt="">`:''}<div><small>${escape(eyebrow)}</small><h2>${escape(title)}</h2>${action}</div></div>`;
}
export function connectBattleGuide(host,game,images,state,{onInspectRecipes,stamp}){
  const root=host.querySelector('.battle-guide'),index=root.querySelector('.guide-rows'),detail=root.querySelector('.guide-detail'),tally=root.querySelector('.guide-tally');
  const recipe=root.dataset.guideView==='recipes',data=game.data;
  const rows=championCatalogModel(game).rows.sort((a,b)=>classOrder(a)-classOrder(b)||a.name.localeCompare(b.name));
  const basics=recipe?basicCatalogProfiles(data):[];
  const abilities=[...new Set(rows.flatMap(r=>skills(r).map(a=>a.name)))].sort();
  const search=root.querySelector('[type=search]'),effects=root.querySelector('[data-guide-effects]');
  const waves=data.waves.slice(0,game.waveLimit).map((w,i)=>({w,n:i+1,en:data.enemies[w.groups[0].type]}));
  if(recipe){
    search.value=state.query||'';
    effects.innerHTML='<option value="">All effects</option>'+abilities.map(a=>`<option value="${escape(a)}">${escape(a)}</option>`).join('');
    effects.value=state.effect||'';
  } else {
    state.wave = Math.max(1,Math.min(waves.length,state.wave||game.round));
    state.group = Math.floor((state.wave-1)/10);
    state.kind ||= 'All enemies';
  }
  const portrait=(family,tier=1)=>images[family+':'+tier]||images[family];
  function renderRecipe(){
    root.querySelector('.mast h1').textContent=state.expanded?'Defender catalog':'Champion recipes';
    let tabs=root.querySelector('.guide-catalog-tabs');
    if(state.expanded){
      if(!tabs){
        tabs=document.createElement('nav');tabs.className='guide-catalog-tabs';tabs.setAttribute('aria-label','Catalog');
        root.querySelector('.guide-index').prepend(tabs);
      }
      tabs.innerHTML=button('tab','champions','Champions',state.catalogTab!=='basics')+button('tab','basics','Basic defenders',state.catalogTab==='basics');
    }
    const showBasics=state.expanded&&state.catalogTab==='basics';
    const availableEffects=showBasics?[...new Set(basics.flatMap(b=>(b.stats.abilities||[]).map(a=>a.name)))].sort():abilities;
    if(effects.dataset.group!==(showBasics?'basics':'champions')){
      effects.innerHTML='<option value="">All effects</option>'+availableEffects.map(a=>`<option value="${escape(a)}">${escape(a)}</option>`).join('');
      effects.dataset.group=showBasics?'basics':'champions';
    }
    search.value=state.query||'';effects.value=state.effect||'';
    if(showBasics){
      const visible=basics.filter(b=>normalized([b.name,rankLabel(b.tier),...(b.stats.abilities||[]).map(a=>a.name+' '+a.text)].join(' ')).includes(normalized(state.query||''))&&(!state.effect||(b.stats.abilities||[]).some(a=>a.name===state.effect)));
      const selected=visible.find(b=>b.family+':'+b.tier===state.basic)||visible[0];
      tally.textContent=visible.length+' defender ranks';
      index.innerHTML=visible.map(b=>`<button class="guide-row" type="button" data-guide-basic="${escape(b.family+':'+b.tier)}" aria-pressed="${selected===b}">${figure(portrait(b.family,b.tier))}<span><b>${escape(b.name)} ${rankLabel(b.tier)}</b><small>${escape(b.stats.type)}</small></span></button>`).join('');
      if(!selected){detail.innerHTML='<p>No matching defender ranks.</p>';return;}
      const b=selected;
      const outputs=rows.filter(r=>r.tree.some(i=>i.family===b.family&&i.tier===b.tier));
      detail.innerHTML=`<header class="guide-basic-hero">${figure(portrait(b.family,b.tier))}<div><small>Basic defender · Rank ${rankLabel(b.tier)}</small><h2>${escape(b.name)}</h2></div></header>`+statLine(b.stats)+section('Abilities')+(b.stats.abilities||[]).map(a=>`<div class="guide-ability" style="--ability-hue:${abilityHue(a)}">${abilityIcon(a)}<h4>${escape(a.name)}</h4><p>${escape(a.text)}</p></div>`).join('')+section('Used in recipes',outputs.length+' champions')+outputs.map(r=>`<button class="guide-row" data-guide-ingredient="${escape(r.recipe.id)}">${figure(portrait(r.family))}<b>${escape(r.name)}</b>${glyph('arrow')}</button>`).join('');
      return;
    }
    const visible=rows.filter(row=>matchesQuery(row,state.query||'',data)&&(!state.effect||skills(row).some(a=>a.name===state.effect)));
    const selected=visible.find(row=>row.recipe.id===state.recipeId)||visible[0];
    state.recipeId=selected?.recipe.id||null;
    tally.textContent=visible.length+' champions';
    index.innerHTML=visible.map((row,i)=>{
      const group=classOf(row);
      const heading=i===0||classOf(visible[i-1])!==group?`<h3 class="guide-class-heading">${escape(group==='TOP'?'Top':group)}</h3>`:'';
      return heading+`<button type="button" class="guide-row" data-guide-recipe="${escape(row.recipe.id)}" aria-pressed="${row===selected}">${figure(portrait(row.family))}<span><b>${escape(row.name)}</b><small>${escape(skills(row).find(a=>a.name===state.effect)?.name||skills(row)[0]?.name||row.stats.type)}</small></span><em>${row.counts.built+row.counts.draft}/${row.tree.length}</em></button>`;
    }).join('');
    if(!selected){detail.innerHTML='<p>No matching champions. Try another effect or clear the search.</p>';return;}
    const r=selected,pinned=game.pinned===r.recipe.id;
    const pin=`<button type="button" class="guide-pin" data-action="pin" data-id="${escape(r.recipe.id)}" aria-pressed="${pinned}">${glyph('pin')} ${pinned?'Unpin recipe':'Pin recipe'}</button>`;
    const banner=siteUrl('assets/ui/war-table/chronicle/album/champion-'+game.factionId+'-'+r.family+'-banner.avif');
    detail.innerHTML=hero(r.name,championClassification(r.family)+' champion',banner,pin)+statLine(r.stats)+section('Abilities',skills(r).length+' abilities')+
    `<div class="guide-abilities">${skills(r).map(a=>`<div class="guide-ability" style="--ability-hue:${abilityHue(a)}">${abilityIcon(a)}<div><h4>${escape(a.name)}</h4><small>${escape(a.levelLabel?'Rank '+a.levelLabel:'')}</small></div><p>${escape(a.text)}</p></div>`).join('')||escape(r.stats.description)}</div>`+
    section('Ingredients',r.counts.built+' built · '+r.counts.draft+' in draft')+`<div class="guide-pieces">${r.tree.map(i=>{
      const target=rows.find(row=>row.family===i.family);
      const status=i.ownedCount?'built':i.draftCount?'draft':'missing';
      const content=figure(portrait(i.family,i.tier))+`<span><b>${escape(data.towers[i.family].name)} ${target?'':rankLabel(i.tier)}</b><small><span class="guide-piece-status">${recipeStatusIcon(status)} ${status==='built'?'Built':status==='draft'?'In draft':'Missing'}</span></small></span>`;
      return `<button type="button" class="guide-piece" ${target?'data-guide-ingredient="'+escape(target.recipe.id)+'"':'data-guide-basic="'+escape(i.family+':'+i.tier)+'"'}>${content}${glyph('arrow')}</button>`;
    }).join('')}</div>
    ${r.craftable?`<button type="button" class="guide-pin" data-action="craft" data-id="${escape(r.recipe.id)}">Forge</button>`:''}${state.expanded?'':'<button class="guide-more" data-guide-full>Full catalog &amp; basic defenders</button>'}`;
    const fullList=document.createElement('details');
    fullList.className='guide-full-ingredients';
    const basicRows=r.basics.map(piece=>{
      const name=data.towers[piece.family].name+' '+rankLabel(piece.tier);
      const missing=piece.count-piece.ownedCount-piece.draftCount;
      return `<li>${figure(portrait(piece.family,piece.tier))}<span><b>${escape(name)}</b><small>${piece.count} required · ${missing} missing</small></span></li>`;
    });
    fullList.innerHTML='<summary>Full ingredients list</summary><ul>'+basicRows.join('')+'</ul>';
    detail.querySelector('.guide-pieces').after(fullList);
    stamp(detail);
  }
  function renderWave(){
    const group=state.group,kind=state.kind;
    root.querySelector('.guide-ranges').innerHTML=waves.filter(w=>(w.n-1)%10===0).map(w=>button('group',(w.n-1)/10,w.n+'–'+Math.min(w.n+9,waves.length),group===(w.n-1)/10)).join('');
    root.querySelector('.guide-filters').innerHTML=['All enemies','Flying','Bosses'].map(label=>button('kind',label,label,kind===label)).join('');
    const visible=waves.filter(({w,n})=>Math.floor((n-1)/10)===group&&(kind==='All enemies'||(kind==='Bosses'?w.boss:w.groups.every(g=>data.enemies[g.type].flying))));
    const row=visible.find(w=>w.n===state.wave)||visible[0];state.wave=row?.n||null;
    tally.textContent=visible.length+' waves';
    index.innerHTML=visible.map(({w,n,en})=>`<button class="guide-row" data-guide-wave="${n}" aria-pressed="${row?.n===n}"><em>${n}</em>${figure(images['enemy:'+w.groups[0].type])}<span><b>${escape(w.name||en.name)}</b><small>${glyph(en.flying?'fly':'ground','movement-glyph')} ${w.boss?'Boss · ':''}${en.flying?'Flying':'Ground'}${n===game.round?' · Current wave':n===game.round+1?' · Up next':''}</small></span></button>`).join('');
    if(!row){detail.innerHTML='<p>No waves match this filter in the selected range.</p>';return;}
    const {w,n,en}=row,g=w.groups[0],comparison=warbandVariantComparison(w,g,en,{balance:data.balance});
    const range=key=>{const values=comparison.variants.map(v=>v[key]);const lo=Math.min(...values),hi=Math.max(...values);return lo===hi?lo.toLocaleString('en-US'):lo.toLocaleString('en-US')+'–'+hi.toLocaleString('en-US');};
    const back=siteUrl('assets/ui/battle-field-guide/enemies/'+g.type+'.webp');
    const stats=[['warband',w.groups.reduce((sum,g)=>sum+g.count,0),'Enemies'],['vitality',range('maxHp'),'HP per enemy'],['plate',range('armor'),'Armor'],['breach',en.leak??1,'Keep damage']];
    const traits=comparison.variants.flatMap(v=>v.traitDetails),kinds=new Set(traits.map(t=>t.kind));
    const traitKeys={magicImmune:'magic-immunity',physicalImmune:'physical-immunity',regen:'regeneration',stealth:'hidden',evasion:'evasion',refraction:'shields',reactive:'armor',krakenShell:'armor'};
    const counter=[...kinds].map(kind=>traitKeys[kind]||kind).find(k=>['magic-immunity','physical-immunity','regeneration','hidden','evasion','armor','shields'].includes(k))||(en.flying?'flying':'');
    const magic=counter==='magic-immunity';
    const counters=counter?rows.filter(r=>magic?skills(r).some(a=>/cancel magic immunity/i.test(a.name)):recipeCapabilities(r.stats,{family:r.family}).counters.has(counter)):[];
    detail.innerHTML=hero(w.name||en.name,'Wave '+n+(n===game.round?' · Current wave':''),'',`<span>${glyph(en.flying?'fly':'ground')} ${en.flying?'Flying':'Ground'} enemies</span>`,back)+
    `<div class="guide-stats">${stats.map(([ic,value,label])=>`<div>${glyph(ic)}<span><b>${escape(value)}</b><small>${label}</small></span></div>`).join('')}</div><div class="guide-tactics"><div>${section('Enemy traits')}${[...new Map(traits.map(t=>[t.text,t])).values()].map(t=>`<section class="guide-trait" data-kind="${escape(t.kind)}"><header>${glyph(traitGlyph(t.kind))}<h4>${escape(t.compact)}</h4></header><p>${escape(t.text)}</p></section>`).join('')||'<p class="guide-trait">No special defenses or abilities.</p>'}${en.counter?'<p class="trait-guidance">'+escape(en.counter)+'</p>':''}</div><div>${section('Champions that counter it')}${counters.slice(0,5).map(r=>`<button class="guide-row" data-guide-counter="${escape(r.recipe.id)}">${figure(portrait(r.family))}<span><b>${escape(r.name)}</b><small>${escape(counter.replaceAll('-',' '))}</small></span>${glyph('arrow')}</button>`).join('')||'<button class="guide-more" data-guide-counter="">Browse champion recipes</button>'}</div></div>`;
  }
  function click(event){
    const b=event.target.closest('button');if(!b)return;
    const ds=b.dataset;
    if(ds.guideFull!==undefined||ds.guideTab!==undefined||ds.guideIngredient!==undefined||ds.guideBasic!==undefined){
      if(ds.guideFull!==undefined||ds.guideTab||ds.guideBasic)state.expanded=true;
      state.catalogTab=ds.guideBasic?'basics':ds.guideTab||'champions';
      const fromList=ds.guideBasic&&index.contains(b);
      if(!fromList)Object.assign(state,{query:'',effect:''});
      if(ds.guideIngredient)state.recipeId=ds.guideIngredient;
      if(ds.guideBasic)state.basic=ds.guideBasic;
      renderRecipe();detail.scrollTop=0;
      const focus=ds.guideFull!==undefined||ds.guideTab?root.querySelector('[data-guide-tab][aria-pressed=true]'):detail.querySelector('h2');
      if(focus){if(focus.tagName==='H2')focus.tabIndex=-1;focus.focus({preventScroll:true});}
      return;
    }
    if(ds.guideCounter!==undefined){onInspectRecipes(ds.guideCounter);return;}
    if(ds.guideRecipe!==undefined)state.recipeId=ds.guideRecipe;
    else if(ds.guideGroup!==undefined)state.group=Number(ds.guideGroup);
    else if(ds.guideWave!==undefined)state.wave=Number(ds.guideWave);
    else if(ds.guideKind!==undefined)state.kind=ds.guideKind;
    else return;
    const selector=b.getAttributeNames().find(a=>a.startsWith('data-guide-'));
    render();root.querySelector(`[${selector}="${CSS.escape(b.getAttribute(selector))}"]`)?.focus({preventScroll:true});detail.scrollTop=0;
  }
  function input(){state.query=search.value;state.effect=effects.value;renderRecipe();}
  const render=recipe?renderRecipe:renderWave;
  root.addEventListener('click',click);search?.addEventListener('input',input);effects?.addEventListener('change',input);
  render();
  return {dispose(){root.removeEventListener('click',click);search?.removeEventListener('input',input);effects?.removeEventListener('change',input);},refresh(){}};
}

