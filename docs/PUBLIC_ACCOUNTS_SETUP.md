# Public player sign-in

The main game offers Google and verified email/password accounts. Guest play is available. Account settings include the public nickname and account deletion. After registration, the game asks the player to verify their email before signing in.

| Environment | Game and allowed Google JavaScript origin | Google redirect URI |
| --- | --- | --- |
| Production | `https://forgedalliances.com` | `https://forgedalliances.com/api/auth/callback/google` |
| Staging | `https://forged-alliances-staging.sinagl-r.workers.dev` | `https://forged-alliances-staging.sinagl-r.workers.dev/api/auth/callback/google` |

The privacy page is `/privacy.html` on each game origin. The previous Sites host had its own OAuth client and database. [Active environments and verification](CURRENT_STATE.md).

## Google

Use a separate **Web application** client for each Worker in Google Auth Platform. Register that row's exact origin and redirect URI. The game requests `openid`, `email` and `profile`. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the corresponding Worker's runtime secrets. Each Worker has its own `AUTH_SECRET` and its exact origin in `AUTH_BASE_URL` and `GAME_ORIGINS`.

The existing client JSON files for staging and production may be available in ignored local paths `artifacts/fr010-public/google-oauth-staging.json` and `artifacts/fr010-public/google-oauth-production.json`. Keep OAuth exports and credentials private. See [Google OAuth web applications](https://developers.google.com/identity/protocols/oauth2/web-server).

## Email and password

Both Workers use Resend with the verified sender domain `mail.forgedalliances.com`. The Worker uses secrets `AUTH_SECRET` and `RESEND_API_KEY` and variables `AUTH_MAIL_MODE=email`, `AUTH_ENABLE_EMAIL=true` and `AUTH_EMAIL_FROM`. The public sender is `Forged Alliances TD <accounts@mail.forgedalliances.com>`. The game stores password hashes and issues expiring single-use email links for verification and password recovery. Local development uses its private mailbox. [Resend domain setup](https://resend.com/docs/dashboard/domains/introduction).

## Provider removal and existing progress

Facebook was removed from the current code and production. The last checked staging deployment still advertises it. Apple is absent from the public form. The inactive Apple adapter is covered by local tests and should only be activated on explicit request. A player whose legacy Facebook-only account already has a verified email can reset the password for that same email and keep the original profile.

The production and staging D1 databases are separate. The one previously approved profile transfer is recorded in the [handoff history](HANDOFF_HISTORY.md). A matching provider login does not cause automatic cross-environment migration.

## Verify a change

Read `/api/player/session` to confirm advertised capabilities. Check that Google OAuth starts on the correct origin and uses its exact redirect URI. Verify a full callback with a test account and confirm real email delivery and sign-in separately when testing email registration. Keep account credentials, cookies and database exports out of Git, logs and chat. See [deployment](DEPLOYMENT.md).
