# Phase 2 — NestJS 12 modernization plan

Status: **implemented and validated in Railway staging** on
`chore/nest12-modernization`. Production has not been updated. Phase 1
(security baseline) is applied on the `chore/security-upgrade` branch.

Staging deployment: `https://karmabot-staging.up.railway.app` (API), with a
separate Telegram test bot and the `karma_bot_staging` database on the existing
MongoDB Atlas cluster.

Production rollout and rollback steps are documented in
[`production-rollout.md`](production-rollout.md).

## Goal

Move the application from NestJS 11 to NestJS 12 and align the development
toolchain with the versions required by NestJS 12, while keeping production
dependency vulnerabilities at zero.

Phase 1 already upgraded Mongoose to 9.x, so the Mongoose migration
(`FilterQuery` -> `QueryFilter`, `new: true` -> `returnDocument: 'after'`) is
done. Phase 2 focuses on the framework and toolchain.

## Prerequisites

- Node.js 26 is already the project runtime (`engines.node`, `.nvmrc` and the
  Dockerfile). NestJS 12 requires Node.js >=26 for its CLI, and Jest needs
  `--experimental-vm-modules` to load the ESM-only NestJS 12 packages.
- Work on a dedicated branch, not directly on `main`:

  ```bash
  git switch -c chore/nest12-modernization
  ```

- Use a staging MongoDB instance and a staging Telegram bot for smoke tests.

## Target versions

| Package | Phase 1 | Phase 2 |
|---|---:|---:|
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/testing` | 11.2.12 | 12.6.3 |
| `@nestjs/config` | 4.0.4 | 12.1.1 |
| `@nestjs/mongoose` | 11.0.4 | 12.0.2 |
| `@nestjs/cli` / `@nestjs/schematics` | 11.0.24 / 11.1.0 | 12.0.15 / 12.0.17 |
| `@nestjs/throttler` | 6.8.0 | 6.8.0 (already compatible with NestJS 12) |
| `mongoose` | 9.13.4 | 9.13.4 |
| `joi` | 17.13.9 | 18.3.2 |
| `class-validator` | 0.14.4 | 0.15.1 |
| `typescript` | 5.9.3 | 6.0.3 |
| `jest` / `@types/jest` / `ts-jest` | 29.7.0 / 29.5.14 / 29.4.15 | 30.5.2 / 30.0.0 / 29.4.15 |
| `eslint` / `@eslint/js` | 9.39.5 | 10.17.0 / 10.0.1 |
| `typescript-eslint` | 8.75.0 | 8.75.0 |
| `globals` | 16.5.0 | 17.15.0 |
| `@types/node` | 26.6.12 | 26.6.12 |
| Node.js | 26 | 26 |

TypeScript 7 is intentionally not part of this plan yet:

- `@nestjs/schematics@12` requires `typescript ^6.0.0`.
- `ts-jest@29` supports TypeScript `<7`.
- `typescript-eslint@8.75` supports TypeScript `<6.1`.

TypeScript 6.0.3 is therefore the highest version currently supported by the
whole toolchain. Revisit TypeScript 7 when NestJS schematics, ts-jest and
typescript-eslint publish compatible releases.

## Step 1 — Upgrade NestJS and the toolchain

Use the official migration command first. It updates every recognized
`@nestjs/*` package, TypeScript, Jest, Joi and the Jest scripts:

```bash
npm exec --yes --package=@nestjs/cli@12.0.15 -- nest upgrade --dry-run
npm exec --yes --package=@nestjs/cli@12.0.15 -- nest upgrade
```

Review the report. The command does not migrate `tsconfig.json` automatically;
the changes below are still required.

If the install fails because the old lockfile conflicts with the new peer
ranges, regenerate it:

```bash
rm -rf node_modules package-lock.json
npm install
```

## Step 2 — TypeScript configuration

TypeScript 6 changes several defaults and NestJS 12 ships ESM-only packages.
The emitted code stays CommonJS because `package.json` does not declare
`"type": "module"`.

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "resolvePackageJsonExports": true,
    "declaration": true,
    "removeComments": true,
    "emitDecoratorMetadata": true,
    "experimentalDecorators": true,
    "allowSyntheticDefaultImports": true,
    "target": "ES2023",
    "sourceMap": true,
    "outDir": "./dist",
    "rootDir": ".",
    "incremental": true,
    "skipLibCheck": true,
    "strict": false,
    "strictNullChecks": true,
    "forceConsistentCasingInFileNames": true,
    "noImplicitAny": false,
    "strictBindCallApply": false,
    "noFallthroughCasesInSwitch": false,
    "esModuleInterop": true,
    "types": ["node", "jest"],
    "paths": {
      "src/*": ["./src/*"]
    }
  }
}
```

`tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "rootDir": "./src"
  },
  "exclude": ["node_modules", "test", "dist", "**/*spec.ts"]
}
```

Notes:

- Remove `baseUrl`; TypeScript 6 rejects it.
- `types` is required because TypeScript 6 defaults it to `[]`.
- `strict: false` preserves the current behavior. Enabling full strict mode is a
  separate task; it currently produces 62 `TS2564` errors for properties
  without initializers.
- `rootDir` is required by TypeScript 6 to keep the `dist` layout stable.

## Step 3 — Jest 30 and ESM-only NestJS packages

Update the test scripts so Node loads Jest with the VM modules flag:

```json
{
  "scripts": {
    "test": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js",
    "test:watch": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js --watch",
    "test:cov": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js --coverage",
    "test:debug": "node --experimental-vm-modules --inspect-brk -r tsconfig-paths/register -r ts-node/register node_modules/.bin/jest --runInBand",
    "test:e2e": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js --config ./test/jest-e2e.json"
  }
}
```

Without the flag, suites fail with:

```text
Must use import to load ES Module
```

This is expected: NestJS 12 packages are ESM-only and Jest must use the VM
modules loader.

## Step 4 — Telegraf public type imports

TypeScript 6 honors the `exports` map of `telegraf` and blocks the internal
path `telegraf/typings/telegram-types` used in 14 files.

Replace imports such as:

```ts
import { ExtraReplyMessage } from 'telegraf/typings/telegram-types';
```

with the public API:

```ts
import type { Types } from 'telegraf';

