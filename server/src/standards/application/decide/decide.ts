import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { Clock, HandlerOptions } from '../../../shared/ports.ts';
import {
  approveClearMatches,
  approveStandard,
  classifyTerm,
  setStandardValue,
} from '../../domain/approval.ts';
import type { Classification, Standard } from '../../domain/standard.ts';
import type { StandardRepository } from '../ports.ts';

type Ack = Result<{ standardId: string }>;

/** Load, apply one domain decision, save. Shared by the standard commands below (not a handler). */
async function update(
  repo: StandardRepository,
  standardId: string,
  change: (s: Standard) => Result<Standard>,
  signal?: AbortSignal,
): Promise<Ack> {
  const opts = signal ? { signal } : {};
  const s = await repo.get(standardId, opts);
  if (!s) return err(appError('standards.not_found', 'This standard does not exist.'));
  const next = change(s);
  if (!next.ok) return next;
  await repo.save(next.value, opts);
  return ok({ standardId });
}

export interface ClassifyTermCommand {
  readonly standardId: string;
  readonly termId: string;
  readonly classification: Classification;
  readonly field: string | null;
}
export class ClassifyTermHandler {
  private readonly repo: StandardRepository;
  constructor(repo: StandardRepository) {
    this.repo = repo;
  }
  execute(c: ClassifyTermCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return update(
      this.repo,
      c.standardId,
      (s) => classifyTerm(s, c.termId, c.classification, c.field),
      signal,
    );
  }
}

export interface SetStandardValueCommand {
  readonly standardId: string;
  readonly termId: string;
  readonly value: string;
}
export class SetStandardValueHandler {
  private readonly repo: StandardRepository;
  constructor(repo: StandardRepository) {
    this.repo = repo;
  }
  execute(c: SetStandardValueCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return update(this.repo, c.standardId, (s) => setStandardValue(s, c.termId, c.value), signal);
  }
}

export class ApproveClearMatchesHandler {
  private readonly repo: StandardRepository;
  constructor(repo: StandardRepository) {
    this.repo = repo;
  }
  execute(c: { readonly standardId: string }, { signal }: HandlerOptions = {}): Promise<Ack> {
    return update(this.repo, c.standardId, approveClearMatches, signal);
  }
}

export interface ApproveStandardCommand {
  readonly standardId: string;
  readonly wordingConfirmed: boolean;
}
export class ApproveStandardHandler {
  private readonly repo: StandardRepository;
  private readonly clock: Clock;
  constructor(repo: StandardRepository, clock: Clock) {
    this.repo = repo;
    this.clock = clock;
  }
  execute(c: ApproveStandardCommand, { signal }: HandlerOptions = {}): Promise<Ack> {
    return update(
      this.repo,
      c.standardId,
      (s) => approveStandard(s, { wordingConfirmed: c.wordingConfirmed, at: this.clock.now() }),
      signal,
    );
  }
}
