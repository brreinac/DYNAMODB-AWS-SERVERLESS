import { ApprovalStatus, Approver, PurchaseRequest, RequestStatus } from '../../domain/entities/purchase-request';

export interface LocatedApprover {
  request: PurchaseRequest;
  approver: Approver;
}

export interface PurchaseRequestRepository {
  create(request: PurchaseRequest): Promise<void>;
  list(): Promise<PurchaseRequest[]>;
  getById(requestId: string): Promise<PurchaseRequest | undefined>;
  findByTokenHash(tokenHash: string): Promise<LocatedApprover | undefined>;
  updateOtp(
    requestId: string,
    approverId: string,
    patch: Pick<Approver, 'otpAttempts' | 'otpValidatedAt'>,
  ): Promise<void>;
  recordDecision(input: {
    requestId: string;
    approverId: string;
    approvalStatus: Exclude<ApprovalStatus, 'PENDING'>;
    signedAt: string;
    requestStatus: RequestStatus;
    completedAt?: string;
    expectedVersion: number;
  }): Promise<PurchaseRequest>;
  attachEvidence(requestId: string, evidenceKey: string): Promise<void>;
}
