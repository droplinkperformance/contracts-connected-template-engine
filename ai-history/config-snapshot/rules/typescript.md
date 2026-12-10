---
paths:
  - "**/*.ts"
  - "**/*.tsx"
  - "**/tsconfig*.json"
  - "**/package.json"
---

# TypeScript rules

- `strict: true` with `noImplicitAny`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` where the codebase allows. No `any` without a comment explaining why.
- ESLint (typescript-eslint, including `no-floating-promises` and `no-misused-promises`) and Prettier must really run in CI; a lint script that exits 0 without checking is a defect.
- Handlers: an injectable class per use case with one method, `execute(request: <Operation>Command | <Operation>Query, options?: { signal?: AbortSignal }): Promise<Result<T>>`.
- Ports are abstract classes or interfaces plus DI tokens in the application layer; adapters live in infrastructure. Enforce layer boundaries with dependency-cruiser or eslint-plugin-boundaries.
- No circular dependencies between modules (`forwardRef` is a smell to fix, not a tool to reach for).
- Validate request DTOs once at the boundary (class-validator/zod, whatever the project uses).
- Config is a typed, validated object injected where needed; never import `process.env` inside domain/application code.
- Consistent naming: camelCase for variables/fields, PascalCase for types, kebab-case for files. Every promise is awaited or explicitly handled.
- Before calling work done: typecheck (`tsc --noEmit`), lint, tests with coverage, build.
