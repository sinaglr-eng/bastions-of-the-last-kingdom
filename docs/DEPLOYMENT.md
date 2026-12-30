# Game deployment

See [current state](CURRENT_STATE.md) for the active Worker revision, verified release and source status.

## Production 0.9.7 · FR-013 and 76 reviewed champions

On December 30, 2026 at 10:56 UTC Cloudflare routed 100% of `forgedalliances.com` to `forged-alliances-production` revision `04b5d1c1-448d-4998-a543-0dbafd7ccf99`. The source fingerprint is `56fc0f88dcff71a511743ee2a8b525a1ba5db3f0e6ee8e991e16098f92fcae7c`. Locate the release commit with `git log -1 -S'56fc0f88dcff71a511743ee2a8b525a1ba5db3f0e6ee8e991e16098f92fcae7c' -- public/release.json` on the release branch. Staging remains on 0.9.6. The gallery stays local.

- Use `node tools/import-reviewed-champions.mjs "<path to dwarf-champion-review>"` for the verified D01–D38 and E01–E38 sources. Keep the original reviews outside the production package.
- New clients request `balanceVersion: 2` at run creation. Missing versions restore as 1. Keep both rule sets for pending journals and checkpoints. No D1 migrations or account data changes were needed.
- Both builds and all 2,754 tests passed. Deployed with Wrangler 4.168.0, `wrangler.production.json` and `--keep-vars` after a dry run. The public release, runtime and offline manifests matched the build. Verified 76 compressed and decoded hashes, the current game bundle reference, health and guest session. The runtime manifest contains 2,371 files (738.1 MB).

## Previous deployment 0.9.6.14 · Reviewed enemies and approved audio

On December 27, 2026 at 08:42 UTC Cloudflare routed 100% of `forgedalliances.com` to `forged-alliances-production` revision `868f29c8-42b4-4a6a-94dc-4cdc10bc42a7`. Codex used Wrangler 4.168.0 with `--keep-vars` and the working tree above `b32199d5`. The new models and approved audio are uncommitted. Keep these changes together for the next build. No database or staging change.

The game reads `public/assets/geometric/reviewed-enemies.json` and 56 packed GLBs under `approved-enemies-v7/`. Re-import only from the approved working copy with `node tools/import-reviewed-enemies.mjs "<path to enemy-wave-review>"`. The importer checks all 50 approvals and the original model and review hashes. A regular build only needs the packed files and manifest. The older V6 models remain local test inputs.

All 2,742 tests passed. The build contained 2,371 runtime assets (839.6 MB). Public release, runtime and offline manifests matched the build. Verified 56 live GLBs after decompression, 34 attack effects and 272 lines against their hashes. Edge guest checks covered first placement and combat startup on waves 24, 35 and 50. Health and guest session endpoints responded successfully.

## Previous deployment 0.9.6.5 · Human Champions v7

Commit `aae90d1e` isolates the 38 Human Champions. Its successor `b77cdf35` on `main`, completes the production sources, including all 144 basic defenders and four-part release numbering. Use that successor as the baseline for 0.9.6.5. Run `pnpm release:check` before building. Recording the sources in Git did not redeploy the Worker.

Cloudflare routed 100% of `forgedalliances.com` traffic to `forged-alliances-production` revision `24d457d2-3884-4064-aad8-5994f2cb5f2a` on December 26, 2026 at 07:08 UTC. Codex deployed the working tree above `0fc49c28` with Wrangler 4.168.0, `wrangler.production.json` and `--keep-vars`. Staging and D1 were unchanged.

The production build replaced exactly 38 Human champion models and retained the other 220 defender entries. The 2,732 tests, 38 WebGL renders with motion, aim and effect checks, local guest placement and dry run passed. All 38 live compressed models matched the approved GLBs after decoding and matched the offline hashes. The 15 distribution checks, health endpoint and guest checkpoint protocol 1 passed. An isolated Edge guest resumed a test battlefield with all 38 Human champions and started combat on production.

## Production 0.9.6.4 · Notification history

