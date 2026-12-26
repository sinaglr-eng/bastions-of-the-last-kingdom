import {bootToMenu,failGameBoot,finishGameBoot} from '../ui/game-boot.js';
import {currentSeason,seasonWindow} from './core/seasons.js';
import {pendingArtifactChests} from '../ui/commander-vault.js';
import {enemyHealthNumber} from './core/enemy-rules.js';
import '../ui/fr008.css';
import '../ui/main-menu.css';
import {PlayerClient} from './player-client.js';
import {loadBlueprintLibrary} from './core/blueprints.js';
import {MainMenu,escapeMenu} from '../ui/main-menu.js';
import {updateGeneralControls,updateQuickCommanderControls} from '../ui/general-controls.js';
import {applyPreparedDraftSkill,cancelDraftSkill,draftSkillActionsMarkup,draftSkillState,preparedDraftSkill,toggleDraftSkill} from '../ui/draft-skill-targeting.js';
import '../ui/progression.css';
import '../ui/war-table.css';
import '../ui/account-progression.css';
import '../ui/account-results.css';
import {allianceLogoArtwork} from '../ui/account-progression-art.js';
import {animatePromotion,showPromotionNotice} from '../ui/account-progression.js';
import '../ui/achievement-notices.css';
import {AchievementNotices} from '../ui/achievement-notices.js';
import {WaveThreatAnalyzer as EndlessAnalyzer} from './core/wave-threats.js';

import {withTowerStatSnapshot} from './core/math.js';
import {currentFactionData} from './core/current-data.js';
import factionRegistry from '../data/factions-v060.json' with {type:'json'};
import {applyFr002Registry} from './core/fr002-registry.js';
import {applyFr003Registry} from './core/fr003-registry.js';
import {applyFr004Registry} from './core/fr004-registry.js';
import {applyFr006Fr007Registry} from './core/fr006-fr007-registry.js';
import {applyFr008Registry} from './core/fr008-registry.js';
import {applyFr005Registry} from './core/fr005-registry.js';
import {createFactionData} from './core/factions.js';
import {chooseFaction} from '../ui/faction-selection.js';
import '../ui/faction-selection.css';
import '../ui/style.css';
import '../ui/warbands-overview.css';
import '../ui/selected-enemy.css';
import '../ui/run-clock.css';
import '../ui/command-points.css';
import '../ui/wave-preview.css';
import {nextWavePreviewIndex} from '../ui/wave-preview-flow.js';
import {updateWarbandsOverviewPanel} from '../ui/warbands-overview.js';
import {wallPanelMarkup} from '../ui/wall-panel.js';
import {currentWavePanelMarkup,updateCurrentWavePanel} from '../ui/current-wave-panel.js';
import {recipeFilterControlsMarkup,connectRecipeFilters} from '../ui/recipe-filters.js';
import {updateHeaderCombatControls} from '../ui/header-combat-controls.js';
import {updatePinnedGoal} from '../ui/pinned-goal.js';
import {WaveThreatAnalyzer} from './core/wave-threats.js';
import {ArmyReadiness} from './core/army-readiness.js';
import {commandPointsMarkup} from '../ui/command-points.js';
import {formatRunDuration} from '../ui/run-clock.js';
import {selectedEnemyMarkup,updateSelectedEnemyPanel} from '../ui/selected-enemy.js';
import {TowerDpsTracker} from './core/tower-dps.js';
import {DpsMeasurement} from '../ui/dps-measurement.js';
import {craftingDockModel,updateCraftingDock,craftRecipeKey,craftRecipeFromDock} from '../ui/crafting-dock.js';
import '../ui/crafting-dock.css';
import {audioControlsMarkup,connectAudioControls} from '../ui/audio-controls.js';
import '../ui/audio-controls.css';
import '../ui/tutorial.css';
import {GuidedTutorial,TutorialInvitation,tutorialInvitationMarkup,tutorialFocusTarget} from '../ui/tutorial.js';
import '../ui/leaderboard.css';
import {resultLeaderboardMarkup,connectResultLeaderboard,resultScoreVersionMarkup} from '../ui/leaderboard.js';
import {mountBattleStatistics} from '../ui/battle-statistics.js';
import {StatisticsClient} from './core/statistics-client.js';
import balance from '../data/balance.json' with {type:'json'};
import historicalTowers from '../data/towers.json' with {type:'json'};
import historicalEnemies from '../data/enemies.json' with {type:'json'};
import historicalWaves from '../data/waves.json' with {type:'json'};
import historicalRecipes from '../data/recipes.json' with {type:'json'};
import {campaignTowers,campaignRecipes,campaignEnemies,campaignWaves} from './core/campaign-roster.js';
import {Game} from './core/game.js';
import {prepareCriticalReview,prepareWavePreviewReview,prepareCommandPointsReview,prepareConstructionTimingReview,prepareEnemyInspectionReview,prepareBattleReview,prepareSpellReview,prepareSupportReview,prepareEnemyReview,prepareRecipeMarkerReview,prepareSecretDraftReview,prepareDefenseReview,prepareConcealmentReview,prepareMergeReview} from './core/debug-review.js';
import {towerStats} from './core/math.js';
import {recipeProgress,recipesUsing,recipeFamily,recipeLabel,rankLabel} from './core/recipes.js';
import {currentWarbandInfo,bossHealth,builtTowerCount} from './core/warband-info.js';
import {cellKey} from './core/grid.js';
import {loadProfile,saveProfile,recordRunResult,excludeRunResult} from './core/save.js';
import {DeveloperConsoleSession} from './core/developer-console.js';
import {developerConsoleMarkup,connectDeveloperConsole} from '../ui/developer-console.js';
import '../ui/developer-console.css';
import {mvpDetailsMarkup} from '../ui/mvp-details.js';
import '../ui/mvp-details.css';
import {Battlefield} from './render/world.js';
import {warmBattlefieldScenery} from './render/packed-model.js';
import {AudioManager} from './audio/audio.js';
import {CURRENT_DEFENDER_VOICE_CATALOGUE,CURRENT_VOICE_REVIEW} from './audio/current-voice-assets.js';
import {recordedAudioBankReview} from './audio/audio-assets.js';
import {CURRENT_ATTACK_CATALOGUE as AUDIO_BANK_CATALOGUE,CURRENT_ATTACK_TYPE_COUNT as RECORDED_ATTACK_TYPE_COUNT,CURRENT_ATTACK_MUSIC_COUNT as RECORDED_MUSIC_TRACK_COUNT,CURRENT_ATTACK_REVIEW} from './audio/current-attack-assets.js';
import {CURRENT_BOSS_VOICE_CATALOGUE} from './audio/boss-voice-assets.js';
import {recordedVoiceReview} from './audio/voice-review.js';
import {rankColor} from './render/ranks.js';
import {ornateIcon as icon} from '../ui/icons.js';
import {ROMAN,abilityLines,defenderGuide,baseAttackDps,formatTowerNumber,damageTypeName,championRecipeCard,recipeIngredientTree,recipeProgressLegend} from '../ui/grimoire.js';
import {championClassification} from './render/champion-classification.js';
import {siteUrl} from './site-url.js';
import {displayDefenderCode as defenderCode} from '../ui/recipe-navigation.js';
import {DraftCardActivation,DraftCardPointerInput,eligibleDrawKeeper,keepDrawKeeper,mergeTowerKey,mergeTowerFromBadge} from '../ui/draft-input.js';
import {draftCardsMarkup} from '../ui/draft-cards.js';
import {selectedSupportMarkup,supportEffectsMarkup,supportMapLegendMarkup} from '../ui/support-guide.js';
import {DefenderRankPreview,defenderRankPreviewMarkup} from '../ui/defender-rank-preview.js';
import {enemyTraitsMarkup} from '../ui/enemy-trait-symbols.js';
import {connectApprovedPortraitVisibility} from '../ui/portrait-visibility.js';
import '../ui/portrait-visibility.css';
import '../ui/defender-loading.css';
import '../ui/graphics-recovery.css';
import {startFrameLoop} from './render/frame-loop.js';
import '../ui/battlefield-command.css';
import '../ui/draft-presentation.css';
import '../ui/header-command.css';
import '../ui/brand.css';
import '../ui/current-wave-panel.css';
import '../ui/recipe-filters.css';
import '../ui/critical-hit-labels.css';
import '../ui/audit-layout.css';
import {PhaseUiState,phaseStripMarkup,updateCombatStatus,endedPhase,pinnedGoalMarkup} from '../ui/phase-ui.js';
import {defenderPanelMarkup} from '../ui/defender-panel.js';
import {readyWaveMarkup} from '../ui/ready-wave.js';
import {RunResultFacts,runResultModel,runResultMarkup,endedRunReviewMarkup} from '../ui/run-results.js';
import {ContextGuidance,contextGuidanceMarkup,guidanceTopicMarkup,guidanceSeen} from '../ui/context-guidance.js';
import '../ui/catalog-recipes.css';
import '../ui/maze-comparison.css';
import '../ui/run-results.css';
import '../ui/context-guidance.css';
import '../ui/cartographer.css';
import '../ui/cartographer-crafted.css';
import '../ui/cartographer-book.css';
import {createFolioLayout} from '../ui/cartographer-folio.js';
import {referencePortraitImageMap} from '../ui/reference-portraits.js';
import {PreparationRecipeNavigation} from '../ui/preparation-recipe-navigation.js';
import {actualAvailableRecipeActionsMarkup} from '../ui/preparation-folio.js';
import {defenderEffectiveStatsMarkup} from '../ui/defender-effective-stats.js';
import '../ui/cartographer-refinements.css';
import '../ui/folio-polish-v043.css';
import '../ui/field-readability-v043.css';
import '../ui/folio-refinements-v044.css';
import '../ui/field-command-v044.css';
import '../ui/outcome-art-v044.css';
import '../ui/folio-refinements-v045.css';
import '../ui/reference-portraits-v061.css';
import '../ui/ornate-ui.css';
import '../ui/ipad-polish.css';
import '../ui/commander-vault.css';
import '../ui/homeland.css';
import '../ui/royal-chronicle.css';
import '../ui/chronicle-print.css';
import {publicRecipe} from '../ui/recipe-visibility.js';
import {CommandPointerInput} from '../ui/command-pointer-input.js';
import {recipeNavigationVisit,recipeNavigationStep} from '../ui/recipe-navigation.js';

import {fieldGlyph,draftSeal} from '../ui/field-heraldry.js';
import {battleGuideShell,connectBattleGuide} from '../ui/battle-field-guide.js';
import {arrangeBench} from '../ui/field-bench.js';
import '../ui/battle-field-guide.css';

