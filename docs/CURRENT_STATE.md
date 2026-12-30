# Aktuální stav projektu

Aktualizováno **2026-12-30** · Codex · [Produkce](https://forgedalliances.com/) **0.9.7** s FR-013 a 76 novými modely šampionů. Výchozí větev pro oba agenty je `main`. Staging zůstává na 0.9.6. Commander Pass zůstává návrh.
Pravidla předání jsou v [AGENTS.md](../AGENTS.md). Podrobnosti předchozích relací včetně původních promptů a modelových rozhodnutí jsou v [historii předání](HANDOFF_HISTORY.md).

## Aktuální stav a hotové systémy

**2026-12-30 · Codex · 0.9.7 · FR-013 a dokončení šampionů**

- Hra používá 144 základních profilů a 114 modelů šampionů. Nové zdroje D01–D38 a E01–E38 jsou z pracovní kopie Codex `4a36` (základ `3961243b`), složka `output/design/dwarf-champion-review/`. Z ní byly převzaty pouze ověřené modely a jejich metadata. Lidské modely, nepřátelé a audio zůstávají.
- [FR-013](FR013_FACTION_BALANCE_IMPLEMENTATION_PROMPT.md) platí pro nové hry se značkou `balanceVersion: 2`. Při načtení uložené hry a přehrání příkazů se zachová původní verze. Chybějící značka znamená 1. Neměnit historické registry.

**2026-12-27 · Codex · Nepřátelé v7 · produkce 0.9.6.14**

- `public/assets/geometric/reviewed-enemies.json` a `approved-enemies-v7/*.glb.gz` pokrývají 50 vln, čtyři přízračné varianty a dvě další podoby bosse vlny 50. V6 zůstává zdrojem historických testů mimo distribuční balík. Hra načítá modely podle vlny, sdílí geometrii a materiály, každá postava má vlastní kostru a přehrávání `Movement` a `Death`. Pravidla, odměny a D1 beze změny.

**2026-12-26 · Codex · Human Champions v7 · základ z 0.9.6.5**

- Commit `aae90d1e` obsahuje 38 lidských šampionů a jejich integraci. Pro úplnou verzi 0.9.6.5 použij navazující commit `b77cdf35` na větvi `main`. Zahrnuje i 144 základních modelů v8, zvuky, UI, pravidla, backend, migrace, sestavení a číslování verzí.

- `tools/import-antigravity-human-champions.mjs` ověřil předání `Antigravity_3Dmodels_V01/handoff/human-champions-codex-handoff.json`, SHA-256, skiny, animace, materiály a napojení útoků. Výstupy `data/antigravity-human-champions.json` a `public/assets/factions/antigravity-human-champions-v7/crown/*.glb.gz`. `game/render/antigravity-basics.js` a `tools/package-runtime-assets.mjs` sdílejí výběr pro hru a offline balíček. Herní data, portréty a lokální galerie beze změn.
- V `game/render/` se změnily `world.js`, `defender-assets.js`, `skinned-batching.js`, `battle-animation.js`, `faction-battle-motion.js`, `champion-materials.js`. Směr 37× −Z, rimewatch +Z. Pulz při útoku má 28 modelů, průběžné plameny 7 podle JSON. Zachován poměr měřítka Human a násobitel třídy.
- `tests/antigravity-basic-models.test.mjs`, `tests/antigravity-human-champions.test.mjs`, `public/release.json`, `package.json`, `docs/DEPLOYMENT.md`. Prošlo 2 732 testů, WebGL pro 38/38 postav, lokální start a první rekrut, sestavení i Wrangler dry run. Na doméně ověřeno 38/38 originálů po dekompresi, offline manifest a API. Host v Edge na produkci obnovil testovací mapu se všemi 38 šampiony a zahájil boj.

**2026-12-06 · Codex · historie oznámení · vydáno na produkci jako 0.9.6.4 nad `0fc49c28`**

- Zvonek v hlavním menu otevírá posuvný seznam až 30 zpráv od nejnovější. Obsahuje datované novinky z vydání, vlastní sezónní souhrny a oznámení o odměnách. Historie a přečtení se ukládají v tomto prohlížeči zvlášť pro každý účet a pro hosta. Předchozí seznam přečtených zpráv se načte při prvním použití.
- Zdroje `ui/player-news-history.js`, `ui/player-news.js`, `ui/chronicle-print.css`. Ovládání v `README.md`, verze v `package.json` a `public/release.json`. Tři regrese v `tests/player-news-history.test.mjs` ověřují řazení, přenos přečtení, oddělení účtů, zachování sezónního XP a retenci posledních 30 zpráv.
- Všech 2 730 testů a produkční sestavení Vite prošly. Na hlavní doméně Edge ověřil 11 zpráv v nové hostovské relaci, posun na poslední zprávu při rozměrech 1280 × 900, 768 × 1024 a 390 × 680, dostupné zavření i otevření hlášení chyby a zachování obsahu a přečtení po obnovení stránky. Produkční API odpovídalo a kontrolní součty 15 zveřejněných souborů odpovídaly sestavení v `artifacts/cloudflare-production/`. Nasazení eviduje `docs/DEPLOYMENT.md`.

**2026-12-06 · Codex · vydáno na produkci jako 0.9.6.3 nad `0fc49c28`**

- Draft používá obrázek obránce s otazníkem od ImageGen na všech neodkrytých kartách. Herní WebP má 448 × 448 px a 19 588 bajtů. Cesty `public/assets/ui/battle-field-guide/mystery-recruit.webp`, `output/design/mystery-recruit/original.png`, `output/design/mystery-recruit/prompt.txt`, `ui/draft-cards.js`, `ui/field-heraldry.js`, `ui/battle-field-guide.css`. Rámeček vybrané karty obepíná i popisek. Commander používá stejné záhlaví jako ostatní knihy (`ui/ornate-ui.css`).
- Průvodce seskupuje recepty podle klasifikace, řadí je uvnitř skupiny podle jména a barví jednotlivé schopnosti. Stav surovin používá společné symboly v knize a připnutém receptu. Cesty `ui/battle-field-guide.js`, `ui/guide-ability-art.js`, `ui/recipe-navigation.js`, `tests/guide-ability-art.test.mjs`.
- Výsledek používá zvolený portrét v rámečku aktuální hodnosti i při animaci XP, červené slovo „defeat“ a stručnější výpis kořisti. Dosažené achievementy jsou seskupené podle frakce se samostatnou skupinou pro sdílené cíle, částkami a společným vyzvednutím. Cesty `game/main.js`, `ui/account-results.js`, `ui/account-progression.js`, `ui/war-table-view.js`, `ui/chronicle-print.css`, `tests/result-commander-identity.test.mjs`.
- Automatické číslování běžných vydání je součástí buildu. Příprava stejného obsahu vrací stejné číslo. Verzi ověřuje CI. Cesty `tools/prepare-game-version.mjs`, `tools/package-runtime-assets.mjs`, `game/release.js`, `package.json`, `public/release.json`, `.github/workflows/pages.yml`, `tests/game-versioning.test.mjs`, `tests/fr005-statistics.test.mjs`, `AGENTS.md`, `README.md`, `docs/DEPLOYMENT.md`, `docs/RELEASE_RETENTION.md`.
- Všech 2 727 testů prošlo, produkční build přibalil 2 351 souborů. Obrázek byl ověřen v runtime i offline seznamu. Edge ověřil všech pět karet při šířkách 390, 768 a 1280 px, skupiny a filtry receptů, barvy schopností, portrét po animaci povýšení a seznam pro tři frakce bez vnitřního posuvníku. Regrese draftu v `tests/draft-presentation.test.mjs`, `tests/folio-v044.test.mjs`, `tests/preparation-folio-v040.test.mjs`.
- Codex vydal produkční balíček z `artifacts/cloudflare-production/` dne 6. prosince v 08:36 UTC. Kontrola SHA-256 na hlavní doméně ověřila 15 distribučních souborů a novou siluetu rekruta. API a žebříček odpověděly úspěšně. Nová hostovská hra v Edge načetla siluety všech pěti rekrutů, čtyři skupiny receptů a šest různých barev schopností Banshee. Revize a postup jsou v `docs/DEPLOYMENT.md`.

**2026-12-06 · Codex · kamera a rozhraní bojiště · vydáno jako 0.9.6.1 nad `0fc49c28`**

- WASD a šipky posouvají mapu podle natočení kamery. Ovládání pravým tlačítkem a jedním prstem zůstává dostupné. Změny v `game/render/navigation.js`, `game/render/world.js`, `game/render/maze-planner.js`, `game/main.js`, `ui/tutorial.js` a `README.md`. Regrese pro běžný i diagonální pohyb a otočenou kameru je v `tests/planner-rules.test.mjs`.
- Časomíra má vlastní ikonu stopek a dělicí linku. Pět ukazatelů má stejnou šířku, počet zbývajících nepřátel je pod bojovými tlačítky. Zavírání statistik a inspektoru používá stejný křížek. Inspektor zobrazuje šest portrétů a jejich hodnosti uvnitř rámečků, dvojice přepínačů byla odstraněna. Zakrytý rekrut má siluetu s otazníkem. Cesty `game/main.js`, `ui/field-heraldry.js` a `ui/battle-field-guide.css`.
- Všech 2 724 testů a produkční sestavení Vite prošly. V místní hostovské hře v Edge byly ověřeny obě sady kláves, nehybná kamera na okraji mapy a ve Statistikách, portréty elfa Nigthweaver I–VI a rozložení horní lišty a počitadla při šířkách 390, 768, 1024 a 1779 px. Nasazeno na hlavní doménu 6. prosince v 07:34 UTC z pracovní kopie nad `0fc49c28`.
- Verzi určují `game/release.js`, `public/release.json` a `package.json`. Čtyřdílnou verzi rozlišují `backend/{worker,validation}.js`, `game/core/{save,statistics-client}.js` a `ui/leaderboard.js`. Staré i nové číslo pokrývá `tests/fr005-statistics.test.mjs`. Produkční žebříček vrátil 0.9.6.1, API potvrdilo protokol 1 a 15 distribučních souborů odpovídalo sestavení podle SHA-256. Hostovská hra v Edge ověřila posun klávesnicí, časomíru, počitadlo a Statistiky přímo na doméně. Podrobnosti jsou v `docs/DEPLOYMENT.md`.

**2026-12-05 · Codex · vydáno na hlavní doméně z pracovní kopie nad `0fc49c28`**

- Draft, kamera a bojové ovládání. Přímý výběr přes Downgrade, Deep Refit a Field Promotion, stabilní dvojklik na mapový odznak, ruční posun kamery, čistší inspektor a HUD s časem a zbývajícími nepřáteli. Vstupy a zobrazení v `game/main.js`, `game/render/{world,maze-planner,draft-markers}.js`, `ui/{draft-skill-targeting,recipe-marker-input,field-heraldry,field-bench,phase-ui,ready-wave,defender-panel,general-controls,header-combat-controls,tutorial}.js`.
- Přehled vln v Settings → Statistics měří účinné zásahy, DPS a zabití. Recepty zobrazují základní statistiky a jednotné ikony schopností. Každá frakce má vlastní ilustraci vítězství a porážky. Soubory `game/core/run-statistics.js`, `game/player-client.js`, `ui/{battle-statistics,battle-field-guide,guide-ability-art,support-guide,account-results,account-progression}.js`, `ui/battle-field-guide.css` a `public/assets/ui/results/`.
- Pravidla Endless v3 přidávají 10 nepřátel od vlny 60 a v každé další desítce. Dva samostatně losovaní bossové mají jednu odměnu za dokončení vlny. Klient i server respektují verzi rozehrané hry. Dotčené cesty `game/core/{endless,combat,game,run-state}.js`, `game/run-checkpoint.js`, `backend/{player-service,run-checkpoint}.js`, `README.md`, `docs/CONTROLLED_RNG.md`, `tests/{fr010-core,battle-statistics,cartographer-layout-v040}.test.mjs` a související testy UI.
- Kontroly prošly pro všech 2 723 testů a produkční sestavení Vite. Lokální Edge ověřil přímé akce, dvojklik na šampiona a všech šest frakčních ilustrací. Na hlavní doméně prošla kontrola SHA-256 pro 15 distribučních souborů a kontrola API. Hostovská hra v Edge zahájila vlnu s osmi obránci, zobrazila čas a počet nepřátel a seřadila obránce podle zabití. Produkční balíček pochází z `artifacts/cloudflare-production/`, postup a revize jsou v `docs/DEPLOYMENT.md`. Bez nového commitu.

| Oblast | Ověřený stav |
| --- | --- |
| Pracovní kopie | Zdroje produkce jsou v commitu `Synchronize Forged Alliances 0.9.7 with production` nad `b32199d5`. Ověř `git log -1 --oneline -- public/release.json` a `pnpm release:check`. Galerie, rozpracované návrhy a zdrojové modely zůstávají lokální. |
| Produkce | [forgedalliances.com](https://forgedalliances.com/) · 0.9.7 · Worker `forged-alliances-production`, revize `04b5d1c1-448d-4998-a543-0dbafd7ccf99` od 30. prosince 10:56 UTC na 100 % provozu. Stávající produkční D1 a protokol potvrzování běhů 1. |
| Staging | [Testovací hra](https://forged-alliances-staging.sinagl-r.workers.dev/) · 0.9.6 · Worker `forged-alliances-staging`, revize `7a7fe883-1c27-4d7f-819e-7378a009ae12` na 100 % provozu od 15:55 UTC. Všech 144 základních modelů Antigravity v8 je ověřeno na veřejné doméně. [Ověření výsledků a odměn](STAGING_RUN_CONFIRMATION_TEST.md). |
| Původní web | [Sites /play/](https://forged-alliances.sinagl-r.chatgpt.site/play/) vrací hru `0.9.0`. Pouze jeho starší statistická služba hlásí edici `0.8.3`. `backend/SITES_DEPLOYMENT.json` a starý publikační protokol popisují tento cíl. GitHub Pages používá oddělený workflow. |
| Funkce | Tři frakce, draft pěti rekrutů, merge a recepty, Maze Builder, 50 vln a Endless. Účty, lokální i cloudová pokračování, měsíční Hall of Fame a úspěchy, Commander výbava, odměny a offline hra. |
| Galerie a modely | Jediná udržovaná anglická galerie zůstává lokální na `127.0.0.1:59544` (zdroj `sites/defender-faction-atlas-20261021/`). `Antigravity_3Dmodels_V01/` je pracovní adresář modelování. Pravidla publikace a schvalování jsou v `AGENTS.md`. |

Podrobný provozní postup je v [nasazení](DEPLOYMENT.md) a [nastavení účtů](PUBLIC_ACCOUNTS_SETUP.md).

## Architektura a klíčové datové toky

- `data/` → `game/core/current-data.js` → simulace (`game/core/game.js`, `combat.js`, `grid.js`). `game/main.js`, `ui/` a `game/render/` spravují vstupy a vykreslení.
- Herní stav a replay → `game/run-store.js` (IndexedDB) a `game/player-client.js` → `backend/player-service.js`. `backend/replay-work.js` rozděluje přehrávání na kroky se stavem v `fr010_replay_work`. Better Auth řeší účty. `backend/cloudflare-staging.js` je společný vstup Workers, `backend/worker.js` obsluhuje D1. Místní `backend/server.mjs` používá SQLite.
- Vite → `tools/package-runtime-assets.mjs` a `tools/build-offline-game.mjs` → runtime a offline balík. `wrangler.production.json` a `wrangler.staging.json` mají samostatné adresáře sestavení a samostatné databáze.

## Poslední provedené změny

- **2026-12-30 · Codex · Git 0.9.7**. Do `main` patří nasazené změny 0.9.6.14 a 0.9.7 včetně testů a dokumentace. Otisk z `public/release.json` odpovídá produkci. Podrobnosti jsou v [DEPLOYMENT.md](DEPLOYMENT.md). Synchronizace nevyžaduje nové nasazení Workeru.
  - Zvuky útoků a kontrola 272 hlášek jsou v `game/audio/`, `public/assets/audio/combat-effects-current/`, `tools/{master-attack-foley,build-current-combat-audio}.mjs`, `output/audio/attack-foley-current/{selected-clips,bank-build-report}.json`, `docs/audio/approved-combat-sounds-20261226.json`, `docs/{COMBAT_PRESENTATION,DEFENDER_VOICES}.md` a `tests/audio*.test.mjs`. Build používá schválené MP3 přímo z `public/`. K opakovanému masteringu jsou potřeba lokální zdroje.
  - Z čistého výpisu Git indexu prošlo všech 2 754 testů a produkční sestavení. SHA-256 souborů `release.json`, `runtime-assets.json` a `offline-assets.json` se shodují s vydaným balíčkem.

- **2026-12-30 · Codex · vydáno 0.9.7** nad `b32199d5`. Verze v `package.json`, `public/release.json`, provozní záznam v [DEPLOYMENT.md](DEPLOYMENT.md).
  - `tools/import-reviewed-champions.mjs`, `data/reviewed-champions.json`, `public/assets/factions/reviewed-champions-v1/{forge,grove}/`, `tools/package-runtime-assets.mjs`, `game/render/{antigravity-basics,faction-attack-player,faction-battle-motion,faction-vfx-anchors,world}.js`. Schválené animace na kostře i pevných dílech, směr +X, body pro efekty zbraní, sjednocení měřítka elfích exportů.
  - `data/fr013-approved.json`, `game/core/{fr013-registry,current-data,factions,combat,combat-rules,fr002-combat,faction-combat,sky-hunt,artifact-combat,visibility,game,run-state}.js`, `game/player-client.js`, `backend/{player-service,run-checkpoint,replay-work}.js`. Změněno 66 receptů, limity 4 jedy a 3 hoření, průchod efektů přes aury, kontrola od 65 %, přebíjení a plameny podle rychlosti, zásahy letců, plošné útoky a diagonální formace.
  - `tests/{reviewed-champions,antigravity-basic-models,fr010-backend,fr010-client,fr010-core,fr013-data,fr013-combat,fr013-replay-compat}.test.mjs`. Prošlo 2 754 testů, oba buildy, devět simulací po 50 vlnách (umělé sestavy, semena 79/349/901, všechny tři varianty bosse, konec prohrou na vlně 50). Na produkci shoda 76/76 modelů včetně rozbalených SHA-256, tří manifestů a API. V Edge lokálně i na doméně načtení a zahájení boje jako host s osmi šampiony každé nové frakce. Snímky tří fází útoku lokálně pro Dwarf Axeman, Emerald Sentry a Ancient Dragon Patriarch.

- **2026-12-27 · Codex · nasazeno 0.9.6.14 nad `b32199d5`.** `tools/import-reviewed-enemies.mjs` ověřil 50 souborů `wave-NN-approval.json` a SHA-256 modelů i kontrol v `output/design/enemy-wave-review/` oddělené pracovní kopie `4a36` (`3961243b`). Přebírá se jen schválená grafika. Výstup do `public/assets/geometric/{reviewed-enemies.json,approved-enemies-v7/}`.
  - `game/render/{reviewed-enemy-motion,enemy-assets,enemy-model-loader,enemy-motion,battle-animation,world}.js`, `game/release.js`, `tools/package-runtime-assets.mjs`, `public/release.json`, `package.json`, `tests/{reviewed-enemies,render-regressions-v048,runtime-commander-art}.test.mjs`, `docs/{CURRENT_STATE,DEPLOYMENT}.md`. Zahrnuje schválené audio 0.9.6.13.
  - Prošlo 2 742 testů, kontrola verze, build, Wrangler dry run a nasazení. V Edge ověřen první rekrut lokálně a na produkci, start vln 24 (Dwarves), 35 (Elves), 50 (Human) na samostatných hostovských pozicích. Pět modelů vizuálně zkontrolováno v pohybu i při pádu, animace všech 56 automaticky. Produkční soubory a offline manifest souhlasí pro 56 GLB, 34 efektů a 272 hlášek. Fyzický iPad a plný průchod kampaní neověřeny.

- **2026-12-26 · Codex · GitHub main.** Sloučení historie GitHubu `4b6813d9` se čtyřmi commity `d077919c`, `0fc49c28`, `aae90d1e` a `b77cdf35`. Zachováno všech osm řádků pokynů z PR #1 v `AGENTS.md`. Aktualizovány `docs/CURRENT_STATE.md` a `docs/DEPLOYMENT.md`. Ověřeno číslo 0.9.6.5 a shoda herních souborů s `b77cdf35`. Beze změn na Cloudflare.

- **2026-12-26 · Codex · Git 0.9.6.5.** `game/`, `ui/`, `data/`, `backend/`, balené soubory v `public/`, `tests/`, `tools/`, konfigurace, `AGENTS.md`, `README.md`, `docs/CURRENT_STATE.md` a [provozní záznam](DEPLOYMENT.md). Přesný seznam cest a hash získáš přes `git log -1 --name-only --grep="^Synchronize remaining production sources for Forged Alliances 0.9.6.5" main`. Pravidla v `.gitattributes` zachovávají bajty devíti souborů a offline workeru. Z čistého výběru prošla kontrola verze a 2 732 testů. Všech 2 367 souborů sestavení Vite odpovídá nasazenému balíčku. Na doméně ověřeno 15 souborů včetně manifestů a funkční API. Produkce i staging zůstaly beze změny.

- **2026-11-28 · Codex · dokumentace:** sjednocena pravidla pro Codex, Antigravity a Gemini. Ověřeny GitHub `main`, veřejné verze, nabídka přihlášení, místní recenze modelů, odkazy předávacích souborů a čistota diffu. Změny v `AGENTS.md`, `GEMINI.md`, `README.md`, `docs/CURRENT_STATE.md`, `docs/HANDOFF_HISTORY.md`, `docs/DEPLOYMENT.md`, `docs/PUBLIC_ACCOUNTS_SETUP.md`, `docs/RELEASE_RETENTION.md`, `docs/STATISTICS_BACKEND.md`, `docs/DEFENDER_PRESENTATION.md`, `docs/ORNATE_COMMAND_INTERFACE.md`, `docs/FR009_IMPLEMENTATION.md`, `docs/IPAD_WAVE24_FIX.md` a `docs/FACTIONS_V060.md`. Samostatný lokální commit dokumentace bez veřejného nasazení.
- **2026-11-28 · Antigravity · modely ve výrobě:** místní `Antigravity_3Dmodels_V01/gallery/catalog.json` obsahuje 144 vygenerovaných jednotek, `gallery/reviews.json` ve stejném adresáři má 131 `approved` a 13 `needs_revision`. Jde o stav těchto zdrojů, nikoli doklad o integraci do hry. Detaily včetně revize v7 a starších kontrol jsou v historii předání.
- **2026-11-28 · Codex · monetizace:** diskuse o měsíčním rank passu, kosmetických a herních odměnách a možných alternativách. Uživatel zvažuje odměny podle dosažené hodnosti po vzoru Wild Rift. Monetizace je v návrhu, bez schválené ceny, implementace nebo nasazení.
- **2026-11-27 · Codex · produkční UI:** širší popisy bonusů vybavení a ilustrace sezóny (`ui/homeland.css`, `ui/war-table.css`, `ui/war-table-view.js`, `public/assets/ui/war-table/homeland/season-hall.webp`). Předtím nasazeny termíny sezóny v UTC, větší sloty, detail přímo pod inventářem, zvýraznění truhel, nové ikony, úpravy offline karty a favicon/Home Screen. Poslední build prošel 2 671 testy, vizuální kontrolou Edge na čtyřech šířkách a kontrolou HTTPS i offline manifestu.
- **2026-11-27 · Codex · produkční účty:** ověřené spuštění Google OAuth, Resend přijal simulovanou ověřovací zprávu. Přenesen jeden schválený profil ze stagingu, včetně XP, artefaktů, odměn a souhrnů bitev. Aktivní bitva nebyla v exportu. Odebrán Facebook z přihlášení, registrace, účtu a serverové nabídky (ověřeno 404). Ověřený Facebook-only profil má otestovanou obnovu hesla stejným e-mailem.

## Rozpracováno / Známé chyby

FR-013 · Přesné schválené tabulky mají přednost před obecným požadavkem nulového poklesu schopností a dosahu při kombinaci. V `tests/fr013-data.test.mjs` je explicitně zachyceno deset rozdílů na sedmi vazbách pro `royalarsenal`, `elvenking`, `emeraldgolem`, `griffinbomber`, `archangel` a `dw_ironstorm`. Případnou změnu těchto hodnot nejprve projednat jako revizi balancu.

| Oblast | Vlastník / koordinace | Další stav |
| --- | --- | --- |
| Nové modely obránců | Antigravity + Codex · všechny frakce dokončeny. | 258/258 profilů nasazeno. Pro další změny aktualizovat předání a použít odpovídající importér. Rozsah uvolněn. |
| Audio návrhy a revize | Antigravity a Codex · `public/assets/audio/`, `game/audio/`, `tools/build-current-combat-audio.mjs`, `output/audio/attack-foley-current/`. | 34 efektů a 272 hlášek veřejně ověřeno v 0.9.6.14. |
| Sdílené zdroje hry | Codex dokončil synchronizaci produkční verze 0.9.7. Rozsah uvolněn. | Před úpravou ověř větev, stav a diff cílových cest. Zachovej nesouvisející lokální změny. |
| Produkční přihlášení | Čeká potvrzení skutečným hráčem na hlavní doméně. | Předchozí úplné přihlášení potvrzeno na stagingu a původním Sites. Na produkci veřejná kontrola ověřila dostupnost metod; nový end-to-end průchod Google nebo skutečný registrační e-mail touto relací proveden nebyl. |
| Griffin Scout | Starší desktopový incident zůstal nereprodukovaný. | [Report a rozsah ověření](../output/implementation/griffin-current/REPORT.md). |

## Další doporučené kroky

1. Před další integrací modelů ověř nové předání proti 258 nasazeným profilům. Před úpravami hry spusť `pnpm release:check`.
2. Potvrdit vlastní přihlášení a obnovený postup na hlavní doméně. Změny stagingu řešit samostatným nasazením podle rozsahu úkolu.
3. Rozhodnout, zda případný rank pass zahrne pouze kosmetiku, nebo i herní odměny, a vyjasnit dopad na férovost žebříčku.
