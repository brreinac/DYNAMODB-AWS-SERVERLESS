import { randomUUID } from 'node:crypto';
import {
  CreatePurchaseRequestInput,
  PurchaseRequest,
  PublicPurchaseRequest,
  toPublicPurchaseRequest,
} from '../../domain/entities/purchase-request';
import { CryptoService } from '../ports/crypto-service';
import { MockMailbox } from '../ports/mock-mailbox';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';
import { validateCreateRequest } from '../validation';

export class CreatePurchaseRequest {
  constructor(
    private readonly repository: PurchaseRequestRepository,
    private readonly crypto: CryptoService,
    private readonly mailbox: MockMailbox,
    private readonly approvalBaseUrl: string,
    private readonly otpTtlSeconds: number,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(input: CreatePurchaseRequestInput): Promise<PublicPurchaseRequest> {
    validateCreateRequest(input);
    const now = this.clock();
    const requestId = randomUUID();
    const expiry = new Date(now.getTime() + this.otpTtlSeconds * 1000).toISOString();
    const deliveries: Array<{ email: string; name: string; token: string; otp: string }> = [];
    const request: PurchaseRequest = {
      id: requestId,
      requester: { name: input.requester.name.trim(), email: input.requester.email.trim().toLowerCase() },
      title: input.title.trim(),
      description: input.description.trim(),
      amount: input.amount,
      currency: input.currency?.trim().toUpperCase() || 'USD',
      status: 'PENDING',
      approvers: input.approvers.map((approver) => {
        const credentials = this.crypto.createApprovalCredentials();
        deliveries.push({
          email: approver.email.trim().toLowerCase(),
          name: approver.name.trim(),
          token: credentials.token,
          otp: credentials.otp,
        });
        return {
          id: randomUUID(),
          name: approver.name.trim(),
          email: approver.email.trim().toLowerCase(),
          status: 'PENDING' as const,
          tokenHash: credentials.tokenHash,
          otpHash: credentials.otpHash,
          otpExpiresAt: expiry,
          otpAttempts: 0,
        };
      }),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      version: 1,
    };

    await this.repository.create(request);
    await Promise.all(
      deliveries.map((delivery) =>
        this.mailbox.send({
          to: delivery.email,
          subject: `Approval requested: ${request.title}`,
          // The mailbox is a controlled assessment simulator. Credentials are never written to logs.
          body: `Hello ${delivery.name},

          Review request ${request.id}: ${this.approvalBaseUrl}/#/approval/${delivery.token}
          Your one-time code is ${delivery.otp}. It expires in 3 minutes.`,
        }),
      ),
    );
    return toPublicPurchaseRequest(request);
  }
}
