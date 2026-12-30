# Weapon effects, persistent conditions and attack sounds

The FR009 presentation revision of **0.6.12** covers all **258 current native V3 faction/rank profiles**. The [current follow-up](DRAGON_AIR_AND_SLOW_VISIBILITY.md) allows all four Elf dragons' existing cones to attack flyers and keeps automatic Slow visuals hidden. Other combat values, targeting, projectile travel, attack schedules, recipes and approved model files remain unchanged. The original art-direction prompts are maintained in the local design package; [implementation evidence](FR009_IMPLEMENTATION.md) records the original revision and its current follow-up.

## Attacks

The active native weapon and authored motion choose the projectile or contact shape; damage class and element choose its accents. Bows fire arrows, guns fire bullets, artillery fires its appropriate ammunition, and melee weapons retain their actual strikes. Older inactive geometric-model metadata cannot override the current native weapon. Human Soldier uses its current spear at all six ranks.

Lightning has a bright volumetric white core, a wider cyan corona, local forks and one short release pulse. A bounded screen-size floor keeps it readable at overview zoom. Arrows and rifle tracers also retain visible thickness without changing their length or motion. Colored spell cores retain their element rather than clipping to white. Busy-wave instancing preserves each weapon's shape instead of converting it to a generic line. Material silhouettes distinguish arrows and heavy bolts, solid cannonballs, unfused Catapult stones, mortar shells, bombs and hot metal fragments. Native blade, spear, hammer, fist, claw, wood and percussion contacts retain their authored gestures.

Ricochet uses the originating weapon's visual grammar at its real secondary endpoints. Fire Splash has a dedicated fire eruption only when the actual proc succeeds; it does not create timed Burn. Dwarf fire machines retain Physical ground-and-air cones, including both existing Heavy Flamethrower nozzles. All four Elf dragons have Magical ground-and-air cones and retain their independent Fire Aura/Spark assignments. Cinder Adept and Inferno Magister remain aura-only, without invented targeted projectiles.

## Persistent enemy conditions

Body effects follow the real native enemy envelope. Procedural flames use rising tongues, pale hot centers and cooling edges; Poison uses softly moving translucent green volumes and bubbles. Slow has no automatic body effect or enemy marker; its movement and inspection data remain active. Freeze has partial faceted ice, Stun has overhead stars, and Root has woody bindings. Armor loss, healing denial, regeneration reduction, both immunity-weakening channels and Fire Aura contact heat have separate shapes. Bleed and Petrify remain reserved renderer forms without new defender assignments. Concurrent timed Burn retains its taller flames while live Fire Aura uses a low contact accent. Healing blocked and healing reduced occupy separate overhead slots when both are active.

The renderer reads actual timed conditions and live aura coverage. Effects remain while those conditions apply and disappear on expiry, lost coverage, removal, death or concealment. Pausing preserves their simulation time. Reduced motion keeps a clear static form. Healing and electrical hit pulses remain separate transient feedback. Geometry, draw budgets and disposal are bounded; model materials are not modified.

## Recorded sounds

The [current attack bank](../public/assets/audio/combat-effects-current/catalogue.json) contains 34 mastered effects for 136 character families and 258 faction/rank profiles. The 12 music tracks and 272 character lines are unchanged. The owner approved all 34 effects and 272 lines heard in 0.9.6.12 on 2026-12-26. [Approval record](audio/approved-combat-sounds-20261226.json). Both generators match each attack ID and MP3 SHA-256 against this record. A changed recording returns to listening review.

The primary release plays once. Bomb and grenade projectiles add a single explosion on impact, independent of how many targets take splash damage. Other impacts, hit outcomes, damage ticks, chains and secondary abilities stay silent. A continuous attack shares one sustained voice per sound. Fire pulses use the attack event. Missing samples stay silent. There is no synthesized weapon fallback.

The blade release combines a swing with resonant steel. Daggers, paired blades, ice spears, mechanical fists and pressurized nozzles have dedicated mixes. Bows play the string release first. A separate arrow whistle starts 125 ms into the recording, followed by a spell trail for magical arrows. The Blacksmith uses an anvil and the Dwarf Airship fires a cannon. The Banshee cry uses three pitch layers with a fading echo. Flame mixes layer ignition and crackling embers. Fire pulses last about 2.6 seconds. Nozzles use a shared steady loop with 270 ms of fade at the end of a 460 ms hold. All four dragons use the 0.9.6.9 breath recording, looping from 20% to 74% with a 190 ms hold and a 45 ms fade. The gallery bakes each attack into a single WAV and simulates a 400 ms flight for explosives.

To reproduce the bank, run `node tools/master-attack-foley.mjs` with FFmpeg on PATH or set FFMPEG_PATH. Local Sound WAVs and exact prompts are in `output/audio/attack-foley-current/`. Then run `node tools/build-current-combat-audio.mjs`. The latter verifies the MP3 hashes, active bindings and preserved music before writing the game catalogue. Regenerate the [listening panel](../sites/defender-faction-atlas-20261021/README.md) after preparing the edition.

Mute, the Sounds volume control, pause, stale-download cancellation, fixed playback speed and concurrency limits apply to the new recordings. Legacy recording constants and receipts remain separate from the current 34-effect review contract.

## Verification

Independent scheduled combat comparisons cover every profile with and without VFX, checking ordered events, HP and projectile timing. Native shaded captures cover close/overview weapons, forced overflow, all 14 condition channels, expiry, motion, pause and reduced motion. Actual-game browser checks exercise current attack recordings and the diagnostic audio review; real battlefield status checks verify fire, poison and Slow around native bodies and health bars.

Current FR009 implementation and verification evidence is maintained locally under `output/implementation/fr009-current/`. The preserved audio-selection evidence remains under `output/implementation/combat-effects-current/`. Public deployment identity is recorded in [the current release receipt](../output/implementation/release-current/deployment.json). The canonical design gallery remains local only.
