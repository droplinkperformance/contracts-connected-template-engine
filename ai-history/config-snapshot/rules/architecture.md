# Architecture defaults: use cases with explicit CQRS

Default for backend services unless the project's own CLAUDE.md or the challenge says otherwise.
Scale it to the problem: a small service gets the same boundaries in fewer projects/folders, not fewer boundaries.

## Layers and the dependency rule

- **Domain**: entities with behaviour, value objects, domain errors, domain services. Depends on nothing.
- **Application**: one folder per use case, plus the ports (interfaces) it needs. Depends only on Domain.
- **Infrastructure**: adapters for ports (persistence, external providers, messaging, clock, ids). Depends on Application/Domain.
- **API/Host**: endpoints, composition root (DI), mapping of results to HTTP. Depends on Application; references Infrastructure only to wire DI.
- Dependencies point inward only. Enforce it with architecture tests, not with conventions alone.

## Use cases

- Each use case is either a **Command** (changes state, returns at most an id/ack) or a **Query** (no side effects, returns a read model/DTO). Never both.
- Layout: `Features/<Area>/<Operation>/` holding the request (`<Operation>Command` or `<Operation>Query`), its handler (`<Operation>Handler`), the response type, the input validator and its tests next to it or mirrored under `tests/`.
- One public entry point per handler, always the same name and signature: `HandleAsync(request, cancellationToken)` (.NET) / `execute(request, { signal })` (TS).
- Handlers depend on ports, never on concrete adapters or on other handlers. Shared read logic goes into a query service/read port; shared rules go into the domain. Cross-use-case workflows are explicit (an application service, domain events or an outbox), not handler-calls-handler.
- No hidden flags outside the request (`noCache`, `ignoreException`, ...). If behaviour varies, model it in the request type or split the use case.
- No mediator library by default (YAGNI). Use plain interfaces (`ICommandHandler<TCommand, TResult>`, `IQueryHandler<TQuery, TResult>`) and add decorators for cross-cutting concerns only when two or more handlers need them.
- Reads may use a separate read model or projection only when there is a measured need; otherwise queries read the same store through read-only ports, without loading aggregates.

## Domain

- Invariants live in the domain: factory methods and behaviour on entities, immutable value objects, no public setters for state that has rules.
- Keep persistence concerns (ORM attributes, document ids) out of domain types when practical; map in Infrastructure.
- Replace repeated `switch` on a type/provider with a strategy or a keyed registry resolved through DI.

## Errors

- Expected business failures are values: `Result<T>` / `Result<T, Error>` with stable, documented error codes.
- Exceptions are for unexpected failures only. Never swallow them; never use them for control flow.
- Map errors to RFC 9457 Problem Details at the API edge, in one place, with a correlation id.

## Boundaries and cross-cutting

- Validate request shape once at the boundary (validator per request). Business rules stay in domain/handlers. Do not validate the same thing twice.
- Commands define the transaction boundary (one unit of work per command). Commands that can be retried (HTTP retries, queue redelivery) are idempotent.
- No fire-and-forget work (`Task.Run`, unawaited promises). Background work goes through a queue/outbox or a hosted worker with its own scope.
- Propagate cancellation end to end.
- Configuration is typed and injected (options objects), never read from global env inside domain/application code.
- Resilience on every outbound call: timeouts first, then retries with backoff and jitter for idempotent operations, circuit breaker when the dependency is critical.
- Observability proportional to criticality: structured logs with correlation id, plus OpenTelemetry traces/metrics for services.