On December 6, 2026 at 08:56 UTC, Cloudflare assigned 100% of production traffic on `forgedalliances.com` to revision `7400e5eb-c225-43b4-962e-45fe20d29e6b` of `forged-alliances-production`. Codex built the tested working tree above `0fc49c28` into `artifacts/cloudflare-production/` and deployed with `wrangler.production.json` and `--keep-vars`. The update used the existing D1 schema.

All 2,730 tests passed. The live release manifest reported `0.9.6.4`, 15 distribution files matched the build by SHA-256, the API health check passed and guest sessions reported checkpoint protocol 1. A fresh Edge guest opened all 11 available notifications and scrolled to the oldest entry at 1280 × 900, 768 × 1024 and 390 × 680. Reloading preserved the message list and a zero unread count.

## Production 0.9.6.3 · Recruit artwork, recipes and battle results

On December 6, 2026 at 08:36 UTC, Cloudflare assigned 100% of traffic on `forgedalliances.com` to revision `05e9c158-283a-490d-ac62-c1fe607fdc49` of `forged-alliances-production`. Codex built the approved working tree above `0fc49c28` into `artifacts/cloudflare-production/` and deployed with `wrangler.production.json` and `--keep-vars`. The release used the existing D1 database and schema.

All 2,727 tests passed. The runtime manifest contains 2,351 files and retains every path from the previous production manifest. After deployment, SHA-256 checks matched the production build for 15 distribution files and the new recruit image. The public release record and filtered leaderboard returned `0.9.6.3`. The API health check passed and guest sessions reported checkpoint protocol 1. A fresh Edge guest game on the main domain displayed the generated silhouettes on all five draft cards, grouped recipes into four classes and showed six distinct ability colors for Banshee.

## Production 0.9.6.1 · Keyboard camera controls and battlefield HUD

On December 6, 2026 at 07:34 UTC, Cloudflare assigned 100% of production traffic to Worker revision `97da90a4-fcb9-470c-ba75-9d4a468b6a9c`. The client and API use the four-part game edition `0.9.6.1`. The private package uses its SemVer equivalent `0.9.6+1`. The release kept the existing production D1 binding and required no migration. Staging continues to serve 0.9.6.

The release passed all 2,724 tests, a production Vite build and a Wrangler dry run. All 2,350 runtime manifest paths were preserved. Only the release record and generated entry redirect changed within that manifest. After deployment, SHA-256 matched 15 live files including the client, styles and offline worker. The health, guest session and edition-filtered leaderboard endpoints responded successfully. A fresh Edge guest session resumed a local defense on the production domain, panned the camera with WASD and arrows, entered combat with eight defender families and verified the stopwatch, enemy counter placement and Statistics dialog.

## Production 0.9.6 · Wave statistics, draft controls and Endless rewards

On December 5, 2026 at 10:11 UTC, Worker revision `04646ae8-21bf-4617-97de-357cb99bae82` began serving 100% of traffic to `forgedalliances.com`. Codex built the game from the working tree above `0fc49c28` with the production statistics origin and deployed the client and Worker using `wrangler.production.json` and `--keep-vars`. The deployment used the existing production D1 database and required no migration.

All 2,723 tests passed. Before publication, every one of the 2,341 previously published game assets matched the proposed runtime manifest. The nine additions brought the total to 2,350. After deployment, SHA-256 matched 15 live files including the client, styles, manifests and all six faction result paintings. The health endpoint succeeded and the session endpoint reported checkpoint protocol 1. A fresh Edge guest session resumed a defense, began a wave with eight defender families, displayed the enemy counter and run clock, and ranked the eight defenders by kills in Settings → Statistics.

## Production 0.9.6 · Antigravity basic defenders

On December 4, 2026 at 20:01 UTC, production Worker `forged-alliances-production` began serving revision `54bec7a7-9587-4c04-8786-a74d12b1a9f2` on all traffic to `forgedalliances.com`. The production build used the verified staging game code and 2,341 game assets, with its statistics origin set to the main domain. Wrangler reused the production D1 binding and variables. This release required no database migration.

All 2,721 tests passed. A local browser placed the first recruit in the production build. On the main domain all 144 basic models matched the Antigravity originals by SHA-256, the API was healthy, and 64 release files matched the production build. Three independent guest sessions resumed with all eight basic families of their faction and started a wave. See `artifacts/antigravity-096-production-*-live.log` for the deployment and verification results.

