import {AnimationMixer,Box3,Group,LoopOnce} from 'three';
import {clone as cloneSkeleton} from 'three/addons/utils/SkeletonUtils.js';

// Keep clips and rest bounds per template. Mixers, bones and clocks belong
// to individual invaders, including the independent warcamp preview.
const templates=new WeakMap(),actors=new WeakMap();
export function prepareReviewedEnemy(scene,entry,clips){
  const movement=clips.find(c=>c.name==='Movement'),death=clips.find(c=>c.name==='Death');
  if(!movement||!death)throw Error('Missing reviewed animation for '+entry.id);
  scene.updateMatrixWorld(true);
  const height=new Box3().setFromObject(scene).max.y;
  templates.set(scene,{movement,death,height,speed:entry.baseSpeed});
}

export function cloneReviewedEnemy(template){
  const spec=templates.get(template);
  if(!spec)return null;
  const body=new Group(),actor=cloneSkeleton(template);
  // Reviewed front is +X. The battlefield turns each figure's -Z down the route.
  body.rotation.y=Math.PI/2;
  body.add(actor);
  actor.traverse(node=>{if(node.isSkinnedMesh)node.frustumCulled=false;});
  const mixer=new AnimationMixer(actor),walk=mixer.clipAction(spec.movement).play();
  mixer.update(0);
  actors.set(body,{spec,mixer,walk,last:null});
  return {body,height:spec.height};
}

export function advanceReviewedEnemy(body,enemy,time,moving,reducedMotion){
  const state=actors.get(body);
  if(!state)return false;
  const {mixer,walk,spec,last}=state;
  const delta=last===null?0:Math.max(0,time-last);
  state.last=time;
  if(reducedMotion)return true;
  if(last===null)walk.time=((Number(enemy.id)||0)*.618%1)*spec.movement.duration;
  const speed=spec.speed||enemy.speed||1;
  const rate=moving?(enemy.currentSpeed??enemy.speed??speed)/speed:(enemy.flying?.65:0);
  if(last===null||delta*rate>0)mixer.update(delta*rate);
  return true;
}

export function reviewedDeath(root){
  const state=actors.get(root.userData.body);
  if(!state)return null;
  const {spec,mixer,walk}=state,fall=mixer.clipAction(spec.death);
  const start=root.position.y,ground=root.userData.groundY??0;
  const duration=spec.death.duration;
  walk.paused=true;
  fall.setLoop(LoopOnce,1).play();
  fall.clampWhenFinished=true;
  let elapsed=0;
  return {
    duration,get finished(){return elapsed>=duration;},
    update(t){
      const blend=Math.min(1,t/.09);
      walk.setEffectiveWeight(1-blend);
      fall.setEffectiveWeight(blend);
      mixer.update(t-elapsed);
      elapsed=t;
      // Remove only the battlefield's flight offset. The rig owns the fall.
      const p=Math.min(1,t/(duration*.6));
      root.position.y=start+(ground-start)*p*p*(3-2*p);
    },
    dispose(){disposeReviewedEnemy(root.userData.body);}
  };
}

export function disposeReviewedEnemy(body){
  const state=actors.get(body);
  if(!state)return;
  actors.delete(body);
  state.mixer.stopAllAction();
  state.mixer.uncacheRoot(state.mixer.getRoot());
  body.traverse(node=>{if(node.isSkinnedMesh)node.skeleton.dispose();});
}
