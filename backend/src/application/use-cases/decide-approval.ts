import {
  ExpiredOtpError,
  InvalidApprovalTokenError,
  InvalidStateTransitionError,
} from '../../domain/errors/application-error';
import { CryptoService } from '../ports/crypto-service';
import { EvidenceGenerator } from '../ports/evidence-generator';
import { EvidenceStorage } from '../ports/evidence-storage';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';

export class DecideApproval {
  constructor(
    private readonly repository: PurchaseRequestRepository,
    private readonly crypto: CryptoService,
    private readonly evidenceGenerator: EvidenceGenerator,
    private readonly evidenceStorage: EvidenceStorage,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(
    token: string,
    decision: 'approve' | 'reject',
  ): Promise<{ status: string; evidenceAvailable: boolean }> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const located = await this.repository.findByTokenHash(
        this.crypto.hash(token),
      );

      if (!located) {
        throw new InvalidApprovalTokenError();
      }

      const { request, approver } = located;
      const now = this.clock();

      if (
        request.status !== 'PENDING' ||
        approver.status !== 'PENDING'
      ) {
        throw new InvalidStateTransitionError();
      }

      if (
        !approver.otpValidatedAt ||
        new Date(approver.otpExpiresAt).getTime() <= now.getTime()
      ) {
        throw new ExpiredOtpError();
      }

      const approvalStatus =
        decision === 'approve' ? 'SIGNED' : 'REJECTED';

      const pendingAfterDecision = request.approvers.filter(
        (item) =>
          item.id !== approver.id &&
          item.status === 'PENDING',
      );

      const requestStatus =
        approvalStatus === 'REJECTED'
          ? 'REJECTED'
          : pendingAfterDecision.length === 0
            ? 'COMPLETED'
            : 'PENDING';

      try {
        const updated = await this.repository.recordDecision({
          requestId: request.id,
          approverId: approver.id,
          approvalStatus,
          signedAt: now.toISOString(),
          requestStatus,
          ...(requestStatus === 'COMPLETED'
            ? { completedAt: now.toISOString() }
            : {}),
          expectedVersion: request.version,
        });

        if (updated.status !== 'COMPLETED' || updated.evidenceKey) {
          return {
            status: updated.status,
            evidenceAvailable: Boolean(updated.evidenceKey),
          };
        }

        const evidenceKey = `evidence/${updated.id}.pdf`;

        await this.evidenceStorage.put(
          evidenceKey,
          await this.evidenceGenerator.generate(updated),
        );

        await this.repository.attachEvidence(
          updated.id,
          evidenceKey,
        );

        return {
          status: 'COMPLETED',
          evidenceAvailable: true,
        };
      } catch (error) {
        if (
          error instanceof Error &&
          /Conditional|TransactionCanceled/.test(error.name) &&
          attempt < 2
        ) {
          continue;
        }

        if (
          error instanceof Error &&
          /Conditional|TransactionCanceled/.test(error.name)
        ) {
          throw new InvalidStateTransitionError();
        }

        throw error;
      }
    }

    throw new InvalidStateTransitionError();
  }
}