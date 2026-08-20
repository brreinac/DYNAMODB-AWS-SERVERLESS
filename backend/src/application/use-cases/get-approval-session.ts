import { InvalidApprovalTokenError } from '../../domain/errors/application-error';
import { CryptoService } from '../ports/crypto-service';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';

export interface ApprovalSession {
  request: {
    id: string;
    title: string;
    description: string;
    amount: number;
    currency: string;
    status: string;
  };
  approver: { id: string; name: string; status: string; signedAt?: string };
  otpExpiresAt: string;
  otpValidated: boolean;
}

export class GetApprovalSession {
  constructor(
    private readonly repository: PurchaseRequestRepository,
    private readonly crypto: CryptoService,
  ) {}

  async execute(token: string): Promise<ApprovalSession> {
    const located = await this.repository.findByTokenHash(this.crypto.hash(token));
    if (!located) throw new InvalidApprovalTokenError();
    const { request, approver } = located;
    return {
      request: {
        id: request.id,
        title: request.title,
        description: request.description,
        amount: request.amount,
        currency: request.currency,
        status: request.status,
      },
      approver: {
        id: approver.id,
        name: approver.name,
        status: approver.status,
        ...(approver.signedAt ? { signedAt: approver.signedAt } : {}),
      },
      otpExpiresAt: approver.otpExpiresAt,
      otpValidated: Boolean(approver.otpValidatedAt),
    };
  }
}
