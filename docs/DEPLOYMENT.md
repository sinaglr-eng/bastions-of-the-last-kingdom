# Game deployment

See [current state](CURRENT_STATE.md) for the active Worker revision, verified release and source status.

| Environment | Entry URL | Wrangler config and local asset output |
| --- | --- | --- |
| Production | https://forgedalliances.com/ | `wrangler.production.json`, `artifacts/cloudflare-production/` |
| Staging | https://forged-alliances-staging.sinagl-r.workers.dev/ | `wrangler.staging.json`, `artifacts/cloudflare-staging/` |

Both Workers serve the assets and same-origin `/api/*`. Their shared entry point is `backend/cloudflare-staging.js`. Each configuration binds its own D1 database as `DB` and points to `backend/drizzle/` for migrations. Match the Worker, origin, output folder and D1 binding before deploying. [Account and secret setup](PUBLIC_ACCOUNTS_SETUP.md).

## Build and deploy a Workers update

From the repo root, run `pnpm test`. Build for the selected origin using PowerShell:

```powershell
# Production example. Substitute the staging origin, output path, config and Worker name together for staging.
$env:VITE_BASE_PATH = '/'
$env:VITE_PLAYER_API = '/api'
$env:VITE_STATISTICS_API = 'https://forgedalliances.com'
Remove-Item Env:VITE_PUBLIC_GAME_URL -ErrorAction SilentlyContinue
node node_modules/vite/bin/vite.js build --outDir artifacts/cloudflare-production
pnpm dlx wrangler@4.168.0 deploy --config wrangler.production.json --name forged-alliances-production --keep-vars
```

The output directory contains the entry page, runtime and offline manifests, and game assets. For a schema change, evaluate the SQLite and D1 migration path separately. Regular UI deployments keep the existing D1 binding and credentials.

After publication, check `/release.json`, `/api/health`, `/api/player/session` and the changed assets on the target origin. Record the Worker version ID, Git/source status and verification in [CURRENT_STATE.md](CURRENT_STATE.md). A response advertising a provider does not establish a successful account sign-in.

## Other publication targets

- `.github/workflows/pages.yml` tests and publishes GitHub Pages on pushes to `main`. Workers on the custom domain use the separate Wrangler procedure above.
- The previous Sites deployment at `forged-alliances.sinagl-r.chatgpt.site` owns its own historical [deployment metadata](../backend/SITES_DEPLOYMENT.json) and [publication receipt](../output/implementation/release-current/deployment.json). Its game manifest and statistics API have separate versions.
- The English design gallery and Antigravity model work stay local under the [repository rules](../AGENTS.md).
