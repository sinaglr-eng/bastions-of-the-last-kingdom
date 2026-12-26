# Forged Alliances TD

3D tower defense pro prohlížeč s frakcemi Human, Dwarves a Elves, kampaní o 50 vlnách a režimem Endless. Hra používá JavaScript ESM, HTML/CSS, Three.js 0.180.0 (WebGL) a Vite 7.1.7. Pro vývoj je v README uveden Node.js 22.15+ a pnpm. CI používá Node.js 24 a pnpm 10. Modely vznikají v Blenderu 5.2.

## Mapa repozitáře

| Oblast | Soubory a adresáře |
| --- | --- |
| Vstup a sestavení | `index.html`, `game/main.js`, `package.json`, `pnpm-lock.yaml`, `vite.config.js` |
| Obránci, frakce a recepty | `data/towers.json`, `data/recipes.json`, `data/factions-v060.json`, `game/core/current-data.js`, `game/core/draft.js`, `game/core/recipes.js` |
| Nepřátelé, vlny a boj | `data/enemies.json`, `data/waves.json`, `game/core/campaign-roster.js`, `game/core/combat.js`, `game/core/combat-rules.js` |
| Mapa a pathfinding | `game/core/grid.js`, `game/core/blueprints.js`, `data/maze-blueprints.json` |
| Ekonomika a postup | `data/balance.json`, `game/core/game.js`, `game/core/progression.js`, `game/core/command-points.js`, `game/core/account-progression.js`, `data/commander-artifacts.json` |
| UI, vykreslování a audio | `ui/`, `game/render/`, `game/audio/`; herní assety v `public/assets/`, zdrojové scény v `blender/` |
| Ukládání, účty a statistiky | `game/core/run-state.js`, `game/core/run-journal.js`, `game/run-store.js`, `game/player-client.js`, `backend/`; schémata a migrace v `backend/drizzle/` a `backend/migrations/` |
| Testy a nástroje | `tests/`, `tests/fixtures/`, `tools/`, `.github/workflows/pages.yml` |

## Příkazy z kořene repozitáře

- Závislosti: `pnpm install --frozen-lockfile`.
- Vývoj: `pnpm dev` na `http://127.0.0.1:5173/`. Pro účty a statistiky spusť v druhém terminálu `node backend/server.mjs` (výchozí port 4180, `/api` přes Vite proxy).
- Build: `pnpm build` vytvoří `dist/` včetně balíků assetů a offline souborů. Lokální herní náhled s API: `node tools/serve.mjs` nebo na Windows `START_GAME.cmd` (port 4174). Samotný Vite náhled: `pnpm preview` (port 4173).
- Testy: `pnpm test`; cíleně například `node --test tests/core.test.mjs`. Simulace balancu: `pnpm balance`.
- Lint: repozitář nemá nakonfigurovaný linter ani skript `lint`. Pro kontrolu syntaxe jednotlivého JS souboru lze použít `node --check <soubor>`.

## Konvence pro úpravy

- Herní pravidla patří do `game/core/` a schválené hodnoty do `data/`. `ui/` a `game/render/` zobrazují stav a předávají vstupy. Vizuální efekty nemají měnit výsledek simulace ani spotřebu herního RNG.
- Před úpravou balancu nebo vln ověř výsledek přes `currentFactionData()` a následné modifikátory, ne jen v základním JSON. Drž stabilní ID, ranky, vazby mezi recepty a trasu přes všechny checkpointy. Historické fixture zachovej.
- Změny ukládání a účtů posuzuj na klientu i serveru. Zachovej kompatibilitu uložených her, pořadí příkazů při replay a serverové ověřování odměn. Měníš-li schéma, prověř migrace pro lokální SQLite i hostované D1.
- Upravuj zdroje a generátory, ne ručně obsah `dist/`. Každou dokončenou aktualizaci hry automaticky očísluj přes `pnpm release:prepare` (oprava nebo úprava rozhraní) nebo `pnpm release:prepare --feature` (nová funkce). Opakovaná sestavení stejného obsahu používají stejné číslo. Novou hlavní či vedlejší řadu, například 0.10 nebo 1.0, zahaj pouze na výslovný pokyn vlastníka. Číslování a nasazení jsou samostatné kroky. Při změně pravidel ověř dotčené regresní testy; před vydáním ověř kompletní testy a build podle CI.

## Povinná synchronizace Codex ↔ Google Antigravity / Gemini

