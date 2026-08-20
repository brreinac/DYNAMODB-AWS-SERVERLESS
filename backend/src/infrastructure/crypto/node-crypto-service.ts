import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CryptoService, GeneratedApprovalCredentials } from '../../application/ports/crypto-service';

export class NodeCryptoService implements CryptoService {
  createApprovalCredentials(): GeneratedApprovalCredentials {
    const token = randomBytes(32).toString('base64url');
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    return { token, tokenHash: this.hash(token), otp, otpHash: this.hash(otp) };
  }

  hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  matches(value: string, hash: string): boolean {
    const actual = Buffer.from(this.hash(value), 'hex');
    const expected = Buffer.from(hash, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }
}
