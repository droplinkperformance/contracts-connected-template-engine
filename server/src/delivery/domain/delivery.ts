/**
 * N2 simulated send (D20, ADR 0005). A delivery is recorded per contract; every attempt and its outcome is kept
 * (BR-48a). The recipient is always fictional (BR-46): its address uses the reserved `.example` domain (RFC 2606),
 * so no message can reach a real mailbox even if an adapter were wired to a real server.
 */

export interface Recipient {
  readonly name: string;
  readonly email: string;
  readonly fictional: true;
}

export interface DeliveryMessage {
  readonly to: Recipient;
  readonly subject: string;
  readonly body: string;
  readonly attachment: { readonly fileId: string; readonly fileName: string };
}

export interface Attempt {
  readonly at: string;
  readonly outcome: 'delivered' | 'failed';
  readonly detail: string;
}

export interface Delivery {
  readonly id: string;
  readonly contractId: string;
  readonly message: DeliveryMessage;
  readonly attempts: readonly Attempt[];
}

/** The facts of a Ready contract that a send needs, read through the contracts context. */
export interface SendableContract {
  readonly id: string;
  readonly state: 'draft' | 'ready' | 'simulated_sent';
  readonly fileId: string | null;
  readonly fileName: string;
  readonly subcontractorName: string;
  readonly signerName: string;
  readonly contractNumber: string;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'recipient';

export function fictionalRecipient(c: SendableContract): Recipient {
  const local = slug(c.signerName).replace(/-/g, '.');
  return {
    name: c.signerName || c.subcontractorName,
    email: `${local}@${slug(c.subcontractorName)}.example`,
    fictional: true,
  };
}

export function draftMessage(c: SendableContract, fileId: string): DeliveryMessage {
  const to = fictionalRecipient(c);
  return {
    to,
    subject: `Subcontract ${c.contractNumber} for signature`,
    body: `Hello ${to.name},\n\nPlease find attached subcontract ${c.contractNumber} for ${c.subcontractorName}, ready for your review and signature.\n\nThank you.`,
    attachment: { fileId, fileName: c.fileName },
  };
}

export const delivered = (d: Delivery | null): boolean =>
  !!d && d.attempts.some((a) => a.outcome === 'delivered');
