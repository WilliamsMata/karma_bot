# Production rollout — v3.0.0 (NestJS 12)

Status: **ready for approval**. Production has not been modified.

## Candidate

- Branch: `chore/nest12-modernization`
- Code commit: `95f7965` (`feat: migrate to NestJS 12`)
- Documentation commit: `f204e61`
- App version: `3.0.0`
- Staging: `https://karmabot-staging.up.railway.app`
- Staging result: deployment `SUCCESS`, API HTTP 200, Telegram polling active,
  zero error lines in the deployment logs.

Phase 1 (`chore/security-upgrade`, version `2.2.0`) is included in the Phase 2
branch and remains available as a smaller security-only release if needed.

## Current production baseline

- Railway project: `Karmabot`
- Environment: `production`
- Service: `karma_bot`
- Deployment: `f0188e0f-673c-4d4b-a517-f4648fd6d0d2`
- Git commit: `c81cc2f` (`main`)
- Public API: `https://karmabot.williamsmata.com`
- Baseline API check: `GET /api/karma/total` → HTTP 200,
  `{"users":3703,"groups":178}`

Do not change the production `PORT` or domain settings. Production currently
works with its existing Railway configuration; the new code keeps the same
`process.env.PORT ?? 3000` fallback.

## Pre-flight checklist

- [x] Staging deployment validated with the production build path
      (`Dockerfile`, `node:26-alpine`).
- [x] Staging uses its own Telegram bot and the `karma_bot_staging` database.
- [x] Production secrets were not copied into the candidate.
- [x] Build, 123 unit tests, lint and production audit pass.
- [x] `npm audit --omit=dev` reports 0 vulnerabilities.
- [x] No database schema migration is required. Mongoose 9 keeps the same
      collections and indexes; the app does not use update pipelines or
      `background` indexes.
- [ ] Take a MongoDB Atlas snapshot/backup of the production database.
- [ ] Confirm the production Telegram bot token is unique and staging is not
      polling the same bot.
- [ ] Choose a low-traffic window and announce the deployment.
- [ ] Confirm the rollback target is `c81cc2f`.

## Rollout options

### Option A — Git-based rollout (recommended)

Keep Git as the source of truth and let Railway deploy `main`.

1. Open a PR from `chore/nest12-modernization` to `main`:
   `https://github.com/WilliamsMata/karma_bot/compare/main...chore/nest12-modernization?expand=1`
2. Review the diff and merge the PR.
3. Railway detects the `main` push and starts the production deployment.
4. Monitor with:

   ```bash
   railway deployment list --service karma_bot --environment production --limit 3 --json
   railway logs --service karma_bot --environment production --lines 200 --json
   ```

5. Validate with the post-deploy checklist below.

### Option B — Direct upload (emergency / immediate rollout)

Use only if the Git-based rollout is blocked. This uploads the local candidate
directly to the production service.

```bash
git switch chore/nest12-modernization
railway up \
  --service karma_bot \
  --environment production \
  --detach \
  --json \
  --message "v3.0.0 NestJS 12 production rollout"
```

Then monitor the deployment. Merge the candidate to `main` afterwards so the
next GitHub deployment does not overwrite this release with older code.

## Post-deploy validation

1. Deployment status is `SUCCESS` and the service is running:

   ```bash
   railway service status --service karma_bot --environment production --json
   ```

2. API responds:

   ```bash
   curl -sS -o /tmp/prod.json -w '%{http_code}\n' \
     https://karmabot.williamsmata.com/api/karma/total
   cat /tmp/prod.json
   ```

   Expected: HTTP 200 and counts close to the baseline (`users: 3703`,
   `groups: 178`). Small changes are expected if the bot is active.

3. Logs show a clean startup and no errors:

   ```bash
   railway logs --service karma_bot --environment production --lines 200 --json
   ```

   Look for:

   - `Nest application successfully started`
   - `MongooseCoreModule dependencies initialized`
   - `Telegram Bot started successfully`
   - no `MongoServerError`, `TelegramError`, `Unhandled` or `@level:error`

4. Telegram smoke test in the production community:

   - `/help`
   - `/me`
   - `/getkarma`
   - one karma transaction between two test users
   - `/history` and `/top`

5. Monitor production for at least 15–30 minutes.

## Rollback

If the deployment fails or the bot/API misbehaves, redeploy the previous
production commit:

```bash
railway deployment redeploy \
  --service karma_bot \
  --environment production \
  --commit c81cc2f \
  --yes \
  --json
```

Alternative: in the Railway dashboard, open the production service and roll
back to deployment `f0188e0f-673c-4d4b-a517-f4648fd6d0d2`.

After rollback:

- Confirm the deployment status is `SUCCESS`.
- Confirm `GET /api/karma/total` returns HTTP 200.
- Confirm Telegram polling restarted and the bot responds.
- Do not redeploy the candidate until the failure is understood.

## Notes

- Staging uses a separate bot (`@karma_tg_test_bot`) and the
  `karma_bot_staging` database on the same MongoDB Atlas cluster.
- The production service uses its existing custom domain and target port.
- The remaining `npm audit` findings are development-only; the production
  image installs with `npm ci --omit=dev` and reports zero vulnerabilities.
