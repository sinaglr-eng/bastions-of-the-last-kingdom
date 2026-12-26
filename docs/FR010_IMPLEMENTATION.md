# FR-010 — version 0.7.0

Implemented and published as 0.7.0 on 14 November 2026. The game and account backend share one public origin; the existing GitHub Pages entry redirects there. Public Google sign-in is configured with real server-side credentials; the operator confirmed the first successful real browser sign-in. Apple is deferred. The main menu now provides a faction picker, clearly locked Guest account features, top-bar account actions and a styled replacement confirmation. See [public account setup](PUBLIC_ACCOUNTS_SETUP.md). The gallery remains local only.

## Player experience

The main menu provides New Game, Continue, Hall of Fame, Achievements, General, Settings, Sign In and Register. Accounts are optional. Guest runs can play the complete campaign and Endless and retain a local continuation. They do not create account statistics, achievement grants, medals or leaderboard entries. Signing in does not retroactively convert a Guest run into an account run.

Verified accounts use email/password authentication, a nickname, expiring verification/recovery links and persistent sessions. Account progress synchronizes through the same-origin `/api` service. Offline continuation remains playable; unverified command batches persist locally and retry later. Account creation, starting an account run, and spending medals require connectivity.

Basic defenders use slots A–H in every faction and ranks I–VI. Existing family IDs, champion codes, models, recipes and authored combat profiles remain unchanged. The English local gallery applies the same presentation labels without changing its original source/review records or older combat reference.

| Slot | Human | Dwarves | Elves |
|---|---|---|---|
| A | Soldier | Shieldguard | Moonblade |
| B | Archer | Musketeer | Grove Archer |
| C | Druid | Runesmith | Spark Adept |
| D | Mage | Boar Rider | Sealweaver |
| E | Cleric | Grenadier | Drow Cinder |
| F | Runebreaker | Dwarf Miner | Drow Blade |
| G | Frostwarden | Griffin Handler | Drow Acolyte |
| H | Stormcaller | Furnace Tender | Dragon Keeper |

Family IDs, rather than the display names in this explanatory table, are the stable identity in saves and achievement grants.

## Medals and achievements

Champion, rank-VI, campaign, roster collection and thematic collection rewards are granted once per account and faction. Bosses, the five-boss collection and flawless-wave rewards are shared across factions. Shared secret champion appearances count separately in each faction and remain masked until discovered. Endless 60/75/100 rewards are once per account across factions.

| Achievement | Medals |
|---|---:|
| Forge each different champion | 1 |
| First defeat of each original boss | 2 |
| First basic rank-VI defender | 2 |
| Discover 5 / 15 / 30 different champions | 2 / 4 / 8 |
| First campaign clear, wave 50 | 5 |
| All 38 champions in one faction, including Basic and Secret | 12 |
| Human Combined Arms / Dwarf Forge Engineering / Elf Grove Guardians | 4 each |
| Defeat all five original bosses | 5 |
| Complete Endless wave 60 / 75 / 100 | 3 / 5 / 8 |
| Complete 10 × n consecutive flawless waves | n |

A positive keep-health loss resets the current flawless streak immediately. Healing later in the same wave does not restore it, and a damaged wave contributes zero to the next streak. The best consecutive streak and the current streak survive continuation. Threshold rewards cannot be farmed by restarting a streak or loading a save. There is no fixed final flawless threshold.

## General

Each skill has three ranks. Purchasing ranks I, II and III costs an additional 5, 10 and 20 medals respectively. A player equips at most three different unlocked skills. The loadout is fixed at run creation; profile changes affect future runs. The Commander reset/refund controls are removed from both menu variants. Existing server receipts remain idempotent for older clients.

