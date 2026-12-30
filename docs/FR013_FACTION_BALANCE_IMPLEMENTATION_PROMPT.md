# FR-013 — Cross-Faction Combat Engine, Aura, Stat & Recipe Rebalance (Codex Implementation Specification)

**Status** · Approved on 2026-12-26 and deployed in **0.9.7** on 2026-12-30. This specification uses 0.9.6.5 (`b77cdf35`) as its original baseline. The ten differences between the explicit profile tables and the general inheritance target are recorded in [the data regression test](../tests/fr013-data.test.mjs).

**Scope:** Full gameplay balance pass aligning **Dwarves (`forge`)** and **Elves (`grove`)** with the **Human (`crown`)** baseline across combat engine rules, support auras, basic defenders, champion regressions, positional bonuses, and recipe trees, while preserving 100% deterministic replay compatibility for pre-existing saved defenses.

---

## 0. Architectural & Replay-Compatibility Contract (Mandatory)

1. **Non-destructive registry layering (`FR-013`):**
   - Do **not** mutate or rewrite historical delta files (`data/fr002-approved.json` through `data/fr007-r3-approved.json`) or historical registry modules (`game/core/fr002-registry.js` through `game/core/fr008-registry.js`), so that all historical unit tests (`tests/fr001-*.test.mjs` through `tests/fr008-*.test.mjs`) continue passing verbatim.
   - Author the new balance delta in `data/fr013-approved.json` and `game/core/fr013-registry.js` (`export function applyFr013Registry(baseline)` + `export function fr013HumanStats(stats, profile)`), applied on top of `applyFr008Registry(...)` inside `game/core/current-data.js`.
2. **Saved-run & server replay compatibility (`balanceVersion: 2`):**
   - Extend `currentFactionData(id, { elfAirTargeting = true, balanceVersion = 2 } = {})` in `game/core/current-data.js`:
     - `balanceVersion === 1`: returns the exact `0.9.6.5` pre-FR-013 faction data (`!data.fr013`, `data.balanceVersion = 1`).
     - `balanceVersion === 2` (default for all newly created games): applies `applyFr013Registry`, sets `data.fr013 = true` and `data.balanceVersion = 2`.
   - Gate every combat-engine rule change in Section 1 on `!!this.game.data.fr013` (or `!!data?.fr013`).
   - Persist `balanceVersion: game.data.balanceVersion ?? 1` in `serializeRun` (`game/core/run-state.js`), restore with `balanceVersion: snapshot.balanceVersion ?? 1` in `restoreRun` (`game/core/run-state.js`), and validate `(snapshot.balanceVersion ?? 1) === (trusted.balanceVersion ?? 1)` in `backend/run-checkpoint.js`, `backend/player-service.js`, and `backend/replay-work.js` (following the exact pattern of `elfAirTargeting`, `commanderRulesVersion`, and `endlessRulesVersion`).
3. **Preserved assets & IDs:**
   - Keep all `8` basic defender IDs and all `38` champion IDs per faction (`144` basic ranks + `114` champion entries) completely unchanged.
   - Preserve all 3D models (`Antigravity v8` basics + `Human Champions v7` + `v060` Dwarf/Elf models), portraits, audio banks, recorded prompts, reviews, and player score/achievement records.

---

## 1. Combat Engine Unification (`data.fr013 === true`)

### 1.1 Bounded Stacking for `Poison` and `Burn` (`game/core/combat.js`, `game/core/fr002-combat.js`)
- **Problem:** `Poison` (8 Human units) stacks infinitely (`1` independent 5 s stack per hit, e.g., `70` concurrent stacks under haste auras) while its ability text falsely states *"Only the strongest Poison deals damage; new hits refresh it"*. Meanwhile, `Burn` (16 Dwarf units, 5 Elf units) is capped at `1` strongest-only stack (`600 DPS` ceiling across the entire army).
- **FR-013 Rule (`data.fr013 === true`):**
  - **`Poison` (`MAX_POISON_STACKS = 4`, duration `5 s` per stack):** An enemy holds up to **4 independent 5-second Poison applications**. When a 5th hit lands while 4 applications are active, compare `newTotal = dps * 5` against the active application with the smallest remaining damage `minApp = argmin(app.dps * app.time)`. If `newTotal >= minApp.dps * minApp.time`, replace `minApp` with the new 5 s application.
  - **`Burn` (`MAX_BURN_STACKS = 3`, duration `3 s` per stack):** Convert `Burn` under `data.fr013` to use the exact same independent-slice multi-application tracker (`updateBurn`, mirroring `updatePoison`) with up to **3 independent 3-second Burn applications** per enemy (replacing the application with the lowest remaining `dps * time` when full).
  - **Catalogue copy:** Update `Poison` ability text to *"Hits poison the target for X Magical damage/s for 5 s (stacks up to 4 times)."* and `Burn` ability text to *"Hits burn the target for X Magical damage/s for 3 s (stacks up to 3 times)."*