const audioReviewClipCount=CURRENT_VOICE_REVIEW.expected+RECORDED_ATTACK_TYPE_COUNT+RECORDED_MUSIC_TRACK_COUNT;
let towers=campaignTowers(historicalTowers),recipes=campaignRecipes(historicalRecipes),enemies=campaignEnemies(historicalEnemies),waves=campaignWaves(historicalWaves);
let data={balance,towers,enemies,waves,recipes};const currentCampaign=data,profile=loadProfile(),audio=new AudioManager(profile.muted,{categoryVolumes:profile.audioVolumes}),roman=ROMAN;
void audio.loadSelectionCatalogue(new URL(siteUrl(CURRENT_DEFENDER_VOICE_CATALOGUE),document.baseURI).href);
void audio.loadRecordedCatalogue(new URL(siteUrl(AUDIO_BANK_CATALOGUE),document.baseURI).href);
void audio.loadBossVoiceCatalogue(new URL(siteUrl(CURRENT_BOSS_VOICE_CATALOGUE),document.baseURI).href);
const params=new URLSearchParams(location.search);const debug=import.meta.env.DEV&&params.has('debug');
const playerApi=import.meta.env.VITE_PLAYER_API||siteUrl('api');
let player,mainMenu,resultContext=null,focusSlotChoice="A";
let game,world,statistics,images,dpsTracker,dpsMeasurement,dpsWave=null,toastTimer,uiClock=0,previous=performance.now(),modalPaused=false,recipeFocus=null;
let developerSession=null,developerConnection=null,gameProfileBaseline=null;
const app=document.getElementById('app');
const portraitVisibility=connectApprovedPortraitVisibility(app);
window.addEventListener('pagehide',()=>portraitVisibility.dispose(),{once:true});
const rankPreview=new DefenderRankPreview(),preparationNavigation=new PreparationRecipeNavigation();
let threatAnalyzer=new WaveThreatAnalyzer(data),armyReadiness=new ArmyReadiness(data);
let intelligenceModel=null;
const draftCardActivation=new DraftCardActivation(),draftPointerInput=new DraftCardPointerInput({hitTest:(x,y)=>document.elementFromPoint(x,y),activate:activateDraw,clearActivation:()=>draftCardActivation.clear()});
let phaseUi=new PhaseUiState(),resultFacts=new RunResultFacts(),guidance;const panelDetails=new Map(),recipeNavigation={history:[],index:-1};
let folioRecipeId=null,folioRecipeSelection=null,previewPrevious=null;
const recipeFilterState={damage:'',ability:'',counter:''};let recipeFilterConnection=null;
app.innerHTML=`
<header class="topbar field-hud">
 <div class="brand forged-brand"><h1 aria-label="Forged Alliances TD"><img class="brand-wide" src="${siteUrl('assets/ui/war-table/homeland/wordmark.webp')}" width="650" height="160" alt="Forged Alliances TD" /><img class="brand-compact" src="${allianceLogoArtwork('compact')}" width="96" height="96" alt="" aria-hidden="true" /></h1></div>
 <div class="top-stats">
  <div class="hud-stat wave">${fieldGlyph('wave')}<div><small>Wave</small><strong id="hud-wave"></strong></div></div>
  <div class="hud-stat keep">${fieldGlyph('keepHealth')}<div><small>Keep health</small><strong id="hud-lives"></strong></div></div>
  <div class="hud-stat gold">${fieldGlyph('gold')}<div><small>Gold</small><strong id="hud-gold"></strong></div></div>
  <div class="hud-stat score">${icon('spark')}<div><small>SCORE</small><strong id="hud-score"></strong></div></div>
  <div class="hud-stat command-points" title="Run-local tactical resource · +${balance.commandPoints.bossReward} per campaign boss or completed Endless boss wave" aria-label="Command Points">${fieldGlyph('cp')}<div><small>CP</small><strong id="hud-cp">${balance.commandPoints.starting}</strong></div></div>
  <div class="hud-stat run-time" title="Real elapsed time, including pauses; independent of game speed" aria-label="Elapsed run time">${fieldGlyph('timepiece')}<div><small>TIME</small><strong id="hud-time">00:00</strong></div></div>
 </div>
 <div class="header-actions"><details class="general-header" id="general-command"><summary class="text-button" aria-label="Commander" aria-controls="general-controls" title="Commander abilities">${fieldGlyph('commander')}<span>Commander</span><small id="general-equipped-count">0</small></summary><aside id="general-controls" aria-label="Commander abilities"></aside></details><button class="text-button gold" data-action="codex" title="Defender recipes (C)" aria-label="Recipes">${fieldGlyph('recipes')}<span>Recipes</span></button><button class="text-button" data-action="warbands" title="Remaining waves and enemy details (V)" aria-label="Enemy Waves">${fieldGlyph('waves')}<span>Enemy Waves</span></button><span class="developer-mode-indicator" id="developer-mode-indicator" hidden>Developer Mode — statistics disabled</span><div class="audio-settings audio-control-anchor"><button class="icon-button${profile.muted?' is-muted':''}" data-action="audio-settings" id="mute" title="Sound settings" aria-label="Sound settings" aria-expanded="false" aria-controls="audio-controls">${fieldGlyph('sound')}</button>${audioControlsMarkup(audio)}</div><details class="player-menu"><summary aria-label="Settings" title="Settings">${fieldGlyph('settings')}</summary><div><div class="map-settings" role="group" aria-label="Battlefield settings"><button type="button" class="text-button" data-action="maze" title="Open maze plans (M)" aria-label="Maze plans">${fieldGlyph('mapPlan')}<span>Maze plans</span></button><button type="button" class="text-button map-setting-switch" data-action="path" role="switch" aria-checked="true" title="Enemy route (P)">${fieldGlyph('route')}<span>Enemy route</span><i class="map-toggle" aria-hidden="true"></i></button><button type="button" class="text-button map-setting-switch" data-action="grid" role="switch" aria-checked="true" title="Construction grid (G)">${fieldGlyph('tiles')}<span>Construction grid</span><i class="map-toggle" aria-hidden="true"></i></button><button type="button" class="text-button map-setting-switch" data-action="ranges" role="switch" aria-checked="false" title="Defender ranges (R)">${fieldGlyph('radius')}<span>Defender ranges</span><i class="map-toggle" aria-hidden="true"></i></button><button type="button" class="text-button" data-action="camera" title="Reset camera (Home)">${fieldGlyph('compass')}<span>Reset camera</span></button></div><button type="button" class="text-button" data-action="battle-statistics">${fieldGlyph('vigil')}<span>Statistics</span></button><button class="text-button" data-action="help">How to play</button><button class="text-button" data-action="new-run">New run</button><button class="text-button" data-action="main-menu">Save & Main Menu</button><div class="menu-stats" id="menu-stats"></div></div></details></div>
</header>
<section id="battlefield" aria-label="Battlefield"></section><div class="fr010-sync" id="fr010-sync" role="status"></div>
<div class="command-dock" id="command-dock"><div class="map-start" id="map-start" hidden><div id="ready-wave-summary"></div><button class="primary-button" data-action="start" id="start-wave"></button></div><div class="header-combat-controls" id="header-combat-controls" role="group" aria-label="Combat controls" hidden></div></div>
<div class="field-quick-commander" id="quick-commander" role="group" aria-label="Combat abilities" hidden></div><div class="persistent-boss" id="persistent-boss" aria-label="Persistent boss health" hidden></div><div class="global-pause" aria-label="Global combat paused">Ⅱ PAUSED</div>
<div class="control-hint"><span class="touch-controls">Drag one finger to pan · Pinch to zoom / two fingers rotate · Tap to build or select</span><span class="mouse-controls"><kbd>WASD / arrows</kbd> or right-drag to pan &nbsp;·&nbsp; <kbd>Q / E</kbd> rotate &nbsp;·&nbsp; Scroll to zoom &nbsp;·&nbsp; <kbd>1–5</kbd> select draw &nbsp;·&nbsp; <kbd>Del / ⌫</kbd> remove wall</span></div><div class="map-compass" role="img" aria-label="Compass, north">${draftSeal('compassRose')}</div>
<aside class="sidebar" aria-label="Command panel"><div class="side-top" id="side-top"></div><div class="compact-draft-actions" id="compact-draft-actions" hidden></div><div class="side-body" id="side-body"></div><div class="sidebar-recipe" id="recipe-browser"></div></aside>
<section class="preparation-folio" id="preparation-folio" aria-label="Preparation folio"><nav class="folio-page-tabs" aria-label="Preparation pages"><button type="button" class="text-button" data-action="folio-tab" data-page="draft" aria-controls="draft-history" aria-pressed="true">Recruits</button><button type="button" class="text-button" data-action="folio-tab" data-page="defender" aria-controls="folio-inspection" aria-pressed="false">Defender</button><button type="button" class="text-button" data-action="folio-tab" data-page="recipes" aria-controls="folio-plan" aria-pressed="false">Recipes</button></nav><div class="folio-candidates" id="draft-history"><div class="draft-main" id="draft"></div><div class="folio-decision-row"><div id="folio-actions"></div><div id="folio-command-actions"></div><div id="folio-create-actions"></div></div></div><div class="battle-reader"><div class="folio-inspection" id="folio-inspection"></div><section class="folio-plan" id="folio-plan" aria-label="Combination plans"><div id="folio-recipes"></div></section></div></section>
<div class="phase-strip" id="phase-strip" aria-label="Persistent phase status"></div><div id="context-guidance"></div><aside class="pinned-goal" id="pinned-goal" aria-label="Pinned champion goal" hidden></aside><div class="toast" id="toast" role="status" aria-live="polite"></div>
<dialog id="dialog" aria-label="Game information"><div id="dialog-content"></div></dialog>`;
const $=id=>document.getElementById(id);
app.classList.add('field-battle');
app.dataset.folioPage='draft';
new ResizeObserver(([entry])=>{
  if(app.dataset.phase==='ready')app.style.setProperty('--ready-dock-height',entry.target.offsetHeight+'px');
}).observe($('command-dock'));
const hudBar=app.querySelector('.field-hud');
const hudAnchor=document.createComment('Battle HUD');
hudBar.before(hudAnchor);
const folioLayout=createFolioLayout(document);
function syncFolio(){folioLayout.sync(game,{images,view:phaseUi.view,inspectedRecipeId:recipeFocus});arrangeBench($('draft-history'),game);const available={draft:true,defender:!!game.selection&&$('side-body').parentNode===$('folio-inspection'),recipes:!$('folio-plan').hidden&&!!(game.selection||game.pinned||recipeFocus)};if(available[app.dataset.folioPage]!==true)app.dataset.folioPage='draft';for(const tab of app.querySelectorAll('[data-action=folio-tab]')){tab.disabled=available[tab.dataset.page]!==true;tab.setAttribute('aria-pressed',String(tab.dataset.page===app.dataset.folioPage));}}
function cancelRecipePreview(){game.previewRecipeId=null;recipeFocus=null;if(previewPrevious?.game===game){rankPreview.identity=previewPrevious.rankIdentity;rankPreview.tier=previewPrevious.rankTier;}previewPrevious=null;phaseUi.open('unit');world.sync();render();}
const audioControls=connectAudioControls($('audio-controls'),{audio,onVolumeChange:(category,value)=>{profile.audioVolumes={music:audio.getCategoryVolume('music'),sounds:audio.getCategoryVolume('sounds')};saveProfile(profile);},onMuteChange:muted=>{profile.muted=muted;saveProfile(profile);$('mute').classList.toggle('is-muted',muted);}});
function closeAudioSettings(){if($('audio-controls').hidden)return;$('audio-controls').hidden=true;$('mute').setAttribute('aria-expanded','false');}
function toggleAudioSettings(){const open=$('audio-controls').hidden;$('audio-controls').hidden=!open;$('mute').setAttribute('aria-expanded',String(open));audioControls.refresh();if(open)$('audio-music').focus({preventScroll:true});}
function closeGeneralCommand(){game?.general?.cancelStrike?.();$('general-command').open=false;}
$('general-command').querySelector('summary').addEventListener('click',()=>{if($('general-command').open)game?.general?.cancelStrike?.();});
document.addEventListener('pointerdown',event=>{if(event.target.closest('#quick-commander'))$('general-command').open=false;else if(!event.target.closest('.general-header'))closeGeneralCommand();if(!event.target.closest('.audio-settings'))closeAudioSettings();if(!event.target.closest('.player-menu'))document.querySelector('.player-menu').open=false;});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&$('general-command').open){event.preventDefault();closeGeneralCommand();$('general-command').querySelector('summary').focus({preventScroll:true});}if(event.key==='Escape'&&!$('audio-controls').hidden){event.preventDefault();closeAudioSettings();$('mute').focus({preventScroll:true});}});
window.addEventListener('pagehide',()=>audioControls.dispose(),{once:true});
function stampCraftButtons(container){for(const button of container.querySelectorAll('[data-action="craft"]')){if(button.dataset.craftKey!==undefined)continue;button.dataset.towerId=String(game.selected??'');button.dataset.craftKey=craftRecipeKey(game,button.dataset.id)||'';}}
$('quick-commander').addEventListener('pointerenter',()=>{world?.clearPointer();world?.keys.clear();});
const tutorialInvitation=new TutorialInvitation();
const tour=new GuidedTutorial({onFinish:({reason,completed})=>{if(reason==='reset')return;profile.tutorialDecision=completed?'complete':'skipped';saveProfile(profile);},focusReturn:()=>tutorialFocusTarget(document),onInteract:()=>{world?.keys.clear();world?.clearPointer();},getMaze:()=>world?.maze,openMaze:()=>{if(world&&!world.maze.editing&&!world.maze.panelOpen)toggleMazePanel();}});
function offerTutorial({replacement=false}={}){if(tutorialInvitation.offer(game,{replacement})){openDialog(tutorialInvitationMarkup());$('dialog-content').querySelector('[data-action="tutorial-start"]')?.focus({preventScroll:true});}}
function startTutorial(){
  if(world.maze.editing){openDialog(`${dialogHeader('Your blueprint is still being edited','Finish blueprint editing first')}<div class="dialog-body"><p>Finish or cancel blueprint editing, then open How to play to replay the tutorial. Your unsaved blueprint is unchanged.</p><button type="button" class="primary-button" data-action="close">Return to blueprint</button></div>`);$('dialog-content').querySelector('[data-action="close"]')?.focus({preventScroll:true});return false;}
  if(game.commandMove.active)game.cancelMove();
  tutorialInvitation.decide('accepted');profile.tutorialDecision='accepted';saveProfile(profile);closeDialog();world.keys.clear();world.clearPointer();return tour.start(game);
}
function skipTutorial(){tutorialInvitation.decide('skipped');profile.tutorialDecision='skipped';saveProfile(profile);closeDialog();}
$('dialog').addEventListener('cancel',event=>{if(!tutorialInvitation.pending)return;event.preventDefault();skipTutorial();});
function quality(t){if(t.state==='ruin')return 'Castle wall';return towers[t.family]?.advanced?`${championClassification(t.family)} champion`:`${defenderCode(towers[t.family],t.tier)} · ${balance.tiers[t.tier-1]}`;}
function notice(text){$('toast').textContent=text;$('toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),4000);}
function endlessOutlook(number){const wave=game.waveAt(number);const analyzer=new EndlessAnalyzer({...game.data,waves:[wave]});const outlook=analyzer.outlook(0,1);outlook.next.number=number;return outlook;}
function endlessBookMarkup(){const n=game.round,outlook=endlessOutlook(n),wave=game.waveAt(n);return '<section class="fr010-endless-summary"><h2>Endless wave '+n+'</h2><p>HP multiplier: '+escapeMenu(wave.scaling.hp)+' · Additional armor: '+wave.scaling.armor+'</p><p>Ground invaders follow the maze. Airborne invaders follow the checkpoints.</p>'+outlook.next.enemies.map(e=>'<article><h3>'+e.count+' × '+escapeMenu(e.name)+'</h3>'+e.variants.map(v=>'<p>'+escapeMenu(v.name)+' · '+enemyHealthNumber(v.maxHp,wave.healthScaleLog)+' HP · '+v.armor+' armor · '+(v.flying?'Airborne':'Ground')+'</p><ul>'+v.traitDetails.map(t=>'<li>'+escapeMenu(t.text)+'</li>').join('')+'</ul>').join('')+'</article>').join('')+'</section>';}
function renderGeneralControls(){if(!game?.data.fr010)return;updateQuickCommanderControls($('quick-commander'),game);const count=updateGeneralControls($('general-controls'),game,focusSlotChoice);$('general-equipped-count').textContent=String(count);$('fr010-sync').textContent=game.developerMode?'Developer Mode · account rewards disabled':player?.status||'Guest · local continuation only';}

async function saveAndMenu(page='home'){
 closeGeneralCommand();const current=game,finished=!!current&&endedPhase(current.phase);
 let saved;
 if(current){
  current.paused=true;world?.keys.clear();tour.finish({reason:'reset',restoreFocus:false});
  if(finished&&current.data.fr010)saved=await settleDisplayedResult(current,false).local;
  else{saved=await player.save();void player.flush();}
  if($('dialog').open)closeDialog();
 }
 if(page==='achievements')return mainMenu.openAchievements();
 return mainMenu.show(page,{skipCloudCheck:finished,localSave:finished?saved:undefined});
}
function renderIntelligence(){
  const index=nextWavePreviewIndex(game);
  if(index===null||game.phase==='combat'){intelligenceModel=null;return;}
  const outlook=game.mode==='endless'&&index>=50?endlessOutlook(index+1):threatAnalyzer.outlook(index,game.waveLimit);
  intelligenceModel={...outlook,readiness:armyReadiness.evaluate(outlook.next,game.towers)};
}
function sendWave(){if(game.campaignResultPending){showResult(true);return false;}if(game.phase!=='ready')return false;draftCardActivation.clear();game.selected=null;return game.startCombat();}
function mainAction(){if(game.commandMove.active){game.cancelMove();return;}if(game.phase==='ready')sendWave();else if(game.phase==='select')game.keep();else if(game.phase==='combat')combatTransport('pause');}
function combatTransport(action){
  if(game.phase!=='combat'||$('dialog').open)return false;
  if(action==='pause')game.paused=!game.paused;
  else if(action==='speed')game.speed=({1:2,2:3,3:5,5:1})[game.speed]||1;
  else return false;
  // State and the two mounted buttons update in this input task. A transport
  // change does not rebuild the draft/inspector, resize WebGL or inspect recipes.
  phaseUi.apply(app,game);updateHeaderCombatControls($('header-combat-controls'),game);
  audio.syncGameState(game,{musicPaused:game.paused});
  tour.refresh(game);
  return true;
}
function tutorial(){return `<section class="folio-construction-note"><span class="folio-construction-seal" aria-hidden="true">${icon('maze')}</span><div class="eyebrow">The preparation folio</div><h2>Chart your defense</h2><p class="minor-note">Place five recruits to reveal your candidates, then choose the defender who will stay.</p><p class="folio-construction-footnote">Select a revealed recruit to study its ranks and recipes.</p></section>`;}
function towerPanel(t){const measurement=dpsMeasurement.view(game,dpsTracker);return defenderPanelMarkup(game,t,{data:game.data,images,rankPreview,selectedRecipeId:folioRecipeId,planningNavigation:preparationNavigation,peak:measurement.rows.find(row=>row.id===t.id&&row.family===t.family&&row.tier===t.tier)});}
function enemyInspectionOptions(){return {data,images,combat:game.combat,paused:game.paused,speed:game.speed};}
function combatPanel(){return `<div id="current-wave-panel">${currentWavePanelMarkup(game,{images})}</div>`;}

function renderSidebar(){
 const previousFocused=document.activeElement;
 folioLayout.restoreParts();
 const folioKey=game.selection?`${game.selection.id}:${game.selection.family}:${game.selection.tier}`:null;if(folioKey!==folioRecipeSelection){folioRecipeId=null;folioRecipeSelection=folioKey;}
 const phaseLabels={build:'BUILDING',select:'CHOOSE KEEPER',ready:'READY',combat:game.paused?'GLOBAL PAUSE':'COMBAT',won:'RUN ENDED',lost:'RUN ENDED'};
 $('side-top').innerHTML='<span class="phase">'+phaseLabels[game.phase]+'</span><span class="phase-round">Wave '+game.round+'</span><button type="button" class="icon-button field-close" data-action="inspector-close" aria-label="Close inspector"></button>';
 const enemy=game.enemySelection,t=game.selection,body=$('side-body'),key=enemy?'enemy:'+enemy.id:t?'tower:'+t.id+':'+t.state:game.phase,previous=body.dataset.selectionKey,scroll=body.scrollTop;
 for(const detail of body.querySelectorAll('details'))panelDetails.set(detail.dataset.detailKey||detail.className,detail.open);
 const focused=body.contains(previousFocused)?{id:previousFocused.id,action:previousFocused.dataset?.action,tier:previousFocused.dataset?.tier}:null;
 if(!t||t.state==='ruin')rankPreview.clear();
 body.innerHTML=phaseUi.view==='wave'&&game.phase==='combat'?combatPanel():enemy?'<div id="selected-enemy-panel" data-enemy-id="'+enemy.id+'">'+selectedEnemyMarkup(enemy,enemyInspectionOptions())+'</div>':t?towerPanel(t):endedPhase(game.phase)?endedRunReviewMarkup(runResultModel(game,{tracker:statistics?.tracker,facts:resultFacts})):game.phase==='combat'?combatPanel():game.phase==='ready'?'<h2>Ready for wave '+game.round+'</h2><p class="minor-note">Your keeper is retained. Use Start wave in the command dock, or select a defender on the map.</p>':tutorial();
 for(const detail of body.querySelectorAll('details')){const detailKey=detail.dataset.detailKey||detail.className;if(panelDetails.has(detailKey))detail.open=panelDetails.get(detailKey);}
 body.dataset.selectionKey=key;body.scrollTop=previous===key?scroll:0;
 stampCraftButtons(body);
 syncFolio();
 if(focused&&previous===key){const target=focused.id?document.getElementById(focused.id):[...body.querySelectorAll('[data-action]')].find(button=>button.dataset.action===focused.action&&button.dataset.tier===focused.tier&&!button.disabled);target?.focus({preventScroll:true});}
}
function previewRecipe(){return game.recipes.filter(publicRecipe).find(r=>r.id===(recipeFocus||game.pinned))||null;}
function recipeBrowserMarkup(){
  const recipe=previewRecipe();
  if(!recipe)return `<button class="text-button recipe-browse" data-action="recipe-first">${icon('book')} Browse champion recipes</button>`;
  const order=game.recipes.filter(publicRecipe),index=order.findIndex(r=>r.id===recipe.id),family=recipeFamily(recipe),stats=towers[family];
  const pinned=recipe.id===game.pinned,pinnedRecipe=order.find(r=>r.id===game.pinned);
  return `<section class="recipe-browser-panel ${pinned?'is-pinned':''}" aria-label="Champion recipe preview" data-recipe-id="${recipe.id}"><div class="recipe-browser-nav"><button class="icon-button" data-action="recipe-prev" aria-label="Previous champion recipe" ${index===0?'disabled':''}>‹</button><span>${index+1} / ${order.length}</span><button class="icon-button" data-action="recipe-next" aria-label="Next champion recipe" ${index===order.length-1?'disabled':''}>›</button>${pinnedRecipe?`<button class="text-button return-pinned" data-action="recipe-return" ${pinned?'disabled':''} title="Return to pinned ${recipeLabel(pinnedRecipe,data)}">${icon('reset')} Return to pinned</button>`:''}</div><div class="recipe-browser-header"><img src="${images[family]}" alt=""><div class="eyebrow">${championClassification(family)}${pinned?' · PINNED':''}</div><h3>${stats.name}</h3><p>${stats.description}</p></div><button class="text-button recipe-pin-button ${pinned?'recipe-pin':''}" data-action="pin" data-id="${recipe.id}">${icon('pin')}${pinned?'Unpin recipe':'Pin this recipe'}</button>${recipeProgressLegend()}${recipeIngredientTree(recipe,data,game.towers)}</section>`;
}
function renderRecipeBrowser(){
  const browser=$('recipe-browser'),options={recipeId:recipeFocus||game.previewRecipeId||game.pinned,anchorId:game.selected,navigation:recipeNavigation},model=craftingDockModel(game,options);
  if(model.visible&&!recipeNavigation.history.length&&model.plan?.recipe)recipeNavigationVisit(recipeNavigation,model.plan.recipe.id);
  browser.hidden=!!game.enemySelection||phaseUi.view==='wave';
  browser.classList.toggle('crafting-dock',model.visible);browser.classList.toggle('has-recipe',model.visible);
  if(browser.hidden){syncFolio();return;}
  updateCraftingDock(browser,game,images,options);
  if(!model.visible){browser.innerHTML='';browser.hidden=true;}
  syncFolio();
}
function openRecipePreview(id,{record=true,fromMarker=false}={}){if(!game.recipes.some(recipe=>publicRecipe(recipe)&&recipe.id===id))return;if(record)recipeNavigationVisit(recipeNavigation,id);game.previewRecipeId=fromMarker?id:null;recipeFocus=id;app.dataset.folioPage='recipes';phaseUi.open('recipe');phaseUi.apply(app,game);renderRecipeBrowser();$('recipe-browser').scrollTop=0;world.resize();}
function browseRecipe(direction){const order=game.recipes.filter(publicRecipe),current=previewRecipe(),index=order.findIndex(r=>r.id===current?.id);openRecipePreview(order[Math.max(0,Math.min(order.length-1,index+direction))].id);}
function renderDraft(){
  const host=$('draft'),previousDraws=host.querySelector?.('.draws'),scrollLeft=previousDraws?.scrollLeft||0,previousFocus=host.dataset.focusedDraw;
  const prepared=preparedDraftSkill(game),targets=prepared?draftSkillState(game,prepared).targets:[];
  app.dataset.draftTargeting=String(!!prepared);
  const count=game.draft.draws.filter(draw=>draw.placed).length;
  const compact=$('compact-draft-actions');compact.hidden=true;compact.replaceChildren();
  $('folio-command-actions').innerHTML=draftSkillActionsMarkup(game);
  $('folio-create-actions').innerHTML=actualAvailableRecipeActionsMarkup(game,{displayedTower:game.selection?rankPreview.view(game.selection,game.data):null});
  if(!['build','select'].includes(game.phase)){host.innerHTML='';return;}
  const heading=`Recruit draft <span class="draft-sub">${count} / 5 placed</span>`;
  host.innerHTML=`<div class="draft-heading"><h3>${heading}</h3>${commandPointsMarkup(game,{context:'draft'})}${prepared?'<small class="draft-skill-target-note" role="status">Select a highlighted recruit on a card or on the field.</small>':''}</div>${draftCardsMarkup(game,data,images,{actions:false,skillTargets:targets})}`;
  const draws=host.querySelector?.('.draws');if(draws){const selectedIndex=game.draft.draws.findIndex(draw=>draw.towerId===game.selected);host.dataset.focusedDraw=`${game.round}:${selectedIndex>=0?selectedIndex:game.activeDraw}`;}
  const decisionRow=app.querySelector('.folio-decision-row');decisionRow?.style.setProperty('--decision-count',Math.max(1,decisionRow.querySelectorAll('button').length));
}
function renderMapAction(){
 const blocked=game.data.fr010&&game.phase==='build'&&!game.hasLegalRecruitSpace,ready=game.phase==='ready';
 $('map-start').hidden=!ready&&!blocked;$('start-wave').hidden=!ready&&!blocked;
 const summary=$('ready-wave-summary');
 if(summary){
   summary.innerHTML=ready?readyWaveMarkup(game,images):'';
   const priority=summary.querySelector('#targeting');
   if(priority)priority.onchange=()=>{if(game.phase==='ready'&&game.selected===Number(priority.dataset.towerId))game.setPriority(game.selected,priority.value);};
 }
 $('start-wave').dataset.action=blocked?'finish-recruitment':'start';
 $('start-wave').innerHTML=blocked?(game.roundCandidates.length?'No space · Finish Recruitment':'Start Wave Without New Recruits'):`${summary&&ready?fieldGlyph('rally'):icon('swords')} Start wave ${game.round}`;
}

function hud(){
  if(game.data.fr010)renderGeneralControls();
  phaseUi.apply(app,game);updateCombatStatus($('combat-counts'),$('persistent-boss'),game);
  const pin=craftingDockModel(game,{recipeId:game.pinned}).pinned;updatePinnedGoal($('pinned-goal'),pin,images,{visible:['build','select'].includes(game.phase)&&!game.previewRecipeId});
  const hint=contextGuidanceMarkup(guidance?.model(game));if($('context-guidance').innerHTML!==hint)$('context-guidance').innerHTML=hint;
  $('menu-stats').textContent='Score '+(game.data.fr010?BigInt(game.scoreExact):game.score||0).toLocaleString('en-US')+' · Time '+formatRunDuration(game.elapsedSeconds)+' · Gold '+game.economy.gold+' · CP '+game.commandPoints.value;
  audio.syncGameState(game,{musicPaused:($('dialog').open||typeof factionChoicePending!=='undefined'&&factionChoicePending)?modalPaused:game.paused});
  $('developer-mode-indicator').hidden=!game.developerMode;
  developerConnection?.refresh();
  updateHeaderCombatControls($('header-combat-controls'),game);
  const inspected=game.enemySelection,inspection=$('selected-enemy-panel');
  if(inspected&&inspection)updateSelectedEnemyPanel(inspection,inspected,enemyInspectionOptions());
  else if(inspection){renderSidebar();renderRecipeBrowser();}
  const currentWave=$('current-wave-panel');if(currentWave&&game.phase==='combat'&&phaseUi.view==='wave')updateCurrentWavePanel(currentWave,game,{images});
  $('hud-wave').innerHTML=game.mode==='endless'?`${game.round} <span>${game.round<=50?'/ 50':'∞'}</span>`:`${game.round} <span>/ ${game.waveLimit}</span>`;
  $('hud-lives').innerHTML=`${game.lives} <span>/ ${game.maxLives??balance.startingLives}</span>`;
  $('hud-lives').setAttribute('aria-label',`${game.lives} of ${game.maxLives??balance.startingLives} keep health`);
  $('hud-gold').textContent=game.economy.gold;
  $('hud-time').textContent=formatRunDuration(game.elapsedSeconds);
  const cp=$('hud-cp'),nextCP=String(game.commandPoints.value);if(cp.textContent!==nextCP){cp.textContent=nextCP;cp.parentElement.parentElement.classList.remove('cp-changed');void cp.offsetWidth;cp.parentElement.parentElement.classList.add('cp-changed');}
  $('hud-score').textContent=(game.data.fr010?BigInt(game.scoreExact):game.score||0).toLocaleString('en-US');
  $('hud-score').title=`Best score: ${Math.max(profile.bestScore,game.score||0).toLocaleString()}`;
  renderWarbandsOverview();
  const effects=$('selected-support-effects'),selection=game.selection;
  const metrics=$('side-body').querySelector('[data-effective-stats]');
  if(metrics&&selection&&selection.state==='active'){const html=defenderEffectiveStatsMarkup(game,selection,{data:game.data,view:rankPreview.view(selection,game.data)});if(metrics.outerHTML!==html)metrics.outerHTML=html;}
  if(effects&&selection&&selection.state!=='ruin'){
    const markup=supportEffectsMarkup(selection,game.towers,data,{combat:game.combat,phase:game.phase});
    if(effects.innerHTML!==markup)effects.innerHTML=markup;
  }
}

function render(){game.previewRecipeId=null;const stripFocused=$('phase-strip').contains(document.activeElement)?document.activeElement.dataset.action:null;phaseUi.sync(game);if(world?.maze.panelOpen)phaseUi.open('maze');else if(phaseUi.view==='maze')phaseUi.close();phaseUi.apply(app,game);$('phase-strip').innerHTML=phaseStripMarkup(game,phaseUi);renderSidebar();renderRecipeBrowser();renderDraft();renderMapAction();hud();syncFolio();stampCraftButtons(app);tour.refresh();world?.resize();if(stripFocused)$('phase-strip').querySelector('[data-action="'+stripFocused+'"]')?.focus({preventScroll:true});}
function restoreBattleHud(){if(hudBar.parentElement===$('dialog'))hudAnchor.after(hudBar);delete $('dialog').dataset.fieldBook;}
function openDialog(html){if($('dialog').dataset?.fieldBook)restoreBattleHud();developerConnection?.dispose();developerConnection=null;recipeFilterConnection?.dispose();recipeFilterConnection=null;draftPointerInput.clear();const dialog=$('dialog');dialog.classList.toggle('account-results-dialog',html.includes('account-result-panel'));if(!dialog.open){modalPaused=game.paused;game.paused=true;dialog.showModal();}world.keys.clear();$('dialog-content').innerHTML=html;stampCraftButtons($('dialog-content'));if(debug&&html.includes('Commander’s tools'))$('dialog-content').insertAdjacentHTML('beforeend','<div class="dialog-body debug-row"><button class="text-button" data-action="debug-review">Review corpses and catapult</button><button class="text-button" data-action="debug-boss-review">Review boss battle</button><button class="text-button" data-action="debug-enemies-review">Review Dark Host and auras</button><button class="text-button" data-action="debug-markers-review">Review recipe portraits</button><button class="text-button" data-action="debug-secret-claire">Review Lady Claire draft</button><button class="text-button" data-action="debug-merge-review">Review rank merge buttons</button><button class="text-button" data-action="debug-soil-review">Review checkpoint soil</button><button class="text-button" data-action="debug-ruin-review">Review broken tower</button></div>');}
function closeDialog(){if($('dialog').open)$('dialog').close();}
$('dialog').addEventListener('close',()=>{if($('dialog').dataset?.fieldBook)restoreBattleHud();developerConnection?.dispose();developerConnection=null;recipeFilterConnection?.dispose();recipeFilterConnection=null;game.paused=modalPaused;render();});
function dialogHeader(label,title){return `<div class="dialog-header"><div><div class="eyebrow">${label}</div><h2>${title}</h2></div><button type="button" class="icon-button field-close" data-action="close" aria-label="Close"></button></div>`;}
const fieldBooks=new WeakMap();
function openFieldBook(view,id){
  if(!fieldBooks.has(game))fieldBooks.set(game,{recipes:{},waves:{}});
  const state=fieldBooks.get(game)[view];
  if(id)Object.assign(state,{query:'',effect:'',catalogTab:'champions',recipeId:id});
  openDialog(battleGuideShell(game,view));
  $('dialog').prepend(hudBar);
  $('dialog').dataset.fieldBook=view;
  recipeFilterConnection=connectBattleGuide($('dialog-content'),game,images,state,{onInspectRecipes:recipeId=>openFieldBook('recipes',recipeId),stamp:stampCraftButtons});
}
function closeActiveFieldBook(view){
  if(!$('dialog').open||$('dialog').dataset.fieldBook!==view)return false;
  closeDialog();
  return true;
}
function codex(){if(!closeActiveFieldBook('recipes'))openFieldBook('recipes');}
function pinRecipe(id){
  const inDialog=$('dialog').open;
  app.dataset.folioPage='recipes';
  game.setPinned(game.pinned===id?null:id);
  recipeFocus=id;
  recipeNavigationVisit(recipeNavigation,id);
  if(game.pinned&&['build','select','ready'].includes(game.phase))phaseUi.open('recipe');
  world.sync();
  render();
  if(inDialog)openFieldBook('recipes',$('dialog').dataset.fieldBook==='recipes'?undefined:id);
}

function renderWarbandsOverview(){
  const host=$('warbands-overview');if(!host||!$('dialog').open)return;if(game.mode==='endless'&&game.round>50){host.innerHTML=endlessBookMarkup();return;}
  updateWarbandsOverviewPanel(host,game.data.waves,game.data.enemies,images,{atlas:true,balance:game.data.balance,data:game.data,round:game.round,phase:game.phase,waveLimit:game.waveLimit,developerMode:game.developerMode,intelligence:intelligenceModel,liveWarband:currentWarbandInfo(game),liveBossHealth:bossHealth(game)});
}
function warbands(){
  if(closeActiveFieldBook('waves'))return;
  if(game.mode!=='endless'||game.round<=50){openFieldBook('waves');return;}
  renderIntelligence();
  openDialog(dialogHeader('The approaching horde · 50 waves, then Endless',icon('book')+' Enemy Waves Atlas')+'<div class="dialog-body" id="warbands-overview"></div>');
  $('dialog').prepend(hudBar);
  $('dialog').dataset.fieldBook='waves';
  renderWarbandsOverview();
}
function fieldGuide(){openDialog(`${dialogHeader('A field guide for the commander','Hold the valley.')}<div class="dialog-body"><div class="help-grid"><div><h3>Five draws. One decision.</h3><p>The five defender slots are available immediately. Read the next wave’s count, resistances and abilities above DPS while choosing. Collapse either map panel into a slim line when you need more space. Open Enemy Waves above for complete wave statistics and variants; completed waves are hidden. Every round offers five candidate slots. When no legal placement remains, you can close recruitment early; unplaced slots expire without a reward. A reserved defender returns already placed at its fixed position; the other four are new random defenders. New types and ranks are hidden until each successful placement rolls a defender. Place all five, then keep one, merge an identical pair, or craft a recipe. The unchosen towers become castle walls. A candidate above Tier I may instead be downgraded by one rank and immediately kept for 200 gold. Select any basic defender and use Compare ranks in the command panel to inspect all six portraits, stats and abilities. On field shows its actual rank; merging and downgrading act on that defender. Kept defenders stand on connected stone battlements.</p><br><p>Draft cards show the tower quality: Militia, Trained, Veteran, Elite, Royal, Mythic. Two identical families and qualities among the current five candidates merge into the next quality. Ranks I–IV merge only matching recruits from the current draft. Rank VI requires two same-family rank V basic defenders freshly drawn in the same current draft; retained and reserved V defenders cannot form that pair. Advanced recipes can still use eligible retained defenders. Mythic VI is the cap and comes from merging two Royal V units.</p></div><div><h3>The maze is your weapon.</h3><p>Invaders must pass through all five numbered checkpoints in order, including the loop at the upper right. Every checkpoint is on the fifth tile from its nearest edge (four tiles before it). Only invaders reaching the keep cost lives. The slim gold guide and moving chevrons show the route enemies can use now and their travel direction. For a flying wave, the current route turns cyan and runs directly through the checkpoints. Place towers and barricades to lengthen it. A red tile means the placement is invalid. Flying invaders take a direct checkpoint route. Press M to choose a fixed maze blueprint or draw and save your own. Selecting a plan closes the panel and keeps its wall cells unchanged. Press M to change it. Commander’s spiral has a solid 3 × 3 central battery. Build blue cells and reserve the gold central positions for your strongest defenders. Counts include every checkpoint segment. The first 50 waves offer five recruits per wave; Endless continues with the same map. If no legal placement remains, finish recruitment and send the wave with the available defense. Walls and retained defenders share this budget. Demolishing a wall never refunds a placement. The planner counts existing structures outside the plan too, and warns if it exceeds the remaining draws. Flying waves ignore walls and travel directly between checkpoints.</p><br><p>Only castle walls can be demolished with Delete or Backspace for free. Retained defenders are permanent; advanced recipes may consume them and leave removable walls. Demolition works between waves. New candidates cannot be demolished before choosing a keeper. Stationary markers numbered 1–5 mark this round’s candidates; they disappear when you keep or combine. When a recipe is ready, portraits above its ingredients show the possible result: star for the result tile, minus for consumed ingredients, and a wall for discarded candidates. Retained ingredients have stationary portraits. Select a recipe portrait to inspect its ingredients. Double-click or double-tap the same portrait to create the champion at that foundation, or use Create below the draft choices. A survived wave immediately opens the next defender draft and updates the compact next-wave summary.</p></div><div><h3>Controls</h3><ul><li>Left click: place or select a tower; select a visible invader to inspect its remaining health, stats and current effects. Double-click a defender on the map or its draft card to keep it after all five placements.</li><li>1–5: select a draft card / numbered candidate</li><li>Delete / Backspace: demolish selected castle wall · free</li><li>Pan with WASD, arrow keys or a right-button drag</li><li>Q / E / middle drag: rotate</li><li>Mouse wheel: zoom · Home: reset</li><li>Space: keep / send wave / pause</li><li>P: route · G: grid · R: all ranges · M: maze blueprint</li><li>V: Enemy Waves · C: Recipes · H: this guide</li><li>Touch / iPad: drag one finger to pan; tap to place or select; pinch to zoom and drag two fingers to rotate. Double-tap a draft defender on the map or its card to keep it.</li></ul></div><div><h3>Recipe and merge markers</h3><p>Cyan marks ingredients for the pinned recipe. Violet marks a rank merge. Gold and a star mark a champion combination. A cyan stripe also marks a pinned ingredient that can merge or combine.</p></div><div><h3>Support on the field</h3><p>Friendly symbols show bonuses actually reaching a retained defender. Dread, disarm and barricade disruption appear only while their penalties are active. Select a defender to see each effect’s value and provider.</p>${supportMapLegendMarkup()}</div><div><h3>A stronger kingdom</h3><p>Kingdom XP records kills; it does not unlock champion recipes. Construction Mastery grows with each new wave, reaching 15 before wave 25 begins. Completing a normal wave earns 50 gold; a boss wave earns 200. Gold pays for lowering a draft defender by one rank; champions have fixed stats. The odds improve gradually and apply to future rounds. Each placement reveals a new random defender; invalid clicks reveal nothing. Each run starts with ${balance.commandPoints.starting} Command Points, and each campaign boss or completed Endless boss wave adds ${balance.commandPoints.bossReward}. After all five placements, Reroll costs ${balance.commandPoints.costs.reroll} CP and can be used once per draft. A returning reserved defender is protected from reroll. Reserve costs ${balance.commandPoints.costs.reserve} CP: the defender remains on its fixed tile as an inactive blocker, without attacks or support. It returns already placed in slot 1 among next draft’s five candidates, leaving four new placements. Keep it to activate it on that position. Reserve it again to carry it further; ignored returning defenders become walls normally. Reroll before confirming Reserve. Between waves, Move costs ${balance.commandPoints.costs.move} CP and exchanges a retained defender with an existing castle wall. Select a highlighted defender and then a highlighted wall; Cancel Move or Escape spends nothing. Combine the exact three ingredients shown in Recipes to create one of the ${data.recipes.length} champions. Champions keep their fixed identity and cannot be merged into additional ranks. Open Recipes to inspect their stats and abilities. Pin a recipe to see all basic recruits required by its complete crafting chain. Score grows with kills and completed waves; warlords grant larger awards.</p><br><p>Lost keep health cannot be bought back. Keep health reaching zero ends the run. Survive the final wave to win. Discoveries, audio settings and custom maze blueprints are saved in this browser. Every new run offers the tutorial again. The TIME clock measures total real time from the start, including construction and pauses. Game speed does not change it. Victory or defeat freezes the final time, which is recorded with each run’s statistics for balancing. Account runs are verified for Hall of Fame, achievements and medals. Guest runs stay local. After wave 50 the same run continues into Endless. Use Save & Main Menu to continue later. Scores from different game editions have separate rankings.</p><button class="text-button" data-action="new-run" style="margin-top:20px">Start a new run</button>${debug?'<button class="text-button" data-action="debug" style="margin-top:10px">Developer tools</button>':''}</div></div></div>`);}
function help(){fieldGuide();$('dialog-content').querySelector('.help-grid').insertAdjacentHTML('beforeend','<div><h3>Recipe planning</h3><p>Recipes require exact defender ranks. Built means a retained defender; This round means a revealed provisional recruit. Secret recipes require exact identities from the current five draws. A built component covers its ingredient branch once, and each physical defender can be allocated only once. Open a champion ingredient to inspect its requirements, or pin a recipe to plan the full chain.</p></div>');$('dialog-content').querySelector('.help-grid').insertAdjacentHTML('beforeend','<div><h3>Damage and MVP</h3><p>Physical, Magical and Holy damage all pass through armor. Holy damage ignores both damage immunities; its slow/freeze and poison/burning still obey their normal immunity rules. Evasion, refraction and direct-hit shells still apply. Poison gains an independent five-second stack per hit. Each completed wave awards one MVP level for actual HP damage, up to ten. Each level grants +5% own damage, up to +50%, with no MVP ally or armor aura. Rank VI requires two matching rank V basic defenders freshly drawn in the same current draft; retained and reserved defenders cannot form that pair. Select a retained defender to pause its attacks; passive support remains independent.</p></div><div><h3>Soundtrack and testing</h3><p>Final defender selection plays its line. Approved construction and combat tracks rotate with 1.5-second crossfades. Music is louder than attack sounds, voices lower music volume, and a quieter celebration plays after every completed wave. Pause preserves music position; game speed never changes audio speed. Developer opens seeded Sandbox and Campaign Test tools, including actual hit breakdowns and local JSON setups. Using the console excludes the whole current run from scores and statistics. Start a new ordinary run to become eligible again.</p></div>');$('dialog-content').querySelector('.dialog-body').insertAdjacentHTML('afterbegin','<button class="primary-button" data-action="tutorial-start" style="margin-bottom:20px">Replay tutorial</button>');}
function paintResult({open=false}={}){
 if(!resultContext||resultContext.game!==game)return;
 const dialog=$('dialog'),content=$('dialog-content');
 if(!open&&(!dialog.open||!content.querySelector('.account-result-panel')))return;
 const receipt=player.resultReceipt(resultContext.campaign?'campaign':'end'),issue=player.battleIssue(game.runId),key=JSON.stringify([receipt?.receiptId,receipt?.xpAfter,receipt?'confirmed':resultContext.pending,receipt?true:resultContext.localSaved,player.profile?.xpTotal,issue,player.readyAchievements.length,pendingArtifactChests(player).length]);
 if(!open&&resultContext.key===key)return;resultContext.key=key;
 const replace=dialog.open&&!!content.querySelector('.account-result-panel'),scroll=dialog.scrollTop,action=replace&&content.contains(document.activeElement)?document.activeElement.dataset?.action:null,details=replace&&content.querySelector('.account-battle-details')?.open;
 const model=runResultModel(game,{tracker:statistics?.tracker,facts:resultFacts,campaignCheckpoint:resultContext.campaign});
 openDialog(runResultMarkup(model,{receipt,profile:player.profile||{},xpBefore:resultContext.xpBefore,checkpointMode:game.confirmationProtocol===1||player.checkpointProtocol===1,verificationIssue:issue,readyCount:player.readyAchievements.length,bossLoot:Object.values(game.artifactState?.loot||{}),pendingChests:pendingArtifactChests(player).length,pending:resultContext.pending,localSaved:resultContext.localSaved}));
 if(replace){
  if(details)content.querySelector('.account-battle-details').open=true;
  if(action)content.querySelector(`[data-action="${action}"]`)?.focus({preventScroll:true});
  dialog.scrollTop=scroll;
 }
 animatePromotion(content.querySelector('.account-result-paper'),{receipt,owner:player.owner});
}
function showCampaignCheckpoint(){
 const completed=game;
 queueMicrotask(()=>{if(game===completed&&!completed.campaignResultAcknowledged)showResult(true);});
}
function settleDisplayedResult(current,campaign,{retry=false}={}){
 if(resultContext?.game!==current||resultContext.campaign!==campaign)resultContext={game:current,campaign,xpBefore:player.profile?.xpTotal??0,pending:!!current.accountId,localSaved:false};
 const context=resultContext;
 if(context.verification||context.localSaved&&!retry)return context;
 context.pending=!!current.accountId&&!current.developerMode;
 if(!context.localSaved)context.local=player.save().then(saved=>{context.localSaved=true;return saved;});
 context.verification=context.local.then(()=>player.settleResult(campaign?'campaign':'end',{saved:true,retry})).catch(error=>{
  if(resultContext===context&&current.accountId&&!mainMenu?.visible)notice(error.message);
 }).finally(()=>{context.verification=null;context.pending=false;if(resultContext===context)paintResult();});
 return context;
}
function showResult(campaign=false,{retry=false}={}){
 if(campaign)game.campaignResultPending=true;
 if(!game.data.fr010){openDialog(runResultMarkup(runResultModel(game,{tracker:statistics?.tracker,facts:resultFacts})));return;}
 settleDisplayedResult(game,campaign,{retry});paintResult({open:true});
}

function requestDeveloperConsole(){if(game.data.fr010&&game.accountId){openDialog(dialogHeader('Account run','Developer tools use Guest play')+'<div class="dialog-body"><p>Save this account run, return to the main menu and sign out to start a separate Guest test run. Account achievements and cloud records stay attached to ordinary account runs.</p><button class="primary-button" data-action="close">Back to game</button></div>');return;}document.querySelector('.player-menu').open=false;if(game.developerMode){void openDeveloperConsole();return;}openDialog(dialogHeader('Advanced tools','Activate Developer Mode?')+'<div class="dialog-body developer-warning"><p>Activating Developer Mode permanently excludes this entire current run from local scores, leaderboards and statistics, including earlier checkpoints. Closing the console does not restore eligibility. Start a new ordinary run to record results again.</p><div class="actions"><button class="text-button" data-action="close">Cancel · Keep this run eligible</button><button class="primary-button" data-action="developer-confirm">Activate Developer Mode</button></div></div>');}
function syncInspector(){phaseUi.apply(app,game);renderSidebar();renderRecipeBrowser();for(const button of app.querySelectorAll('.phase-strip [data-action]')){const action=button.dataset.action;if(action==='inspect-wave')button.setAttribute('aria-expanded',String(phaseUi.inspectorOpen&&phaseUi.view==='wave'));if(action==='inspect-keeper')button.setAttribute('aria-expanded',String(phaseUi.inspectorOpen&&phaseUi.view==='unit'&&game.selected===Number(button.dataset.id)&&!game.enemySelection));}world.resize();}
function toggleMazePanel(){game.cancelMove();world.maze.togglePanel();if(world.maze.panelOpen)phaseUi.open('maze');else phaseUi.close();syncInspector();}
async function openDeveloperConsole(){
  if(game.data.fr010&&game.accountId)return requestDeveloperConsole();
  if(!developerSession)developerSession=new DeveloperConsoleSession(game,{
    onActivate:async()=>{statistics.disableForDeveloper();if(game.data.fr010)await player.excludeDeveloper();else excludeRunResult(profile,statistics.tracker.id,{baseline:gameProfileBaseline});},
    onReset:replacement=>{startGame({replacement,preserveDeveloperSession:true});return replacement;},
  });
  await developerSession.activate();
  openDialog(`${dialogHeader('Run-local test tools','Developer Console')}<div class="dialog-body">${developerConsoleMarkup(developerSession)}</div>`);
  $('dialog-content').querySelector('.dialog-body').insertAdjacentHTML('beforeend',`<section class="developer-audio-review"><h3>Graphics recovery check</h3><button type="button" class="text-button" data-action="frame-recovery-review">Test paused recovery</button><p>Triggers one drawing error in this excluded test run. Combat must pause and require recovery before you resume.</p><h3>Recorded audio check</h3><button type="button" class="text-button" data-action="audio-bank-review">Check all ${audioReviewClipCount} recorded audio clips</button><p id="audio-review-status" role="status">Silent browser decoding: ${CURRENT_VOICE_REVIEW.expected} voices, ${RECORDED_ATTACK_TYPE_COUNT} attack sounds and ${RECORDED_MUSIC_TRACK_COUNT} music tracks.</p><details><summary>Decode report</summary><pre id="audio-review-report" style="max-height:250px;overflow:auto;white-space:pre-wrap;font-size:10px"></pre></details></section>`);
  developerConnection=connectDeveloperConsole($('dialog-content'),developerSession,{onMutation:action=>{if(action==='simulation')modalPaused=game.paused;threatAnalyzer=new WaveThreatAnalyzer(game.data);armyReadiness=new ArmyReadiness(game.data);world.sync();render();},onRun:()=>{modalPaused=game.paused;closeDialog();}});
  render();
}
async function reviewRecordedVoices(button){
  if(!debug)return;
  const status=$('audio-review-status'),report=$('audio-review-report');
  if(!status||!report)return;
  button.disabled=true;status.textContent=`Decoding all ${CURRENT_VOICE_REVIEW.expected} recorded voices…`;report.textContent='';
  try{
    const result=await recordedVoiceReview(audio,CURRENT_VOICE_REVIEW);
    if(!status.isConnected)return;
    status.textContent=result.status==='unavailable'?result.reason:result.status.toUpperCase()+': '+result.decoded+' / '+result.expected+' clips decoded · '+result.totalDurationSeconds.toFixed(2)+' seconds · '+result.sampleRates.map(rate=>rate.toLocaleString('en-US')+' Hz').join(', ');
    status.dataset.decodeStatus=result.status;report.textContent=JSON.stringify(result,null,2);
  }catch(error){if(status.isConnected){status.textContent='Voice decoding could not be completed.';report.textContent=String(error.message);}}
  finally{if(button.isConnected)button.disabled=false;}
}
async function reviewAllRecordedAudio(button){
  if(!game.developerMode)return;
  const status=$('audio-review-status'),report=$('audio-review-report');if(!status||!report)return;
  button.disabled=true;status.textContent=`Decoding ${audioReviewClipCount} recorded clips with this browser…`;
  try{
    const voices=await recordedVoiceReview(audio,CURRENT_VOICE_REVIEW),bank=await recordedAudioBankReview(audio,CURRENT_ATTACK_REVIEW),passed=voices.status==='passed'&&bank.status==='passed';
    if(!status.isConnected)return;
    status.textContent=`${passed?'PASSED':'FAILED'}: ${(voices.decoded||0)+(bank.decoded||0)} / ${audioReviewClipCount} recorded clips decoded · music cache ${bank.musicCacheBuffers} buffers`;
    status.dataset.decodeStatus=passed?'passed':'failed';report.textContent=JSON.stringify({voices,bank},null,2);
  }catch(error){if(status.isConnected)status.textContent=String(error.message);}
  finally{if(button.isConnected)button.disabled=false;}
}
function debugPanel(){if(!debug)return;openDialog(`${dialogHeader('Development build only','Commander’s tools')}<div class="dialog-body"><div class="debug-row"><button class="text-button" data-action="debug-gold">Add 1,000 gold</button><button class="text-button" data-action="debug-mastery">Next mastery</button><button class="text-button" data-action="debug-kill">Kill all enemies</button><button class="text-button" data-action="debug-skip">Complete wave</button><button class="text-button" data-action="debug-unlock">Discover all recipes</button></div><div class="debug-row"><label>Force family <select id="force-family">${Object.entries(towers).filter(([,s])=>!s.advanced).map(([id,s])=>`<option value="${id}">${s.name}</option>`).join('')}</select></label><label>Quality <select id="force-tier">${roman.map((r,i)=>`<option value="${i+1}">${r}</option>`).join('')}</select></label><button class="text-button" data-action="debug-force">Force next draft</button></div><div class="debug-row"><select id="spawn-type">${Object.entries(enemies).map(([id,e])=>`<option value="${id}">${e.name}</option>`).join('')}</select><button class="text-button" data-action="debug-spawn">Spawn enemy</button><button class="text-button" data-action="debug-spell-review">Review spells and concealment</button><button class="text-button" data-action="debug-support-review">Review support effects</button><button class="text-button" data-action="debug-defense-review">Review active defenses</button><button class="text-button" data-action="debug-critical-review">Review critical hits</button><button class="text-button" data-action="debug-inspection-review">Review enemy inspection</button><button class="text-button" data-action="debug-command-review">Review Command Points</button><button class="text-button" data-action="debug-audio-review">Check recorded voices</button><button class="text-button" data-action="debug-wave-preview" data-round="1">Review preview wave 1</button><button class="text-button" data-action="debug-wave-preview" data-round="7">Review preview wave 7</button><button class="text-button" data-action="debug-wave-preview" data-round="14">Review preview wave 14</button><button class="text-button" data-action="debug-wave-preview" data-round="20">Review preview wave 20</button><button class="text-button" data-action="debug-wave-preview" data-round="31">Review preview wave 31</button><button class="text-button" data-action="debug-wave-preview" data-round="42">Review preview wave 42</button><button class="text-button" data-action="debug-wave-preview" data-round="50">Review preview wave 50</button><button class="text-button" data-action="debug-timing-review">Review wave 25 mastery</button><button class="text-button" data-action="debug-concealment-review">Review concealment and disarm</button></div></div>`);$('dialog-content').querySelector('.dialog-body').insertAdjacentHTML('beforeend',`<section aria-label="Recorded voice check"><p id="audio-review-status" role="status" aria-live="polite">Check the ${CURRENT_VOICE_REVIEW.expected} current MP3 files with the browser decoder.</p><details><summary>Full decode report</summary><pre id="audio-review-report" style="max-height:260px;overflow:auto;white-space:pre-wrap;font-size:10px"></pre></details></section>`);}
function activateDraw(index,event=null){
  const draw=game.draft.draws[index];if(!draw||world.maze.editing){draftCardActivation.clear();return;}
  audio.unlock();
  if(draw.placed){if(applyPreparedDraftSkill(game,draw.towerId)){draftCardActivation.clear();world.doubleTap.clear();return;}draftCardActivation.activate(game,index,event);return;}
  draftCardActivation.clear();
  if(game.phase==='build'){game.activeDraw=index;game.selected=null;world.sync();render();}
}
app.addEventListener('pointerdown',event=>draftPointerInput.start(game,event));
window.addEventListener('pointermove',event=>draftPointerInput.move(event));
window.addEventListener('pointerup',event=>draftPointerInput.end(game,event));
window.addEventListener('pointercancel',event=>draftPointerInput.cancel(event));
window.addEventListener('lostpointercapture',event=>draftPointerInput.lostCapture(event));
function handleCommand(e){
  const b=e.target.closest('[data-action]');if(!b||b.disabled)return;audio.unlock();const action=b.dataset.action;
  if(action==='main-menu'){void saveAndMenu().catch(error=>notice(error.message));return;}
  if(game?.data.fr010&&(action==='new-run'||action==='restart')){void saveAndMenu().then(()=>mainMenu.click({target:mainMenu.root.querySelector('[data-menu="new"]')}));return;}
  if(action==='continue-endless'){game.campaignResultPending=false;player.acknowledgeCampaign();closeDialog();game.paused=false;resultContext=null;void player.save().catch(()=>{});return;}
  if(action==='result-chests'){mainMenu.commanderVault.tab='chests';void saveAndMenu('general').catch(error=>notice(error.message));return;}
  if(action==='result-general'||action==='result-achievements'){void saveAndMenu(action==='result-general'?'general':'achievements').catch(error=>notice(error.message));return;}
  if(action==='result-retry'){showResult(!!resultContext?.campaign,{retry:true});return;}
  if(!game||game.data.fr010&&mainMenu?.visible)return;
  if(action==='battle-statistics'){
    b.closest('details')?.removeAttribute('open');
    openDialog(dialogHeader('Current defense','Statistics')+'<section class="battle-statistics dialog-body"></section>');
    mountBattleStatistics($('dialog-content').querySelector('.battle-statistics'),game,statistics.tracker,images);
    return;
  }
  if(action==='general-skill'){game.activateGeneral(b.dataset.skill);return;}
  if(action==='general-promotion'){
    const id=Number(b.dataset.towerId);
    if(id===game.selected&&game.general.promotionState(id).available){cancelDraftSkill(game);const commit=b.dataset.benchAction==='general-promotion';if(commit&&!eligibleDrawKeeper(game,game.draft.draws.findIndex(draw=>draw.towerId===id),id))return;if(game.activateGeneral('field-promotion',id)&&commit)game.keep();}
    return;
  }
  if(action==='refit-selected'){
    const id=Number(b.dataset.towerId),state=draftSkillState(game,'deep-refit');
    if(id===game.selected&&state.available&&state.targets.includes(id)){cancelDraftSkill(game);game.downgrade(2);}
    return;
  }
  if(action==='prepare-draft-skill'){
    if(toggleDraftSkill(game,b.dataset.skill)){
      draftCardActivation.clear();world.doubleTap.clear();closeGeneralCommand();world.sync();renderDraft();renderGeneralControls();
      if(preparedDraftSkill(game)){app.dataset.folioPage='draft';syncFolio();}
      if(e.detail===0)app.querySelector('.draw-card.is-draft-skill-target,[data-action="prepare-draft-skill"][aria-pressed="true"]')?.focus({preventScroll:true});
    }
    return;
  }
  if(action==='general-range'){game.activateGeneral('extended-range');return;}
  if(action==='general-strike-prepare'){game.general.prepareStrike();return;}
  if(action==='general-strike-execute'){if(game.general.strikePrepared)game.activateGeneral('decisive-strike');return;}
  if(action==='general-strike-cancel'){game.general.cancelStrike();renderGeneralControls();const controls=b.closest('#quick-commander')||$('general-controls');controls.querySelector('[data-quick-skill="decisive-strike"] [data-quick-action],[data-command-skill="decisive-strike"] button')?.focus({preventScroll:true});return;}
  if(action==='general-focus'){game.activateGeneral('recruitment-focus',focusSlotChoice);return;}
  if(action==='finish-recruitment'){if(game.finishRecruitment()&&game.phase==='ready')sendWave();return;}

  if(action==='debug-audio-review'&&debug){void reviewRecordedVoices(b);return;}
  if(action==='frame-recovery-review'&&game.developerMode){world.frameFailureProbe=true;closeDialog();return;}
  if(action==='audio-bank-review'&&game.developerMode){void reviewAllRecordedAudio(b);return;}
  if(action==='tutorial-start'){startTutorial();return;}if(action==='tutorial-skip'){skipTutorial();return;}
  if(action==='draw'&&!world.maze.editing){draftPointerInput.click(game,e);return;}
  draftCardActivation.clear();world.doubleTap.clear();
  if(['reroll','reserve','move','merge','merge-tower','keep','keep-draw','downgrade','craft','craft-dock'].includes(action)&&cancelDraftSkill(game)){
    world.sync();renderDraft();renderGeneralControls();
  }
  if(world.maze.editing&&!['maze','camera','grid','path','ranges','close','help','inspector-close'].includes(action))return;
  if(action==='pause'||action==='speed'){combatTransport(action);return;}
  const actions={'folio-tab':()=>{if(['draft','defender','recipes'].includes(b.dataset.page)){app.dataset.folioPage=b.dataset.page;syncFolio();}},'inspector-close':()=>{if(phaseUi.view==='maze'){if(world.maze.editing)world.maze.finishEditor();world.maze.action('close');}phaseUi.close();syncInspector();$('map-start').querySelector('button')?.focus({preventScroll:true});},'inspector-wave':()=>{if(game.phase==='combat'){phaseUi.open('wave');syncInspector();}},'inspect-wave':()=>{if(game.phase==='combat'){if(phaseUi.inspectorOpen&&phaseUi.view==='wave')phaseUi.close();else phaseUi.open('wave');syncInspector();}},'inspector-unit':()=>{phaseUi.open('unit');syncInspector();},'inspector-plan':()=>{if(['build','select'].includes(game.phase)&&game.pinned&&!game.selection&&!game.draft.draws.some(draw=>draw.placed)){openFieldBook('recipes',game.pinned);return;}if(game.pinned||recipeFocus){phaseUi.open('recipe');renderRecipeBrowser();syncInspector();}},'inspect-keeper':()=>{const id=Number(b.dataset.id),hide=phaseUi.inspectorOpen&&phaseUi.view==='unit'&&game.selected===id&&!game.enemySelection;if(hide)phaseUi.close();else{game.select(id);phaseUi.open('unit');}syncInspector();},'draft-history':()=>{phaseUi.toggleHistory();render();},'guidance-dismiss':()=>{guidance.dismiss(b.dataset.guidanceId);hud();},'guidance-help':()=>{const id=b.dataset.guidanceId;guidance.dismiss(id);openDialog(dialogHeader('Optional field guidance','Command guidance')+'<div class="dialog-body">'+guidanceTopicMarkup(id,game)+'</div>');},'result-review':()=>{closeDialog();phaseUi.close();syncInspector();},'result-return':()=>showResult(),'enemy-inspect-close':()=>game.select(null),'preview-rank':()=>{const tier=Number(b.dataset.tier);if(rankPreview.select(game.selection,tier,data)){renderSidebar();renderDraft();syncFolio();$('side-body').querySelector(`[data-action="preview-rank"][data-tier="${tier}"]`)?.focus({preventScroll:true});}},'merge-tower':()=>mergeTowerFromBadge(game,Number(b.dataset.towerId),b.dataset.mergeKey),'keep-draw':()=>keepDrawKeeper(game,Number(b.dataset.index),Number(b.dataset.towerId),b.dataset.keeperKey),keep:()=>game.keep(),downgrade:()=>game.selected===Number(b.dataset.towerId)&&game.downgrade(),merge:()=>game.selected===Number(b.dataset.towerId)&&mergeTowerFromBadge(game,Number(b.dataset.towerId),b.dataset.mergeKey),craft:()=>{if(craftRecipeFromDock(game,b.dataset.id,Number(b.dataset.towerId),b.dataset.craftKey))closeDialog();},'craft-dock':()=>{if(craftRecipeFromDock(game,b.dataset.id,Number(b.dataset.towerId),b.dataset.craftKey))render();},'folio-recipe':()=>{preparationNavigation.toggle(b.dataset.id,b.dataset.defaultRecipeId);renderSidebar();renderRecipeBrowser();},'folio-champion-context':()=>{preparationNavigation.enter(b.dataset.id,b.dataset.recipeId);renderSidebar();renderRecipeBrowser();},'folio-plan-back':()=>{preparationNavigation.back();renderSidebar();renderRecipeBrowser();},'folio-ingredient-recipe':()=>{preparationNavigation.inspect(b.dataset.id);renderSidebar();renderRecipeBrowser();syncFolio();},'craft-cancel':()=>cancelRecipePreview(),'craft-preview':()=>openRecipePreview(b.dataset.id),remove:()=>game.remove(),reroll:()=>game.reroll(),reserve:()=>game.reserve(),move:()=>{if(world.maze.editing)return game.message('Finish or cancel blueprint editing before Move.');world.maze.panelOpen=false;world.maze.sync();const id=Number(b.dataset.towerId);return id===game.selected&&game.beginMove(id);},'cancel-move':()=>game.cancelMove(),mastery:()=>game.mastery(),'upgrade-special':()=>game.upgradeSpecial(),start:sendWave,codex,warbands,help,developer:()=>requestDeveloperConsole(),'developer-confirm':()=>void openDeveloperConsole(),'tower-pause':()=>!endedPhase(game.phase)&&game.setTowerAttackPaused(game.selection?.id,!game.selection?.attackPaused),close:closeDialog,pin:()=>pinRecipe(b.dataset.id),'recipe-open':()=>openRecipePreview(b.dataset.id),'recipe-explore':()=>openRecipePreview(b.dataset.id),'recipe-history-back':()=>{const id=recipeNavigationStep(recipeNavigation,-1);if(id)openRecipePreview(id,{record:false});},'recipe-history-forward':()=>{const id=recipeNavigationStep(recipeNavigation,1);if(id)openRecipePreview(id,{record:false});},'recipe-first':()=>openRecipePreview(game.recipes[0].id),'recipe-prev':()=>browseRecipe(-1),'recipe-next':()=>browseRecipe(1),'recipe-return':()=>openRecipePreview(game.pinned),'audio-settings':()=>toggleAudioSettings(),path:()=>toggleWorld('showPath','path'),grid:()=>toggleWorld('showGrid','grid'),ranges:()=>toggleWorld('showRanges','ranges'),maze:()=>toggleMazePanel(),camera:()=>world.resetCamera(),restart:()=>{closeDialog();void requestFactionRun();},'new-run':()=>void requestFactionRun(),debug:debugPanel};
  if(actions[action]){actions[action]();if(['codex','warbands','help','new-run','maze','camera'].includes(action))document.querySelector('.player-menu').open=false;}
  else if(debug&&action.startsWith('debug-')){
    if(action==='debug-critical-review'){prepareCriticalReview(game);modalPaused=false;closeDialog();}
    if(action==='debug-timing-review'){prepareConstructionTimingReview(game);modalPaused=false;closeDialog();}
    if(action==='debug-inspection-review'){prepareEnemyInspectionReview(game);modalPaused=true;closeDialog();}
    if(action==='debug-enemies-review'){prepareEnemyReview(game);modalPaused=true;closeDialog();}
    if(action==='debug-secret-claire'){prepareSecretDraftReview(game,'ladyclaire');modalPaused=false;closeDialog();}
    if(action==='debug-markers-review'){prepareRecipeMarkerReview(game);closeDialog();}
    if(action==='debug-merge-review'){prepareMergeReview(game);closeDialog();}
    if(action==='debug-soil-review'||action==='debug-ruin-review'){
      const point=game.grid.checkpoints[action==='debug-soil-review'?1:5],half=(game.grid.size-1)/2;
      closeDialog();world.clearPointer();world.controls.target.set(point.x-half,.55,point.z-half);world.camera.position.set(point.x-half+3.7,9.6,point.z-half+8.1);world.controls.update();
    }
    if(action==='debug-spell-review'){prepareSpellReview(game);closeDialog();}
    if(action==='debug-support-review'){prepareSupportReview(game);closeDialog();}
    if(action==='debug-defense-review'){modalPaused=true;closeDialog();prepareDefenseReview(game);}
    if(action==='debug-concealment-review'){modalPaused=false;closeDialog();prepareConcealmentReview(game);}
    if(action==='debug-review'||action==='debug-boss-review'){prepareBattleReview(game,action==='debug-boss-review');closeDialog();}
    if(action==='debug-gold')game.economy.reward(1000,180);
    if(action==='debug-mastery')game.economy.setConstructionRound(game.economy.constructionRound+1);
    if(action==='debug-wave-preview'){prepareWavePreviewReview(game,Number(b.dataset.round));modalPaused=false;closeDialog();}
    if(action==='debug-command-review'){prepareCommandPointsReview(game);closeDialog();}
    if(action==='debug-kill')game.combat.enemies.forEach(enemy=>game.combat.damage(enemy,1e9,'holy',{},null));
    if(action==='debug-skip'&&game.phase==='combat'){game.combat.enemies=[];game.combat.spawnQueue=[];game.completeWave();}
    if(action==='debug-unlock'){game.recipes.forEach(r=>game.discoveries.add(r.id));profile.factionDiscoveries={...profile.factionDiscoveries,[game.factionId]:[...game.discoveries]};saveProfile(profile);}
    if(action==='debug-force')game.draft.forced={family:$('force-family').value,tier:Number($('force-tier').value)};
    if(action==='debug-spawn'&&game.phase==='combat')game.combat.spawn($('spawn-type').value);
    render();notice('Developer change applied.');
  }
}
function commandPointerIdentity(button){const action=button?.dataset.action;if(action==='pause'||action==='speed')return {game,signature:JSON.stringify([game.round,game.phase,action,action==='pause'?game.paused:game.speed])};const tower=game.selection;return {game,signature:JSON.stringify([game.round,game.phase,game.paused,game.speed,game.selected,tower?[tower.id,tower.family,tower.tier,tower.state,tower.x,tower.z,tower.attackPaused,tower.priority]:null,game.enemySelection?.id??null,game.commandMove.active,game.commandMove.fromId??null])};}
const commandPointerInput=new CommandPointerInput({hitTest:(x,y)=>document.elementFromPoint(x,y),captureIdentity:button=>commandPointerIdentity(button),validateIdentity:(snapshot,button)=>snapshot?.game===game&&snapshot.signature===commandPointerIdentity(button).signature,activate:(button,event)=>handleCommand({target:button,detail:1,pointerType:event.pointerType,clientX:event.clientX,clientY:event.clientY})});
window.addEventListener('pointerdown',event=>commandPointerInput.start(event),true);
window.addEventListener('pointermove',event=>commandPointerInput.move(event),true);
window.addEventListener('pointerup',event=>commandPointerInput.end(event),true);
window.addEventListener('pointercancel',event=>commandPointerInput.cancel(event),true);
window.addEventListener('lostpointercapture',event=>commandPointerInput.lostCapture(event),true);
window.addEventListener('scroll',()=>commandPointerInput.clear(),true);
window.addEventListener('wheel',()=>commandPointerInput.clear(),{capture:true,passive:true});
window.addEventListener('blur',()=>commandPointerInput.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)commandPointerInput.clear();});
app.addEventListener('click',event=>{if(commandPointerInput.suppressClick(event)){event.preventDefault();event.stopImmediatePropagation();}},true);
app.addEventListener('click',handleCommand);
function toggleWorld(key,action){world[key]=!world[key];world.sync();document.querySelector(`[data-action="${action}"]`)?.setAttribute('aria-checked',String(world[key]));}
app.addEventListener('change',e=>{if(e.target.id==='general-focus'||e.target.dataset.recruitmentClass!==undefined){focusSlotChoice=e.target.value;renderGeneralControls();}});
// Leave native menu dialogs in charge of Escape before a battle exists.
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&typeof mainMenu!=='undefined'&&mainMenu?.visible&&e.target?.closest?.('dialog[open]'))return;if(e.key==='Escape'&&(!game||typeof factionChoicePending!=='undefined'&&factionChoicePending)){e.preventDefault();return;}if(!game||typeof factionChoicePending!=='undefined'&&factionChoicePending)return;if(typeof mainMenu!=='undefined'&&mainMenu?.visible)return;if(e.key==='Escape'&&!$('dialog').open&&cancelDraftSkill(game)){e.preventDefault();world.sync();renderDraft();renderGeneralControls();return;}if(e.key==='Escape'&&phaseUi.inspectorOpen&&!$('dialog').open&&!game.commandMove.active&&!world.maze.editing){e.preventDefault();if(phaseUi.view==='maze')world.maze.action('close');phaseUi.close();syncInspector();return;}if(e.key==='Escape'&&game?.commandMove.active&&!$('dialog').open){e.preventDefault();game.cancelMove();return;}if(e.key==='Escape'&&world?.maze.editing&&!$('dialog').open){e.preventDefault();world.maze.finishEditor();return;}if(e.key==='Escape'&&game?.enemySelection&&!$('dialog').open){e.preventDefault();game.select(null);return;}if(e.ctrlKey||e.metaKey||e.altKey||document.activeElement.closest('#quick-commander')||document.activeElement.closest('.tutorial-card')||document.activeElement.isContentEditable||['INPUT','SELECT','TEXTAREA','BUTTON','A','SUMMARY'].includes(document.activeElement.tagName))return;if($('dialog').open)return;const key=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright','delete','backspace'].includes(key))e.preventDefault();world.keys.add(key);if(e.repeat)return;audio.unlock();if(world.maze.editing){if(key==='escape')world.maze.finishEditor();if(key==='m')world.maze.togglePanel();if(key==='home')world.resetCamera();return;}if(key==='delete'||key==='backspace'){game.remove();return;}if(/^[1-5]$/.test(key)&&['build','select'].includes(game.phase))document.querySelector(`[data-action="draw"][data-index="${Number(key)-1}"]`)?.click();if(key===' '){mainAction();}if(key==='c')codex();if(key==='v')warbands();if(key==='h')help();if(key==='p')toggleWorld('showPath','path');if(key==='g')toggleWorld('showGrid','grid');if(key==='r')toggleWorld('showRanges','ranges');if(key==='m')toggleMazePanel();if(key==='home')world.resetCamera();if(key==='f2'&&debug)debugPanel();});
window.addEventListener('pagehide',()=>{void statistics?.flushExclusions({keepalive:true});if(game?.data.fr010)void player?.save().catch(()=>{});});
window.addEventListener('keyup',e=>world?.keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{draftPointerInput.clear();world?.keys.clear();if(game?.phase==='combat'){if($('dialog').open)modalPaused=true;game.paused=true;render();}});document.addEventListener('visibilitychange',()=>{if(document.hidden){draftPointerInput.clear();if(typeof mainMenu!=='undefined'&&mainMenu?.visible){audio.syncGameState({phase:'menu',paused:true});}else if(game?.phase==='combat'){if($('dialog').open)modalPaused=true;game.paused=true;render();}}else if(typeof mainMenu!=='undefined'&&mainMenu?.visible){audio.syncGameState({phase:'menu',paused:false});}});
let factionChoicePending=false;
async function requestFactionRun(selectedFactionId=null,{replace=false}={}){
 if(factionChoicePending)return;factionChoicePending=true;
 const previousGame=game,wasPaused=game?.paused;if($('dialog').open)closeDialog();if(game){modalPaused=wasPaused;game.paused=true;}
 const prepare=async(id,{signal})=>{
  if(signal.aborted)throw Error('Selection cancelled.');
  let saved=false;
  try{
   await withBattlefieldLoading(async status=>{
    warmFactionAssets(id);
    status.textContent=player.user?'Connecting to your account…':'Creating your defense…';
    const context=await player.newRun(id,{replace});
    await player.attach(context.game,{...context,fresh:true});saved=true;
    status.textContent='Loading the map and opening units…';
    await openBattlefield(context.game,false);
    mainMenu.hide();
   });
  }catch(error){
   if(saved){mainMenu.closeReplace(false);await mainMenu.show('home',{skipCloudCheck:true});}
   throw error;
  }
 };
 try{const committed=selectedFactionId?(await prepare(selectedFactionId,{signal:new AbortController().signal}),true):await chooseFaction({registry:factionRegistry,replace:!!previousGame,allowCancel:true,confirm:prepare});if(!committed&&previousGame===game&&game){game.paused=wasPaused;render();}
 }catch(error){if(previousGame===game&&game){game.paused=wasPaused;render();}throw error;}finally{factionChoicePending=false;}
}
let warmedFaction=null;
function warmFactionAssets(faction){
 warmBattlefieldScenery(faction);
 if(warmedFaction===faction||globalThis.navigator?.connection?.saveData)return;
 warmedFaction=faction;
 const data=currentFactionData(faction);
 for(const entry of data.defenderAssets||[]){
  if(entry.tier!==1||data.towers[entry.family]?.advanced||!entry.portrait)continue;
  const image=new Image();image.fetchPriority='low';image.src=siteUrl(entry.portrait);
 }
}
async function withBattlefieldLoading(prepare){
 audio.unlock();audio.syncGameState({phase:'build',paused:document.hidden});
 const screen=document.createElement('dialog');screen.className='battlefield-entry-loading';screen.setAttribute('aria-labelledby','battlefield-entry-title');
 screen.innerHTML=`<img src="${siteUrl('assets/ui/war-table/ui-icons/loading.webp')}" width="112" height="112" alt=""><h2 id="battlefield-entry-title">Preparing the battlefield</h2><p role="status">Loading the map and opening units…</p><div class="battlefield-entry-actions" hidden><button type="button">Back to Home</button>${player.user?'<a href="?offline=guest">Play a local guest defense</a>':''}</div>`;
 const status=screen.querySelector('[role="status"]'),actions=screen.querySelector('.battlefield-entry-actions'),back=actions.querySelector('button');
 screen.addEventListener('cancel',event=>{event.preventDefault();if(!actions.hidden)back.click();});document.body.append(screen);
 try{screen.showModal();return await prepare(status);}catch(error){
  audio.syncGameState({phase:'menu',paused:document.hidden});
  if(!screen.open)throw error;
  screen.querySelector('h2').textContent='Defense could not start';
  status.textContent=error?.message||'Return to Home and try again.';
  actions.hidden=false;back.focus();
  await new Promise(resolve=>back.addEventListener('click',resolve,{once:true}));
  throw error;
 }finally{screen.close();screen.remove();}
}
async function openBattlefield(candidate,restoring){
 const staging=stageFactionRun(candidate.data,candidate);
 try{await staging.stagedWorld.prepareOpening();}catch(error){staging.stagedStatistics.dispose();staging.stagedWorld.dispose();staging.stage.remove();throw error;}
 startGame({factionData:candidate.data,replacement:candidate,restoring,staging});
}
function stageFactionRun(factionData,replacement){
 const candidate=replacement||new Game(factionData,{seed:debug?Number(params.get('seed')||42):Date.now(),waveLimit:waves.length,discoveries:profile.factionDiscoveries?.[factionData.factionId]||[]});
 const stage=document.createElement('div');stage.style.cssText='position:absolute;inset:0;width:100%;height:100%;visibility:hidden';app.append(stage);let stagedWorld;
 try{stagedWorld=new Battlefield(stage,candidate,(x,z)=>{audio.unlock();const occupied=game.grid.occupied.get(cellKey(x,z));if(game.commandMove.active){if(occupied)game.selectMove(occupied);return;}if(occupied)game.select(occupied);else game.place(x,z);});stagedWorld.onDraftTarget=id=>applyPreparedDraftSkill(candidate,id);}catch(error){stagedWorld?.dispose();stage.remove();throw error;}
 let stagedStatistics;try{stagedStatistics=new StatisticsClient(candidate,{enabled:!debug&&!candidate.developerMode&&!candidate.data.fr010});}catch(error){stagedWorld.dispose();stage.remove();throw error;}
 return {candidate,stage,stagedWorld,stagedStatistics};
}
function startGame({replacement=null,preserveDeveloperSession=false,factionData=data,restoring=!!replacement,staging=null}={}){
 commandPointerInput.clear();const {candidate,stage,stagedWorld,stagedStatistics}=staging||stageFactionRun(factionData,replacement);
 app.dataset.folioPage='draft';commandPointerInput.clear();audio.resetRun({keepOpening:true});if(!preserveDeveloperSession){developerConnection?.dispose();developerConnection=null;developerSession?.dispose();developerSession=null;}audio.cancelSelectionVoice();rankPreview.clear();preparationNavigation.clear();tour.finish({reason:'reset',restoreFocus:false});if(game&&!game.developerMode&&!game.data.fr010)recordRunResult(profile,game,{id:statistics?.tracker.id,version:statistics?.tracker.version});statistics?.checkpoint({abandoned:true});statistics?.dispose();recipeFocus=null;folioRecipeId=null;folioRecipeSelection=null;previewPrevious=null;recipeNavigation.history=[];recipeNavigation.index=-1;draftPointerInput.clear();if(game&&!game.developerMode&&!game.data.fr010){profile.bestScore=Math.max(profile.bestScore,game.score||0);saveProfile(profile);}const previousField=$('battlefield');if(world)world.dispose();previousField.replaceWith(stage);stage.id='battlefield';stage.style.cssText='';data=factionData;app.dataset.faction=data.factionId;document.querySelector('.brand').title=data.factionName;towers=data.towers;recipes=data.recipes;images={...referencePortraitImageMap()};for(const a of data.defenderAssets||[]){images[a.family+':'+a.tier]=siteUrl(a.portrait);if(a.tier===1)images[a.family]=siteUrl(a.portrait);}gameProfileBaseline=structuredClone(profile);phaseUi=new PhaseUiState();panelDetails.clear();resultFacts=new RunResultFacts();guidance=new ContextGuidance({seen:guidanceSeen(profile.guidanceSeen),onSeen:seen=>{profile.guidanceSeen=seen;saveProfile(profile);}});game=candidate;threatAnalyzer=new WaveThreatAnalyzer(game.data);armyReadiness=new ArmyReadiness(game.data);previous=performance.now();dpsTracker=new TowerDpsTracker();dpsMeasurement=new DpsMeasurement();dpsWave=null;statistics=stagedStatistics;statistics.tracker.startedAt=statistics.tracker.clock?.()??statistics.tracker.startedAt;world=stagedWorld;
 for(const [action,key]of [['path','showPath'],['grid','showGrid'],['ranges','showRanges']])document.querySelector(`[data-action="${action}"]`)?.setAttribute('aria-checked',String(world[key]));
  for(const event of ['click','keydown'])world.maze.panel.addEventListener(event,()=>{queueMicrotask(()=>{if(world.maze.panelOpen)phaseUi.open('maze');else if(phaseUi.view==='maze')phaseUi.close();syncInspector();});});
  game.on((type,payload)=>{if(type==='artifact-chest-earned')queueMicrotask(()=>notice('Boss chest earned · available in Commander → Chests after this battle.'));if(type==='general-promoted'){rankPreview.clear();draftCardActivation.clear();world.doubleTap.clear();}if(type==='general-fortified')notice(`Fortified Keep · +${payload.amount} starting health · ${game.lives}/${game.maxLives}`);if(type==='recipe-inspect'&&game.selected===payload.anchorId)openRecipePreview(payload.recipeId,{fromMarker:true});if(type==='combine'){game.previewRecipeId=null;recipeFocus=null;previewPrevious=null;if(payload.resolvedDraft)phaseUi.open('unit');else phaseUi.close();}if(type==='selection'&&payload.id!==null)phaseUi.open('unit');resultFacts.event(type,payload,game);guidance.event(type,payload,game);if(['reroll','reserve','move','command-points'].includes(type)){draftCardActivation.clear();world.doubleTap.clear();}if(type==='wave'){dpsTracker.reset(game.combat.elapsed);dpsWave=game.round;dpsMeasurement.startWave(game.round);}if(type==='wave-complete')dpsMeasurement.completeWave(game,dpsTracker);if(type==='hit')dpsTracker.recordHit(payload,game.combat.elapsed);audio.play(type,type==='defender-select'&&!['soldier','archer','mage','druid','cleric','frostwarden','stormcaller','ladyclaire'].includes(payload.tower?.family)?{...payload,tower:null}:type==='wave'&&game.wave?.boss?{...payload,bossId:game.wave.groups?.find(g=>game.data.enemies[g.type]?.boss)?.type||game.wave.groups?.[0]?.type||null}:payload);if(type==='message')notice(payload.text);if(type==='change'||type==='mvp-awarded')render();if(type==='discover'&&!game.developerMode&&!game.data.fr010){profile.factionDiscoveries={...profile.factionDiscoveries,[game.factionId]:[...game.discoveries]};recordRunResult(profile,game,{id:statistics.tracker.id,version:statistics.tracker.version,outcome:'playing'});saveProfile(profile);}if(['reward','won','lost'].includes(type)){if(!game.developerMode&&!game.data.fr010){profile.bestWave=Math.max(profile.bestWave,type==='reward'?payload.round:game.round-(type==='lost'?1:0));profile.bestScore=Math.max(profile.bestScore,game.score||0);if(type==='won')profile.wins++;recordRunResult(profile,game,{id:statistics.tracker.id,version:statistics.tracker.version,outcome:type==='reward'?'playing':type});saveProfile(profile);}}if(type==='mvp-awarded')notice(`${towers[payload.tower.family].name} · MVP ${payload.level}/10`);if(type==='combine')notice(`${towers[payload.tower.family].name} ${towers[payload.tower.family].advanced?'forged!':`upgraded to ${balance.tiers[payload.tower.tier-1]}.`}`);if(type==='campaign-cleared'){showCampaignCheckpoint();}if(game.data.fr010&&(type==='general-activated'||type==='reward'))queueMicrotask(()=>void player?.save().then(()=>player.flush()).catch(()=>{}));if(type==='won'||type==='lost')showResult();});
  if(debug)window.__BASTIONS__={game,world,data,render};
  for(const [action,key] of [['path','showPath'],['grid','showGrid'],['ranges','showRanges']]){const button=document.querySelector(`[data-action="${action}"]`);button.classList.toggle('active',world[key]);button.setAttribute('aria-pressed',String(world[key]));}
  if(game.data.fr010&&game.phase==='combat'&&!statistics.tracker.current)statistics.tracker.event('wave',{});if(!staging)void world.loadAssets();render();if(!restoring&&!game.developerMode&&game.general?.value('fortified-keep')>0)game.emit('general-fortified',{amount:game.general.value('fortified-keep'),maxLives:game.maxLives});offerTutorial({replacement:restoring});const campaignReceipt=player?.game===game?player.resultReceipt('campaign'):null;if(campaignReceipt?.acknowledged||game.campaignResultAcknowledged)game.campaignResultPending=false;if(game.campaignResultPending||player?.game===game&&player.campaignPending)showCampaignCheckpoint();
}
function initializePlayerMenu(){
let achievementNotices;
player=new PlayerClient({base:playerApi,onChange:()=>{if(game)renderGeneralControls();mainMenu?.refreshAccount();if(resultContext&&$('dialog').open&&$('dialog-content').querySelector('.account-result-panel'))paintResult();},onNotice:text=>notice(text),onAchievement:event=>achievementNotices?.push(event),onReset:()=>{if(game){game.paused=true;if($('dialog').open)closeDialog();void mainMenu?.show('home');}},onPromotion:receipt=>{const inResult=$('dialog').open&&$('dialog-content').querySelector('.account-result-panel'),current=player.resultReceipt(resultContext?.campaign?'campaign':'end');if(!inResult||!current||current.levelAfter<=current.levelBefore)showPromotionNotice(receipt,player.owner);}});
achievementNotices=new AchievementNotices({player,onView:async id=>{if(game){game.paused=true;await player.save();}await mainMenu.openAchievements({focusId:id,status:id?'all':'ready'});}});
// Browsers may suspend timers on a background tab. Check again on return.
let seasonTimer,refreshingSeason=false;
async function refreshSeason(){
  clearTimeout(seasonTimer);
  const now=Date.now(),month=currentSeason(now);
  let delay=Math.min(86400000,seasonWindow(month).end-now+100);
  if(!document.hidden&&player.online&&player.user&&player.profile?.achievementSeason<month&&!refreshingSeason){
    const owner=player.owner;
    refreshingSeason=true;
    try{
      const profile=await player.request('/player/profile');
      if(player.owner===owner){
        player.applyProfile(profile);
        player.onChange();
        if(mainMenu.visible&&['achievements','ranks','general'].includes(mainMenu.page))await mainMenu.show(mainMenu.page);
        if(profile.achievementSeason!==month)delay=60000;
      }
    }catch{delay=60000;}finally{refreshingSeason=false;}
  }
  clearTimeout(seasonTimer);
  seasonTimer=setTimeout(refreshSeason,delay);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshSeason();});
