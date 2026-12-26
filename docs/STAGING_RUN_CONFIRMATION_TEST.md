# Ověření potvrzování výsledků na stagingu

2. prosince 2026 · Forged Alliances TD 9.5.0

## Nasazená verze

[Staging](https://forged-alliances-staging.sinagl-r.workers.dev/) běží na Workeru `forged-alliances-staging`, revize `7d125afc-0b65-49c0-b6c5-0011d3216328`, s příznakem `PLAYER_CHECKPOINTS=true`. Lokální commit herního kódu je `e3f6c662bdc59ca71b8784da8cacedda679a779e` na větvi `codex/run-confirmation-staging-95`. Navazuje na `3ac8bdbcc001dffec109ba895e2c900bbd07d021` z větve `codex/lightweight-run-confirmation`. Staging používá současná média hry 9.5 z pracovní kopie.

Před nasazením byla u skutečně obsluhujících revizí Cloudflare ověřena dvě různá připojení D1.

| Prostředí | ID databáze D1 |
| --- | --- |
| Staging | `52ceb6b7-267d-4d9d-b7e5-e9437048ed13` |
| Produkce | `91510ebc-2217-4d67-8a6a-99b9c8d8893a` |

Na veřejném stagingu prošlo všech pět scénářů v Edge s nově založeným a e-mailem ověřeným účtem `QA 8f6b90c83a4f`. Endpoint `/release.json` vrátil `9.5.0`, `/api/player/session` nabídl protokol 1 a SHA-256 zveřejněného herního JavaScriptu a obou manifestů médií souhlasily se sestavením. Příčina původního selhání hráče zůstává nedoložená. Pro jeho konkrétní požadavek nemáme záznam o překročení limitu CPU.

## Výsledky scénářů

Lokální zkoušky použily Edge, vlastní dočasný profil prohlížeče, nový přihlášený testovací účet, skutečnou IndexedDB, stejný sestavený klient a izolovanou SQLite. Pro první čtyři scénáře automat rozhodoval o obraně pomocí běžných herních operací. Události boje počítala hra. Po obnovení stránky se kontrolovala hláška v hlavním menu, serverové potvrzení, XP a truhly na účtu, skóre konkrétní partie a počet míst účtu v Hall of Fame.

| Scénář | Edge s místní SQLite | Přihlášený hráč na veřejném stagingu |
| --- | --- | --- |
| Běžné dohrání | 25 dokončených vln, 96 650 bodů, +4 XP a 2 truhly. | 20 dokončených vln, 62 250 bodů, +4 XP a 2 truhly. Hlavní menu potvrdilo připsání. |
| Výpadek před uložením výsledku | 20 dokončených vln, 64 070 bodů, +4 XP a 2 truhly. | 29 dokončených vln, 122 880 bodů, +5 XP a 2 truhly. Čekající výsledek přežil obnovení stránky. Tlačítko Retry dokončilo odeslání. |
| Ztráta odpovědi po uložení na serveru | 14 dokončených vln, 23 120 bodů, +1 XP a 0 truhel. | 26 dokončených vln, 100 090 bodů, +4 XP a 2 truhly. První HTTP 200 aplikace nedostala. Po Retry měl běh stále jedno konečné potvrzení. |
| Opakování starého výsledku | 14 dokončených vln, 22 990 bodů, +1 XP a 0 truhel. | 14 dokončených vln, 23 040 bodů, +1 XP a 0 truhel. Nový klient po obnovení stránky potvrdil dokončenou testovací partii s čekající dávkou starého protokolu v IndexedDB. |
| Kampaň → Endless | Přechod z připravené 50. vlny do 51. Zachováno ID, +10 XP za kampaň, +0 XP na konci a 5 truhel. | Tlačítko Continue to Endless otevřelo vlnu 51 pod stejným ID. Prohra ve vlně 53 po 52 dokončených vlnách, 82 320 bodů. +6 XP za kampaň, +0 XP při prohře, celkem 1 truhla. |

Nezávislé čtení stagingové D1 podle účtu a ID partie potvrdilo skóre, vlnu a počet truhel všech pěti partií. Přírůstky XP odpovídaly účtenkám. Ve skutečné tabulce sezonního Hall of Fame se testovací účet objevil jednou s nejlepším skóre 122 880 a 29 dokončenými vlnami.

První čtyři scénáře začaly založením nové partie. Pro zkoušku přechodu do Endless jsme na stejném QA účtu připravili stav v 50. vlně s obránci a bossem s 1 000 životy. Boj, vítězství, přechod do Endless a konečné připsání provedla hra. Tento test nepokrývá nepřerušené vítězství od první vlny. Dva předchozí přípravné pokusy byly na tomto testovacím účtu nahrazeny před dokončením kampaně. Pro obnovu se použila vlastní starší testovací partie. K původní hráčově partii jsme nepřistupovali.

Samostatný integrační test potvrdil prohru ve 49. vlně se čtyřmi doloženými porážkami bossů (10., 20., 30. a 40. vlna). Výsledek činil 122 000 bodů, 8 XP a 4 truhly. Opakování stejného požadavku ponechalo odměny i jediné umístění. Při nasazení prošlo sestavení a 2 699 testů. Po přidání čtyř zkoušek převodu achievementů prošla celá lokální sada 2 703 testů (`artifacts/lw-approved-final-tests.log`).

Výsledky veřejného stagingu jsou v `artifacts/lw-staging-browser.json` (první čtyři scénáře), `artifacts/lw-staging-campaign-boundary.json` (přechod do Endless), `artifacts/lw-approved-d1-scores.json` a `artifacts/lw-qa-hall.png`. Lokální kontroly jsou v `artifacts/lw-local-browser.json`, `artifacts/lw-local-scores.json` a `artifacts/lw-local-campaign-boundary.json`.

## Vypnutí na stagingu

1. V aktuálním `wrangler.staging.json` nastav `vars.PLAYER_CHECKPOINTS` na řetězec `"false"`.
2. Nasaď na tentýž staging současný Worker, který rozumí oběma režimům, příkazem `pnpm dlx wrangler@4.168.0 deploy --config wrangler.staging.json --name forged-alliances-staging --keep-vars`.
3. Ověř v `/api/player/session` hodnotu `checkpointProtocol: null`. Nové partie použijí původní režim. Již dohodnuté partie mohou své záznamy dál odesílat. Staré lokální výsledky, jejichž převzetí server dosud nezahájil, zůstanou v IndexedDB dostupné pro opakování po opětovném zapnutí. Ponech stejný původ stránky, D1 a úložiště prohlížeče.

[Popis protokolu a obnovy](LIGHTWEIGHT_RUN_CONFIRMATION.md) · [Schválená mapa stávajících achievementů a výsledek zkoušky převodu](ACHIEVEMENT_SCOPE_PROPOSAL.md)