1. **Před každým úkolem** znovu načti tento soubor a [aktuální stav](docs/CURRENT_STATE.md). Spusť `git status --short --branch`, `git log -n 5 --oneline` a při rozdílných kopiích ověř výchozí commit na obou stranách. Rozliš obsah disku, historii Gitu a skutečné nasazení.
2. **Před první úpravou** ověř sekci „Rozpracováno / Známé chyby“ a diff cílových cest. U práce rozložené do více kroků nebo při souběhu zapiš do této sekce vlastníka, cílové cesty a stav `rozpracováno`. Každý soubor a každý cíl nasazení má v daný čas jednoho vlastníka. Při překryvu nejprve domluv předání konkrétního rozsahu, případně použij oddělený Git worktree s vlastní větví a zkontroluj diff před sloučením. Nejasné či cizí změny zachovej. Současně může pokračovat práce na nezávislých cestách.
3. **Po každé dokončené změně** znovu načti `docs/CURRENT_STATE.md` a doplň datum, agenta, výsledek, přesné cesty, provedené kontroly, dostupný commit a stav nasazení. Průběžně aktualizuj rozpracované položky a zavírej jen ty, které skutečně předáváš. Při změně ovládání, nastavení, verze či nasazení synchronizuj také příslušný provozní dokument. Zachovej otevřené záznamy druhého agenta. Nahrazené podrobnosti přesuň do [historie předání](docs/HANDOFF_HISTORY.md), pokud jsou potřeba jako evidence.
4. **Při předání zkontroluj** cílený diff a znovu ověř `git status`. Stejná pracovní kopie sdílí i nepotvrzené změny. Oddělené kopie si předají konkrétní commit a větev schváleným postupem. Dřívější body v historii samy o sobě nepřenášejí vlastnictví ani neopravňují k přepsání zdrojů. Push na `main` může spustit GitHub Pages. Hlavní doména a staging mají samostatný [postup nasazení](docs/DEPLOYMENT.md).

# Gallery language

The user requires the design gallery to remain in English in every future update.

- Write all gallery UI, headings, names, descriptions, controls, validation messages, placeholders, image captions, accessibility labels, and newly authored gallery documentation in English.
- Use English subject names and English number formatting. Do not display Czech name aliases or Czech fallback text.
- Keep gallery generators and verification checks aligned with the English interface, including portable exports and future generated image captions.
- Preserve approved images and original recorded prompts, review records, and source data verbatim. Historical evidence may retain its original language, but must be clearly distinguished from current gallery copy.
- This language rule applies to galleries and their deliverables. It does not change the user's preferred conversation language or unrelated game interfaces.

# One canonical design gallery

The user requires one maintained gallery with tabs, rather than separate galleries for roster, abilities, 3D models and graphic references.

- The current gallery is LOCAL ONLY, as explicitly requested by the user. Maintain the existing source in `sites/defender-faction-atlas-20261021/` and serve its `dist/` at `http://127.0.0.1:59544/` using `Open Bastions Gallery.cmd` or `scripts/Start-LocalGallery.ps1`. Bind the server only to loopback.
- Do not upload, push or publish gallery updates unless the user explicitly requests hosted distribution again. The former Site project `appgprj_6ad904aebc80819188dc27f8b3a41fb4` and its hosted URL are historical records, not the current gallery handoff.
- Keep Roster, Abilities, 3D models, and Graphic references with their details in that gallery. Preserve existing deep links and useful specialist tools.
- Import current visual decisions and source mappings into the shared gallery. Keep combat data and visual-reference revisions distinct; an older modeling package must not overwrite newer combat rules.
- Maintain only the current approved gallery version. Replace obsolete gallery versions and remove previous-version controls and comparison copies; do not create archives or historical gallery snapshots. Preserve approved original artwork, recorded prompts, appearance decisions and local models. Do not create another maintained gallery, duplicate Site, or competing approval flow unless the user explicitly asks for one.
- Reference inspection, generated proposals, human approval, and actual model availability are separate facts. Keep their labels and records accurate.
- Keep 3D model binaries on the local PC. Do not upload GLB, glTF, FBX, OBJ, Blender, or equivalent model files to the Site or its source repository. The Models tab may inspect user-selected local files in the browser without sending them to a server. Graphic references and model metadata may remain in the shared gallery.
- Preserve exact original images alongside the local gallery; web copies may be used for fast browsing. Tie appearance review identity to the exact original image so a delivery format change alone does not reset decisions.

# Menu design direction

The user rejected variant C, “Kingdom of Miniatures”. Do not revive it, propose it again, or use it as a reference for future menu designs.

# Game release retention

Maintain only the current approved game release. Read the local edition from `public/release.json` and the live edition from the production deployment record. Do not retain previous game releases, source/production backup packages, release tags or backup branches unless the user explicitly requests one. Replace the current release when a new version is authorized. Preserve current runtime dependencies, approved original artwork and models, exact recorded prompts/reviews, required regression fixtures and player score records. Ordinary Git change history is not a maintained release or backup; do not rewrite it without an explicit request.

# Working on changes

- Check disputed assumptions against the current design, combat data and reproducible game behavior. Correct mistakes and explain the evidence when a recommendation still stands.
- For longer tasks, outline the plan and share material findings or changes of direction roughly once a minute when progress is visible to the user. Skip uneventful waits.
- Run the relevant tests and reproduce the affected interaction. If one approach fails, try another within scope and complete independent work. Report what remains unverified and why. Ask before changing the requested outcome or delivery channel.
- Write player-facing descriptions around what the player can observe and do. Keep implementation notes and review history out of player copy.
- For animation changes, check the rendered sequence through wind-up, contact and recovery when possible. Look for sliding feet, broken weapon grips and hits that land out of sync with combat events. Disclose when only static frames or automated checks were available.