| Skill | Rank I / II / III | Activation |
|---|---|---|
| Deep Refit | 600 / 500 / 400 gold | Downgrade a current basic candidate by exactly two ranks and immediately keep it; requires rank III or above. Ordinary one-rank downgrade remains 200 gold. |
| Recruitment Focus | +4 / +8 / +12 percentage points | 1 CP, one chosen A–H slot, applies to the next not-yet-started five-candidate draft and its reroll. Rank odds stay unchanged. One pending activation; an incoming reserved defender is protected. |
| Field Logistics | +6 / +8 / +10 starting CP | Passive, once at new-run creation. |
| Quartermaster | +400 / +600 / +1,000 starting gold | Passive, once at new-run creation. |
| Morale Boost | +40% / +60% / +100% attack speed | 3 CP, 20 combat seconds. Applies to normal attacks, continuous primary fire and magazine cycles; does not accelerate unrelated ability cooldowns. |
| War Horn | −40% / −60% / −80% movement speed | 3 CP, 20 combat seconds. Every enemy, including bosses, hidden and immune enemies; does not reveal hidden enemies. Strongest slow wins. |
| Blood Wrath | +40% / +60% / +100% own damage | 3 CP, 20 combat seconds. Includes secondary hits, DOT and damaging auras, without multiplying support-aura bonuses twice. |
| Field Promotion | Once per round. Cost 5 / 3 / 3 CP, resulting rank cap V / V / VI | After all five placements, select a current basic recruit and press Field Promotion. The selected recruit immediately gains one rank. The button is disabled when the recruit is ineligible or the player lacks CP. Each recruit can be promoted once per run. |
| Extended Range | +1 / +1.5 / +2 attack-range tiles | Pay 200 gold during combat to boost all active defenders until this wave ends. One activation per wave, no CP cost. Does not enlarge support/offensive aura radii or grant new target types. |
| Decisive Strike | 30% / 40% / 50% maximum HP; bosses 5% / 7% / 10% | Once per entire run, 0 CP. Prepare, confirm or cancel. Hits every currently live ground, flying and hidden enemy with direct Commander damage; future spawns are excluded. |
| Fortified Keep | +5 / +10 / +15 starting and maximum health | Passive at new-run creation. Standard starting health becomes 35 / 40 / 45. Loading a save preserves current health without adding the bonus again. |

The current Commander extension is `commander-selected-promotion-and-range-20261116`. Field Promotion ranks require account levels 7 / 10 / 14 (Sergeant / Major / Marshal); Extended Range requires 6 / 10 / 13 (Veteran / Major / General); Decisive Strike requires 9 / 13 / 15 (Captain / General / King); Fortified Keep requires 2 / 6 / 11 (Militia / Veteran / Colonel). Each purchase still requires the previous skill rank and 5 / 10 / 20 medals. The active Commander view and legacy view distinguish rank locks, available purchases, medal shortfalls, ownership, equipment and maximum rank. Owned ranks remain usable when their next upgrade is rank-locked.

Promotion preserves raw draw provenance, identities, positions and MVP. Only the explicitly selected recruit changes. Rerolls receive their raw rolled rank; spent promotion uses are never refunded or automatically applied to new recruits. A protected reserved recruit keeps its actual promoted rank and identity. A promoted IV-to-V recruit is not a freshly rolled V for the special VI merge; two genuine fresh V rolls retain their ordinary merge. Promotion markers survive reserve, merging, crafting, saving and replay. Early-closed drafts with fewer than five placements cannot be promoted. Loading an older save preserves already applied ranks and spent uses while removing its obsolete draft-wide reroll modifier.

For legacy unfinished account runs, immutable queued commands replay under their original promotion policy until the recorded one-way Commander rules boundary. Current clients request rules version 3 and append `adoptCommanderRules(3)` after existing queued commands when continuing an older run. The selected recruit travels with the command. The replay path preserves previously committed ranks and spending.

During preparation, equipped combat shortcuts are shown as inactive icons beneath the right side of the HUD. In combat they expand to show the ability, effect, and cost. Timed abilities show a steady Active state, with the remaining time available in the full Commander panel. That panel also lists preparation abilities. In Settings, Maze plans opens the maze selector, followed by switches for the route, grid, and defender ranges. Between waves, Move starts from the inspected retained defender. Select a highlighted castle wall to exchange positions and spend the listed CP.

