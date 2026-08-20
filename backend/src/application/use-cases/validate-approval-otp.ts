import {
  ExpiredOtpError,
  InvalidApprovalTokenError,
  InvalidOtpError,
  InvalidStateTransitionError,
  OtpAttemptLimitExceededError,
} from '../../domain/errors/application-error';
import { CryptoService } from '../ports/crypto-service';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';

export class ValidateApprovalOtp {
  constructor(
    private readonly repository: PurchaseRequestRepository,
    private readonly crypto: CryptoService,
    private readonly maxAttempts: number,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  async execute(token: string, otp: string): Promise<{ verifiedAt: string }> {
    if (!/^\d{6}$/.test(otp)) throw new InvalidOtpError();
    const located = await this.repository.findByTokenHash(this.crypto.hash(token));
    if (!located) throw new InvalidApprovalTokenError();
    const { request, approver } = located;
    if (request.status !== 'PENDING' || approver.status !== 'PENDING') {
      throw new InvalidStateTransitionError('This approval is no longer pending.');
    }
    if (approver.otpValidatedAt) {
      throw new InvalidStateTransitionError('This one-time code has already been used.');
    }
    if (approver.otpAttempts >= this.maxAttempts) throw new OtpAttemptLimitExceededError();
    if (new Date(approver.otpExpiresAt).getTime() <= this.clock().getTime()) throw new ExpiredOtpError();
    if (!this.crypto.matches(otp, approver.otpHash)) {
      await this.repository.updateOtp(request.id, approver.id, {
        otpAttempts: approver.otpAttempts + 1,
        otpValidatedAt: approver.otpValidatedAt,
      });
      if (approver.otpAttempts + 1 >= this.maxAttempts) throw new OtpAttemptLimitExceededError();
      throw new InvalidOtpError();
    }
    const verifiedAt = this.clock().toISOString();
    await this.repository.updateOtp(request.id, approver.id, {
      otpAttempts: approver.otpAttempts,
      otpValidatedAt: verifiedAt,
    });
    return { verifiedAt };
  }
}