type ExtraReplyMessage = Types.ExtraReplyMessage;
```

In `settings.command.handler.ts`, do the same for `ExtraEditMessageText`:

```ts
import type { Types } from 'telegraf';

type ExtraEditMessageText = Types.ExtraEditMessageText;
type ExtraReplyMessage = Types.ExtraReplyMessage;
```

Files affected:

- `src/telegram/commands/handlers/gethistory.command.handler.ts`
- `src/telegram/commands/handlers/getkarma.command.handler.ts`
- `src/telegram/commands/handlers/hate.command.handler.ts`
- `src/telegram/commands/handlers/help.command.handler.ts`
- `src/telegram/commands/handlers/history.command.handler.ts`
- `src/telegram/commands/handlers/me.command.handler.ts`
- `src/telegram/commands/handlers/mostgivers.command.handler.ts`
- `src/telegram/commands/handlers/send.command.handler.ts`
- `src/telegram/commands/handlers/settings.command.handler.ts`
- `src/telegram/commands/handlers/start.command.handler.ts`
- `src/telegram/commands/handlers/top-received.command.handler.ts`
- `src/telegram/commands/handlers/top.command.handler.ts`
- `src/telegram/handlers/karma-message.handler.ts`
- `src/telegram/shared/message-queue.service.ts`

## Step 5 — Lifecycle hooks and graceful shutdown

NestJS 12 invokes lifecycle hooks by component hierarchy level. Review the
initialization order in these files:

- `src/telegram/telegram.service.ts` (`onModuleInit` starts the bot)
- `src/telegram/handlers/karma-message.handler.ts` (`onModuleInit` initializes guards)
- `src/telegram/shared/message-queue.service.ts` (`onModuleDestroy` unsubscribes)

`TelegramService.onModuleInit` currently launches the bot before
`KarmaMessageHandler.onModuleInit` is guaranteed to have initialized the
guards. To avoid a race:

- Move `bot.launch()` to `onApplicationBootstrap`, or
- Initialize the guards in the constructor.

Also add graceful shutdown hooks in `src/main.ts`:

```ts
const app = await NestFactory.create(AppModule);
app.enableShutdownHooks();
```

This makes `onApplicationShutdown` run when Docker sends `SIGTERM`.

## Step 6 — Lint cleanup

`typescript-eslint@8.75` introduces stricter rules. After running:

```bash
npm run lint
```

expect roughly 35 auto-fixable issues and a handful of manual fixes in tests:

- Remove unused `ClientSession` imports.
- Type the `expect.any(Types.ObjectId)` assertion.
- Add targeted `// eslint-disable-next-line @typescript-eslint/unbound-method`
  comments, or disable that rule for spec files only.

Do not disable type-aware linting globally.

## Step 7 — Validation

Run the full pipeline:

```bash
npm run build
npm test
npm run lint
npm audit --omit=dev
docker build -t karma-bot:phase2 .
```

Validation results on `chore/nest12-modernization`:

- `npm run build` passes.
- 123 unit tests pass.
- `npm run lint` passes.
- `npm audit --omit=dev` reports **0 vulnerabilities**.
- The full `npm audit` reports 20 moderate development-only findings
  (Jest/@swc/minimatch toolchain); they do not affect the production image.
- The Docker image builds with `node:26-alpine` and reports 0 production
  vulnerabilities.
- A local smoke test against a MongoDB 8 container started the application
  successfully. Telegram polling failed only because the test used a fake bot
  token, and shutdown completed with a warning instead of an error.
- Railway staging deployed Phase 1 and then Phase 2 successfully. The API
  returned HTTP 200 from `/api/karma/total`, Telegram polling started with the
  staging bot, and the deployment logs contained no errors.

Smoke test in staging:

1. Start the bot against a staging MongoDB replica set.
2. Verify Telegram polling starts and commands respond.
3. Exercise one karma transaction and verify the history/karma documents.
4. Verify the REST API endpoints and rate limiting.
5. Send `SIGTERM` and confirm the bot stops cleanly.

## Rollback

- Keep Phase 1 as the known-good production baseline.
- If Phase 2 fails during staging, revert the branch/PR; no database migration
  is required for NestJS 12.
- Do not deploy Phase 2 without a staging smoke test; the main risks are the
  lifecycle-hook ordering and the Jest ESM loader configuration.

## Follow-up after Phase 2

- Add CI with Node.js 26: install, build, test, lint, production audit and
  Docker build.
- Add Dependabot or Renovate for grouped, scheduled dependency updates.
- Remove unused development dependencies (`@swc/cli`, `@swc/core`, `ts-loader`,
  `@eslint/eslintrc`, `source-map-support`) if they remain unused.
- Fix or replace the stale `test/app.e2e-spec.ts` (it expects `Hello World!`
  and does not configure the required environment variables).
- Evaluate enabling full TypeScript `strict` mode.
- Restrict CORS origins and add real `class-validator` decorators if the API
  receives untrusted input.
