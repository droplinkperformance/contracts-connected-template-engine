# 0001 Stack and run command

**Status**: Accepted (2026-12-10, decided by the user in the phase 2 review)

## Context

- The brief asks for one documented command to run locally, allows any stack, and says the reviewers use
  TypeScript, Vue and Node (`challenge/BRIEF.md:61`, `:64`). The call includes a live change with the same tools.
- No login, database or real email is needed (`BRIEF.md:63`).
- Phase 4 has 90 minutes for the Must scope (`docs/product/discovery.md`, time budget).
- Verified with `npm view` and `nodejs.org/dist/index.json` on 2026-12-10: Node 26 is LTS ("Lithium");
  latest fastify 5.12.8, zod 4.6.7, vue 3.5.47, vite 8.4.2, tailwindcss 4.3.5, vitest 5.1.2,
  @playwright/test 1.65.2, eslint 10.16.0, prettier 3.10.2, pino 10.4.0, typescript 7.0.2.
- `typescript-eslint` 8.75.0 accepts TypeScript `>=4.8.4 <6.1.0`; `vue-tsc` 3.4.1 accepts `>=5.0.0`.

## Options considered

1. **TypeScript everywhere: Node API plus Vue single-page app.** Pros: the reviewers' stack; one language
   for the live change; shared types. Cons: two build targets to wire.
2. **Nuxt full stack.** Pros: one framework. Cons: server use cases live inside framework conventions, which
   works against thin routes and an explicit composition root (ADR 0002).
3. **.NET API plus Vue.** Pros: strong typing and tooling on the server. Cons: two languages for a six-hour
   prototype and for the live change; not the reviewers' stack.

For the run command: `docker compose up --build` against a bare `pnpm` command. Compose gives the reviewer one
command with no local Node setup; it costs container setup time inside phase 4.

## Decision

Option 1.

- TypeScript strict, pinned to **6.0.3**: the newest major supported by both `typescript-eslint` and `vue-tsc`.
- Node 26 LTS, pnpm, Fastify, Zod, Vue 3 (Composition API) with Vite, Tailwind (shadcn-vue only if it saves
  time), Vitest, one Playwright happy path, ESLint, Prettier, Pino.
- OpenAPI generated from the Zod schemas only if it is nearly free.
- `docker compose up --build` is the one documented command: health check, named volume for data, environment
  validation at start, ports bound to 127.0.0.1. `pnpm dev` is the development loop.
- Redis is not in P0 and has no port (technical backlog T4 in `docs/architecture/overview.md`).

## Consequences

- Exact versions are fixed by the lockfile when phase 4 scaffolds; the majors above are the ones verified.
- Risk: tooling breadth against the clock. Container setup, Tailwind, ESLint, Prettier, Pino, environment
  validation and Playwright are estimated at 25 to 35 of the 90 Must minutes (inferred, not measured).
  Order of sacrifice if Must is at risk: OpenAPI and shadcn-vue are not started; the Playwright path gives
  way to the HTTP-level happy path of the test strategy; ESLint keeps the recommended preset plus the
  import-boundary rule. The compose command stays.
- Applied in phase 3 (2026-12-10, user decision): the first steps of the sacrifice list are taken now, not
  under pressure, to fund the phase 3 screens: no OpenAPI, no shadcn-vue, and the HTTP-level happy path
  replaces the Playwright path. About 12 setup minutes (inferred) move from phase 4 to phase 3; no Must rule or
  feature is cut. The end-to-end check in phase 5 QA is the HTTP-level path plus the timed manual run.
  See the time budget in `docs/product/discovery.md`.
- The container carries neither LibreOffice nor the SuperDoc SDK's native binary (ADR 0003).
- TypeScript 7 is not used until `typescript-eslint` supports it.
