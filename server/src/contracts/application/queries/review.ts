import { appError, err, ok, type Result } from '../../../shared/result.ts';
import type { FileStore, HandlerOptions, StoredFile } from '../../../shared/ports.ts';
import { fieldByCode } from '../../../standards/index.ts';
import type { Finding } from '../../domain/checks.ts';
import type { Contract } from '../../domain/contract.ts';
import { planDraftPreview, planGeneration, type Placement } from '../../domain/generation.ts';
import { readiness } from '../../domain/readiness.ts';
import { runValueChecks } from '../../domain/checks.ts';
import { sensitiveDecisions } from '../../domain/values.ts';
import { readPackage } from '../../../documents/index.ts';
import type { ApprovedStandards, ContractRepository, DocumentWriter } from '../ports.ts';

export interface ReviewView {
  readonly id: string;
  readonly state: Contract['state'];
  readonly findings: readonly Finding[];
  readonly mustFix: number;
  readonly toAcknowledge: number;
  readonly canMarkReady: boolean;
  /** BR-25: two separate statements. */
  readonly fileCheck: {
    readonly ran: boolean;
    readonly passed: boolean;
    readonly levels: Record<string, boolean> | null;
    readonly leftovers: ReadonlyArray<{ value: string; where: string }>;
    readonly problems: readonly string[];
  };
  readonly legalWording: {
    readonly statement: string;
    readonly by: string;
    readonly at: string;
    readonly baselineFileName: string;
  };
  /** BR-41: every value placed, where, and its origin. */
  readonly placements: ReadonlyArray<Placement & { origin: string; sourceFile: string | null }>;
  readonly sensitiveTerms: ReadonlyArray<{
    field: string;
    label: string;
    standardValue: string | null;
    contractValue: string | null;
    deviates: boolean;
    acknowledged: boolean;
  }>;
  readonly acknowledgedWarnings: readonly Finding[];
  readonly fileName: string | null;
  readonly documentTitle: string | null;
  readonly previewAvailable: boolean;
  readonly aiProposed: false;
  readonly generatedAt: string | null;
  readonly readyAt: string | null;
  readonly signatureDates: 'left empty for signing';
}

/** Query: the merged Review screen (checks + summary of changes). No side effects. */
export class GetReviewHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  constructor(contracts: ContractRepository, standards: ApprovedStandards) {
    this.contracts = contracts;
    this.standards = standards;
  }
  async execute(
    q: { readonly contractId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<ReviewView>> {
    const opts = signal ? { signal } : {};
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    const s = await this.standards.get(c.standardId, opts);
    if (!s?.approval)
      return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));
    const r = readiness(s, c);
    const g = r.current ? c.generation : null;
    const valueFindings = runValueChecks(s, c);
    const valuesOk = !valueFindings.some((f) => f.severity === 'error');
    const placements = valuesOk ? planGeneration(s, c).placements : [];
    return ok({
      id: c.id,
      state: c.state,
      findings: r.findings,
      mustFix: r.mustFix,
      toAcknowledge: r.toAcknowledge,
      canMarkReady: c.state === 'draft' && r.canMarkReady,
      fileCheck: {
        ran: !!g?.report,
        passed: !!g?.report?.passed,
        levels: g?.report ? { ...g.report.levels, readBack: g.report.readBack } : null,
        leftovers: g?.report?.leftovers ?? [],
        problems: g?.report?.problems ?? [],
      },
      legalWording: {
        statement: s.approval.wordingStatement,
        by: s.approval.approvedBy,
        at: s.approval.approvedAt,
        baselineFileName: s.approval.baselineFileName,
      },
      placements: placements.map((p) => ({
        ...p,
        origin: c.values[p.field]?.origin ?? (c.sensitive[p.field] ? 'confirmed' : 'computed'),
        sourceFile: c.values[p.field]?.sourceFile ?? null,
      })),
      sensitiveTerms: sensitiveDecisions(s).map((d) => {
        const v = c.sensitive[d.field!]?.value ?? null;
        const finding = r.findings.find((f) => f.check === 'sensitive_deviation' && f.field === d.field);
        return {
          field: d.field!,
          label: fieldByCode(d.field!)?.label ?? d.field!,
          standardValue: d.standardValue,
          contractValue: v,
          deviates: v !== null && v !== d.standardValue,
          acknowledged: !!finding?.acknowledged,
        };
      }),
      acknowledgedWarnings: r.findings.filter((f) => f.severity === 'warning' && f.acknowledged),
      fileName: g?.fileName || null,
      documentTitle: g?.title ?? null,
      previewAvailable: !!g?.fileId,
      aiProposed: false,
      generatedAt: g?.generatedAt ?? null,
      readyAt: c.state !== 'draft' ? (c.snapshots.at(-1)?.at ?? null) : null,
      signatureDates: 'left empty for signing',
    });
  }
}

/** Query: a contract file. `current` = the Ready snapshot's file (BR-44, AC-M9); `preview` = the file under review. */
export class GetContractFileHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly files: FileStore;
  constructor(contracts: ContractRepository, standards: ApprovedStandards, files: FileStore) {
    this.contracts = contracts;
    this.standards = standards;
    this.files = files;
  }
  async execute(
    q: { readonly contractId: string; readonly which: 'current' | 'preview' },
    { signal }: HandlerOptions = {},
  ): Promise<Result<StoredFile>> {
    const opts = signal ? { signal } : {};
    const none = err(
      appError('contracts.file_not_found', 'There is no current Word file for this contract.'),
    );
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    let fileId: string | null = null;
    // BR-44: the Ready file stays downloadable after the simulated send.
    if (q.which === 'current') fileId = c.state !== 'draft' ? (c.snapshots.at(-1)?.fileId ?? null) : null;
    else {
      const s = await this.standards.get(c.standardId, opts);
      fileId = s && readiness(s, c).current ? (c.generation?.fileId ?? null) : null;
    }
    if (!fileId) return none;
    const file = await this.files.get(fileId, opts);
    return file ? ok(file) : none;
  }
}

/**
 * The Deal step's document: the baseline with this contract's values, and the label of each blank still empty.
 * Built on request and never stored; the baseline's own values never reach the page.
 */
export class GetDraftPreviewHandler {
  private readonly contracts: ContractRepository;
  private readonly standards: ApprovedStandards;
  private readonly files: FileStore;
  private readonly writer: DocumentWriter;
  constructor(
    contracts: ContractRepository,
    standards: ApprovedStandards,
    files: FileStore,
    writer: DocumentWriter,
  ) {
    this.contracts = contracts;
    this.standards = standards;
    this.files = files;
    this.writer = writer;
  }
  async execute(
    q: { readonly contractId: string },
    { signal }: HandlerOptions = {},
  ): Promise<Result<Pick<StoredFile, 'fileName' | 'bytes'>>> {
    const opts = signal ? { signal } : {};
    const c = await this.contracts.get(q.contractId, opts);
    if (!c) return err(appError('contracts.not_found', 'This contract does not exist.'));
    const s = await this.standards.get(c.standardId, opts);
    if (!s) return err(appError('contracts.standard_not_found', 'The standard of this contract is missing.'));
    const plan = planDraftPreview(s, c);
    const stored = await this.files.get(s.baselineFileId, opts);
    const pkg = stored ? readPackage(stored.bytes) : null;
    const written = pkg?.ok ? this.writer.write(pkg.value, plan.edits, plan.title) : null;
    if (!written?.ok)
      return err(appError('contracts.preview_failed', 'The preview of this contract could not be built.'));
    return ok({ fileName: plan.fileName, bytes: written.value });
  }
}
