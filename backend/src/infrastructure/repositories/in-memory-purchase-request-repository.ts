import { PurchaseRequest } from '../../domain/entities/purchase-request';
import { PurchaseRequestRepository } from '../../application/ports/purchase-request-repository';

const clone = <T>(value: T): T => structuredClone(value);

export class InMemoryPurchaseRequestRepository implements PurchaseRequestRepository {
  private readonly requests = new Map<string, PurchaseRequest>();

  async create(request: PurchaseRequest): Promise<void> {
    this.requests.set(request.id, clone(request));
  }

  async list(): Promise<PurchaseRequest[]> {
    return [...this.requests.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(clone);
  }

  async getById(requestId: string): Promise<PurchaseRequest | undefined> {
    const request = this.requests.get(requestId);
    return request ? clone(request) : undefined;
  }

  async findByTokenHash(tokenHash: string) {
    for (const request of this.requests.values()) {
      const approver = request.approvers.find((item) => item.tokenHash === tokenHash);
      if (approver) return { request: clone(request), approver: clone(approver) };
    }
    return undefined;
  }

  async updateOtp(requestId: string, approverId: string, patch: { otpAttempts: number; otpValidatedAt?: string }): Promise<void> {
    const request = this.requests.get(requestId);
    const approver = request?.approvers.find((item) => item.id === approverId);
    if (!request || !approver) return;
    approver.otpAttempts = patch.otpAttempts;
    approver.otpValidatedAt = patch.otpValidatedAt;
    request.updatedAt = new Date().toISOString();
  }

  async recordDecision(input: {
    requestId: string;
    approverId: string;
    approvalStatus: 'SIGNED' | 'REJECTED';
    signedAt: string;
    requestStatus: 'PENDING' | 'COMPLETED' | 'REJECTED';
    completedAt?: string;
    expectedVersion: number;
  }): Promise<PurchaseRequest> {
    const request = this.requests.get(input.requestId);
    if (!request) throw new Error('Request missing while recording a decision');
    const approver = request.approvers.find((item) => item.id === input.approverId);
    if (!approver) throw new Error('Approver missing while recording a decision');
    approver.status = input.approvalStatus;
    approver.signedAt = input.signedAt;
    request.status = input.requestStatus;
    request.updatedAt = input.signedAt;
    request.completedAt = input.completedAt;
    request.version += 1;
    return clone(request);
  }

  async attachEvidence(requestId: string, evidenceKey: string): Promise<void> {
    const request = this.requests.get(requestId);
    if (!request || request.evidenceKey) return;
    request.evidenceKey = evidenceKey;
    request.updatedAt = new Date().toISOString();
    request.version += 1;
  }
}
