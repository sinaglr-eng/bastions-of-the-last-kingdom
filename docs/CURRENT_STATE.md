# Aktuální stav projektu

Aktualizováno **2026-12-26** · Codex a Antigravity · `main` · základ nasazení `0fc49c28`. Produkce 0.9.6.5 zahrnuje 144 základních modelů Antigravity v8 a 38 lidských šampionů v7. Staging zůstává na 0.9.6. Commander Pass zůstává návrh.
Pravidla předání jsou v [AGENTS.md](../AGENTS.md). Podrobnosti předchozích relací včetně původních promptů a modelových rozhodnutí jsou v [historii předání](HANDOFF_HISTORY.md).

## Aktuální stav a hotové systémy

**2026-12-26 · Codex · Human Champions v7 · produkce 0.9.6.5**

- Samostatný lokální commit `Integrate 38 Human Champions v7 and document production handoff` zahrnuje šampiony, jejich herní balíčky, podporu měřítka a ukotvení efektů v `game/render/{defender-classification-scale,faction-vfx-anchors,packed-model}.js`, test šampionů a dokumentaci. Produkční sestavení vzniklo z širší pracovní kopie. Číslování vydání, 144 základních modelů a další starší úpravy zůstávají mimo tento commit. Pro nové vydání vycházej ze synchronizované pracovní kopie.

- `tools/import-antigravity-human-champions.mjs` ověřil předání `Antigravity_3Dmodels_V01/handoff/human-champions-codex-handoff.json`, SHA-256, skiny, animace, materiály a napojení útoků. Výstupy `data/antigravity-human-champions.json` a `public/assets/factions/antigravity-human-champions-v7/crown/*.glb.gz`. `game/render/antigravity-basics.js` a `tools/package-runtime-assets.mjs` sdílejí výběr pro hru a offline balíček. Herní data, portréty a lokální galerie beze změn.
- V `game/render/` se změnily `world.js`, `defender-assets.js`, `skinned-batching.js`, `battle-animation.js`, `faction-battle-motion.js`, `champion-materials.js`. Směr 37× −Z, rimewatch +Z. Pulz při útoku má 28 modelů, průběžné plameny 7 podle JSON. Zachován poměr měřítka Human a násobitel třídy.
- `tests/antigravity-basic-models.test.mjs`, `tests/antigravity-human-champions.test.mjs`, `public/release.json`, `package.json`, `docs/DEPLOYMENT.md`. Prošlo 2 732 testů, WebGL pro 38/38 postav, lokální start a první rekrut, sestavení i Wrangler dry run. Na doméně ověřeno 38/38 originálů po dekompresi, offline manifest a API. Host v Edge na produkci obnovil testovací mapu se všemi 38 šampiony a zahájil boj.

