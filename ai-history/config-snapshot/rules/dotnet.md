---
paths:
  - "**/*.cs"
  - "**/*.csproj"
  - "**/*.sln"
  - "**/*.slnx"
  - "**/Directory.Build.props"
---

# .NET rules

- Target the current LTS unless the project says otherwise. `Nullable` enabled and `TreatWarningsAsErrors` on; do not suppress nullability or async warnings (CS86xx, CS4014, CS1998) to get a green build.
- Centralise settings in `Directory.Build.props`/`Directory.Packages.props`. No unused package references.
- Handlers: `public sealed class <Operation>Handler : ICommandHandler<<Operation>Command, Result<T>>` with `Task<Result<T>> HandleAsync(<Operation>Command command, CancellationToken ct)`. Requests and DTOs are `sealed record`s.
- Pass `CancellationToken` through every async call. Never `.Result`/`.Wait()`, never `async void`, never unawaited `Task.Run` with scoped services.
- Register services explicitly by lifetime; stateful builders are never shared (transient or created per call). Do not call `BuildServiceProvider()` during startup.
- Validation: FluentValidation (or the project's choice) per request, executed once at the boundary.
- API: minimal APIs or single-action controllers, one endpoint per use case; `Results.Problem`/`ProblemDetails` for errors; OpenAPI annotations on every endpoint.
- Resilience: `Microsoft.Extensions.Http.Resilience` handlers on typed `HttpClient`s. Options via `IOptions<T>` with validation on start.
- Tests: xUnit, FluentAssertions or Shouldly (whatever the project uses), Testcontainers for integration, NetArchTest or ArchUnitNET for layer rules.
- Before calling work done: `dotnet build -warnaserror`, `dotnet test`, `dotnet format --verify-no-changes`.
