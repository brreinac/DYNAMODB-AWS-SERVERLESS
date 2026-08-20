export interface GeneratedApprovalCredentials {
  token: string;
  tokenHash: string;
  otp: string;
  otpHash: string;
}

export interface CryptoService {
  createApprovalCredentials(): GeneratedApprovalCredentials;
  hash(value: string): string;
  matches(value: string, hash: string): boolean;
}
