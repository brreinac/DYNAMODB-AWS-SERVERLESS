import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { CryptoService, GeneratedApprovalCredentials } from '../../application/ports/crypto-service';

export class NodeCryptoService implements CryptoService {
  constructor(private readonly hashKey: string) {}

  createApprovalCredentials(): GeneratedApprovalCredentials {
    const token = randomBytes(32).toString('base64url');
    const otp = String(randomInt(100000, 1000000));
    return { token, tokenHash: this.hash(token), otp, otpHash: this.hash(otp) };
  }

  hash(value: string): string {
    return createHmac('sha256', this.hashKey).update(value).digest('hex');
  }

  matches(value: string, hash: string): boolean {
    const actual = Buffer.from(this.hash(value), 'hex');
    const expected = Buffer.from(hash, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
