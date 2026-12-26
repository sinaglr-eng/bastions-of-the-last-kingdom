import {castleWallPortrait} from '../../ui/wall-panel.js';
import * as THREE from 'three';
import {loadPackedModel,loadBattlefieldScenery} from './packed-model.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {rankAdornment,animateRank,disposeRankAdornment} from './ranks.js';
import {MvpAwardEffects} from './mvp-halo.js';
import {DefenderPauseMarkers} from './defender-pause-markers.js';
import {castleWallModel,hasWallFoundation,wallConnections,wallLinkModel} from './walls.js';
import {foundryLevel,foundryDeckHeight,foundryCrown,mountFoundryStandards,createFoundryStoneMap} from './bronze-foundry.js';
import {foundryStandard,loadStandardMaterial,applyStandardWind,standardGustStrength,standardObstacles} from './foundry-standards.js';
import {WallInstances} from './wall-instances.js';
import {enemyFigure,disposeEnemyFigure,installEnemyTemplate,animateEnemyCues} from './enemy-assets.js';
import {pointedEnemy,createEnemySelectionRing,syncEnemySelectionRing,disposeEnemySelectionRing} from './enemy-pointer.js';
import {animateEnemyMotion} from './enemy-motion.js';
import {BATTLEFIELD_UNIT_SCALE,enemyPresentationMultiplier,scaleBattlefieldUnit,animateBattlefieldIdleScale} from './battlefield-scale.js';
import {animateSecretChampion} from './secret-champions.js';
import {animateGeometricOrbits} from './geometric-orbits.js';
import {createEnemyAura,animateEnemyAura} from './enemy-aura.js';
import {beginDeath,animateDeath,siegeRig,animateSiege,attackRig,triggerAttack,animateAttack,attackMuzzle,disposeAttack} from './battle-animation.js';
import {CombatEffects} from './combat-effects.js';
import {CombatStatusVfx} from './combat-status-vfx.js';
import {CommanderEffects} from './commander-effects.js';
import {EnemyModelLoader,neededEnemyModelKeys,retainedEnemyModelKeys} from './enemy-model-loader.js';
import {CriticalHitLabels} from './critical-hit-labels.js';
import {EnemyAbilityEffects} from './geometric-enemy-effects.js';
import {EnemyConcealmentEffects} from './enemy-concealment-effects.js';
import {CHECKPOINT_ROMAN_LABELS} from './checkpoint-marker.js';
import {fetchGeometricEntries,geometricEntryUrl} from './geometric-assets.js';
import {disposeGeometricResources,disposeDecodedGeometricAsset} from './geometric-resources.js';
import {renderBudget,AssetLoadQueue} from './render-budget.js';
import {GraphicsRecovery,recordGraphicsIncident} from './graphics-recovery.js';
import {sharedGeometricBatchStats} from './geometric-batching.js';
import {freezeSettledPose} from './settled-pose.js';
import {observeWebGLContext} from './webgl-diagnostics.js';
import {SupportEffects} from './support-effects.js';
import {installDefenderTemplate,cloneDefenderTemplate,disposeDefenderInstance,pointedTower,defenderLoadingTemplate} from './defender-assets.js';
import {currentDefenderModel} from './antigravity-basics.js';
import {applyDefenderClassificationScale} from './defender-classification-scale.js';
import {DefenderModelLoader,defenderTemplateKey} from './defender-model-loader.js';
import {defenderWarmPlan} from './defender-warm-plan.js';
import {secretAttackContext} from './secret-animation.js';
import {DraftMarkers} from './draft-markers.js';
import {CommandMoveEffects} from './command-move-effects.js';
import {ReservedDefenderEffects} from './reserved-defender-effects.js';
import {siteUrl} from '../site-url.js';
import {enemyPortrait,GAME_VERSION} from '../release.js';
import {referenceDefenderPortrait} from '../../ui/reference-portraits.js';
import {SIZE,cellKey} from '../core/grid.js';
import {MazePlanner} from './maze-planner.js';
import {currentEnemyRoute,createRouteOverlay,animateRouteOverlay,disposeRouteOverlay} from './route-overlay.js';
import {compassBearing,panCameraFromKeys} from './navigation.js';
import {configureTouchControls,PointerTapGesture,SelectedTowerDoubleTap,cancelPointerGesture} from './touch-input.js';
import {upcomingInvader} from './warcamp-preview.js';
import {BorderlandMeadow} from './borderland-meadow.js';
import {interiorGrid} from './terrain.js';
import {readTowerStats as towerStats,supportBonuses,combatTowerStats,offensiveAuraRange,distance} from '../core/math.js';
import {statusEffectAllowed} from '../core/combat-rules.js';