Decisive Strike bypasses mitigation without applying defender critical hits or secondary effects. Normal death, score and boss rewards occur once, while damage and kills are attributed separately to Commander rather than to a defender or its MVP. Concealed targets receive damage without spatial visual cues. The prepared confirmation is transient UI state, not replay authority. Spent uses persist through later waves, saves and Endless.

Both recovery paths respect the run-specific maximum health. The final boss's escape remains terminal and removes all remaining lives, including Fortified Keep's bonus. Server restoration binds health capacity to the run's original stored loadout, never to the account's subsequently edited skills.

The renderer uses short golden promotion chevrons, bounded instanced white-gold strike shafts, a green-gold keep flourish and a short gold outward-arrow cue for Extended Range. No persistent basic-defender rings or additional combat statuses are introduced. Reduced motion suppresses descending strike shafts, pause freezes cosmetic clocks, and each action has one bounded shared sound cue. Visuals and audio do not consume combat or recruitment RNG.

Combat abilities can be combined but an already-active ability cannot be refreshed. Pause freezes their timers; game speed accelerates them. New arrivals are affected. Buffs clear when a wave ends. Efficient Redeployment and Draft Discipline are absent.

Developer Console remains available for excluded Guest test runs. Account runs direct the player to a separate Guest test run, so test mutations cannot invalidate previously verified wallet rewards or enter account statistics.

## Endless

Defeating wave 50 is a campaign milestone, not the end of the run. The same army, economy and general continue to wave 51 until defeat. Escaping Lord Bernhard remains fatal, including his Endless appearances.

- Each ordinary Endless wave combines two or three distinct non-boss waves from the original 1–49 pool, with 50 enemies total and interleaved spawning in new defenses. Waves 55, 65 and each subsequent fifth wave of a ten-wave block use only flying units.
- Every tenth wave starting at 60 contains 48 ordinary enemies and two spawns of the chosen campaign boss. Existing defenses retain their recorded generation rules so pending results and replays agree.
- Ordinary mixtures normalize their expected total HP to the median expected non-boss wave budget from waves 41–49 before applying growth. Bosses normalize to the original wave-50 boss HP budget.
- For wave `w > 50`, HP growth is `1.08^(w−50)` and added armor is `0.5 × (w−50)`. Existing ability parameters and base movement speeds are retained.
- A separate generator derives composition from run seed and wave number. UI inspection, drafts and rerolls cannot reroll future waves.
- Very large HP uses a common logarithmic simulation scale; exact score is stored as a decimal integer string and ranked by numeric magnitude, avoiding floating-point score truncation.

The map is not expanded and no new 250-structure gameplay cap is introduced. When no path-valid recruit tile exists, the player can close the draft with zero to four placements. Unplaced draws expire without reveal or RNG consumption. Existing keep/merge/craft requirements remain, including fresh matching rank-V ingredients for rank VI. The last available candidate cannot be reserved if that would leave no keeper.

## Continuation and validation

`game/core/run-state.js` preserves the indexed combat object graph, references shared by projectiles/statuses/pulses, RNG, draft/reservation, army, economy, wave state and General timers. IndexedDB atomically stores the continuation and immutable pending replay batches. Revision checks prevent a second tab from silently overwriting a save. A divergent cloud continuation requires an explicit choice; selecting Cancel preserves the local branch.

The server creates account run seeds and loadout snapshots, then replays bounded commands through the same deterministic engine. A batch contains at most 600 fixed physics ticks and 400 commands. Large batches persist their replay cursor and server snapshot between requests under the original batch ID and digest. The final part advances the verified sequence and settles rewards. Sequence/revision guards and transactionally unique grants/ledger entries prevent duplicate rewards and competing spends. Hall of Fame has one shared current competition per faction/ruleset, including General upgrades and visible loadouts. Legacy tables and score records remain separate and preserved.

