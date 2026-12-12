# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [3.0.0] - 2026-12-12

### Changed

- **NestJS 12:** Upgraded the framework, platform adapter, testing package, CLI and schematics to NestJS 12.6.x/12.0.x.
- **Configuration and Validation:** Upgraded `@nestjs/config` to 12.x and Joi to 18.x. The existing Joi schema remains compatible.
- **TypeScript 6:** Migrated to TypeScript 6.0.3 with `module`/`moduleResolution: nodenext`, explicit `rootDir`, `types` and `paths` settings.
- **Jest 30 and ESLint 10:** Upgraded the test and lint toolchain. Jest now runs with `--experimental-vm-modules` so it can load the ESM-only NestJS 12 packages.
- **Telegraf type imports:** Replaced internal `telegraf/typings/telegram-types` imports with the public `Types` namespace.
- **Lifecycle hooks:** Telegram polling now starts in `onApplicationBootstrap`, after all `onModuleInit` hooks have completed. Graceful shutdown hooks are enabled and tolerate a bot that never started.
- The production rollout and rollback runbook is documented in [`docs/production-rollout.md`](docs/production-rollout.md).

### Security

- Production dependency audit remains at zero vulnerabilities. The remaining `npm audit` findings are development-only tooling.

## [2.2.0] - 2026-12-12

### Changed

- **Node.js 26:** Raised the runtime requirement to Node.js 26 and updated the Docker images to `node:26-alpine`.
- **Mongoose 9:** Upgraded `mongoose` to 9.x and `@nestjs/mongoose` to 11.0.4. Migrated `FilterQuery` to `QueryFilter` and replaced the deprecated `new: true` option with `returnDocument: 'after'`.
- **Dependency Maintenance:** Updated NestJS 11 packages, `@nestjs/config`, `@nestjs/throttler`, Joi, TypeScript, ESLint, Prettier and the rest of the development toolchain to their latest compatible releases.
- The planned NestJS 12 migration is documented in [`docs/phase-2-nestjs-12.md`](docs/phase-2-nestjs-12.md).

### Security

- Removed all production dependency vulnerabilities, including the critical `mongodb` driver advisory inherited from Mongoose 8.
- Remaining `npm audit` findings are limited to development-only tooling and have no impact on the production image.

## [2.1.0] - 2025-10-08

### Added

- **Localized Telegram Experience:** Introduced language-aware dictionaries for `/settings`, inline keyboards, and contextual messages so every interaction honors the user's preferred language.
- **Mini App Keyboard Translations:** The "Open Mini App" button now adapts to each supported language to provide a consistent Mini App launch experience.

### Changed

- **Settings Command UX:** Reworked the `/settings` command flows to rely on centralized dictionaries, ensuring admins see cooldown and language menus in their own language with localized inline buttons.
- **Shared Services Internationalization:** Updated the shared keyboard and language services to propagate user language across command handlers for a cohesive multi-language bot environment.

## [2.0.0] - 2025-07-24

### Changed

- **Complete Architectural Migration:** The entire application has been rewritten from a classic Node.js/Express stack to a modern, robust, and scalable **NestJS** framework.
- **Switched to TypeScript:** The entire codebase is now strictly typed with TypeScript, improving code quality, maintainability, and developer experience.
- **Upgraded Telegram Library:** Migrated from `node-telegram-bot-api` to the more modern and NestJS-friendly `Telegraf`.

### Added

- **SOLID Principles:** Implemented a clean architecture with decoupled services, repositories, and controllers.
- **Command Handler Pattern:** Introduced a scalable pattern for managing bot commands, making it easy to add new commands without modifying existing code.
- **Full REST API:** Added a complete REST API with endpoints for groups and users, designed to power the companion Telegram Mini App.
- **Type-Safe Configuration:** Implemented `@nestjs/config` with Joi for robust, validated environment variable management.
- **API Security:** Added rate limiting (`@nestjs/throttler`) to all API endpoints to prevent abuse.
- **Professional Dockerfile:** Optimized for multi-stage builds, smaller production images, and enhanced security.

### Removed

- Removed direct dependencies between services and repositories of other domains.
- Removed all legacy code from the `v1.0.0-legacy` version.

---

## [1.0.0-legacy]

- Initial release based on Node.js and `node-telegram-bot-api`.