### 1.2 Status Transmission Through `Cancel Physical / Magic Immunity Aura` (`game/core/combat-rules.js`, `game/core/combat.js`, `game/core/fr002-combat.js`, `game/core/sky-hunt.js`)
- **Problem:** `statusEffectAllowed` in `game/core/combat-rules.js` checks legacy `enemy.statuses?.breachPhysical` / `breachMagic`, which no current unit produces after `FR-003`. Consequently, even inside a `100%` `Cancel Magic/Physical Immunity Aura VI`, enemies remain 100% immune to `Burn`, `Poison`, `Anti-Regeneration`, `Slow`, `Slow Aura`, `Freeze`, `Stun`, and `Root` (except Dwarf `Sky Hunt`'s one-off `FR-008` patch).
- **FR-013 Rule (`data.fr013 === true`):**
  - Add `statusImmunityTransmission(enemy, effect, immunityCoverage, data)`:
    - Physical-gated effects: `['slow', 'freeze', 'stun', 'root', 'gazeSlow']`. If `!enemy.physicalImmune || enemy.statuses?.breachPhysical?.time > 0`, return `1`. Under `data?.fr013`, return `immunityCoverage?.physical?.multiplier || 0`.
    - Magical-gated effects: `['poison', 'burn', 'healBlock', 'regenReduction']`. If `!enemy.magicImmune || enemy.statuses?.breachMagic?.time > 0`, return `1`. Under `data?.fr013`, return `immunityCoverage?.magical?.multiplier || 0`.
    - All other effects (such as `shred`): return `1`.
  - **Continuous & DoT effects (`slow`, `slowAura`, `gazeSlow`, `sky-hunt`, `poison`, `burn`, `regenReduction`, `healBlock`):** Allowed whenever transmission `m > 0`. Multiply the effect magnitude (`slow` amount, `slowAura` amount evaluated live per tick, `poison` / `burn` DPS, `regenReduction` amount, `healBlock` duration) by `m`. (Note: for Dwarf `Sky Hunt`, `normal * m` produces the exact same value as `FR-008`, now unified with the general rule.)
  - **Hard crowd control (`freeze`, `stun`, `root`):** Allowed against matching-immune enemies when **`m >= 0.65`** (i.e., `Cancel Immunity Aura IV–VI`). Multiply the resulting control duration by `m` (in addition to the existing `0.5×` boss duration multiplier and `factionControlRecovery`).
  - Do not clear active statuses at the top of `CombatManager.update` when `m > 0` for that enemy's current position; for aura-transmitted `Slow Aura`, evaluate live coverage every tick without leaving a lingering timer outside the aura.

### 1.3 Full `boost` (`Attack Speed Aura` & `Dread`) Scaling on `weaponCycle` and `continuousAttack` (`game/core/fr002-combat.js`)
- **Problem:** `continuousAttack` (`Flame Cone`) scales with `morale` (`Morale Boost` + artifact speed) rather than `boost` (`bonuses.haste * (1 - dread)`), getting `+0%` from ally `Attack Speed Auras` and `0%` penalty from enemy `Dread`. `weaponCycle` does not scale `reload` or `spinUpSeconds` by ally `Attack Speed Auras` or `Dread`.
- **FR-013 Rule (`data.fr013 === true`):**
  - **`continuousAttack` (`Flame Cone`):** Multiply per-tick cone damage by `boost` (`cone.dps * dt * boost`) instead of `cone.dps * dt * morale` (`boost` passed from `CombatManager.update` already incorporates `bonuses.haste` — which includes `Attack Speed Aura`, `Morale Boost`, artifact speed, and Sapper penalty — multiplied by `(1 - dread)`).
  - **`weaponCycle`:** Advance `priorState.waitRemaining` during `reload` and `spinUpSeconds` by `dt * boost` (`priorState.waitRemaining = Math.max(0, priorState.waitRemaining - dt * boost); priorState.readyAt = c.elapsed + priorState.waitRemaining / boost;`), and on magazine depletion set `state.waitRemaining = weapon.fixedInterval + weapon.reload + (weapon.spinUpSeconds || 0)` (drained at rate `boost`), so a `+50%` Attack Speed Aura increases full-cycle sustained DPS by `+50%` and `Dread` slows it consistently.

### 1.4 Air Targeting & Tooltip Sync for Dwarf Flame Weapons (`game/core/fr002-combat.js`, `game/core/fr013-registry.js`)
- **Problem:** All 4 Dwarf `Flame Cone` champions (`dw_steamharpooner`, `dw_flamewarden`, `dw_emberanvil`, `dw_bombardking`) and `Heat` pulses filter `!e.flying`, dealing `0 DPS` to flying waves and flying bosses `W30`, `W40`, and `W50`. Additionally, `FR-004` boosted `continuousAttack.dps` by `+50%` without updating `cone.dps` in `abilities`.
- **FR-013 Rule:**
  - On `dw_steamharpooner`, `dw_flamewarden`, `dw_emberanvil`, and `dw_bombardking`: set `groundOnly = false`, `continuousAttack.targeting = 'ground-and-air'`, and `cone.targeting = 'ground-and-air'`; synchronize `cone.dps` and `cone.text` with actual `continuousAttack.dps` (`2250`, `2700`, `3105`, `13500`, *"to ground and flying enemies"*).
  - In `updateFr002Tower`, change `heat` victim filtering under `data.fr013` from `!e.flying` to `attackTargetAllowed(s, e)`.

### 1.5 `Multishot` + `Splash` / `Cleave` Target Eligibility (`game/core/fr002-combat.js`)
- **Problem:** `excluded = new Set(shot.directTargets || [e])` prevents `Gatling Golem` (`Multishot 5 + Splash`) and `Iron Colossus` (`Multishot 10 + Splash`) from splashing onto any of the other 4–9 enemies targeted in the same salvo.
- **FR-013 Rule (`data.fr013 === true`):**
  - Keep AoE emission strictly on `shot.firstPrimary` (only 1 splash/cleave explosion per attack release), but set `const excluded = new Set([e])` so only the primary target of the first projectile is excluded from its own splash/cleave radius.

### 1.6 Smart Debuff Spreading (`spreadEffect`) & `Visibility` Cleanup (`game/core/factions.js`, `game/core/combat.js`, `game/core/visibility.js`)
- **Problem:** Human `druid` (`spreadEffect: 'poison'`) and `runebreaker` (`spreadEffect: 'shred'`) automatically prioritize un-debuffed enemies in `CombatManager.targetList`, while Dwarf and Elf basic debuffers (`dw_runesmith`, `el_drow_cinder`, `el_drow_blade`) tunnel-vision the front enemy. Also `visibility.js` hardcodes `tower.family === 'cleric' ? r.clericRadius : ...`.
- **FR-013 Rule (`data.fr013 === true`):**
  - Set `spreadEffect: 'shred'` on all 6 basic ranks of `dw_runesmith` (`Runesmith`) and `el_drow_cinder` (`Nigthweaver`).
  - Set `spreadEffect: 'regenReduction'` on all 6 basic ranks of `el_drow_blade` (`Drow Assassin`). In `CombatManager.targetList`, extend the in-flight projectile reservation filter for `effect === 'regenReduction'` (`s.stats.abilities?.some(a => a.familyId === 'anti-regeneration')` and skip targets where `!statusEffectAllowed(e, 'regenReduction')` with `0` transmission).
  - Set `detectionRange: 6` on Human `cleric` R1–R6 (`Visibility I`, radius `6`) via `fr013HumanStats` and simplify `visibility.js` under `game.data.fr013` to `towerStats(tower, game.data).detectionRange || 0`.

---

## 2. Basic Defenders Rebalance (Slots A–H, Ranks I–VI)

Apply the following exact profile adjustments in `FR-013` (all unlisted basic units/fields remain unchanged):

| Slot | Faction & Unit ID | Current Values (0.9.6.5) | FR-013 Target Values | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `crown / soldier` | R1–R6 `range: 2.5`, `melee: true` (`groundOnly`), no abilities | R5–R6 `range: 2.75`; R6 gains **`Physical Cleave I`** (`35%`, `radius: 1.5`, `cleave: 0.35, cleaveRadius: 1.5, cleaveType: 'physical'`) | Compensates `Soldier` being the only `groundOnly` basic defender across all 3 factions. |
| **A** | `forge / dw_shieldguard` | R1–R6 `damage: [27, 54, 108, 192, 330, 720]`, `int: 0.9` (`30–800 DPS`) | R1–R6 `damage: [23.4, 46.8, 93.6, 180, 333, 810]`, `int: 0.9` (`26 / 52 / 104 / 200 / 370 / 900 DPS`) | Trims overtuned R1–R3 DPS (which beat `Soldier` while hitting air + slowing) and smooths R6 scaling. |
| **A** | `grove / el_moonblade` (*Elf Defender*) | R1–R2 `Cleave I (35%, r=1.5)`, R3–R4 `Cleave II (50%, r=4.0)`, R5–R6 `Cleave III (65%, r=2.25)` | Fix Cleave radius progression across R1–R6: R1–R2 `35%, r=1.5`; R3–R4 `50%, r=2.25`; R5–R6 `65%, r=3.0` | Eliminates the broken R4→R5 AoE radius drop from `4.0` down to `2.25`. |
| **B** | `forge / dw_musketeer` | R1–R6 `damage: [30, 60, 120, 225, 450, 975]` (`37.5–914 DPS`) | R1–R6 `damage: [24, 48, 96, 210, 440, 1120]` (`30 / 60 / 120 / 210 / 412.5 / 1050 DPS`) | Aligns R1–R3 with Human `Archer` (`24/48/96 DPS`) given `5.0` range + Penetration/True Strike, while lifting R6 + full haste reload scaling. |
| **C** | `forge / dw_runesmith` | R1–R6 no `spreadEffect` | Add **`spreadEffect: 'shred'`** on R1–R6 | Smart armor-shred distribution matching Human `Engineer`. |
| **D** | `forge / dw_boarrider` | R1–R6 `Charged Attack` + `Slow I–X` (duplicates `Shieldguard` Slow) | Replace `Slow` on R1–R6 with **`Splash I`** (`25%, r=2.0` on R1–R3) and **`Splash II`** (`40%, r=2.25` on R4–R6); keep `Charged Attack` | Removes redundant basic `Slow` and gives Boar Riders a distinct shock-cavalry AoE identity. |
| **D** | `grove / el_sealweaver` (*Drow Shaman*) | `Cancel Magic Immunity Aura I/II/III` radius `2.5 / 3.0 / 3.5`; no speed aura | Increase `Cancel Magic Immunity Aura I/II/III` radius to **`4.0 / 4.5 / 5.0`** (parity with `FR-004` `Runesmith`); add **`Attack Speed Aura`** (`radius: 5`, bonus **`+15% / +20% / +25% / +30% / +40% / +50%`** on R1–R6) | Gives Elves usable magic-immunity coverage and their missing basic `Attack Speed Aura`. |
| **E** | `crown / cleric` | R1–R6 `Visibility` listed as `3.5 / 4.0` in JSON, hardcoded `6` in `visibility.js` | Set `Visibility I (radius: 6)` & `detectionRange: 6` explicitly across R1–R6 | Exact data/engine parity across all detectors. |
| **E** | `grove / el_drow_cinder` (*Nigthweaver*) | R1–R6 no `spreadEffect` | Add **`spreadEffect: 'shred'`** on R1–R6 | Smart armor-shred distribution matching Human `Engineer`. |
| **F** | `grove / el_drow_blade` (*Drow Assassin*) | R1–R6 `range: 2.5`, no `spreadEffect` | Increase R1–R6 `range: 3.0`; add **`spreadEffect: 'regenReduction'`** | Lets basic anti-regen defender reliably tag regenerating waves (`W8, W15, W21, W32, W38, W43, W49`). |
| **G** | `crown / frostwarden` | R1–R6 `damage: [6, 12, 18, 24, 30, 108]` (`int 1.0`, R6 `0.6`) | Update R4–R5 `damage` from `24 / 30` to **`36 / 60`** (`[6, 12, 18, 36, 60, 108]`) | Fixes mid-rank single-target DPS plateau before Rank VI. |
| **G** | `grove / el_drow_acolyte` (*Elven Priestess*) | R5 `Magical Cleave V (70%, r=5.0)` → R6 `Magical Cleave VI (80%, r=3.0)` | Increase **`Magical Cleave VI` radius from `3.0` to `5.5`** (applies to `Elven Priestess R6` and `Battlemage Expert`) | Fixes the Mythic-rank Cleave radius regression (`5.0 → 3.0`). |
| **H** | `grove / el_dragon_keeper` | R4–R6 `Burn III/IV/V (32/64/240)`; `Spark I–VI` `cooldown: 5, targets: 1` | Upgrade R4–R6 Burn to **`Burn IV / V / VI (64 / 240 / 600)`**; upgrade `Spark I–VI` to **`cooldown: 4, targets: 2`** | Brings `Dragon Keeper` up to par with Dwarf `Blacksmith` / `Grenadier`. |

---

## 3. Support Auras, Positional Bonuses & Champion Adjustments

### 3.1 Positional Bonus Rebalance: Dwarf `Bonded Formation` (`game/core/faction-combat.js`, `data/fr013-approved.json`)
- **Rule change (`data.fr013 === true`):**
  - Change adjacency check for `bonded-formation` in `factionPrimaryBonuses` from 4-cardinal (`|dx| + |dz| === 1`) to **8-directional Chebyshev adjacency (`Math.max(Math.abs(t.x - tower.x), Math.abs(t.z - tower.z)) === 1`, excluding self)** so diagonal neighbors around maze corners count.
  - Increase `Bonded Formation I` damage bonus from `+20%` to **`+25%`** (`bonusPercent: 25`).
  - Unify `partnerIds` across all **11** Dwarf `Bonded Formation` owners (`dw_ironclad`, `dw_breachorgan`, `dw_deepdelve`, `dw_salvomarshal`, `dw_tunnelsapper`, `dw_nullifier`, `dw_worldanvil`, `dw_warcaller`, `dw_boaravatar`, `dw_steamrail`, `dw_ironstorm`) so any two Dwarf formation champions reinforce each other without forcing a `range 11` sniper next to a specific dead-end frontline unit. (Elf `Lone Vigil I` keeps its `+20%` 4-cardinal solo rule.)

### 3.2 Human (`crown`) Champion Adjustments
1. **`archbishop` (*Archbishop*, `TOP`):**
   - Lower `otomad` `Attack Speed Aura X` from `+500%` (`haste: 5.0`) to **`+175%` (`haste: 1.75`, `bonusPercent: 175`)**, preserving `stackKey: 'otomad'`, `Damage Aura III (+100%)`, and `Protection Aura III (100%)`. (Combined with `High Priest +100% standard`, maximum Human aura multiplier becomes `3.75 × 2.0 = 7.5×` DPS instead of `14.0×`.)
   - Restore **`Visibility I` (`radius: 6`, `detectionRange: 6`)** so upgrading `High Priest → Archbishop` no longer loses stealth detection.
2. **`dawnspire` (*Glacial High Paladin*, `TOP`):**
   - Increase `damage` from `450` (`interval: 0.6`, `750 DPS`) to **`1650` (`interval: 0.75`, `2200 Holy DPS`)** so hits pierce late-game `Kraken Shell` (`200–273`), and add **`Freeze I` (`10%` chance, `2 s` duration, `fr005CanonicalControl: true`)**.
3. **`mechanicalgolem` (*Royal Battery*, `TOP`):**
   - Increase `damage` from `126` (`interval: 1.0`, `126 DPS`) to **`1800` (`interval: 0.8`, `2250 Physical DPS`)** and restore **`Freeze I` (`10%` chance, `2 s` duration, `fr005CanonicalControl: true`)** inherited from `Cannon` (`griffinbomber`).
4. **`fireballista` (*Fire Ballista*, `Advanced`):**
   - Increase `damage` from `396` (`interval: 0.8`, `495 DPS`) to **`920` (`interval: 0.8`, `1150 Physical DPS`)** and add **`Splash III` (`60%`, `radius: 2.5`, `splash` / secondary area damage)** so this terminal siege specialist holds distinct AoE armor-breaking value.
5. **`archangel` (*Paladin Oathbreaker*, `Advanced`):**
   - Recipe cost reduced from `Frozen Paladin + Storm Eagle + Frost Warden V` (`EqVal 76`) to **`Frozen Paladin + Storm Eagle + Frost Warden IV` (`EqVal 68`)**.
   - Increase `range` from `4.5` to **`5.5`**, `damage` from `198` (`interval: 1.0`) to **`550` (`interval: 0.9`, `611 Holy DPS`)**, and `bouncingFrostDamage` (*Frost Bounce I*) from `250` to **`950` Holy damage**.

### 3.3 Dwarves (`forge`) Champion Adjustments
*(Includes monotonic ability inheritance for all new `Main Advanced + Specialist Advanced + Basic VI → TOP` fusions in Section 4!)*

1. **`dw_ironwarden` (*Dwarf Axeman*, `BASIC`, now `EqVal 3` starter):** Adjust `damage` from `225` to **`135`** (`interval: 0.9`, `150 DPS` + `Berserker I`, `Slow IV`, `Physical Cleave I`) to match its new `R1+R1+R1` cost.
2. **`dw_griffinscout` (*Griffin Scout*, `BASIC`, now `EqVal 3` starter):** Adjust `damage` from `165` to **`125`** (`interval: 1.0`, `125 DPS` + `Armor Reduction III`, `Sky Hunt I`) to match its new `R1+R1+R1` cost.
3. **`dw_grapeshotcart` (*Mortar Dwarf*, `ADVANCED`):** Restore **`Critical Strike I` (`10%`, `×5`)** alongside `Armor Penetration II (20%)`, `Slow VIII (50%, r=3)`, `Splash V (100%, r=3)`, `True Strike III (60%)`.
4. **`dw_highthane` (*Griffin Commander*, `TOP`):**
   - Fix ability regression: upgrade `Sky Hunt I` (`+50%`, `25%` slow in `3` tiles) to **`Sky Hunt III` (`+75%` anti-air Physical damage, `75%` flying Slow Aura in `5` tiles)** (matching predecessor `Armored Griffin Rider` and ingredient `Griffin Handler VI`).
   - Add **`True Strike Aura I` (`radius: 5`, `evasionIgnorePercent: 100`)** so Dwarves have a late-game teamwide counter to `25%` Evasion waves.
5. **`dw_boaravatar` (*Boar Warlord*, `TOP`, fuses `Armored Boar Rider + War Drummer + Boar Rider VI`):**
   - Inherit full support kit from `War Drummer`: upgrade `Attack Speed Aura I (+20%)` to **`Attack Speed Aura VII (+70%, radius: 5)`**, restore/upgrade **`Damage Aura II (+50%, radius: 5)`**, add **`Protection Aura III (100%, radius: 5)`**, **`Bonded Formation I (+25%)`**, and **`Keep Recovery I (1%)`** (keeping `Burn V`, `Charged Attack V`, `Critical Strike III`, `Slow X`; adjust `damage` `4500 → 3600` since it now buffs its own DPS by `1.7 × 1.5 = 2.55×` via its auras — note `supportBonuses` in `math.js` checks `other !== tower` or includes `other === tower`? *Important check for Codex:* in `math.js` line 74, `for (const other of towers)` includes `other === tower`! Verify self-aura inclusion so `Boar Warlord` effective self-DPS is ~`9,500–11,000` rather than `23,000`!).
6. **`dw_ironstorm` (*Master Sniper*, `TOP`, fuses `Heavy Sniper + Mortar Dwarf + Musketeer VI`):**
   - Add **`Splash III` (`60%`, `radius: 2.5`)** inherited from `Mortar Dwarf` (keeping `damage: 13500`, `Armor Penetration III`, `Bonded Formation I (+25%)`, `Critical Strike III`, `Execution I`, `Ricochet IV`, `True Strike IV`).
7. **`dw_dwarship` (*Dwarf Airship*, `TOP`, fuses `Griffin Bomber + Siege Cannon + Grenadier VI`):**
   - Inherit **`Freeze I` (`10%`, `2 s`)** and **`Fire Aura II` (`100 DPS`, `radius: 3.0`)** from `Siege Cannon` alongside `Armor Reduction Aura III (-45, r=5.5)`, `Burn VI (600)`, `Splash V (100%, r=3.0)`, and increase `damage` `2700 → 3150`.
8. **`dw_salvomarshal` (*Iron Colossus*, `TOP`, fuses `Gatling Golem + Forge Sentinel + Dwarf Miner VI`):**
   - Inherit **`Armor Penetration III` (`25%`)**, **`Attack Speed Aura VII` (`+70%, radius: 5`)** (up from `+50%`), and **`Stun I` (`20%`, `2 s`)** from `Forge Sentinel` alongside `Armor Reduction VI (-32)`, `Bonded Formation I (+25%)`, `Multishot IV (10)`, `Ricochet II`, `Splash IV (80%, r=2.75)`.
9. **`dw_bombardking` (*Fire Furnace*, `TOP`, fuses `Heavy Flamethrower + Forge Dwarf + Blacksmith VI`):**
   - Inherit **`Armor Penetration III` (`25%`)** and **`Range Aura I` (`+1, radius: 5`)** from `Forge Dwarf` alongside `Flame Cone V` (`13500 DPS`, `90°`, `ground-and-air`), `Burn VI (600)`, `Heat VI (1400 / 4 s, ground-and-air)`.

### 3.4 Elves (`grove`) Champion Adjustments
*(Includes full `Cancel Magic Immunity Aura` radius parity with `FR-004`, Elf `Attack Speed Aura` & `True Strike Aura`, and monotonic inheritance for all `TOP` fusions!)*

1. **`Cancel Magic Immunity Aura` radius expansion + Elf `Attack Speed Aura` & `True Strike Aura` across the Phantom/Oracle support lineage:**
   - **`el_veil_adept` (*Wraithcaller*, `BASIC`, now `EqVal 3` starter):** `damage: 100 → 85`; `Cancel Magic Immunity Aura III` (`50%`, **radius `3.5 → 5.0`**); add **`Attack Speed Aura II` (`+25%, radius: 5`)**; keep `Visibility I (radius: 6)`.
   - **`el_sealwarden` (*Moon Specter*, `INTERMEDIATE`):** `Cancel Magic Immunity Aura IV` (`65%`, **radius `4.0 → 5.5`**); add **`Attack Speed Aura IV` (`+40%, radius: 5`)**; upgrade `Protection Aura I (25%, r=3)` to **`Protection Aura II` (`50%, radius: 4`)**; keep `Anti-Regeneration I`, `Visibility I`.
   - **`el_moonwell_seer` (*Banshee*, `ADVANCED`):** `Cancel Magic Immunity Aura V` (`80%`, **radius `4.5 → 6.0`**); add **`Attack Speed Aura VI` (`+60%, radius: 5`)**; upgrade `Damage Aura I (+10%)` to **`Damage Aura II` (`+30%` or existing `+50%` level, `radius: 5`)**; keep `Protection Aura II (50%, r=4)`, `Range Aura I (+1, r=5)`, `Anti-Regeneration II`, `Visibility I`.
   - **`el_stag_oracle` (*Crescent Revenant*, `ADVANCED`):** `Cancel Magic Immunity Aura V` (`80%`, **radius `4.5 → 6.0`**); add **`Attack Speed Aura VI` (`+60%, radius: 5`)** and **`True Strike Aura I` (`100%, radius: 5`)**; keep `Anti-Regeneration II`, `Keep Recovery I (1%)`, `Protection Aura II (50%, r=4)`, `Splash II (40%, r=2.25)`, `Visibility I`.
   - **`el_eclipse_unbinder` (*Eclipse Phantom*, `TOP`, fuses `Banshee + Crescent Revenant + Drow Shaman VI`):** `Cancel Magic Immunity Aura VI` (`100%`, **radius `5.0 → 6.5`**); add **`Attack Speed Aura VIII` (`+80%, radius: 5`)**, **`True Strike Aura I` (`100%, radius: 5`)**, **`Keep Recovery I` (`1%`)**, and **`Splash III` (`60%, radius: 2.5`)** alongside `Damage Aura II (+50%, r=5)`, `Protection Aura III (100%, r=5)`, `Range Aura II (+3, r=5)`, `Anti-Regeneration II`, `Visibility I`.
2. **`el_drow_ashblade` (*Assassin Expert*, `ADVANCED`) & `el_drow_eclipse_duelist` (*Assassin Master*, `TOP`):**
   - On `Assassin Expert`: upgrade `Armor Reduction II (-4)` to **`Armor Reduction VI` (`-32`, `4 s`)** and increase `range` `3.75 → 4.0`.
   - On `Assassin Master`: upgrade `Armor Reduction III (-8)` to **`Armor Reduction VIII` (`-40`, `4 s`)**, add **`Armor Penetration III` (`25%`)**, and increase `range` `4.25 → 4.5`.
3. **`el_drow_night_hierarch` (*Battlemage Master*, `TOP`):**
   - Increase `damage` from `4200` to **`5200`** (`interval: 0.65`, `8000` raw / `9600` 1T-DPS with `Charged Attack V`) and add **`Armor Penetration II` (`20%`)** alongside `Magical Cleave VII (100%, r=7)` and `True Strike IV (100%)`.
4. **`el_elven_king` (*World Oak Ent*, `TOP`, fuses `Ironbark Ent + Stag Bulwark + Elf Defender VI`):**
   - Inherit **`Root I` (`1 s` duration, `3 s` cooldown, `1` target)** from `Stag Bulwark` alongside `Charged Attack V`, `Critical Strike III`, `Physical Cleave IV`, and `Stun I`.
5. **`el_starfall_bowmaster` (*Eagle Ranger*, `TOP`, fuses `Ranger Warden + Drow Huntress + Elven Ranger VI`):**
   - Inherit **`Armor Reduction VI` (`-32`, up from `-16`)**, **`Critical Strike I` (`10%, ×5`)**, and **`Execution I` (`15 s` cooldown, `×10` boss damage)** from `Drow Huntress` alongside `Lone Vigil I (+20%)` and `Multishot IV (10 targets)`; adjust `damage` from `2600` to **`2100`** (`interval: 0.6`, so with `Crit I` `1T-DPS = 4900 + Execution`, `10T-DPS = 49,000`).
6. **`el_drow_cinderqueen` (*Eclipse Broodmother*, `TOP`, fuses `Spider Queen + Moonweb Hunter + Nigthweaver VI`):**
   - Inherit **`Root I` (`1 s` duration, `3 s` cooldown, `1` target)** and **`Slow Aura III` (`40%, radius: 4`)** from `Moonweb Hunter` alongside `Anti-Regeneration II`, `Armor Reduction IX (-64)`, `Charged Attack V`, and `Slow VIII (50%, r=3)`.
7. **`el_ancient_patriarch` (*Ancient Dragon Patriarch*, `TOP`):**
   - Upgrade `Spark VII` from `targets: 1, cooldown: 5` to **`targets: 2, cooldown: 4`** (`4000` Magical damage per target) and increase `Flame Cone V` from `9000` to **`10500 DPS`** (`90°`, `ground-and-air`), keeping `Fire Aura IV (1200 DPS, r=5.5)` and `Burn VI (600 DPS × up to 3 stacks)`.

---

## 4. Exact Verified Recipe Tables (`FR-013`)

### Mathematical Verification Summary
Both revised Dwarf and Elf recipe trees satisfy **all structural invariants**:
- **38 recipes per faction** (37 ordinary + `ladyclaire`), **exact 3 physical ingredients** per recipe, **0 cycles**, **0 duplicate ingredient multisets**.
- **All 48 basic defender profiles (`8 families × Ranks I–VI`)** in every faction have **`1 to 3` immediate recipe outputs (`0` dead ranks, `0` overloaded `>3` ranks)**:
  - Humans (`crown`): `16` with 1 choice, `31` with 2 choices, `1` with 3 choices, `0` dead.
  - Dwarves (`forge`): `15` with 1 choice, `32` with 2 choices, `1` with 3 choices, `0` dead.
  - Elves (`grove`): `15` with 1 choice, `32` with 2 choices, `1` with 3 choices, `0` dead.
- **2 starter `EqVal = 3` (`R1 + R1 + R1`) Basic champions** + **2 `EqVal = 4` Basic champions** in Dwarves and Elves (matching Humans' smooth Waves 2–5 opening).
- **5 direct `depth = 1` (`Rank V + Rank IV + Rank II/III/IV`) Advanced catch-up recipes** in Dwarves and Elves (matching Humans' mid-game high-roll catch-up champions).
- **8 `Champion + Champion + Basic` fusions** (`3` at `Advanced` + `5` at `TOP`) in Dwarves and Elves — early/mid champions merge off the map to free prime central maze tiles, and **`0` non-TOP champions are dead ends (`0/38`)**!
- **Balanced Basic Slot Demand (`A..H`):**
  - Dwarves (`forge`): `25 to 32` leaf occurrences across all 8 families (**`1.28×` max/min ratio**, down from `2.21×`).
  - Elves (`grove`): `23 to 33` leaf occurrences across all 8 families (**`1.43×` max/min ratio**, down from `2.41×`).

### 4.1 Human (`crown`) Recipe Delta
- **Only 1 recipe changes:**
  - `archangel` (*Paladin Oathbreaker*, `Advanced`): `winterhold:1 + starfall:1 + frostwarden:5` → **`winterhold:1 + starfall:1 + frostwarden:4`** (`EqVal 76 → 68`).
- All other 37 Human recipes in `data/recipes.json` (and `crown` in `factions-v060.json`) remain unchanged. Keep `data/recipes.json` and `crown` registry entries synchronized via `fr013-registry.js` / `currentFactionData`.

### 4.2 Dwarves (`forge`) — Complete 38 Recipes

| Unit ID | Display Name | Class | Ingredient 1 | Ingredient 2 | Ingredient 3 | EqVal |
| :--- | :--- | :---: | :--- | :--- | :--- | ---: |
| `dw_ironwarden` | Dwarf Axeman | `BASIC` | `dw_shieldguard` I | `dw_boarrider` I | `dw_furnacetender` I | 3 |
| `dw_griffinscout` | Griffin Scout | `BASIC` | `dw_griffinhandler` I | `dw_musketeer` I | `dw_runesmith` I | 3 |
| `dw_boarlancer` | Boar Lancer | `BASIC` | `dw_boarrider` I | `dw_shieldguard` II | `dw_engineer` I | 4 |
| `dw_fuserunner` | Bomb Dwarf | `BASIC` | `dw_grenadier` I | `dw_griffinhandler` II | `dw_furnacetender` I | 4 |
| `dw_longrifle` | Dwarf Rifleman | `BASIC` | `dw_musketeer` I | `dw_griffinhandler` II | `dw_grenadier` II | 5 |
| `dw_repeatercrew` | Gatling Gunner | `BASIC` | `dw_engineer` I | `dw_musketeer` II | `dw_shieldguard` II | 5 |
| `dw_runemortar` | Rune Dwarf | `BASIC` | `dw_runesmith` I | `dw_boarrider` II | `dw_engineer` II | 5 |
| `dw_pressuresmith` | Steam Dwarf | `BASIC` | `dw_furnacetender` II | `dw_grenadier` I | `dw_runesmith` II | 5 |
| `dw_ashshield` | Dwarf Dualist | `INTERMEDIATE` | `dw_ironwarden` (Champ) | `dw_shieldguard` III | `dw_furnacetender` III | 11 |
| `dw_skyhook` | Griffin Gunner | `INTERMEDIATE` | `dw_griffinscout` (Champ) | `dw_griffinhandler` III | `dw_musketeer` III | 11 |
| `dw_ironclad` | Iron Golem | `INTERMEDIATE` | `dw_repeatercrew` (Champ) | `dw_engineer` III | `dw_musketeer` II | 11 |
| `dw_boarstandard` | Boar Drummer | `INTERMEDIATE` | `dw_boarlancer` (Champ) | `dw_boarrider` III | `dw_shieldguard` III | 12 |
| `dw_firebomber` | Fire Bomber | `INTERMEDIATE` | `dw_fuserunner` (Champ) | `dw_grenadier` III | `dw_griffinhandler` III | 12 |
| `dw_steamharpooner` | Flamethrower | `INTERMEDIATE` | `dw_pressuresmith` (Champ) | `dw_furnacetender` III | `dw_grenadier` II | 11 |
| `dw_thunderlock` | Dwarf Sniper | `INTERMEDIATE` | `dw_longrifle` (Champ) | `dw_musketeer` III | `dw_grenadier` III | 13 |
| `dw_tunnelsapper` | Rune Mage | `INTERMEDIATE` | `dw_runemortar` (Champ) | `dw_runesmith` III | `dw_boarrider` III | 13 |
| `dw_warcaller` | War Drummer | `ADVANCED` *(depth 1)* | `dw_boarrider` V | `dw_shieldguard` IV | `dw_runesmith` II | 26 |
| `dw_grapeshotcart` | Mortar Dwarf | `ADVANCED` *(depth 1)* | `dw_musketeer` V | `dw_grenadier` IV | `dw_griffinhandler` II | 26 |
| `dw_cinderhowitzer` | Siege Cannon | `ADVANCED` *(depth 1)* | `dw_grenadier` V | `dw_boarrider` IV | `dw_furnacetender` II | 26 |
| `dw_emberanvil` | Forge Dwarf | `ADVANCED` *(depth 1)* | `dw_runesmith` V | `dw_furnacetender` IV | `dw_boarrider` II | 26 |
| `dw_deepdelve` | Forge Sentinel | `ADVANCED` *(depth 1)* | `dw_shieldguard` V | `dw_engineer` IV | `dw_engineer` III | 28 |
| `dw_nullifier` | Rune Guardian | `ADVANCED` *(fusion)* | `dw_tunnelsapper` (Champ) | `dw_runemortar` (Champ) | `dw_runesmith` IV | 26 |
| `dw_bulwarkcaptain` | Dwarf Berserker | `ADVANCED` *(fusion)* | `dw_ashshield` (Champ) | `dw_ironwarden` (Champ) | `dw_shieldguard` V | 30 |
| `dw_talonlord` | Armored Griffin Rider | `ADVANCED` *(fusion)* | `dw_skyhook` (Champ) | `dw_griffinscout` (Champ) | `dw_griffinhandler` V | 30 |
| `dw_goreback` | Armored Boar Rider | `ADVANCED` | `dw_boarstandard` (Champ) | `dw_boarrider` IV | `dw_shieldguard` IV | 28 |
| `dw_griffinbomber` | Griffin Bomber | `ADVANCED` | `dw_firebomber` (Champ) | `dw_griffinhandler` IV | `dw_grenadier` IV | 28 |
| `dw_steamrail` | Heavy Sniper | `ADVANCED` | `dw_thunderlock` (Champ) | `dw_musketeer` IV | `dw_griffinhandler` IV | 29 |
| `dw_breachorgan` | Gatling Golem | `ADVANCED` | `dw_ironclad` (Champ) | `dw_engineer` V | `dw_musketeer` IV | 35 |
| `dw_flamewarden` | Heavy Flamethrower | `ADVANCED` | `dw_steamharpooner` (Champ) | `dw_furnacetender` V | `dw_furnacetender` IV | 35 |
| `dw_boaravatar` | Boar Warlord | `TOP` *(fusion)* | `dw_goreback` (Champ) | `dw_warcaller` (Champ) | `dw_boarrider` VI | 86 |
| `dw_dwarship` | Dwarf Airship | `TOP` *(fusion)* | `dw_griffinbomber` (Champ) | `dw_cinderhowitzer` (Champ) | `dw_grenadier` VI | 86 |
| `dw_ironstorm` | Master Sniper | `TOP` *(fusion)* | `dw_steamrail` (Champ) | `dw_grapeshotcart` (Champ) | `dw_musketeer` VI | 87 |
| `dw_worldanvil` | Rune Master | `TOP` | `dw_nullifier` (Champ) | `dw_runesmith` VI | `dw_shieldguard` VI | 90 |
| `dw_bombardking` | Fire Furnace | `TOP` *(fusion)* | `dw_flamewarden` (Champ) | `dw_emberanvil` (Champ) | `dw_furnacetender` VI | 93 |
| `dw_forgeking` | Berserker Champion | `TOP` | `dw_bulwarkcaptain` (Champ) | `dw_shieldguard` VI | `dw_boarrider` VI | 94 |
| `dw_highthane` | Griffin Commander | `TOP` | `dw_talonlord` (Champ) | `dw_griffinhandler` VI | `dw_runesmith` VI | 94 |
| `dw_salvomarshal` | Iron Colossus | `TOP` *(fusion)* | `dw_breachorgan` (Champ) | `dw_deepdelve` (Champ) | `dw_engineer` VI | 95 |
| `ladyclaire` | Lady Claire | `SECRET` *(round only)* | `dw_runesmith` V | `dw_furnacetender` V | `dw_engineer` V | 48 |

### 4.3 Elves (`grove`) — Complete 38 Recipes

| Unit ID | Display Name | Class | Ingredient 1 | Ingredient 2 | Ingredient 3 | EqVal |
| :--- | :--- | :---: | :--- | :--- | :--- | ---: |
| `el_moonblade_sentinel` | Emerald Sentry | `BASIC` | `el_moonblade` I | `el_grove_archer` I | `el_spark_adept` I | 3 |
| `el_veil_adept` | Wraithcaller | `BASIC` | `el_sealweaver` I | `el_drow_blade` I | `el_drow_cinder` I | 3 |
| `el_elven_archer` | Ranger Scout | `BASIC` | `el_grove_archer` I | `el_drow_acolyte` II | `el_dragon_keeper` I | 4 |
| `el_baby_fire_dragon` | Baby Fire Dragon | `BASIC` | `el_dragon_keeper` I | `el_drow_acolyte` I | `el_spark_adept` II | 4 |
| `el_elven_mage` | Thunder Adept | `BASIC` | `el_spark_adept` I | `el_sealweaver` II | `el_dragon_keeper` II | 5 |
| `el_drow_ember_novice` | Broodguard | `BASIC` | `el_drow_cinder` I | `el_sealweaver` II | `el_drow_blade` II | 5 |
| `el_drow_blade_initiate` | Assassin Apprentice | `BASIC` | `el_drow_blade` I | `el_moonblade` II | `el_drow_cinder` II | 5 |
| `el_drow_gloom_initiate` | Battlemage Apprentice | `BASIC` | `el_drow_acolyte` I | `el_moonblade` II | `el_grove_archer` II | 5 |
| `el_elven_bowmaster` | Ranger Captain | `INTERMEDIATE` | `el_elven_archer` (Champ) | `el_grove_archer` III | `el_drow_acolyte` II | 10 |
| `el_fire_dragon` | Fire Dragon | `INTERMEDIATE` | `el_baby_fire_dragon` (Champ) | `el_dragon_keeper` III | `el_dragon_keeper` II | 10 |
| `el_elite_warrior` | Emerald Blademaster | `INTERMEDIATE` | `el_moonblade_sentinel` (Champ) | `el_moonblade` III | `el_grove_archer` III | 11 |
| `el_sealwarden` | Moon Specter | `INTERMEDIATE` | `el_veil_adept` (Champ) | `el_sealweaver` III | `el_drow_cinder` III | 11 |
| `el_storm_conductor` | Thunder Guard | `INTERMEDIATE` | `el_elven_mage` (Champ) | `el_spark_adept` III | `el_drow_acolyte` III | 13 |
| `el_drow_pyromancer` | Spider Rider | `INTERMEDIATE` | `el_drow_ember_novice` (Champ) | `el_drow_cinder` III | `el_drow_blade` III | 13 |
| `el_drow_duelist` | Assassin Adept | `INTERMEDIATE` | `el_drow_blade_initiate` (Champ) | `el_drow_blade` III | `el_moonblade` III | 13 |
| `el_drow_eclipse_priest` | Battlemage Adept | `INTERMEDIATE` | `el_drow_gloom_initiate` (Champ) | `el_drow_acolyte` III | `el_dragon_keeper` III | 13 |
| `el_stag_knight` | Stag Bulwark | `ADVANCED` *(depth 1)* | `el_moonblade` V | `el_dragon_keeper` IV | `el_grove_archer` II | 26 |
| `el_twilight_huntress` | Drow Huntress | `ADVANCED` *(depth 1)* | `el_grove_archer` V | `el_drow_blade` IV | `el_dragon_keeper` III | 28 |
| `el_wisp_conductor` | Phoenix Rider | `ADVANCED` *(depth 1)* | `el_spark_adept` V | `el_dragon_keeper` IV | `el_moonblade` IV | 32 |
| `el_stag_oracle` | Crescent Revenant | `ADVANCED` *(depth 1)* | `el_sealweaver` V | `el_drow_acolyte` IV | `el_grove_archer` IV | 32 |
| `el_drow_furnace_seer` | Moonweb Hunter | `ADVANCED` *(depth 1)* | `el_drow_cinder` V | `el_grove_archer` IV | `el_drow_blade` IV | 32 |
| `el_moonwell_seer` | Banshee | `ADVANCED` | `el_sealwarden` (Champ) | `el_sealweaver` IV | `el_drow_cinder` IV | 27 |
| `el_elven_archmage` | Thunder Phoenix | `ADVANCED` | `el_storm_conductor` (Champ) | `el_spark_adept` IV | `el_sealweaver` IV | 29 |
| `el_drow_ember_matron` | Spider Queen | `ADVANCED` | `el_drow_pyromancer` (Champ) | `el_drow_cinder` IV | `el_drow_acolyte` IV | 29 |
| `el_mother_fire_dragon` | Mother Fire Dragon | `ADVANCED` *(fusion)* | `el_fire_dragon` (Champ) | `el_baby_fire_dragon` (Champ) | `el_dragon_keeper` V | 30 |
| `el_tempest_bowmage` | Ranger Warden | `ADVANCED` | `el_elven_bowmaster` (Champ) | `el_grove_archer` V | `el_spark_adept` IV | 34 |
| `el_drow_ashblade` | Assassin Expert | `ADVANCED` *(fusion)* | `el_drow_duelist` (Champ) | `el_drow_blade_initiate` (Champ) | `el_drow_blade` V | 34 |
| `el_veilfire_hierophant` | Battlemage Expert | `ADVANCED` *(fusion)* | `el_drow_eclipse_priest` (Champ) | `el_drow_gloom_initiate` (Champ) | `el_drow_acolyte` V | 34 |
| `el_stormblade_warden` | Ironbark Ent | `ADVANCED` | `el_elite_warrior` (Champ) | `el_moonblade` IV | `el_drow_blade` V | 35 |
| `el_eclipse_unbinder` | Eclipse Phantom | `TOP` *(fusion)* | `el_moonwell_seer` (Champ) | `el_stag_oracle` (Champ) | `el_sealweaver` VI | 91 |
| `el_elven_king` | World Oak Ent | `TOP` *(fusion)* | `el_stormblade_warden` (Champ) | `el_stag_knight` (Champ) | `el_moonblade` VI | 93 |
| `el_storm_sovereign` | Tempest Phoenix | `TOP` *(fusion)* | `el_elven_archmage` (Champ) | `el_wisp_conductor` (Champ) | `el_spark_adept` VI | 93 |
| `el_drow_cinderqueen` | Eclipse Broodmother | `TOP` *(fusion)* | `el_drow_ember_matron` (Champ) | `el_drow_furnace_seer` (Champ) | `el_drow_cinder` VI | 93 |
| `el_starfall_bowmaster` | Eagle Ranger | `TOP` *(fusion)* | `el_tempest_bowmage` (Champ) | `el_twilight_huntress` (Champ) | `el_grove_archer` VI | 94 |
| `el_ancient_patriarch` | Ancient Dragon Patriarch | `TOP` | `el_mother_fire_dragon` (Champ) | `el_dragon_keeper` VI | `el_drow_acolyte` VI | 94 |
| `el_drow_eclipse_duelist` | Assassin Master | `TOP` | `el_drow_ashblade` (Champ) | `el_drow_blade` VI | `el_moonblade` VI | 98 |
| `el_drow_night_hierarch` | Battlemage Master | `TOP` | `el_veilfire_hierophant` (Champ) | `el_drow_acolyte` VI | `el_drow_blade` VI | 98 |
| `ladyclaire` | Lady Claire | `SECRET` *(round only)* | `el_spark_adept` V | `el_sealweaver` V | `el_drow_cinder` V | 48 |

---

## 5. UI, Local Gallery, Testing & Release Checklist for Codex

1. **In-game Guide & Inspector (`ui/battle-field-guide.js`, `ui/guide-ability-art.js`, `ui/defender-panel.js`, `game/core/warband-info.js`):**
   - Ensure recipe trees, pinned-recipe base-defender counters (`expandRecipeToBasics` / `recipeTreeProgress`), ability icons/colors, and stat breakdowns read live `currentFactionData(id)` values (including multi-champion fusion trees with depth up to 4 and `Flame Cone` `2250–13500 DPS` values).
2. **Canonical Local Gallery (`sites/defender-faction-atlas-20261021/`):**
   - Rebuild the current English local gallery data (`Roster`, `Abilities`, `3D models`, `Graphic references`) from the updated `FR-013` runtime definitions so there is only one current approved version (no comparison toggles or historical gallery snapshots; strictly English copy; **LOCAL ONLY** on `127.0.0.1:59544`, never upload or publish the gallery).
3. **Automated Tests (`tests/fr013-*.test.mjs`):**
   - `tests/fr013-data.test.mjs`: verify all 114 recipes (acyclic DAG, unique 3-ingredient multisets, `0` dead basic ranks across all `144` basic profiles, `<= 3` immediate outputs per basic rank, `0` ability/range regressions across all champion→champion edges, synchronized `cone.dps === continuousAttack.dps`).
   - `tests/fr013-combat.test.mjs`:
     - `Poison` 4-stack cap & weakest-remaining replacement; `Burn` 3-stack cap & independent expiry slices.
     - `Cancel Magic / Physical Immunity Aura` transmission of `Burn`, `Poison`, `Anti-Regeneration`, `Slow`, `Slow Aura`, `Sky Hunt`, and `m >= 0.65` hard-control gate (`Freeze`, `Stun`, `Root`) including Wave 50 *Ghorun the Gold-Cursed* (`flying + magicImmune`).
     - `weaponCycle` reload/spin-up scaling and `Flame Cone` DPS scaling under both ally `Attack Speed Aura` and enemy `Dread`.
     - Dwarf `Flame Cone` and `Heat` hitting flying enemies; `Multishot + Splash` hitting secondary targets within the primary splash radius; `spreadEffect` on `Runesmith`, `Nigthweaver`, and `Drow Assassin`; 8-directional `+25%` `Bonded Formation`.
   - `tests/fr013-replay-compat.test.mjs`: verify a saved snapshot with `balanceVersion: 1` (or omitted `balanceVersion`) restores, replays commands, and passes `readRunCheckpoint` / `player-service` verification under pre-FR-013 rules, while a new `Game` defaults to `balanceVersion: 2`.
   - Run full `pnpm test` (all 2,732+ existing tests + new `fr013` suites) and multi-seed 50-wave campaign simulations across all 3 factions (`crown`, `forge`, `grove`), including all 3 Wave-50 boss variants.
4. **Versioning & Deployment Flow:**
   - Run `pnpm release:prepare --feature` (or `pnpm release:prepare` per active patch/build series — do **not** start `0.10` or `1.0` without explicit owner instruction) and `pnpm build`.
   - Deploy and verify on **staging** first before any production rollout unless the owner explicitly instructs immediate production deployment. Update `docs/CURRENT_STATE.md` upon completion.