## Staging 0.9.6 · Antigravity basic defenders

On December 4, 2026 at 15:55 UTC, staging Worker `forged-alliances-staging` began serving revision `7a7fe883-1c27-4d7f-819e-7378a009ae12` at 100% traffic. The release identifies the model set as `antigravity-basics-v8`. Its 144 game assets cover eight families in six ranks for each of the three factions. To reproduce them from the local Antigravity exports, run `node tools/import-antigravity-basics.mjs` at the repository root before the staging build. The game and offline manifests include 2,341 assets. The release used the existing staging D1 binding and required no migration.

All 2,721 tests passed. Each hosted model was decompressed and matched its local original by SHA-256. The 114 champion entries matched the live production manifest. Edge resumed a guest match for each faction, loaded all eight families and started a wave. The health endpoint and 14 hosted files verified the deployed client. The contact sheet is `artifacts/antigravity-096-basics.png`.

## Production and staging 0.9.6

On December 4, 2026 the full field guide, draft, faction platforms and Human castle were promoted to the main domain. Before promotion the live 0.9.5 client and manifests matched the previous production build. Its six follow-up fixes passed a signed-in regression on an isolated local database. The production D1 had no pending migrations. Each Worker kept its own binding and variables throughout the rollout.

The Human keep export includes continuous tower shading, clear blue roof eaves, a splayed bridge landing and a farm beside the market. Six sheep share a mesh with independent stride and grazing poses. Their movement uses ambient time and fresh random destinations inside fence limits authored in Blender. The staging Worker revision for that promotion was `3aebb8ba-55d3-404a-9d0b-c9d85c4108f0`. The production revision for that promotion was `6909fa45-1f83-461f-9620-29ad83e16043`. Both use asset key `royal-farm-24`. All 2,718 tests passed. Both builds contain the same 2,341-entry runtime asset manifest. Cloudflare reported 100% production traffic on this revision at 15:11 UTC. The public API and 64 hosted files matched the expected release, including every wave illustration. A restored guest loaded the Human keep and opened a champion recipe and wave 50. The local WebGL capture is `artifacts/human-farm-sheep-096.webp`.

## Earlier staging deployments for 0.9.6

On December 4, staging revision `390605ad-476b-4cb8-9213-57a333f1924d` moved the river tower to a natural outcrop on the meadow bank. A single stone arch links the tower entrance to the curtain walk above the open current. The selectively exported keep ships under asset key `river-keep-22`. The client and assets were deployed through the existing staging Worker with its existing D1 binding. The release health check passed, fourteen hosted files matched the staging build by SHA-256, and a resumed Human guest game loaded the exact revised keep.

On December 4, staging revision `5e628635-823f-4465-840e-8e323bfa86ba` introduced the arched river tower and occasional gusts for platform cloth. Rebuild the keep from `blender/scripts/model_borderland_review.py --game-battlefield <scene.glb>` in Blender and run `python tools/build-borderland-game-map.py --source <scene.glb> --keep-only`. The client requests the new keep with `v=river-keep-21`. The staging Worker uses its existing D1 binding. All 2,717 tests passed and the hosted API and fourteen release files were verified. A resumed Human guest game loaded the revised keep and matching embroidery on the staging domain.

On December 4, staging revision `38d6246b-a6e5-489b-8f4e-bb5b8d519681` shipped irregular banner wind, crisper embroidery, the shared map and draft pin, full-card action highlights and updated recipe status and ability symbols. A guest resumed on the live Worker to verify draft and map pins, simultaneous card cues, Archbishop auras and a built ingredient. The API health check passed and thirteen hosted files matched the staging build by SHA-256. The deployment reused the staging D1 binding.

On December 4, staging revision `e63f3bc7-4997-48f3-ab67-cd1ef4c2e7cb` shipped the five blue shades of the Human lion standard and matching pennants. All three factions use woven linen and an image-based heraldic charge that keeps its proportions when the cloth shortens alongside a wall. Source was the working tree above `0fc49c28`. All 2,716 tests passed. WebGL exercised eighteen platforms, including wall clearance. Three isolated guest saves resumed on the staging domain with five champion classes each and fetched matching cloth and embroidery. The health endpoint responded and twelve published files matched the staging build by SHA-256. Deployment reused the existing staging D1 binding.

