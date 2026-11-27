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
- Upravuj zdroje a generátory, ne ručně obsah `dist/`. Verzi měň jen při schváleném releasu. Při změně pravidel ověř dotčené regresní testy; před vydáním ověř kompletní testy a build podle CI.

## Povinná synchronizace Codex ↔ Gemini

1. **Začátek každé relace:** přečti `AGENTS.md` a `docs/CURRENT_STATE.md`, spusť `git status` a `git log -n 5`. Ověř větev a výchozí commit. Načtený stav má být porovnán se skutečnými soubory a Git historií.
2. **Během práce:** vlastníkem stejných souborů má být v danou chvíli jeden agent. Při souběhu rozdělte soubory nebo pracujte v oddělených pracovních stromech a změny následně zkontrolujte při sloučení. Cizí rozpracované změny nepřepisuj, nerestartuj ani automaticky neukládej do vlastního commitu.
3. **Konec každé relace:** znovu načti `docs/CURRENT_STATE.md` a doplň datum, agenta, výsledek práce, přesné cesty upravených souborů, provedené kontroly, aktuální stav a zbývající úkol či blokaci. Uveď větev nebo dostupný commit a rozliš pracovní změny, commit a veřejné nasazení. Zachovej otevřené body druhého agenta a průběžně zkracuj nahrazené záznamy.
4. **Předání:** ve stejné pracovní kopii jsou změny viditelné na disku a v `git status`. Mezi různými kopiemi si předejte konkrétní commit a větev schváleným postupem. Kontroluj předaný diff a přidávej jen cílové cesty. Push na `main` může spustit publikaci podle `.github/workflows/pages.yml`.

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

Maintain only the current approved game release (currently 0.9 locally and publicly). Do not retain previous game releases, source/production backup packages, release tags or backup branches unless the user explicitly requests one. Replace the current release when a new version is authorized. Preserve current runtime dependencies, approved original artwork and models, exact recorded prompts/reviews, required regression fixtures and player score records. Ordinary Git change history is not a maintained release or backup; do not rewrite it without an explicit request.