## Local operation and future hosting

Use Node.js 24 and run `START_GAME.cmd`, or `pnpm install`, `pnpm build`, then `node tools/serve.mjs --open`. The production frontend listens only at `http://127.0.0.1:4174/`, proxies `/api`, and starts the local backend at port 4180 when needed. For development, run `node backend/server.mjs` plus `pnpm dev`; Vite proxies `/api` to port 4180. `LOCAL_PLAYER_API` can select an isolated test backend.

The local backend applies additive migrations and keeps existing records. SQLite, the authentication secret, owner token and local mailbox live in ignored `artifacts/statistics/`. Local verification and recovery messages are JSON files in `artifacts/statistics/mailbox/`; they are not external emails. Open the contained verification link, then sign in. Never publish these files.

Real hosted accounts require a same-origin `/api` route, HTTPS, persistent D1/SQLite and configured server secrets. A plain static GitHub Pages upload alone cannot provide account authentication or cloud saves. Configure `AUTH_SECRET` (at least 32 characters), `AUTH_BASE_URL` and exact `GAME_ORIGINS`. Google sign-in additionally uses `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`; it does not require an email delivery service. Manual email/password sign-up requires `AUTH_MAIL_MODE=email`, `AUTH_ENABLE_EMAIL=true`, `RESEND_API_KEY` and a verified `AUTH_EMAIL_FROM`. These are backend settings, never public Vite variables. Local mailbox mode is restricted to loopback.

`tools/prepare-statistics-site.mjs` prepares the current backend source, shared engine, pinned dependencies and generated additive Drizzle/D1 migrations. `node tools/verify-fr010-template.mjs` tests its built bundle against those actual migrations using an isolated in-memory database. The authorized publication applied the additive migration to the existing public service and preserved the Legacy tables.

## Verification

The initial implementation passed 2,327 tests. The expanded publication suite passed **2,339 / 2,339 tests** locally and in GitHub Actions, with zero failures and zero skipped tests. The edge redirect compatibility fix also passed eight targeted proxy/auth tests and direct checks against the deployed Cloudflare runtime. The production build and built-backend verification passed.

Evidence is in `artifacts/fr010/`: full regression log, focused FR-010 tests, production build, generated backend bundle verification, local gallery verification and browser screenshots. Browser testing covers Guest continuation, registration/verification/sign-out, General purchase/equipment, starting resource bonuses, activation cost, paused buff timers and exact battle restoration. Account browser fixtures use a separate test SQLite directory; seeded test medals are not player records.

The complete suite includes existing combat/UI/media regressions and new deterministic replay, extreme Endless, achievement, wallet concurrency, authentication, offline retry, multi-tab conflict and save-failure coverage. Responsive browser checks do not substitute for testing on a physical phone or tablet. The existing large WebGL bundle warning remains; no approved runtime models/audio were removed to suppress it.

## Progression presentation and field commands

Achievements use the existing approved faction champion portraits and original boss portraits. Every other milestone has a dedicated, locally generated SVG badge, including hidden-secret protection. Cards distinguish earned, pending and undiscovered states, expose accessible progress bars and show the same medal symbol used by the account treasury and General prices. These are presentation assets; achievement identifiers and rewards remain unchanged.

General cards show all three ranks, each rank's actual effect/cost, the currently unlocked rank, equipped state and the next purchase. A three-slot preview updates before saving; a fourth selection is rejected locally and the server retains its independent validation. Saved games retain their original loadout. New pages and pagination return to the top while purchases retain their page position.

The in-run General disclosure sits immediately before Recipes in the header. It lists only the run's equipped skills, including passive starting resources, next-draft Recruitment Focus and contextual Deep Refit. Active controls use the existing `activateGeneral`/`downgrade` commands and fixed combat-time duration, show CP eligibility and remaining time, and retain their mounted DOM controls as the simulation updates. No combat values, player balances, authentication configuration or database schema were changed. Testing uses a separate loopback-only profile/database; no medals or test records are injected into production.