On December 4, staging revision `7467fba9-f4c5-47af-8bbb-68d46549320b` shipped the six Dwarven and Elven platform classes. Human, Dwarven, and Elven banners shorten independently above adjoining masonry. The deployment used the working tree above `0fc49c28` and the existing staging D1 binding. All 2,714 tests passed. WebGL exercised all eighteen appearances and changes in adjacent wall height and occupancy. The test domain returned version 0.9.6, a healthy API, and eight files matching the staging build by SHA-256, including the game bundle, Three.js and offline manifests. Three separate guest games on the hosted battlefield placed five recruits each, one draft per faction.

On December 4, staging revision `a5ba47da-5e75-4ffc-aac2-af0553dfd199` introduced progressively longer hanging standards and bronze cornices on champion platforms, plus five numbered heraldic shields for the battlefield draft. The build came from the working tree above `0fc49c28`. All 2,712 tests passed. WebGL verified six platform heights. A hosted guest placed five recruits and loaded all five matching shield assets. An additional 58 public files matched the staging build by SHA-256. Production reported 0.9.5.

On December 4, staging revision `a4240192-b9a9-4533-9493-14e59797cbb3` was deployed from the working tree above `0fc49c28`. Defender plinths use the adjoining wall's masonry courses and materials. Class ornaments sit on the crown at all six tested heights. Merge uses the full draft card border and a centered shield badge. All 2,712 tests passed and 58 published files matched the staging build by SHA-256. A guest in Edge selected one of two matching Mage I recruits and verified both frames, badge symmetry and the enabled Merge action. The deploy used the existing staging D1 binding. The production manifest reported 0.9.5.

On December 4 the staging Worker deployed revision `f8745b61-437d-43c7-8470-0e562604c5d1` from the working tree above `0fc49c28`. It includes the six Bronze Foundry elevations introduced in `6dad1e7a-5e2b-461c-a7ae-0e9be72ac4bd`, 50 individually illustrated 3:1 enemy banners and simultaneous draft portrait frames for Merge, Forge and pinned ingredients. The staging build fits the existing runtime media budget. All 2,712 tests passed. SHA-256 verification matched the compiled client, stylesheet, offline files and all 50 wave banners to the served files. Deployment reused the staging database binding with no database migration or transfer. A hosted guest opened all 50 wave pages, checked representative desktop, tablet and phone frames, pinned a recipe, kept a recruit and started combat. The production manifest still reports 0.9.5.

On December 4, 2026 the staging Worker deployed revision `8575b749-39dc-4fe8-8ae2-9749e62a2b5a` from the working tree above `0fc49c28`. Draft actions identify the defender, resulting rank or champion and actual cost. The guide keeps wave art in frame and distinguishes trait cards. Support marks continue orbiting while paused and terrain wear follows the ground path. The approved release target was staging with the existing D1 binding. No database migration or transfer was performed. Production reported 0.9.5.

