import * as THREE from 'three';
import {icon} from '../../ui/icons.js';
import {recipeFamily,recipeLabel,rankLabel} from '../core/recipes.js';
import {referenceDefenderPortrait as legacyDefenderPortrait} from '../../ui/reference-portraits.js';
import {RecipeMarkerActivation} from '../../ui/recipe-marker-input.js';
import {mergeTowerKey,mergeTowerFromBadge} from '../../ui/draft-input.js';
import {PointerTapGesture} from './touch-input.js';
import {pinnedRecipeHighlightIds} from '../../ui/crafting-dock.js';
import {PinnedRecruitActivation} from '../../ui/pinned-recruit-input.js';
import {siteUrl} from '../site-url.js';
import {draftSkillState,preparedDraftSkill} from '../../ui/draft-skill-targeting.js';

// Independent world-space markers: aiming and recoil never move the round indicators.
export class DraftMarkers {
  constructor(scene,container){
    this.scene=scene;this.container=container;this.items=new Map();this.badges=new Map();this.mergeBadges=new Map();this.pinnedBadges=new Map();this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.layer=document.createElement('div');this.layer.className='recipe-map-badges';container.append(this.layer);
    this.activation=new RecipeMarkerActivation();this.pinnedActivation=new PinnedRecruitActivation();this.gesture=new PointerTapGesture();this.pointers=new Map();
    this.layer.addEventListener('pointerdown',event=>{
      const button=event.target.closest?.('.recipe-map-badge');if(!button)return;
      this.gesture.start(event);const pinned=button.dataset.role==='pinned';
      if(pinned)this.activation.clear();else this.pinnedActivation.clear();
      if(this.gesture.navigating(event.pointerId))this.pinnedActivation.clear();
      this.pointers.set(event.pointerId,{button,role:button.dataset.role,recipe:button.dataset.recipe,mergeKey:button.dataset.mergeKey,pinnedPress:pinned&&!button.hidden&&!button.disabled&&button.isConnected!==false?this.pinnedActivation.capture(this.game,Number(button.dataset.tower)):null});
    });
    this.layer.addEventListener('pointermove',event=>{this.gesture.move(event);if(this.gesture.navigating(event.pointerId))this.pinnedActivation.clear();});
    this.layer.addEventListener('pointerup',event=>{
      const origin=this.pointers.get(event.pointerId),button=origin?.button;this.pointers.delete(event.pointerId);
      const release=origin?.role==='pinned'&&document.elementFromPoint?document.elementFromPoint(event.clientX,event.clientY)?.closest?.('.recipe-map-badge'):event.target.closest?.('.recipe-map-badge');
      if(!this.gesture.end(event)||button!==release){this.activation.clear();this.pinnedActivation.clear();return;}
      if(origin?.role==='pinned'){
        this.activation.clear();
        if(button.dataset.role!=='pinned'||button.hidden||button.disabled||button.isConnected===false){this.pinnedActivation.clear();return;}
        this.pinnedActivation.activate(this.game,Number(button.dataset.tower),event,origin.pinnedPress);return;
      }
      this.pinnedActivation.clear();
      if(button?.dataset.role==='merge'){this.activation.clear();mergeTowerFromBadge(this.game,Number(button.dataset.tower),origin.mergeKey);return;}
      if(button?.dataset.role==='discarded'){this.activation.clear();this.game.select(Number(button.dataset.tower));return;}
      if(button&&origin.recipe===button.dataset.recipe)this.activation.activate(this.game,Number(button.dataset.tower),origin.recipe,event);
    });
    this.cancel=()=>{this.activation.clear();this.pinnedActivation.clear();this.gesture.clear();this.pointers.clear();};
    this.layer.addEventListener('pointercancel',this.cancel);window.addEventListener('blur',this.cancel);
    this.layer.addEventListener('lostpointercapture',event=>{if(this.gesture.active(event.pointerId)||this.pointers.has(event.pointerId))this.cancel();});
    this.layer.addEventListener('wheel',this.cancel,{passive:true});window.addEventListener('scroll',this.cancel);
    this.otherPointerDown=event=>{
      if(event.target.closest?.('.recipe-map-badge'))return;
      this.pinnedActivation.clear();
      if((event.pointerType==='touch'||this.gesture.pointers.size)&&!this.gesture.active(event.pointerId))this.gesture.start(event);
    };
    this.otherPointerEnd=event=>{if(!this.pointers.has(event.pointerId)&&this.gesture.active(event.pointerId))this.gesture.cancel(event);};
    window.addEventListener('pointerdown',this.otherPointerDown);window.addEventListener('pointerup',this.otherPointerEnd);window.addEventListener('pointercancel',this.otherPointerEnd);
    this.lines=document.createElementNS('http://www.w3.org/2000/svg','svg');this.lines.classList.add('recipe-map-links');this.layer.append(this.lines);
  }
  create(number){
    const group=new THREE.Group();
    const texture=new THREE.TextureLoader().load(siteUrl('assets/ui/war-table/ui-icons/recruit-'+number+'.webp'));
    texture.colorSpace=THREE.SRGBColorSpace;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false}));sprite.scale.set(.62,.62,1);sprite.position.y=.43;group.add(sprite);
    group.traverse(o=>o.renderOrder=20);group.userData={texture,sprite};this.scene.add(group);return group;
  }
  sync(game,models){
    this.game=game;
    const prepared=preparedDraftSkill(game),targets=new Set(prepared?draftSkillState(game,prepared).targets:[]);
    const defenderPortrait=(family,tier=1)=>game.data.defenderAssets?siteUrl(game.data.defenderAssets.find(a=>a.family===family&&a.tier===tier)?.portrait||''):legacyDefenderPortrait(family,tier);
    const candidates=game.roundCandidates,ids=new Set(candidates.map(c=>c.tower.id)),hints=game.combinationHints,hintIds=new Set(hints.map(h=>h.tower.id));
    const pinned=pinnedRecipeHighlightIds(game);
    const pinBadge='<span class="map-recipe-pin">'+icon('pin','pin-art')+'</span>';
    const merges=candidates.flatMap(({tower,number})=>{const key=mergeTowerKey(game,tower.id);return key?[{tower,number,key}]:[];}),mergeIds=new Set(merges.map(merge=>merge.tower.id));
    for(const [id,marker] of this.items)if(!ids.has(id)){this.release(marker);this.items.delete(id);}
    for(const {tower,number} of candidates){
      let marker=this.items.get(tower.id);if(!marker){marker=this.create(number);this.items.set(tower.id,marker);}
      const body=models.get(tower.id)?.object;
      const height=body?new THREE.Box3().setFromObject(body).max.y:2;
      marker.position.set(tower.x-18,height+.5,tower.z-18);marker.userData.height=height;
      marker.userData.sprite.material.color.set(targets.has(tower.id)?'#a6ffcc':tower.id===game.selected?'#fff1b2':'#ffffff');
      marker.userData.sprite.visible=prepared?targets.has(tower.id):!hintIds.has(tower.id)&&!mergeIds.has(tower.id);
    }
    for(const [id,badge] of this.badges)if(!hintIds.has(id)){badge.el.remove();badge.line.remove();this.badges.delete(id);}
    for(const hint of hints){
      const {tower,recipe,role}=hint;let badge=this.badges.get(tower.id);
      if(!badge){const el=document.createElement('button'),line=document.createElementNS('http://www.w3.org/2000/svg','line');this.layer.append(el);this.lines.append(line);badge={el,line};this.badges.set(tower.id,badge);}
      const number=candidates.find(c=>c.tower.id===tower.id)?.number;
      const name=recipeLabel(recipe,game.data),label=role==='result'?`${name}: result here`:role==='consumed'?`${name}: this ingredient becomes a wall`:role==='discarded'?'Unchosen candidate becomes a wall':`${name}: combination available`;
      badge.el.className=`recipe-map-badge ${role==='result'?'recipe-result':role}`;badge.line.setAttribute('stroke',role==='result'?'#ffdb83':role==='consumed'?'#e89479':'#b9d2c5');badge.el.setAttribute('aria-label',label);badge.el.title=label;
      badge.el.dataset.tower=String(tower.id);badge.el.dataset.recipe=recipe.id;badge.el.dataset.role=role;
      if(role!=='discarded')badge.el.title+=' · Double-click or double-tap to create here';
      badge.el.innerHTML=`<span class="recipe-map-portrait">${role==='discarded'?`<img src="${siteUrl('assets/ui/ipad-polish/castle-wall.webp')}" alt="">`:`<img src="${defenderPortrait(recipeFamily(recipe),1)}" alt="">`}</span><b>${role==='result'?`<img class="map-forge-check" src="${siteUrl('assets/ui/results/check-seal.svg')}" alt="">`:role==='consumed'?'−':role==='discarded'?'×':'+'}</b>${number?`<small>${number}</small>`:''}${pinned.has(tower.id)?pinBadge:''}`;
      badge.el.onclick=event=>{
        if(event.detail>0||this.gesture.suppressClick(event))return;
        this.pinnedActivation.clear();
        if(role==='discarded'){this.activation.clear();game.select(tower.id);}
        else this.activation.activate(game,tower.id,recipe.id);
      };
      const body=models.get(tower.id)?.object;badge.height=body?new THREE.Box3().setFromObject(body).max.y:2;badge.tower=tower;
    }
    for(const [id,badge]of this.mergeBadges)if(!mergeIds.has(id)){badge.el.remove();badge.line.remove();this.mergeBadges.delete(id);}
    for(const {tower,number,key}of merges){
      let badge=this.mergeBadges.get(tower.id);
      if(!badge){const el=document.createElement('button'),line=document.createElementNS('http://www.w3.org/2000/svg','line');this.layer.append(el);this.lines.append(line);badge={el,line};this.mergeBadges.set(tower.id,badge);}
      const label=`Merge ${game.data.towers[tower.family].name} into rank ${rankLabel(tower.tier+1)} here`;
      badge.el.className='recipe-map-badge merge-map-badge';badge.el.type='button';badge.el.setAttribute('aria-label',label);
      badge.el.title=label+' · Click or tap; the matching defender becomes a wall';badge.line.setAttribute('stroke','#ffdb83');
      badge.el.dataset.tower=String(tower.id);badge.el.dataset.role='merge';badge.el.dataset.mergeKey=key;
      badge.el.innerHTML=`<span class="recipe-map-portrait"><img src="${defenderPortrait(tower.family,tower.tier+1)}" alt=""></span><span class="merge-map-label">MERGE</span><b>↑</b><small>${number}</small>${pinned.has(tower.id)?pinBadge:''}`;
      badge.el.onclick=event=>{
        if(event.detail>0||this.gesture.suppressClick(event))return;
        this.pinnedActivation.clear();
        this.activation.clear();mergeTowerFromBadge(game,tower.id,key);
      };
      const body=models.get(tower.id)?.object;badge.height=body?new THREE.Box3().setFromObject(body).max.y:2;badge.tower=tower;
    }
    const pinIds=new Set([...pinned].filter(id=>!hintIds.has(id)&&!mergeIds.has(id)));
    for(const [id,badge]of this.pinnedBadges)if(!pinIds.has(id)){badge.el.remove();badge.line.remove();this.pinnedBadges.delete(id);}
    for(const id of pinIds){
      const tower=game.towers.find(t=>t.id===id);if(!tower)continue;
      let badge=this.pinnedBadges.get(id);
      if(!badge){const el=document.createElement('button'),line=document.createElementNS('http://www.w3.org/2000/svg','line');this.layer.append(el);this.lines.append(line);badge={el,line};this.pinnedBadges.set(id,badge);}
      const label=`Select ${game.data.towers[tower.family].name} rank ${rankLabel(tower.tier)} · This round ingredient for pinned recipe`;
      badge.el.className='recipe-map-badge pinned-recruit-map-badge';badge.el.type='button';badge.el.dataset.tower=String(id);badge.el.dataset.role='pinned';badge.el.setAttribute('aria-label',label);badge.el.title=label+(game.phase==='select'?' · Double-click or double-tap to keep this placed recruit':' · Place all five recruits before Keep');
      badge.el.innerHTML=`<span class="recipe-map-portrait"><img src="${defenderPortrait(tower.family,tower.tier)}" alt=""></span>${pinBadge}`;badge.line.setAttribute('stroke','#efcb7a');
      badge.el.onclick=event=>{if(event.detail>0||this.gesture.suppressClick(event))return;this.activation.clear();if(badge.el.hidden||badge.el.disabled||badge.el.isConnected===false||this.game!==game){this.pinnedActivation.clear();return;}this.pinnedActivation.activate(game,id);};
      const body=models.get(id)?.object;badge.height=body?new THREE.Box3().setFromObject(body).max.y:2;badge.tower=tower;
    }
    for(const [id,badge]of this.badges)badge.el.classList.toggle('pinned-recruit-map-badge',pinned.has(id));
    for(const [id,badge]of this.mergeBadges)badge.el.classList.toggle('pinned-recruit-map-badge',pinned.has(id));
  }
  update(time,camera,viewportHeight){
    for(const [id,marker] of this.items){
      // Keep the numeral legible even when the full 37 × 37 field is on screen.
      const unitsPerPixel=2*camera.position.distanceTo(marker.position)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.max(1,viewportHeight);
      const scale=Math.min(3.2,Math.max(1,unitsPerPixel*16/.62));marker.scale.setScalar(scale);
      marker.position.y=marker.userData.height+.42*scale;
    }
    const occupied=[],width=this.container.clientWidth,small=width<580;
    const badges=[...this.badges,...this.mergeBadges,...this.pinnedBadges];
    const pending=this.activation.last;
    if(pending&&performance.now()-pending.time<=500){
      const index=badges.findIndex(([id,badge])=>id===pending.towerId&&badge.el.dataset.recipe===pending.recipeId);
      if(index>0)badges.unshift(...badges.splice(index,1));
    }
    for(const [id,badge] of badges){
      const merge=badge.el.dataset.role==='merge',bw=small?(merge?44:36):48,bh=small?(merge?50:42):54;
      const marker=this.items.get(id),p=new THREE.Vector3(badge.tower.x-18,marker?marker.position.y+.43*marker.scale.y:badge.height+1,badge.tower.z-18).project(camera);
      badge.el.hidden=Math.abs(p.x)>1||Math.abs(p.y)>1||p.z>1;
      badge.line.style.display=badge.el.hidden?'none':'';if(badge.el.hidden)continue;
      let x=Math.max(bw/2+6,Math.min(width-bw/2-6,(p.x+1)*width/2)),desired=(1-p.y)*viewportHeight/2-bh*.2;
      let y=Math.max(bh/2+6,Math.min(viewportHeight-bh/2-6,desired));
      // Keep neighboring recipe portraits distinct; a thin leader retains the exact unit association.
      for(let step=0;step<24&&occupied.some(q=>Math.abs(q.x-x)<(q.bw+bw)/2+10&&Math.abs(q.y-y)<(q.bh+bh)/2+12);step++){
        const offset=Math.ceil((step+1)/2)*(bh+12)*(step%2?-1:1);
        y=Math.max(bh/2+6,Math.min(viewportHeight-bh/2-6,desired+offset));
      }
      const pending=this.activation.last;
      if(pending?.towerId===id&&pending.recipeId===badge.el.dataset.recipe&&performance.now()-pending.time<=500&&badge.position){({x,y}=badge.position);}
      badge.position={x,y};
      occupied.push({x,y,bw,bh});badge.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;
      const anchor=new THREE.Vector3(badge.tower.x-18,badge.height+.12,badge.tower.z-18).project(camera);
      for(const [key,value] of Object.entries({x1:x,y1:y+bh/2,x2:(anchor.x+1)*width/2,y2:(1-anchor.y)*viewportHeight/2}))badge.line.setAttribute(key,String(value));
    }
  }
  release(marker){this.scene.remove(marker);const materials=new Set();marker.traverse(o=>{o.geometry?.dispose();if(o.material)materials.add(o.material);});materials.forEach(m=>m.dispose());marker.userData.texture.dispose();}
  dispose(){this.cancel();window.removeEventListener('blur',this.cancel);window.removeEventListener('scroll',this.cancel);window.removeEventListener('pointerdown',this.otherPointerDown);window.removeEventListener('pointerup',this.otherPointerEnd);window.removeEventListener('pointercancel',this.otherPointerEnd);this.items.forEach(m=>this.release(m));this.items.clear();this.badges.clear();this.mergeBadges.clear();this.pinnedBadges.clear();this.layer.remove();}
}