const HALF=(SIZE-1)/2;
const v3=(x,y,z)=>new THREE.Vector3(x-HALF,y,z-HALF);
const towerDeck=tower=>foundryDeckHeight(foundryLevel(tower?.family));
export class Battlefield {
  constructor(container,game,onTile) {
    this.container=container;this.game=game;this.onTile=onTile;this.time=0;this.models=new Map();this.enemies=new Map();this.shots=new Map();this.effects=[];this.templates=new Map();this.imported=new Map();this.enemyTemplates=new Map();this.showPath=true;this.showGrid=true;this.showRanges=false;this.hover=null;this.pathRevision=-1;this.keys=new Set();this.shake=0;
    this.corpses=new Map();this.disposed=false;
    this.renderBudget=renderBudget({pixelRatio:globalThis.devicePixelRatio,coarsePointer:!!window.matchMedia?.('(pointer: coarse)').matches,platform:globalThis.navigator?.platform,maxTouchPoints:globalThis.navigator?.maxTouchPoints});
    this.assetLoads=new AssetLoadQueue(this.renderBudget.assetConcurrency);
    const enemyGLTF=new GLTFLoader();
    this.enemyLoader=new EnemyModelLoader({
      load:entry=>this.assetLoads.run(()=>import.meta.env?.PROD&&entry.file.includes('approved-enemies-v6/')?loadPackedModel(enemyGLTF,{...entry,sha256:entry.assetSha256,packedFile:(entry.file.startsWith('assets/')?'':'assets/geometric/')+entry.file+'.gz'}):enemyGLTF.loadAsync(geometricEntryUrl(entry))),
      concurrency:this.renderBudget.enemyConcurrency,cacheSize:this.renderBudget.touch?0:4,
      install:(entry,asset)=>{asset.scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});return installEnemyTemplate(this,entry,asset.scene);},
      release:(key,asset)=>{if(this.enemyTemplates.get(key)===asset.scene)this.enemyTemplates.delete(key);disposeGeometricResources(asset.scene);},
      // Protect every actual borrower, including the last rendered frame and
      // the camp preview, until its private actor has been removed/disposed.
      protectedKeys:()=>retainedEnemyModelKeys(this.game,{figures:this.enemies.values(),corpses:this.corpses.values(),preview:this.campPreview}),
      onFailure:(entry,error)=>console.warn(`Enemy model could not load: ${entry.file}`,error),
    });
    this.defenderRecoveryAt=0;this.defenderManifestRetryAt=Infinity;this.defenderManifestAttempts=0;
    const defenderGLTF=new GLTFLoader();
    this.defenderLoader=new DefenderModelLoader({
      load:(entry,{preload=false}={})=>this.assetLoads.run(()=>entry.packedFile?loadPackedModel(defenderGLTF,entry):defenderGLTF.loadAsync(geometricEntryUrl(entry)),{priority:preload?10:0}),
      concurrency:this.renderBudget.defenderConcurrency,maxCachedUnused:this.renderBudget.maxCachedUnused,maxWarm:8,
      protectedKeys:()=>new Set([...this.models.values()].map(model=>model.modelKey).filter(Boolean)),
      release:(key,asset)=>{if(this.imported.get(key)===asset.scene)this.imported.delete(key);disposeDecodedGeometricAsset(asset);},
      install:(entry,asset)=>{
        asset.scene.traverse(object=>{if(object.isMesh)object.castShadow=object.receiveShadow=true;});
        return installDefenderTemplate(this,entry,asset.scene,asset.animations);
      },
      isDisposed:()=>this.disposed,
      isNeeded:key=>this.entryDefenderKeys?.has(key)||this.game.towers.some(tower=>defenderTemplateKey(tower,this.game.data.towers)===key),
      onFailure:(entry,error)=>console.warn(`Defender model could not load: ${entry.file}`,error),
      onStateChange:()=>this.queueDefenderRefresh(),
    });
    this.reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.compass=container.parentElement.querySelector('.map-compass');
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#9bbcc1');this.scene.fog=new THREE.Fog('#9bbcc1',88,155);
    this.wallInstances=new WallInstances(this.scene);
    this.standardMaterials=new Map();
    this.standardWind={value:-1};
    this.standardGust={value:0};
    this.standardDepth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
    this.standardDepth.onBeforeCompile=shader=>applyStandardWind(shader,this.standardWind,this.standardGust);
    this.mvpAwards=new MvpAwardEffects(this.scene,{position:v3,elevation:t=>towerDeck(t)-foundryDeckHeight(0),reducedMotion:()=>!!this.reducedMotion?.matches});
    this.defenderPauseMarkers=new DefenderPauseMarkers(container,{name:tower=>this.game.data.towers[tower.family]?.name||`Defender #${tower.id}`});
    this.camera=new THREE.PerspectiveCamera(38,1,0.1,210);this.camera.position.set(7,53,41);
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(this.renderBudget.pixelRatio);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.18;container.append(this.renderer.domElement);
    this.webglDiagnostics=observeWebGLContext(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label','3D battlefield. Tap to place or select; drag one finger to pan; use two fingers to rotate or pinch to zoom.');this.renderer.domElement.tabIndex=0;
    this.defenderLoadingStatus=document.createElement('div');this.defenderLoadingStatus.className='defender-loading-status';this.defenderLoadingStatus.hidden=true;
    this.defenderLoadingLabel=document.createElement('span');this.defenderLoadingLabel.setAttribute('role','status');this.defenderLoadingLabel.setAttribute('aria-live','polite');
    this.defenderRetryButton=document.createElement('button');this.defenderRetryButton.type='button';this.defenderRetryButton.textContent='Retry';this.defenderRetryButton.setAttribute('aria-label','Retry loading defender models');
    this.defenderRetryButton.addEventListener('click',()=>this.retryDefenderModels());this.defenderLoadingStatus.append(this.defenderLoadingLabel,this.defenderRetryButton);container.append(this.defenderLoadingStatus);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.target.set(1,1,-1);this.controls.enableDamping=true;this.controls.dampingFactor=0.09;this.controls.minDistance=12;this.controls.maxDistance=130;this.controls.maxPolarAngle=Math.PI*0.43;this.controls.minPolarAngle=Math.PI*0.12;this.controls.mouseButtons={LEFT:null,MIDDLE:THREE.MOUSE.ROTATE,RIGHT:THREE.MOUSE.PAN};configureTouchControls(this.controls);
    this.scene.add(new THREE.HemisphereLight('#e0eee0','#465847',2));
    const sun=new THREE.DirectionalLight('#fff0cc',3.4);sun.position.set(-18,38,13);sun.castShadow=true;sun.shadow.mapSize.set(this.renderBudget.shadowMapSize,this.renderBudget.shadowMapSize);sun.shadow.camera.left=-35;sun.shadow.camera.right=35;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;sun.shadow.camera.far=100;sun.shadow.normalBias=0.04;sun.shadow.bias=-0.0001;this.sun=sun;this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight('#b2c6c6',0.25));
    const desktop=container.clientWidth>=1200&&!window.matchMedia?.('(pointer: coarse)').matches,targetHeight=e=>(e?.flying?.8:0)+(e?.boss?1.4:1)*BATTLEFIELD_UNIT_SCALE*enemyPresentationMultiplier(e);
    this.combatEffects=new CombatEffects(this.scene,{position:v3,sourceHeight:t=>towerDeck(t)+1.5*BATTLEFIELD_UNIT_SCALE,targetHeight,getStats:t=>towerStats(t,this.game.data),getKeepPosition:()=>{const keep=this.game.grid.checkpoints.at(-1);return v3(keep.x,1.6,keep.z);},getMuzzle:(source,out,options)=>attackMuzzle(this.models.get(source?.id)?.attack,out,options),camera:()=>this.camera,getViewport:()=>({height:this.container.clientHeight}),getSimulationTime:()=>this.game.combat.elapsed,isVisible:e=>this.game.combat.isRevealed(e),reducedMotion:()=>!!this.reducedMotion?.matches,maxDetailed:desktop?192:96,maxProjectiles:desktop?144:64,maxEffects:desktop?48:32,maxBreaths:desktop?8:4});
    this.combatStatusVfx=new CombatStatusVfx(this.scene,{position:v3,targetHeight,camera:()=>this.camera,getViewport:()=>({height:this.container.clientHeight}),isVisible:e=>this.game.combat.isRevealed(e),getTime:()=>this.game.combat.elapsed,reducedMotion:()=>!!this.reducedMotion?.matches,maxInstances:desktop?512:256});
    this.commanderEffects=new CommanderEffects(this.scene,{position:v3,camera:()=>this.camera,reducedMotion:()=>!!this.reducedMotion?.matches,isVisible:target=>target.visible!==false,
      towerPoint:tower=>{const actor=this.models.get(tower.id)?.actor;if(!actor)return v3(tower.x,2.2,tower.z);actor.updateWorldMatrix(true,true);const box=new THREE.Box3().setFromObject(actor);return v3(tower.x,Number.isFinite(box.max.y)?box.max.y+.15:2.2,tower.z);},
      targetPoint:target=>{const figure=this.enemies.get(target.id)||this.corpses.get(target.id);if(!figure)return v3(target.x,targetHeight(target)+.15,target.z);figure.updateWorldMatrix(true,true);const box=new THREE.Box3().setFromObject(figure);return v3(target.x,Number.isFinite(box.max.y)?box.max.y+.08:targetHeight(target),target.z);},
    });
    this.supportEffects=new SupportEffects(this.scene,{position:v3,baseHeight:.15,pedestalHeight:0,elevation:towerDeck,reducedMotion:()=>!!this.reducedMotion?.matches,isVisible:e=>this.game.combat.isRevealed(e)});
    this.enemyAbilityEffects=new EnemyAbilityEffects(this.scene,{position:v3,camera:()=>this.camera,balance:()=>this.game.data.balance,isVisible:e=>this.game.combat.isRevealed(e),reducedMotion:()=>!!this.reducedMotion?.matches});
    this.enemyConcealmentEffects=new EnemyConcealmentEffects(this.scene,{position:v3,isVisible:e=>this.game.combat.isRevealed(e),reducedMotion:()=>!!this.reducedMotion?.matches});
    this.createEnvironment();this.createOverlays();this.maze=new MazePlanner(this);this.draftMarkers=new DraftMarkers(this.scene,this.container);this.commandMoveEffects=new CommandMoveEffects(this.scene,{position:v3});this.reservedDefenderEffects=new ReservedDefenderEffects(this.scene,{position:v3});
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.plane=new THREE.Plane(new THREE.Vector3(0,1,0),-0.03);this.tapGesture=new PointerTapGesture();this.doubleTap=new SelectedTowerDoubleTap();
    this.clearPointer=()=>{this.hover=null;this.hoverEnemy=null;this.cursor.visible=false;this.ghost.visible=false;this.maze.endStroke();};
    this.renderer.domElement.addEventListener('pointerdown',e=>{
      this.tapGesture.start(e);
      if(e.pointerType==='touch'){this.clearPointer();return;}
      if(this.maze.editing&&e.button===0){this.movePointer(e);this.maze.editor.begin();if(this.hover)this.maze.paint(this.hover.x,this.hover.z);}
    });
    this.renderer.domElement.addEventListener('pointermove',e=>{
      this.tapGesture.move(e);
      if(e.pointerType==='touch'){
        // This listener runs before OrbitControls' move listener. Small tap jitter
        // does not move the camera; a drag then pans from the original position.
        if(!this.tapGesture.navigating(e.pointerId))e.stopImmediatePropagation();
        return;
      }
      this.movePointer(e);if(this.maze.editing&&e.buttons===1&&this.hover)this.maze.paint(this.hover.x,this.hover.z);
    });
    this.renderer.domElement.addEventListener('pointerleave',this.clearPointer);
    this.renderer.domElement.addEventListener('pointerup',e=>{
      const tap=this.tapGesture.end(e);
      if(this.maze.editing){
        if(e.pointerType==='touch'&&tap){this.movePointer(e);this.maze.editor.begin();if(this.hover)this.maze.paint(this.hover.x,this.hover.z);}
        this.maze.endStroke();
      }else if(tap){
        this.selectPointer(e);
      }else this.doubleTap.clear();
      if(e.pointerType==='touch')this.clearPointer();
    });
    const cancelPointer=e=>cancelPointerGesture(e,this.tapGesture,this.doubleTap,this.clearPointer);
    this.renderer.domElement.addEventListener('pointercancel',cancelPointer);
    this.renderer.domElement.addEventListener('lostpointercapture',cancelPointer);
    this.renderer.domElement.addEventListener('click',e=>{if(this.tapGesture.suppressClick(e)){e.preventDefault();e.stopPropagation();}},true);
    this.cancelInput=()=>{this.tapGesture.clear();this.doubleTap.clear();this.clearPointer();};window.addEventListener('blur',this.cancelInput);
    this.renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);this.resize();
    this.unsubscribe=game.on((type,payload)=>this.event(type,payload));
    this.createGraphicsRecovery();
    this.sync();
  }
  createGraphicsRecovery(){
    const notice=document.createElement('div');notice.className='graphics-recovery-notice';notice.hidden=true;
    const box=document.createElement('div'),title=document.createElement('strong'),message=document.createElement('p'),resume=document.createElement('button'),details=document.createElement('details'),summary=document.createElement('summary'),report=document.createElement('pre');
    summary.textContent='Error details';details.append(summary,report);details.hidden=true;
    box.setAttribute('role','status');box.setAttribute('aria-live','polite');resume.type='button';resume.textContent='Resume game';resume.addEventListener('click',()=>this.contextRecovery.fault?this.contextRecovery.retry():this.contextRecovery.resume());box.append(title,message,resume,details);notice.append(box);this.container.append(notice);this.graphicsNotice=notice;
    this.contextRecovery=new GraphicsRecovery(this.renderer.domElement,this.game,{
      onLost:()=>{
        this.cancelInput?.();this.assetLoads.setSuspended(true);this.defenderLoader.setSuspended(true);this.defenderLoader.maxCachedUnused=0;this.defenderLoader.setWarmKeys([]);this.defenderLoader.trim();this.enemyLoader.cacheSize=0;this.enemyLoader.trim();
        try{recordGraphicsIncident(globalThis.localStorage,{version:GAME_VERSION,faction:this.game.data.factionId,wave:this.game.round,at:new Date().toISOString(),defenders:this.defenderLoader.snapshot(),enemyTemplates:this.enemyTemplates.size,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,pixelRatio:this.renderer.getPixelRatio()});}catch{}
      },
      onRestored:()=>{
        const budget=renderBudget({pixelRatio:globalThis.devicePixelRatio,recovering:true});this.renderer.setPixelRatio(budget.pixelRatio);this.sun.shadow.map?.dispose();this.sun.shadow.map=null;this.sun.shadow.mapSize.set(budget.shadowMapSize,budget.shadowMapSize);this.sun.shadow.needsUpdate=true;
        this.assetLoads.concurrency=1;this.defenderLoader.concurrency=1;this.assetLoads.setSuspended(false);this.defenderLoader.setSuspended(false);this.sync();
      },
      onFault:fault=>{
        this.cancelInput?.();this.assetLoads.setSuspended(true);this.defenderLoader.setSuspended(true);
        const incident={version:GAME_VERSION,faction:this.game.data.factionId,wave:this.game.round,at:new Date().toISOString(),kind:'frame-error',...fault,models:[...this.models.values()].map(v=>v.modelKey).filter(Boolean).slice(0,32)};
        report.textContent=JSON.stringify(incident,null,2);try{recordGraphicsIncident(globalThis.localStorage,incident);}catch{}console.error('The game frame was interrupted.',fault.stage,fault.message,fault.stack);
      },
      onStateChange:(state,fault)=>{
        notice.hidden=state==='ready';resume.hidden=state!=='restored'&&(state!=='fault'||!fault?.recoverable);details.hidden=!fault;resume.textContent=state==='fault'?'Try recovering battlefield':'Resume game';
        title.textContent=state==='lost'?'Graphics interrupted':state==='fault'?'Game interrupted':state==='recovering'?'Recovering battlefield':'Battlefield recovered';
        message.textContent=state==='lost'?'The game is paused while the battlefield recovers.':state==='fault'?fault?.recoverable?'The game is paused after an unexpected error. Try recovering the battlefield.':'An unexpected game error interrupted this run. Start a new run from the game menu. Error details are available below.':state==='recovering'?'Checking the battlefield. The game remains paused.':'Your game is still paused. Continue when you are ready.';
        if(state==='recovering'){this.assetLoads.setSuspended(false);this.defenderLoader.setSuspended(false);}
      },
    });
  }
  async loadAssets() {
    await Promise.all([this.loadMeadow(),this.loadDefenders(),this.loadEnemies()]);
  }
  async prepareOpening(){
    const defenderKeys=new Set(this.game.towers.map(tower=>defenderTemplateKey(tower,this.game.data.towers)).filter(Boolean));
    for(const key of this.openingDefenderKeys())defenderKeys.add(key);
    this.entryDefenderKeys=defenderKeys;
    try{
      await this.loadAssets();
      if(!this.meadow.ready)throw Error('The battlefield scenery could not be loaded. Continue your defense to retry.');
      const [defenders,enemies]=await Promise.all([
        Promise.all([...defenderKeys].map(key=>this.defenderLoader.requestKey(key))),
        this.enemyLoader.waitFor(neededEnemyModelKeys(this.game)),
      ]);
      if([...defenders,...enemies].includes(false))throw Error('Some battlefield models could not be loaded. Continue your defense to retry.');
      this.sync();
      this.renderer.render(this.scene,this.camera);
    }finally{this.entryDefenderKeys=null;}
  }
  async loadMeadow(){
    if(this.disposed)return;
    this.mapUnavailable=false;
    try{
      const loader=new GLTFLoader();
      await this.meadow.load((_url,path)=>this.assetLoads.run(()=>loadBattlefieldScenery(loader,path),{priority:path.includes('borderland-meadow')?-10:3}));
      if(!this.disposed)this.meadow.sync(this.game.grid,currentEnemyRoute(this.game).points);
    }catch(error){
      if(this.disposed)return;
      console.warn('Borderland Meadow could not load.',error);this.mapUnavailable=true;
    }
    if(!this.disposed)this.updateDefenderLoadingStatus();
  }
  async loadEnemies(){
    if(this.enemyManifestLoading||this.disposed)return;
    this.enemyManifestLoading=true;
    try{
      const entries=await fetchGeometricEntries('geometric-enemies.json');
      if(this.disposed)return;
      this.enemyLoader.index(entries);this.requestEnemyModels();
    }catch(error){if(!this.disposed)console.warn('Geometric enemy assets unavailable.',error);}finally{this.enemyManifestLoading=false;}
  }
  requestEnemyModels(){this.enemyLoader.request(neededEnemyModelKeys(this.game));}
  async loadDefenders() {
    if(this.defenderManifestLoading||this.disposed)return;
    this.defenderManifestLoading=true;this.defenderManifestAttempts=(this.defenderManifestAttempts||0)+1;
    // Indexing alone does not decode the roster. Exact portraits cover any
    // later recruit whose approved model is still loading.
    try {
      const rosters=this.game.data.defenderAssets?[{status:'fulfilled',value:this.game.data.defenderAssets}]:await Promise.allSettled(['geometric-defenders.json','geometric-champions.json'].map(fetchGeometricEntries));
      if(this.disposed)return;
      const entries=rosters.flatMap(result=>result.status==='fulfilled'?result.value:[]);
      for(const result of rosters)if(result.status==='rejected')console.warn('Geometric roster unavailable.',result.reason);
      this.defenderLoader.index(entries.filter(entry=>entry.kind==='tower'&&this.game.data.towers[entry.family]).map(currentDefenderModel));
      for(const tower of this.game.towers)this.defenderLoader.requestTower(tower,this.game.data.towers);
      this.warmDefenders?.();
      this.defenderManifestRetryAt=rosters.some(result=>result.status==='rejected')&&this.defenderManifestAttempts<3?Date.now()+15000*this.defenderManifestAttempts:Infinity;
    }catch(error){
      if(!this.disposed){console.warn('Defender assets unavailable.',error);if(!this.defenderLoader.indexed)this.defenderLoader.index([]);this.defenderManifestRetryAt=this.defenderManifestAttempts<3?Date.now()+15000*this.defenderManifestAttempts:Infinity;}
    }finally{this.defenderManifestLoading=false;}
  }
  queueDefenderRefresh(){
    if(this.disposed||this.defenderRefreshPending)return;
    this.defenderRefreshPending=true;
    queueMicrotask(()=>{this.defenderRefreshPending=false;if(!this.disposed)this.sync();});
  }
  openingDefenderKeys(){
    if(!this.game.data.defenderAssets||this.game.round!==1||this.game.phase!=='build')return [];
    return this.game.data.defenderAssets.filter(entry=>entry.tier===1&&!this.game.data.towers[entry.family].advanced).map(entry=>entry.family+':1');
  }
  warmDefenders(){
    const opening=this.openingDefenderKeys();
    this.defenderLoader?.setWarmKeys(opening.length?opening:defenderWarmPlan(this.game));
  }
  recoverDefenderModels(now=Date.now()){
    if(this.disposed||now<(this.defenderRecoveryAt||0))return;
    this.defenderRecoveryAt=now+1000;
    this.warmDefenders?.();
    for(const tower of this.game.towers){
      const key=defenderTemplateKey(tower,this.game.data.towers);
      if(key&&!this.imported.has(key))this.defenderLoader.requestTower(tower,this.game.data.towers);
    }
    if(now>=this.defenderManifestRetryAt)void this.loadDefenders();
  }
  retryDefenderModels(){
    if(this.disposed)return;
    if(this.mapUnavailable)void this.loadMeadow();
    this.defenderManifestAttempts=0;
    for(const tower of this.game.towers){
      const key=defenderTemplateKey(tower,this.game.data.towers);
      if(key&&!this.imported.has(key))this.defenderLoader.retryTower(tower,this.game.data.towers);
    }
    void this.loadDefenders();
  }
  updateDefenderLoadingStatus(){
    if(!this.defenderLoadingStatus)return;
    let unavailable=0;
    for(const tower of this.game.towers){
      const key=defenderTemplateKey(tower,this.game.data.towers);if(!key||this.imported.has(key))continue;
      if(this.defenderLoader.statusFor(tower,this.game.data.towers)==='unavailable')unavailable++;
    }
    this.defenderLoadingStatus.hidden=unavailable===0&&!this.mapUnavailable;
    this.defenderLoadingLabel.textContent=this.mapUnavailable?'Battlefield scenery unavailable':'Defender appearance unavailable';
    this.defenderRetryButton.hidden=unavailable===0&&!this.mapUnavailable;
    this.defenderRetryButton.ariaLabel=this.mapUnavailable?'Retry loading battlefield scenery':'Retry loading defender models';
  }
  createEnvironment() {
    this.meadow=new BorderlandMeadow(this.scene,this.game.grid,this.game.factionId);
    this.updateCampPreview();
    this.grid=interiorGrid(SIZE);this.grid.position.y=0.045;this.grid.material.transparent=true;this.grid.material.opacity=0.14;this.grid.material.depthWrite=false;this.scene.add(this.grid);
  }
  createOverlays() {
    this.cursor=new THREE.Mesh(new THREE.PlaneGeometry(0.96,0.96),new THREE.MeshBasicMaterial({color:'#aedeaa',transparent:true,opacity:0.45,depthWrite:false}));this.cursor.rotation.x=-Math.PI/2;this.cursor.visible=false;this.scene.add(this.cursor);
    this.range=new THREE.Mesh(new THREE.RingGeometry(0.985,1,80),new THREE.MeshBasicMaterial({color:'#e6ca88',transparent:true,opacity:0.55,side:THREE.DoubleSide,depthWrite:false}));this.range.rotation.x=-Math.PI/2;this.range.visible=false;this.scene.add(this.range);
    this.selectionRing=new THREE.Mesh(new THREE.RingGeometry(0.56,0.61,4),new THREE.MeshBasicMaterial({color:'#ffe4a1',side:THREE.DoubleSide,transparent:true,opacity:0.9}));this.selectionRing.rotation.set(-Math.PI/2,0,Math.PI/4);this.selectionRing.visible=false;this.scene.add(this.selectionRing);
    this.enemySelectionRing=createEnemySelectionRing();this.scene.add(this.enemySelectionRing);
    this.ghost=this.pedestal(0);
    this.ghost.traverse(mesh=>{if(mesh.isMesh){mesh.material=mesh.material.clone();mesh.material.transparent=true;mesh.material.opacity=.4;mesh.castShadow=false;}});
    this.ghost.visible=false;this.scene.add(this.ghost);
    this.pathGroup=new THREE.Group();this.scene.add(this.pathGroup);
    this.rangeGroup=new THREE.Group();this.scene.add(this.rangeGroup);
    this.healthBars=new THREE.Group();this.scene.add(this.healthBars);
    this.labels=document.createElement('div');this.labels.className='map-labels';this.container.append(this.labels);
    this.criticalHitLabels=new CriticalHitLabels(this.container,{half:HALF});
    this.labelItems=[{x:-24.5,z:-14,title:'ORC WARCAMP',className:'enemy',height:4.5},{x:32.6,z:3.4,title:'THE LAST KEEP',className:'keep',height:11.9},...this.game.grid.checkpoints.slice(1,-1).map((p,i)=>({x:p.x-HALF,z:p.z-HALF,title:CHECKPOINT_ROMAN_LABELS[i],className:'checkpoint-label',height:1.05}))].map(p=>{const el=document.createElement('span');el.className=`map-label ${p.className}`;el.textContent=p.title;this.labels.append(el);return {...p,el};});
  }
  updateCampPreview(){
    const enemy=upcomingInvader(this.game),key=enemy?`${enemy.previewRound}:${enemy.type}:${enemy.visualAsset||enemy.model||''}`:'none';
    if(key===this.previewKey)return;this.previewKey=key;
    if(this.campPreview){disposeEnemyFigure(this.campPreview);this.campPreview.removeFromParent();this.campPreview=null;}
    if(!enemy)return;
    const figure=enemyFigure(enemy,this.enemyTemplates);figure.name=`Wave ${enemy.previewRound}: ${enemy.name}`;
    const height=new THREE.Box3().setFromObject(figure).getSize(new THREE.Vector3()).y;
    figure.scale.setScalar(THREE.MathUtils.clamp(2.35/Math.max(.5,height),.55,1.7)*.8*enemyPresentationMultiplier(enemy));
    figure.userData.previewEnemy=enemy;figure.position.y=enemy.flying?.5:0;figure.rotation.y=-Math.PI/2;
    this.meadow.previewAnchor.add(figure);this.campPreview=figure;
  }
  pedestal(level,obstacles=[]){
    const faction=this.game.factionId||'crown',key=`foundry:${faction}:${level}`;
    if(!this.templates.has(key)){
      this.foundryStone??=createFoundryStoneMap();
      const crown=foundryCrown(level,this.foundryStone,faction);
      const pennants=crown.getObjectByName('Foundry cloth');
      if(pennants&&this.standardWind){
        pennants.material.onBeforeCompile=shader=>applyStandardWind(shader,this.standardWind,this.standardGust);
      }
      this.templates.set(key,crown);
    }
    const foundation=mountFoundryStandards(this.templates.get(key).clone(true),level,obstacles,length=>{
      const standardKey=`${key}:standard:${length}`;
      if(!this.templates.has(standardKey)){
        if(this.standardMaterials&&!this.standardMaterials.has(faction)){
          this.standardMaterials.set(faction,loadStandardMaterial(faction,this.renderer.capabilities.getMaxAnisotropy(),this.standardWind,this.standardGust));
        }
        const standard=foundryStandard(faction,level,length,this.standardMaterials?.get(faction));
        this.templates.set(standardKey,standard);
      }
      return this.templates.get(standardKey);
    });
    for(const surface of foundation.children){
      if(surface.geometry?.hasAttribute('clothWind'))surface.customDepthMaterial=this.standardDepth;
    }
    return foundation;
  }
  template(t,mask) {
    if(t.state==='ruin'){mask??=wallConnections(t,this.game.towers);const key='wall:'+mask;if(!this.templates.has(key))this.templates.set(key,castleWallModel(mask));return this.templates.get(key);}
    const key=defenderTemplateKey(t,this.game.data.towers);
    if(key&&this.imported.has(key))return this.imported.get(key);
    this.defenderLoader.requestTower(t,this.game.data.towers);
    const status=this.defenderLoader.statusFor(t,this.game.data.towers)==='unavailable'?'unavailable':'loading',portrait=this.defenderLoader.entries?.get(key)?.portrait;
    const markerKey=`defender-marker:${status}:${portrait||''}`;
    if(!this.templates.has(markerKey))this.templates.set(markerKey,defenderLoadingTemplate(status,portrait));
    return this.templates.get(markerKey);
  }
  sync() {
    if(this.contextRecovery?.blocked)return;
    this.warmDefenders?.();
    this.updateCampPreview();
    const ids=new Set(this.game.towers.map(t=>t.id));
    const masonryHeights=new Map();
    for(const tower of this.game.towers)if(hasWallFoundation(tower))
      masonryHeights.set(cellKey(tower.x,tower.z),tower.state==='ruin'?0:foundryLevel(tower.family));
    const heightAt=(x,z)=>masonryHeights.get(cellKey(x,z));
    for(const [id,value]of this.models)if(!ids.has(id)){disposeAttack(value.attack);disposeRankAdornment(value.actor);disposeDefenderInstance(value.actor);this.scene.remove(value.object);this.models.delete(id);}
    for(const t of this.game.towers) {
      const mask=wallConnections(t,this.game.towers);
      const level=t.state==='ruin'?0:foundryLevel(t.family);
      const obstacles=standardObstacles(t,level,this.game.factionId,mask,heightAt);
      const source=this.template(t,mask),modelKey=defenderTemplateKey(t,this.game.data.towers),status=t.state==='ruin'?'wall':source.userData.defenderModelStatus||'ready',ready=status==='ready';
      const signature=`${t.family}:${t.tier}:${t.state}:${t.upgrades||0}:${mask}:${obstacles.join(',')}:${status}`;let value=this.models.get(t.id);
      if(!value||value.signature!==signature||!ready&&status!=='wall'&&value.markerTemplate!==source){
        if(value){disposeAttack(value.attack);disposeRankAdornment(value.actor);disposeDefenderInstance(value.actor);this.scene.remove(value.object);}
        const object=new THREE.Group(),actor=cloneDefenderTemplate(source);
        actor.userData.defenderModelKey=modelKey;
        if(ready){applyDefenderClassificationScale(actor,t.family);scaleBattlefieldUnit(actor);}
        if(t.state!=='ruin'){
          const foundation=this.pedestal(level,obstacles);
          if(mask){
            const links='wall-links:'+mask;
            if(!this.templates.has(links))this.templates.set(links,wallLinkModel(mask));
            foundation.add(this.templates.get(links).clone(true));
          }
          object.add(foundation);actor.position.y=foundation.userData.deckHeight;
        }
        object.add(actor);object.position.copy(v3(t.x,0,t.z));this.scene.add(object);
        actor.rotation.y=t.state==='ruin'||actor.userData.factionAttackEntry?.modelFacing==='-Z'?0:Math.PI;
        if(ready&&t.tier===6)actor.add(rankAdornment(6));
        value={object,actor,signature,tower:t,modelKey,markerTemplate:!ready&&status!=='wall'?source:null,modelStatus:t.state==='ruin'?'wall':ready?'ready':actor.userData.defenderModelStatus,siege:!ready||t.state==='reserved'?null:siegeRig(actor),attack:!ready||['ruin','reserved'].includes(t.state)?null:attackRig(actor,t.family,towerStats(t,this.game.data)),hero:ready&&this.game.data.towers[t.family]?.unitKind!=='siege'&&!['ruin','reserved'].includes(t.state),phase:t.id*1.7};this.models.set(t.id,value);
      }
      // A Command Move retains identities and often the same wall-connection
      // signature. Position must still follow the authoritative board object.
      value.object.position.copy(v3(t.x,0,t.z));
    }
    if(this.wallInstances){const masonry=[];for(const value of this.models.values())value.object.traverse(node=>{if(node.isMesh&&node.userData.castleMasonry)masonry.push(node);});this.wallInstances.sync(masonry);}
    this.defenderLoader?.trim();
    const liveMarkers=new Set([...this.models.values()].filter(model=>['unavailable','loading'].includes(model.modelStatus)).map(model=>model.markerTemplate));
    for(const [key,template]of this.templates)if(key.startsWith('defender-marker:')&&!liveMarkers.has(template)){this.templates.delete(key);disposeGeometricResources(template);}
    this.updateDefenderLoadingStatus();
    this.draftMarkers.sync(this.game,this.models);
    this.commandMoveEffects.sync(this.game);
    this.reservedDefenderEffects.sync(this.game,this.models);
    const routeState=currentEnemyRoute(this.game),routeRevision=`${this.game.grid.revision}:${this.game.round}:${this.game.phase}:${routeState.flying}`;
    if(this.pathRevision!==routeRevision){this.pathRevision=routeRevision;this.rebuildPath(routeState);}
    const selected=this.game.selection;
    this.supportEffects.sync(this.game.towers,this.game.data,{selected,combat:this.game.phase==='combat'?this.game.combat:null,phase:this.game.phase});
    this.selectionRing.visible=!!selected;
    syncEnemySelectionRing(this.enemySelectionRing,this.game.enemySelection,this.enemies.get(this.game.selectedEnemy));
    if(selected)this.selectionRing.position.copy(v3(selected.x,0.065,selected.z));
    this.range.visible=!!selected&&!['ruin','reserved'].includes(selected.state);
    if(this.range.visible){this.range.position.copy(v3(selected.x,0.07,selected.z));this.range.scale.setScalar(combatTowerStats(selected,this.game.towers,this.game.data).stats.range);}
    this.grid.visible=this.showGrid&&this.game.phase!=='combat';
    this.pathGroup.visible=this.showPath&&!this.maze.editing;
    this.maze.sync();
    this.ghost.visible=false;
    if(this.showRanges)this.rebuildRanges();else this.rangeGroup.visible=false;
  }
  rebuildPath(state=currentEnemyRoute(this.game)) {
    this.meadow?.sync(this.game.grid,state.points);
    disposeRouteOverlay(this.pathGroup);this.pathGroup.add(createRouteOverlay(state.points,{flying:state.flying}));
  }
  rebuildRanges() {
    this.rangeGroup.children.slice().forEach(o=>{this.rangeGroup.remove(o);o.geometry.dispose();o.material.dispose();});
    for(const t of this.game.towers.filter(t=>t.state==='active')){const m=new THREE.Mesh(new THREE.RingGeometry(0.985,1,48),new THREE.MeshBasicMaterial({color:this.game.data.towers[t.family].color,transparent:true,opacity:0.22,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.copy(v3(t.x,0.06,t.z));m.scale.setScalar(combatTowerStats(t,this.game.towers,this.game.data).stats.range);this.rangeGroup.add(m);}this.rangeGroup.visible=true;
  }
  selectPointer(e){
    this.movePointer(e);
    if(this.hoverEnemy!=null){this.doubleTap.clear();this.game.selectEnemy(this.hoverEnemy);return;}
    if(this.hover){
      const tower=this.game.towers.find(t=>t.x===this.hover.x&&t.z===this.hover.z);
      if(this.onDraftTarget?.(tower?.id)){this.doubleTap.clear();return;}
      const confirm=tower&&this.doubleTap.tap(tower.id,e,{selected:this.game.selected===tower.id,eligible:!this.game.commandMove?.active&&this.game.phase==='select'&&tower.state==='draft'&&tower.round===this.game.round});
      if(confirm)this.game.keep();else this.onTile(this.hover.x,this.hover.z);
      if(!tower)this.doubleTap.clear();
    }else this.doubleTap.clear();
  }
  movePointer(e) {
    const rect=this.renderer.domElement.getBoundingClientRect();this.pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);this.raycaster.setFromCamera(this.pointer,this.camera);
    this.hoverEnemy=this.maze.editing?null:pointedEnemy(this.raycaster,this.enemies,this.game,{occluders:[...this.models.values()].map(model=>model.object)});
    if(this.hoverEnemy!=null){this.hover=null;this.cursor.visible=false;this.ghost.visible=false;this.renderer.domElement.style.cursor='pointer';return;}
    const p=new THREE.Vector3();if(!this.raycaster.ray.intersectPlane(this.plane,p)){this.hover=null;this.cursor.visible=false;this.ghost.visible=false;return;}
    const hitId=this.maze.editing?null:pointedTower(this.raycaster,this.models),hitTower=hitId==null?null:this.game.towers.find(t=>t.id===hitId);
    const x=hitTower?.x??Math.round(p.x+HALF),z=hitTower?.z??Math.round(p.z+HALF);
    if(!this.game.grid.inside(x,z)){this.cursor.visible=false;this.ghost.visible=false;this.hover=null;return;}
    const revision=`${this.game.grid.revision}:${this.game.activeDraw}:${this.game.phase}:${this.game.commandMove?.active}:${this.game.commandMove?.defenderId}`;
    if(this.hover?.x===x&&this.hover?.z===z&&this.hover?.rev===revision)return;
    this.hover={x,z,rev:revision};
    if(this.maze.editing){this.cursor.position.copy(v3(x,.065,z));this.cursor.visible=true;this.cursor.material.color.set(this.maze.brush==='erase'?'#ef997d':'#83e2ed');this.ghost.visible=false;this.renderer.domElement.style.cursor='crosshair';return;}
    if(this.game.commandMove?.active){
      const tower=hitTower||this.game.towers.find(t=>t.x===x&&t.z===z),source=this.game.commandMove.eligibleDefenders.includes(tower),wall=this.game.commandMove.canTarget(tower?.id);
      this.cursor.position.copy(v3(x,.085,z));this.cursor.visible=true;this.cursor.material.color.set(wall?'#78e3ce':source?'#75bafa':'#d75b47');this.ghost.visible=false;this.renderer.domElement.style.cursor=source||wall?'pointer':'not-allowed';return;
    }
    const valid=this.game.phase==='build'&&this.game.grid.canPlace(x,z).ok;
    this.cursor.position.copy(v3(x,0.065,z));this.cursor.visible=true;this.cursor.material.color.set(valid?'#bbe3a2':this.game.grid.type(x,z)==='occupied'?'#eed69b':'#d75b47');
    this.renderer.domElement.style.cursor=this.game.grid.type(x,z)==='occupied'?'pointer':valid?'crosshair':'not-allowed';
    this.ghost.visible=false;
    if(valid&&this.game.draft.draws[this.game.activeDraw]){this.ghost.position.copy(v3(x,0,z));this.ghost.visible=true;}
  }
  event(type,payload) {
    this.commanderEffects?.event(type,payload);
    this.combatStatusVfx?.event(type,payload);
    if(type==='mvp-awarded')this.mvpAwards?.award(payload,this.time);
    this.criticalHitLabels?.event(type,payload);
    if(type==='change')this.sync();
    if(['spawn','death','leak'].includes(type)){
      const state=currentEnemyRoute(this.game),revision=`${this.game.grid.revision}:${this.game.round}:${this.game.phase}:${state.flying}`;
      if(this.pathRevision!==revision){this.pathRevision=revision;this.rebuildPath(state);this.maze.sync();}
    }
    if(type==='wave-complete'){this.clearCorpses();this.enemyAbilityEffects?.clear();this.combatEffects.clear();}
    if(type==='won'||type==='lost'){this.enemyAbilityEffects?.clear();this.combatEffects.clear();}
    if(type==='shot'||type==='aura-attack'){
      const value=this.models.get(payload.source.id);
      if(value){
        const articulated=value.attack?.faction||value.attack?.native||value.attack?.geometric;
        // A dragon aura has its own jaw/target track. It must not redirect a
        // simultaneous lightning or staff attack toward a different enemy.
        if(!value.attack?.faction&&!(value.attack?.geometric&&type==='aura-attack'))value.actor.rotation.y=Math.atan2(payload.target.x-payload.source.x,payload.target.z-payload.source.z)+(!articulated&&['archer','thornwarden','verdantguard'].includes(payload.source.family)?Math.PI/2:Math.PI);
        triggerAttack(value.attack,articulated?{...payload,breath:type==='aura-attack',combatTime:this.game.combat.elapsed,visualRate:secretAttackContext(value.tower,this.game).rate,reducedMotion:!!this.reducedMotion?.matches}:payload);
        if(value.siege&&!value.attack?.geometric)value.siege.elapsed=0;
      }
    }
    this.combatEffects.event(type,payload);
    this.enemyAbilityEffects?.event(type,payload);
    if(['place','combine','keep'].includes(type)){const t=payload.tower;this.burst(t.x,t.z,type==='combine'?'#ead091':'#c7d4a8',type==='combine'?2.5:0.7,towerDeck(t));}
    if(type==='impact'&&payload.heavy&&payload.result?.effectiveDamage>0&&!this.reducedMotion?.matches)this.shake=0.075;
    if(type==='deflect'&&payload.visible!==false&&this.game.combat.isRevealed(payload.enemy))this.burst(payload.enemy.x,payload.enemy.z,'#a5dfdf',.5);
    if(type==='death'){
      const enemy=payload.enemy;let figure=this.enemies.get(enemy.id);
      if(payload.visible===false){if(figure){this.scene.remove(figure);disposeEnemyFigure(figure);this.enemies.delete(enemy.id);}return;}
      if(!figure){figure=scaleBattlefieldUnit(enemyFigure(enemy,this.enemyTemplates),enemy);figure.position.copy(v3(enemy.x,enemy.flying?.8:0,enemy.z));this.scene.add(figure);}
      figure.position.x=enemy.x-HALF;figure.position.z=enemy.z-HALF;
      figure.visible=true;this.enemies.delete(enemy.id);beginDeath(figure,enemy);this.corpses.set(enemy.id,figure);
      this.burst(enemy.x,enemy.z,'#bcc6a1',.35);
    }
    if(type==='leak'){this.burst(payload.enemy.x,payload.enemy.z,'#ff9a63',1.7);this.shake=0.12;}
  }
  burst(x,z,color,size,elevation=0) {
    const m=new THREE.Mesh(new THREE.RingGeometry(0.25,0.4,20),new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.7,side:THREE.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.copy(v3(x,elevation+.22,z));this.scene.add(m);this.effects.push({object:m,life:0.45,max:0.45,size});
  }
  resize(){const {width,height}=this.container.getBoundingClientRect();if(!width||!height||width===this.viewportWidth&&height===this.viewportHeight)return;this.viewportWidth=width;this.viewportHeight=height;this.renderer.setSize(width,height);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();if(!this.cameraFitted){this.resetCamera();this.cameraFitted=true;}}
  resetCamera(){const factor=THREE.MathUtils.clamp(1.1/this.camera.aspect,1,1.32);this.controls.target.set(1,1,-1);this.camera.position.set(1+6*factor,1+52*factor,-1+42*factor);this.controls.update();}
  tileScreen(x,z) {const p=v3(x,0.08,z).project(this.camera),r=this.renderer.domElement.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(-p.y+1)*r.height/2};}
  update(dt) {
    if(this.contextRecovery?.update()===false)return;
    if(this.game.developerMode&&this.frameFailureProbe){this.frameFailureProbe=false;throw Error('Developer graphics recovery check');}
    this.recoverDefenderModels();
    this.requestEnemyModels();
    this.time+=dt;this.mvpAwards?.update(this.time);this.draftMarkers.update(this.time,this.camera,this.container.clientHeight);
    if(this.standardWind){
      this.standardWind.value=this.reducedMotion?.matches?-1:this.time;
      this.standardGust.value=this.reducedMotion?.matches?0:standardGustStrength(this.time);
    }
    animateRouteOverlay(this.pathGroup,dt,{reducedMotion:!!this.reducedMotion?.matches,paused:this.game.phase==='combat'&&this.game.paused});
    const battleDt=this.game.paused?0:dt*this.game.speed;
    this.commanderEffects?.update(this.game.paused?0:dt);
    this.motionTime=this.game.combat.elapsed;
    if(this.campPreview){const enemy=this.campPreview.userData.previewEnemy;this.campPreview.position.y=(enemy.flying?.5:0)+animateEnemyMotion(this.campPreview,enemy,this.time,{moving:false,reducedMotion:!!this.reducedMotion?.matches});}
    for(const v of this.models.values())if(v.tower.state!=='reserved'){animateRank(v.object,this.time);}
    // Scenery follows real time, independently of wave speed and combat pause.
    this.meadow.update(this.reducedMotion?.matches?0:Math.min(dt,.12),this.camera,this.controls);
    for(const corpse of this.corpses.values()){animateDeath(corpse,battleDt);freezeSettledPose(corpse);}
    if(this.keys.size)panCameraFromKeys(this.keys,this.camera.position,this.controls.target,dt);
    if(this.keys.has('q')||this.keys.has('e')){const offset=this.camera.position.clone().sub(this.controls.target);offset.applyAxisAngle(new THREE.Vector3(0,1,0),dt*(this.keys.has('q')?0.75:-0.75));this.camera.position.copy(this.controls.target).add(offset);}
    this.controls.update();
    this.defenderPauseMarkers?.update(this.models,this.camera);
    this.reservedDefenderEffects.update(this.camera,this.container.clientHeight);
    const fogOffset=Math.max(0,this.camera.position.distanceTo(this.controls.target)-90);
    this.scene.fog.near=88+fogOffset;this.scene.fog.far=155+fogOffset;
    if(this.compass)this.compass.style.transform=`rotate(${compassBearing(this.camera.position,this.controls.target)}rad)`;
    const active=new Set(this.game.combat.enemies.map(e=>e.id));
    for(const [id,m]of this.enemies)if(!active.has(id)){this.scene.remove(m);disposeEnemyFigure(m);this.enemies.delete(id);}
    for(const e of this.game.combat.enemies){if(e.dead)continue;let m=this.enemies.get(e.id);if(!m){m=scaleBattlefieldUnit(enemyFigure(e,this.enemyTemplates),e);this.scene.add(m);this.enemies.set(e.id,m);const bg=new THREE.Mesh(new THREE.PlaneGeometry(0.7,0.065),new THREE.MeshBasicMaterial({color:'#232e24',depthTest:false}));const fill=new THREE.Mesh(new THREE.PlaneGeometry(0.67,0.045),new THREE.MeshBasicMaterial({color:e.boss?'#e2b362':'#94c888',depthTest:false}));bg.add(fill);fill.position.z=0.003;m.add(bg);m.userData.bar=bg;m.userData.fill=fill;const aura=createEnemyAura(e,m.userData.body);if(aura){m.add(aura);m.userData.aura=aura;}}
      const flying=e.flying?.8:0;const bob=animateEnemyMotion(m,e,this.motionTime,{reducedMotion:!!this.reducedMotion?.matches});m.position.copy(v3(e.x,flying+bob,e.z));const to=e.route[Math.min(e.pathIndex,e.route.length-1)];m.rotation.y=Math.atan2(to.x-e.x,to.z-e.z)+Math.PI;
      animateEnemyAura(m.userData.aura,this.motionTime,{reducedMotion:!!this.reducedMotion?.matches});
      animateEnemyCues(m,e,this.game.combat.elapsed,{reducedMotion:!!this.reducedMotion?.matches});
      m.visible=this.game.combat.isRevealed(e);
      if(m.userData.shards)m.userData.shards.children.forEach((s,i)=>s.visible=i<e.shields);m.userData.bar.position.set(0,m.userData.barHeight||1.28,0);m.userData.fill.material.color.set(e.cloaked?'#8295c4':e.boss?'#e2b362':'#94c888');m.userData.bar.quaternion.copy(m.quaternion).invert().multiply(this.camera.quaternion);m.userData.fill.scale.x=Math.max(0,e.hp/e.maxHp);m.userData.fill.position.x=-(1-e.hp/e.maxHp)*0.335;
    }
    this.enemyLoader.trim();
    syncEnemySelectionRing(this.enemySelectionRing,this.game.enemySelection,this.enemies.get(this.game.selectedEnemy));
    for(const value of this.models.values()){
      if(value.tower.state==='reserved'||value.modelStatus!=='ready')continue;
      const articulated=value.attack?.faction||value.attack?.native||value.attack?.geometric,context=articulated?secretAttackContext(value.tower,this.game):{};
      const idle=value.hero&&!articulated?Math.sin(this.time*2.8+value.phase)*.018:0;
      if(!articulated)animateBattlefieldIdleScale(value.actor,idle);
      if(!value.attack?.faction&&articulated&&(value.attack.native?.stage??value.attack.stage)!=='recovery'&&context.target)value.actor.rotation.y=Math.atan2(context.target.x-value.tower.x,context.target.z-value.tower.z)+Math.PI;
      if(!value.attack?.faction&&!value.attack?.geometric)animateSiege(value.siege,battleDt);
      animateAttack(value.attack,battleDt,this.motionTime,{...context,tower:value.tower,reducedMotion:!!this.reducedMotion?.matches});
      const melancholy=this.game.phase==='combat'&&(value.tower.melancholyUntil||0)>this.game.combat.elapsed;
      if(value.attack?.geometric)animateGeometricOrbits(value.actor,this.motionTime,{reducedMotion:!!this.reducedMotion?.matches,melancholy});
      else if(!value.attack?.faction&&this.game.data.towers[value.tower.family]?.secret)animateSecretChampion(value.actor,this.motionTime,{reducedMotion:!!this.reducedMotion?.matches,melancholy});
    }
    this.enemyAbilityEffects?.sync(this.game.combat.enemies,this.enemies,this.motionTime);
    this.enemyConcealmentEffects?.sync(this.game.combat.enemies,{time:this.motionTime,cosmeticTime:this.time,figures:this.enemies,active:this.game.phase==='combat'});
    this.enemyAbilityEffects?.update(battleDt);
    this.combatEffects.syncProjectiles(this.game.combat.projectiles,this.motionTime);this.combatEffects.update(battleDt,this.motionTime);
    this.criticalHitLabels?.update(battleDt,this.camera,this.container.clientWidth,this.container.clientHeight,{reducedMotion:!!this.reducedMotion?.matches,isRevealed:enemy=>this.game.combat.isRevealed(enemy)});
    this.supportEffects.sync(this.game.towers,this.game.data,{selected:this.game.selection,combat:this.game.phase==='combat'?this.game.combat:null,phase:this.game.phase,time:this.motionTime,orbitTime:this.time});
    const heatTargets=new Set();
    if(this.game.phase==='combat')for(const tower of this.game.towers){if(tower.state!=='active'||tower.attackPaused)continue;const stats=towerStats(tower,this.game.data);if(!stats.burnAura)continue;for(const enemy of this.game.combat.enemies)if(!enemy.dead&&this.game.combat.isRevealed(enemy)&&distance(tower,enemy)<=offensiveAuraRange(stats,'burn')&&statusEffectAllowed(enemy,'burn'))heatTargets.add(enemy.id);}
    this.combatStatusVfx.sync(this.game.phase==='combat'?this.game.combat.enemies:[],{states:this.supportEffects.enemyStates,figures:this.enemies,time:this.motionTime,heatTargets});
    for(const fx of this.effects){fx.life-=dt;fx.object.material.opacity=Math.max(0,fx.life/fx.max)*0.75;if(!fx.line)fx.object.scale.setScalar(0.5+(1-fx.life/fx.max)*fx.size*3);}
    this.effects=this.effects.filter(fx=>{if(fx.life>0)return true;this.scene.remove(fx.object);fx.object.geometry.dispose();fx.object.material.dispose();return false;});
    for(const p of this.labelItems){const v=new THREE.Vector3(p.x,p.height,p.z).project(this.camera);p.el.style.transform=`translate(${(v.x+1)*this.container.clientWidth/2}px,${(-v.y+1)*this.container.clientHeight/2}px) translate(-50%,-100%)`;p.el.style.display=Math.abs(v.x)>1||Math.abs(v.y)>1?'none':'';}
    if(this.shake>0){this.shake=Math.max(0,this.shake-dt);this.camera.position.y+=Math.sin(this.time*73)*this.shake*0.25;}
    this.renderer.render(this.scene,this.camera);
    if(this.game.developerMode){
      // Read-only diagnostics for reproducible developer reviews, never simulation input.
      const stamp=performance.now();this.reviewFrames??=[];
      if(this.reviewFrameAt)this.reviewFrames.push(stamp-this.reviewFrameAt);this.reviewFrameAt=stamp;if(this.reviewFrames.length>120)this.reviewFrames.shift();
      const sorted=[...this.reviewFrames].sort((a,b)=>a-b),percentile=p=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]||0;
      this.renderer.domElement.dataset.renderReview=JSON.stringify({frames:sorted.length,medianMs:percentile(.5),p95Ms:percentile(.95),calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometryBuffers:this.renderer.info.memory.geometries,textureBuffers:this.renderer.info.memory.textures,shaderPrograms:this.renderer.info.programs?.length||0,webglContext:this.webglDiagnostics.snapshot(),defenderCache:this.defenderLoader.snapshot(),assetLoads:this.assetLoads.snapshot(),enemyStaticSurfaces:sharedGeometricBatchStats(),enemyModels:[...this.enemyTemplates.keys()],pendingEnemies:this.enemyLoader.pending.size,visibleEnemies:[...this.enemies.values()].filter(e=>e.visible).length,corpses:this.corpses.size,detailedVfx:this.combatEffects.effects.length+this.combatEffects.projectiles.size,fallbackPaths:this.combatEffects.paths.records.length,statusInstances:this.combatStatusVfx.count,statusBatches:[...this.combatStatusVfx.batches].filter(([,b])=>b.count).length,statusTargets:[...this.combatStatusVfx.targets.values()],combatTime:this.motionTime,paused:this.game.paused,speed:this.game.speed});
    }
  }
  clearCorpses(){for(const corpse of this.corpses.values()){this.scene.remove(corpse);disposeEnemyFigure(corpse);}this.corpses.clear();}
  dispose(){
    this.wallInstances?.dispose();
    this.standardDepth?.dispose();
    this.contextRecovery?.dispose();this.graphicsNotice?.remove();
    this.webglDiagnostics?.dispose();
    this.defenderPauseMarkers?.dispose();
    this.mvpAwards?.dispose();
    this.commanderEffects?.dispose();
    this.criticalHitLabels?.dispose();
    this.disposed=true;this.assetLoads?.dispose();this.combatEffects.dispose();this.combatStatusVfx.dispose();this.supportEffects.dispose();this.commandMoveEffects.dispose();this.reservedDefenderEffects.dispose();this.enemyAbilityEffects.dispose();this.enemyConcealmentEffects.dispose();this.clearCorpses();
    this.defenderLoadingStatus?.remove();
    disposeEnemySelectionRing(this.enemySelectionRing);
    for(const enemy of this.enemies.values())disposeEnemyFigure(enemy);this.enemies.clear();
    if(this.campPreview)disposeEnemyFigure(this.campPreview);this.meadow.dispose();
    this.enemyLoader.dispose();
    for(const value of this.models.values()){disposeAttack(value.attack);disposeRankAdornment(value.actor);disposeDefenderInstance(value.actor);}
    // Imported actor clones borrow these sources. Release only after every
    // actor and corpse is gone; renderer.dispose alone leaves their buffers.
    this.defenderLoader.dispose();
    disposeGeometricResources([this.ghost,...this.imported.values(),...this.enemyTemplates.values(),...this.templates.values()]);
    this.imported.clear();this.enemyTemplates.clear();this.templates.clear();this.models.clear();
    for(const effect of this.effects){effect.object.geometry.dispose();effect.object.material.dispose();effect.object.removeFromParent();}
    this.effects=[];this.draftMarkers.dispose();this.unsubscribe();this.resizeObserver.disconnect();this.controls.dispose();this.maze.dispose();disposeRouteOverlay(this.pathGroup);
    window.removeEventListener('blur',this.cancelInput);this.renderer.dispose();this.renderer.forceContextLoss?.();
  }
}

export function makeThumbnails(data) {
  const images={};
  for(const [id,stats]of Object.entries(data.towers))for(let tier=1;tier<=(stats.advanced?1:data.balance.tiers.length);tier++){
    images[`${id}:${tier}`]=data.defenderAssets?siteUrl(data.defenderAssets.find(a=>a.family===id&&a.tier===tier)?.portrait||''):referenceDefenderPortrait(id,tier);
    if(tier===1)images[id]=images[`${id}:${tier}`];
  }
  for(const id of Object.keys(data.enemies).filter(id=>id.startsWith('host_')))images['enemy:'+id]=enemyPortrait(id);
  images.ruin=castleWallPortrait();return images;
}