All 2,709 tests passed. A fresh hosted guest in Edge checked touch placement, a pinned recruit on tablet and phone, Keep, targeting, Hold fire, Move and wave start. The hover icons, distinct trait colors and wave 24 and 26 art were checked in the game. The staging SHA-256 checks matched 58 public files to the build, including the 50 wave illustrations. [Tower elevation proposals awaiting design selection](https://www.figma.com/design/HPNw9tvQT1wCPyXdajGQPd/Forged-Alliances-TD?node-id=7-2).

The previous staging Worker served revision `319e80a5-dc57-4325-816a-9149d8e380f0` from the working tree above `0fc49c28` (December 3, 2026). The draft uses parchment cards and keeps free actions above paid actions. Keep and Downgrade are visible before the first placement. In wave preparation, Move, Hold fire and Target priority share a touch-friendly row beside or below the selected defender. The defender and next enemy portraits use the same dimensions. The staging D1 binding and schema were retained. All 2,709 tests passed and the SHA-256 hashes of 58 published files matched the staging build. A fresh staging guest placed five recruits by touch, kept a defender, selected a target priority, held fire, entered and cancelled Move, and started a wave. Edge checked tablet portrait and landscape viewports, including widths from 744 to 1366 px.

The previous staging Worker revision was `d23eedcd-67c7-44d0-ad51-c0fd07124985` (December 3, 2026), built from the working tree above `0fc49c28`. It introduced the content-sized draft inspector, rank actions, recursive recipe checklist and light wave preparation bar. Deployment used the existing staging D1 binding without a migration. SHA-256 matched 58 published files, including the client, CSS and offline manifests. A fresh hosted Edge guest session verified the inspector, draft controls, recipe list, repeat-click book dismissal, targeting, hold fire, the wave summary and combat. The ready bar fit 390, 768, 1024 and 1779 px viewports. The full suite passed 2,709 tests. The production manifest reported 0.9.5.

Previous Worker revision `7aa84944-0f05-43c5-865e-c140a565e73c` served the December 3 draft and field guide update. It uses the existing staging D1 binding and schema. In a fresh Edge guest session, place the recruits, inspect a recipe and its ingredients, keep a defender and start a wave from the bottom bar. Verify pause and all four speeds below the HUD. The staging client and offline manifests and all 50 wave illustrations matched the local build by SHA-256. A separate local fixture exercised Forge, both unequipped skills, insufficient resources, and the displayed and charged prices for all three ranks of Field Promotion and Deep Refit. The deployed source is the working tree above `0fc49c28`.

On 2026-12-03 the nine battle-screen review changes were deployed as Worker version `f7d351ca-dc37-406c-b2d2-16ddbdce6a68`. No migration was required. A fresh Edge guest session verified unit placement, action labels, prices and availability, recipe expansion and pinning, and starting, pausing and changing the speed of a wave. The action cards fit at 1024, 1280 and 1779 px. All 2,708 tests passed. The public HTML matched the staging build by SHA-256 and the production manifest reported 0.9.5.

On 2026-12-03 the Battle Field Guide build was deployed to [the staging game](https://forged-alliances-staging.sinagl-r.workers.dev/) with `wrangler.staging.json` and `--keep-vars`. The initial Worker version was `6b86cc34-90dc-49f6-b1a9-e6fd14545c41`. The current Worker serves its files from `artifacts/cloudflare-staging/`. Wrangler reported active D1 bindings `52ceb6b7-267d-4d9d-b7e5-e9437048ed13` on staging and `91510ebc-2217-4d67-8a6a-99b9c8d8893a` on production. The staging database received the existing additive migration `0010_bug_reports.sql`.

The public health endpoint reported edition 0.9.6. The HTML, release manifest, client, CSS, two illustrations and two offline files matched the local build by SHA-256. A fresh guest session in Edge completed placement, rank inspection, recipe search and pinning, wave browsing, keeper selection and the transition to combat. The production release manifest reported 0.9.5.

## Previous production rollout of 0.9.5

The production Worker served revision `6c923d82-781a-40d9-850c-91c5878c5019` on all traffic from 2026-12-03 10:01 UTC. The follow-up updates the menu footer, notification placement, equipment bonuses, set ownership counts and chest icon. The seasonal notice displays the recorded Commander XP loss and retained XP from the existing season ledger. The D1 schema remains at `0010_bug_reports.sql`. All 2,708 tests passed. Edge verified the six changes on an isolated signed-in account. A fresh public browser checked the release, API, Hall of Fame, inbox, bug form and the published hashes of the client, CSS, chest icon and offline files.

Players can use **Report a bug** in the game menu or notifications. The form stores the report reference, game version, player-entered description and UTC submission time. An operator with D1 read access can retrieve the most recent reports using the following query.

```sql
SELECT id, version, datetime(created_at/1000, 'unixepoch') AS utc, message
FROM bug_reports ORDER BY created_at DESC LIMIT 50;
```

## Previous run-confirmation rollout

On 2026-12-02 the owner authorized production rollout of run confirmation. Worker revision `5ba91623-c54f-44af-b604-0be3eb8c9365` served 100% of traffic on `forgedalliances.com` with `PLAYER_CHECKPOINTS=true` and the existing production D1 binding `91510ebc-2217-4d67-8a6a-99b9c8d8893a`. All 2,703 tests passed. The published client matches the tested staging client after substituting its production origin. A clean signed-out browser verified version 9.5.0, protocol 1, the current Hall of Fame and the SHA-256 of eight public files. The five authenticated reward scenarios were exercised on staging. Achievement migration is a separate release decision.

To disable new production checkpoint negotiations, set `vars.PLAYER_CHECKPOINTS` to `"false"` in `wrangler.production.json` and deploy the same checkpoint-capable code and current production assets with `pnpm dlx wrangler@4.168.0 deploy --config wrangler.production.json --name forged-alliances-production --keep-vars`. Verify `checkpointProtocol: null` on the production session endpoint. Retain the origin, D1 and IndexedDB outboxes. Negotiated runs continue to drain. Unacknowledged legacy recoveries that never reached the server can retry once the flag is enabled again.

The 2026-12-02 staging deployment enables `PLAYER_CHECKPOINTS=true` on Worker revision `7d125afc-0b65-49c0-b6c5-0011d3216328`. All five browser acceptance scenarios passed on a new verified staging account. The campaign transition used a prepared wave-50 save. The [staging verification report](STAGING_RUN_CONFIRMATION_TEST.md) records the active D1 bindings, observed rewards, leaderboard entry and flag rollback procedure.

| Environment | Entry URL | Wrangler config and local asset output |
| --- | --- | --- |
| Production | https://forgedalliances.com/ | `wrangler.production.json`, `artifacts/cloudflare-production/` |
| Staging | https://forged-alliances-staging.sinagl-r.workers.dev/ | `wrangler.staging.json`, `artifacts/cloudflare-staging/` |

Both Workers serve the assets and same-origin `/api/*`. Their shared entry point is `backend/cloudflare-staging.js`. Each configuration binds its own D1 database as `DB` and points to `backend/drizzle/` for migrations. Match the Worker, origin, output folder and D1 binding before deploying. [Account and secret setup](PUBLIC_ACCOUNTS_SETUP.md).

The approved [Royal Chronicle implementation brief](ROYAL_CHRONICLE_IMPLEMENTATION_PROMPT.md) targets staging. Set `VITE_BASE_PATH=/`, `VITE_PLAYER_API=/api` and `VITE_STATISTICS_API=https://forged-alliances-staging.sinagl-r.workers.dev`. Build into `artifacts/cloudflare-staging/` and deploy with `wrangler.staging.json --name forged-alliances-staging --keep-vars`. The staging D1 database has migration `0009_replay_checkpoints.sql`. For acceptance, compare the staged HTML, bundles, font, illustration and offline worker with the build, then start a guest defense and place the first recruit on the hosted battlefield. For the illustrated controls, verify both WebP states from `assets/ui/war-table/chronicle/controls/`, the three `homeland/` panoramas and the UI glyphs against the exact staging build. The button exporter `output/design/royal-chronicle-controls/reference-controls.cjs` uses the original faction art and the four new Commander stencils. Both states use the approved Home and Skills boards for typography and spacing. Export illustrated figures, account miniatures, set seals, stone sockets, achievement panoramas and guest controls from `output/design/royal-chronicle-detail/` before rebuilding staging. Verify the selected faction sketch independently of the saved wave, the active commander's full figure, the claim queue, and the account password-change form.

For the annotated menu update, verify that both `terms.html` and `privacy.html` are served as documents by the test Worker. Exercise the unchecked registration acknowledgement, expandable portrait picker, five chest selectors and collapsible sets in the built UI. Verify the new illustrations and both button states against the staged files.

## Automatic game editions

Prepare each completed game update once. `pnpm release:prepare` advances the fourth component for fixes and presentation updates (for example 0.9.6.1 → 0.9.6.2). For new gameplay features use `pnpm release:prepare --feature` to advance the third component (for example 0.9.6.2 → 0.9.7). A new major or minor series requires an explicit owner decision. The private package represents a fourth component with SemVer build metadata, e.g. `0.9.6+2`.

The preparation command compares source and game media with the fingerprint in `public/release.json`. Identical input keeps the same edition on retries and on promotion from staging to production. Keep the updated `package.json` and `public/release.json` with the source changes. The standard build runs preparation automatically. CI verifies the prepared edition before testing. Preparing a version is local; record the public edition after deployment verification.

## Build and deploy a Workers update

From the repo root, run `pnpm release:prepare`, then `pnpm test`. Build for the selected origin using PowerShell:

```powershell
# Production example. Substitute the staging origin, output path, config and Worker name together for staging.
$env:VITE_BASE_PATH = '/'
$env:VITE_PLAYER_API = '/api'
$env:VITE_STATISTICS_API = 'https://forgedalliances.com'
Remove-Item Env:VITE_PUBLIC_GAME_URL -ErrorAction SilentlyContinue
node node_modules/vite/bin/vite.js build --outDir artifacts/cloudflare-production
pnpm dlx wrangler@4.168.0 deploy --config wrangler.production.json --name forged-alliances-production --keep-vars
```

The output directory contains the entry page, runtime and offline manifests, and game assets. For a schema change, evaluate the SQLite and D1 migration path separately. For additive Worker dependencies such as `0009_replay_checkpoints.sql`, review pending migrations with `pnpm dlx wrangler@4.168.0 d1 migrations list forged-alliances-production --remote --config wrangler.production.json`. Run the corresponding `d1 migrations apply` command against the same binding before publishing the dependent Worker. Regular UI deployments keep the existing D1 binding and credentials.

For changes to startup or asset loading, open the production build in a browser before publication. Start a local guest defense, observe the loading screen and confirm that the first recruit can be placed on the completed battlefield. For account startup, also test a new defense while replay of a finished defense is pending. The runtime serves lossless `.glb.gz` scenery. The offline bundle also uses the compressed files.

After publication, check `/release.json`, `/api/health`, `/api/player/session` and the changed assets on the target origin. Record the Worker version ID, Git/source status and verification in [CURRENT_STATE.md](CURRENT_STATE.md). A response advertising a provider does not establish a successful account sign-in.

The Royal Chronicle commander art exporter reads the current geometric rank sheets, faction frames, achievement compositions and emblem sheets in `output/design/royal-chronicle-ranks/`. The fifteen sheets from `service-01.png` through `service-15.png` and their `service-briefs.json` records define the base rank illustrations. `rank-details.json` maps individual figure or figure-and-portrait edits to their `service-detail-*.png` originals. A figure-only edit preserves the original portrait and miniature review identities. The chest control exporter builds each state from `chest-blank-plaques.png`. Chest details reuse the Chests tab stencil for the count and `chronicle/folio/chance.svg` for the chance icon. Run `export.py` there with Python, Pillow and NumPy before the staging build when the master illustrations change. The local gallery rebuild uses `scripts/prepare-commander-art.mjs` under `sites/defender-faction-atlas-20261021/` to copy the game images, original sheets and review identities. Run that script independently to refresh only the local art review.

The equipment screen selects a separate AVIF environment for each portrait and rank. The 45 source paintings and prompts live in `output/design/royal-chronicle-ranks/environments/`. Run `export.py environments` to package them. `export.py album` packages the original seasonal victory painting and the paintings in `album-hd/` as 2,172 × 543 AVIF banners and 320 × 320 WebP miniatures. Each set painting depicts its own regalia. `tools/encode-faction-portraits.py` encodes the faction cutouts as lossless WebP and verifies every decoded pixel. The runtime packager redirects the former PNG paths on Cloudflare. Their eligibility uses the existing vault, achievement and receipt tables.

## Other publication targets

- `.github/workflows/pages.yml` tests and publishes GitHub Pages on pushes to `main`. Workers on the custom domain use the separate Wrangler procedure above.
- The previous Sites deployment at `forged-alliances.sinagl-r.chatgpt.site` owns its own historical [deployment metadata](../backend/SITES_DEPLOYMENT.json) and [publication receipt](../output/implementation/release-current/deployment.json). Its game manifest and statistics API have separate versions.
- The English design gallery and Antigravity model work stay local under the [repository rules](../AGENTS.md).
