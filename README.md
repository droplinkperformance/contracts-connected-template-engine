# Contracts Connected: first contract in 10 minutes

A working prototype for the take-home brief in [`challenge/BRIEF.md`](challenge/BRIEF.md). It takes Renee from her
past Word subcontracts to an approved standard and a first contract that is Ready, downloadable and (simulated)
sent, with the fixed legal wording verified unchanged.

Why it is built this way, what was left out and what I would measure: [`PRODUCT.md`](PRODUCT.md).

## Prerequisites

- **To run it:** Docker with Compose (checked with Docker 29.10.1). Port 3100 free on `127.0.0.1`.
- **For dev mode and tests:** Node.js 26 or newer (checked with 26.13.0; the server runs TypeScript directly, with
  no build step) and pnpm 12.18.0 (pinned in `package.json`).
- No account, API key, database or mail server. There is no AI in the product.

## Run it (one command)

```bash
docker compose up --build
```

Then open <http://127.0.0.1:3100>. Check it is up with `curl -fsS http://127.0.0.1:3100/api/health`
(answers `{"status":"ok"}`). Stop it with `docker compose down`. Data (uploaded files, the standard, contracts, the
simulated outbox) lives in the named volume `app-data`.

### The journey, in short

1. **Home** → start your standard.
2. **Bring in files**: choose the three samples in `challenge/docs/` and pick one as the baseline.
3. **Review the blanks**: decide the two cards (retainage is a sensitive term, standard value 10%), approve the
   clear matches.
4. **Approve the standard**: confirm the wording statement.
5. **Fill in the deal**: type the values, or paste the deal paragraph from the brief and confirm each proposal.
   Confirm retainage (5% for Bayside).
6. **Review**: the file check, the values placed in the document, the warning to acknowledge. Mark as Ready.
7. **Ready**: download the Word file, or send it (simulated: a fictional recipient, nothing leaves the machine).

## Dev mode

```bash
pnpm install
pnpm dev
```

The server listens on <http://127.0.0.1:3100>; the web app (Vite, proxying `/api`) on <http://127.0.0.1:5173>.
Use `127.0.0.1`, not `localhost`: on my machine another local service holds `[::1]:5173`. Vite prints the URL it
really uses; if it finds 5173 taken it moves to the next port (in my last check it printed
`http://127.0.0.1:5174/`, and the page and `/api/health` answered there).

## Tests and checks

```bash
pnpm test                 # server (Vitest) and web (Vitest + happy-dom)
pnpm --filter @cc/server test
pnpm --filter @cc/web test
pnpm --filter @cc/server exec vitest run test/health.test.ts   # one file
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build                # web bundle; for the server, build = typecheck
```

The server tests use the real sample files in `challenge/docs/`, including one that reopens the generated
Bayside contract with the SuperDoc SDK.

## Sample files

`challenge/` is the brief's material, unchanged: `BRIEF.md`, `catalog.json` (the merge fields the platform
already knows) and `docs/` with the three Northgate subcontracts (Gulfstream Mechanical, Palmetto Drywall,
Summit Ridge Electric).

## Repository map

| Path                                                              | What it holds                                                                       |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `server/src/standards`                                            | Import files, detect blanks by comparing them, classify, approve the standard       |
| `server/src/contracts`                                            | Deal values, ordered checks, proposals from pasted notes, generate, Ready, download |
| `server/src/documents`                                            | Safe Word reader, the writer (edits only blank text and the title) and the verifier |
| `server/src/delivery`                                             | Simulated send to a local outbox, and the lock                                      |
| `server/src/shared`, `composition-root.ts`, `app.ts`, `config.ts` | Result and Problem Details, wiring, Fastify, validated environment                  |
| `server/test`                                                     | Tests, mirroring `src/`                                                             |
| `web/src`, `web/test`                                             | Vue 3 screens (SuperDoc as the document viewer) and their tests                     |
| `spikes/`                                                         | Throwaway phase 2 experiments on the Word files; never imported                     |
| `Dockerfile`, `compose.yaml`                                      | The delivered run                                                                   |

Each context is split into `domain`, `application/<use case>`, `infrastructure` and `http`.

## Where to find the rest

| What                                              | Where                                                                                                    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Product write-up (problem, flow, cuts, AI, risks) | [`PRODUCT.md`](PRODUCT.md)                                                                               |
| The contract produced for Bayside Concrete        | [`deliverables/`](deliverables)                                                                          |
| Decisions                                         | [`docs/adr/`](docs/adr) (0001 to 0005), [`docs/architecture/overview.md`](docs/architecture/overview.md) |
| Flow, business rules, acceptance criteria         | [`docs/product/discovery.md`](docs/product/discovery.md)                                                 |
| Screens                                           | [`docs/design/screens.md`](docs/design/screens.md)                                                       |
| Plans, one per phase                              | [`docs/plans/`](docs/plans)                                                                              |
| Review report and QA evidence                     | [`docs/reviews/`](docs/reviews), [`docs/qa/`](docs/qa)                                                   |
| AI session history                                | `ai-history/` (exported and added after the last session)                                                |