| Oblast | Ověřený stav |
| --- | --- |
| Pracovní kopie | Poslední ověřený GitHub `main` je `68eb3cdf`. Dokumentace se předává ve vlastním lokálním commitu. Strom obsahuje dřívější nepotvrzené změny, nesledované podklady a šest dříve chybějících výstupů v `output/design/`. Nasazené úpravy Cloudflare nejsou celé zapsané v Gitu. |
| Produkce | [forgedalliances.com](https://forgedalliances.com/) · 0.9.6.5 · Worker `forged-alliances-production`, revize `24d457d2-3884-4064-aad8-5994f2cb5f2a` od 26. prosince 07:08 UTC na 100 % provozu. Stávající produkční D1 a protokol potvrzování běhů 1. |
| Staging | [Testovací hra](https://forged-alliances-staging.sinagl-r.workers.dev/) · 0.9.6 · Worker `forged-alliances-staging`, revize `7a7fe883-1c27-4d7f-819e-7378a009ae12` na 100 % provozu od 15:55 UTC. Všech 144 základních modelů Antigravity v8 je ověřeno na veřejné doméně. [Ověření výsledků a odměn](STAGING_RUN_CONFIRMATION_TEST.md). |
| Původní web | [Sites /play/](https://forged-alliances.sinagl-r.chatgpt.site/play/) vrací hru `0.9.0`. Pouze jeho starší statistická služba hlásí edici `0.8.3`. `backend/SITES_DEPLOYMENT.json` a starý publikační protokol popisují tento cíl. GitHub Pages používá oddělený workflow. |
| Funkce | Tři frakce, draft pěti rekrutů, merge a recepty, Maze Builder, 50 vln a Endless. Účty, lokální i cloudová pokračování, měsíční Hall of Fame a úspěchy, Commander výbava, odměny a offline hra. |
| Galerie a modely | Jediná udržovaná anglická galerie zůstává lokální na `127.0.0.1:59544` (zdroj `sites/defender-faction-atlas-20261021/`). `Antigravity_3Dmodels_V01/` je pracovní adresář modelování. Pravidla publikace a schvalování jsou v `AGENTS.md`. |

Podrobný provozní postup je v [nasazení](DEPLOYMENT.md) a [nastavení účtů](PUBLIC_ACCOUNTS_SETUP.md).

## Architektura a klíčové datové toky

- `data/` → `game/core/current-data.js` → simulace (`game/core/game.js`, `combat.js`, `grid.js`). `game/main.js`, `ui/` a `game/render/` spravují vstupy a vykreslení.
- Herní stav a replay → `game/run-store.js` (IndexedDB) a `game/player-client.js` → `backend/player-service.js`. Better Auth řeší účty. `backend/cloudflare-staging.js` je společný vstup Workers, `backend/worker.js` obsluhuje D1. Místní `backend/server.mjs` používá SQLite.
- Vite → `tools/package-runtime-assets.mjs` a `tools/build-offline-game.mjs` → runtime a offline balík. `wrangler.production.json` a `wrangler.staging.json` mají samostatné adresáře sestavení a samostatné databáze.

## Poslední provedené změny

- **2026-11-28 · Codex · dokumentace:** sjednocena pravidla pro Codex, Antigravity a Gemini. Ověřeny GitHub `main`, veřejné verze, nabídka přihlášení, místní recenze modelů, odkazy předávacích souborů a čistota diffu. Změny v `AGENTS.md`, `GEMINI.md`, `README.md`, `docs/CURRENT_STATE.md`, `docs/HANDOFF_HISTORY.md`, `docs/DEPLOYMENT.md`, `docs/PUBLIC_ACCOUNTS_SETUP.md`, `docs/RELEASE_RETENTION.md`, `docs/STATISTICS_BACKEND.md`, `docs/DEFENDER_PRESENTATION.md`, `docs/ORNATE_COMMAND_INTERFACE.md`, `docs/FR009_IMPLEMENTATION.md`, `docs/IPAD_WAVE24_FIX.md` a `docs/FACTIONS_V060.md`. Samostatný lokální commit dokumentace bez veřejného nasazení.
- **2026-11-28 · Antigravity · modely ve výrobě:** místní `Antigravity_3Dmodels_V01/gallery/catalog.json` obsahuje 144 vygenerovaných jednotek, `gallery/reviews.json` ve stejném adresáři má 131 `approved` a 13 `needs_revision`. Jde o stav těchto zdrojů, nikoli doklad o integraci do hry. Detaily včetně revize v7 a starších kontrol jsou v historii předání.
- **2026-11-28 · Codex · monetizace:** diskuse o měsíčním rank passu, kosmetických a herních odměnách a možných alternativách. Uživatel zvažuje odměny podle dosažené hodnosti po vzoru Wild Rift. Monetizace je v návrhu, bez schválené ceny, implementace nebo nasazení.
- **2026-11-27 · Codex · produkční UI:** širší popisy bonusů vybavení a ilustrace sezóny (`ui/homeland.css`, `ui/war-table.css`, `ui/war-table-view.js`, `public/assets/ui/war-table/homeland/season-hall.webp`). Předtím nasazeny termíny sezóny v UTC, větší sloty, detail přímo pod inventářem, zvýraznění truhel, nové ikony, úpravy offline karty a favicon/Home Screen. Poslední build prošel 2 671 testy, vizuální kontrolou Edge na čtyřech šířkách a kontrolou HTTPS i offline manifestu.
- **2026-11-27 · Codex · produkční účty:** ověřené spuštění Google OAuth, Resend přijal simulovanou ověřovací zprávu. Přenesen jeden schválený profil ze stagingu, včetně XP, artefaktů, odměn a souhrnů bitev. Aktivní bitva nebyla v exportu. Odebrán Facebook z přihlášení, registrace, účtu a serverové nabídky (ověřeno 404). Ověřený Facebook-only profil má otestovanou obnovu hesla stejným e-mailem.

## Rozpracováno / Známé chyby

| Oblast | Vlastník / koordinace | Další stav |
| --- | --- | --- |
| Nové modely obránců | Antigravity → Codex · předání `antigravity-human-champions-v7-20261226` dokončeno. | 182/182 schválených modelů nasazeno. Pro další změny aktualizovat předání a použít importér. Rozsah uvolněn. |
| Sdílené zdroje hry | Neaktivní rezervace. V pracovní kopii jsou existující změny UI, backendu, publikace, Blender skriptu a dalších podkladů. Vlastníka neznámých diffů ověř před zásahem. | Před příštím zásahem zkontroluj skutečný diff cílových cest, včetně nesledovaných souborů. |
| Produkční přihlášení | Čeká potvrzení skutečným hráčem na hlavní doméně. | Předchozí úplné přihlášení potvrzeno na stagingu a původním Sites. Na produkci veřejná kontrola ověřila dostupnost metod; nový end-to-end průchod Google nebo skutečný registrační e-mail touto relací proveden nebyl. |
| Griffin Scout | Starší desktopový incident zůstal nereprodukovaný. | [Report a rozsah ověření](../output/implementation/griffin-current/REPORT.md). |

## Další doporučené kroky

1. Dokončit lokální revize a schvalování modelů. Před převzetím do hry zkontrolovat schválené verze, animace a mapování na současný roster.
2. Potvrdit vlastní přihlášení a obnovený postup na hlavní doméně. Změny stagingu řešit samostatným nasazením podle rozsahu úkolu.
3. Rozhodnout, zda případný rank pass zahrne pouze kosmetiku, nebo i herní odměny, a vyjasnit dopad na férovost žebříčku.