void refreshSeason();
mainMenu=new MainMenu({player,app,audio,onPrepareFaction:warmFactionAssets,onBlueprintSaved:plan=>{if(world?.maze){const library=loadBlueprintLibrary(localStorage);world.maze.saved=library.plans;world.maze.choose(plan.id);}},onNew:({factionId,replace})=>requestFactionRun(factionId,{replace}),onResume:restored=>withBattlefieldLoading(()=>openBattlefield(restored,true)),onSave:async()=>{if(game){game.paused=true;await player.save();}},onVolumeChange:(category,value)=>{audio.setCategoryVolume(category,value);profile.audioVolumes={music:audio.getCategoryVolume('music'),sounds:audio.getCategoryVolume('sounds')};saveProfile(profile);}});
}

try{
 initializePlayerMenu();images={...referencePortraitImageMap()};
 void bootToMenu(()=>player.initialize({localGuest:params.get('offline')==='guest',waitForRecovery:false}),async()=>{
  const failed=params.has('error'),error=params.get('error');
  const page=failed?'sign-in':params.has('reset')&&params.has('token')?'reset-password':'home';
  await mainMenu.show(page);
  if(player.readyAchievements.length)player.onAchievement({type:'summary',count:player.readyAchievements.length});
  if(error==='account_not_linked')mainMenu.status('An account with this email already exists. Sign in with your original method or reset your password.',true);
  else if(failed)mainMenu.status(error==='email_not_verified'?'Check your email and open the verification link to finish signing in.':'Sign-in did not complete. Please try again.',error!=='email_not_verified');
 }).catch(error=>failGameBoot(error));

  let frameStage='idle';
  startFrameLoop({step(now){const elapsedDt=Math.max(0,(now-previous)/1000),dt=Math.min(elapsedDt,0.05);previous=now;if(game&&world&&!mainMenu.visible)withTowerStatSnapshot(game.data,()=>{const graphicsReady=world.contextRecovery?.update()!==false;frameStage='statistics';statistics.sample(dt,elapsedDt);frameStage='simulation';game.tick(graphicsReady?dt:0,elapsedDt);if(graphicsReady){frameStage='battlefield';world.update(dt);}frameStage='interface';uiClock+=dt;if(uiClock>0.2){hud();uiClock=0;}if(graphicsReady)world.contextRecovery?.frameSucceeded();});player.update();},onError(error){if(game)game.paused=true;if(world?.contextRecovery)world.contextRecovery.fail(error,{stage:frameStage});else console.error(error);}});
}catch(error){console.error(error);finishGameBoot();app.innerHTML=`<div class="error-screen"><h1>The battlefield could not be drawn.</h1><p>This game needs a browser with WebGL enabled. Try a recent Chrome, Edge, or Firefox with hardware acceleration turned on.</p><p>${String(error.message).replace(/[<>]/g,'')}</p><button class="primary-button" onclick="location.reload()" style="margin-top:20px">Try again</button></div>`;}
