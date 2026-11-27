# Aktuální stav projektu

Aktualizováno 2026-11-27 · Codex · pracovní kopie `main`, společný výchozí commit hry `68eb3cdf` (`origin/main`).

## Aktuální stav a hotové systémy

- Schválené vydání je **0.9** lokálně i veřejně. Veřejný `/play/release.json` uvádí `0.9.0` a shoduje se s `public/release.json` v pracovní kopii i v `68eb3cdf`. Statistické `/api/health` vrací samostatnou edici `0.8.3`.
- Funkční systémy zahrnují tři frakce, draft pěti rekrutů, merge a recepty šampionů, editaci bludiště, 50 vln a Endless. Hra podporuje hosta, účty, lokální a serverové ukládání, Hall of Fame, úspěchy a Commander výbavu, dovednosti a odměny. Po stažení obsahu je dostupná offline hra a pokračování; ověření účtu, odměny a žebříček vyžadují připojení.
- Zdroje hry, produkční `dist/` a kanonická anglická galerie mají odlišný účel. Pravidla galerie a vydávání jsou v `AGENTS.md`.

## Architektura a klíčové datové toky

- `data/*.json` → `game/core/current-data.js` (úpravy kampaně, schválené registry, sestavení frakce) → `Game` a `CombatManager`. `GridManager` řeší obsazení polí a průchozí trasu. `game/main.js` propojuje příkazy, DOM UI, zvuk a scénu Three.js.
- `run-state.js` a `run-journal.js` → `run-store.js` (IndexedDB) a `player-client.js` → `backend/player-service.js`. Backend ověřuje příkazy a postup. `backend/worker.js` obsluhuje hostované D1, `backend/server.mjs` obdobné API nad lokální SQLite. Better Auth řeší účty.
- Vite → `tools/package-runtime-assets.mjs` → `tools/build-offline-game.mjs` → `dist/`. `game/offline-worker.js` obsluhuje offline obsah podle vygenerovaného manifestu.

## Poslední provedené změny

- **2026-11-27 · Codex:** po načtení aktuální historie byl `main` o 203 commitů pozadu. Místní větev a index byly posunuty z `3961243b` na `68eb3cdf` bez přepisu pracovního stromu. Před a po posunu souhlasilo 29 kontrol otisků a existence souborů. Ověřen veřejný manifest, statistické API a úspěšné nasazení Sites č. 50. Opraveny `README.md`, `backend/SITES_DEPLOYMENT.json`, `output/implementation/release-current/deployment.json` a tento soubor. Součástí předání jsou už připravené `AGENTS.md`, `GEMINI.md` a `.gemini/settings.json`.
- Antigravity může v režimu Local číst stejný projekt a pravidla. V případě Gemini CLI je potřeba spustit CLI z kořene hry a ověřit kontext pomocí `/memory show`. První spuštění zůstává na uživateli.
- **0.9 · 2026-11-26:** dle `CHANGELOG.md` má Dwarven Fortress nízká tesaná zábradlí na třech prázdných balkonech a modrou runu nad branou. Herní model je `public/assets/scenery/dwarven-fortress.glb`.

## Rozpracováno / Známé chyby

- Pracovní kopie nadále obsahuje dřívější lokální změny a nesledované podklady. Proti nové základně je vidět také šest už předem chybějících historických souborů `main-document-merge-*` pod `output/design/`. Otisky potvrdily, že tento posun žádný z nich nesmazal.
- Starší incident s Griffin Scoutem se podle `output/implementation/griffin-current/REPORT.md` nepodařilo reprodukovat. Kontroly v této relaci se týkaly Gitu, dokumentace a identity nasazení.

## Další doporučené kroky

- Codex i Antigravity mohou používat stejný kořen na `main`. Před prací ověř `git status` a `git log -n 5`. Zbývající rozdíly proti společné základně posuzuj po konkrétních cestách a odděluj je od nové práce.
