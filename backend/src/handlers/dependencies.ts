import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { CreatePurchaseRequest } from '../application/use-cases/create-purchase-request';
import { DecideApproval } from '../application/use-cases/decide-approval';
import { GetApprovalSession } from '../application/use-cases/get-approval-session';
import { GetEvidenceDownload } from '../application/use-cases/get-evidence-download';
import { GetPurchaseRequests } from '../application/use-cases/get-purchase-requests';
import { ValidateApprovalOtp } from '../application/use-cases/validate-approval-otp';
import { NodeCryptoService } from '../infrastructure/crypto/node-crypto-service';
import { DynamoMockMailbox } from '../infrastructure/mail/dynamo-mock-mailbox';
import { InMemoryMockMailbox } from '../infrastructure/mail/in-memory-mock-mailbox';
import { PdfKitEvidenceGenerator } from '../infrastructure/pdf/pdfkit-evidence-generator';
import { DynamoPurchaseRequestRepository } from '../infrastructure/repositories/dynamo-purchase-request-repository';
import { InMemoryPurchaseRequestRepository } from '../infrastructure/repositories/in-memory-purchase-request-repository';
import { InMemoryEvidenceStorage } from '../infrastructure/storage/in-memory-evidence-storage';
import { S3EvidenceStorage } from '../infrastructure/storage/s3-evidence-storage';
import { randomBytes } from 'node:crypto';

export interface Dependencies {
  createRequest: CreatePurchaseRequest;
  getRequests: GetPurchaseRequests;
  getApprovalSession: GetApprovalSession;
  validateOtp: ValidateApprovalOtp;
  decideApproval: DecideApproval;
  getEvidenceDownload: GetEvidenceDownload;
  mailbox: { list(): Promise<unknown[]> };
}

let singleton: Dependencies | undefined;

export function dependencies(): Dependencies {
  if (singleton) return singleton;
  const pdf = new PdfKitEvidenceGenerator();
  const isAws = process.env.STORAGE_MODE === 'aws';
  const crypto = new NodeCryptoService(
    isAws ? required('APPROVAL_CREDENTIAL_HMAC_KEY') : process.env.APPROVAL_CREDENTIAL_HMAC_KEY ?? randomBytes(32).toString('base64url'),
  );
  const otpTtlSeconds = Number(process.env.OTP_TTL_SECONDS ?? 180);
  const maxAttempts = Number(process.env.OTP_MAX_ATTEMPTS ?? 5);
  const approvalBaseUrl = process.env.APPROVAL_BASE_URL ?? 'http://localhost:3000/approval';
  const evidenceUrlTtlSeconds = Number(process.env.EVIDENCE_URL_TTL_SECONDS ?? 300);

  if (isAws) {
    const tableName = required('TABLE_NAME');
    const bucketName = required('EVIDENCE_BUCKET_NAME');
    const documentClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
    const repository = new DynamoPurchaseRequestRepository(documentClient, tableName);
    const mailbox = new DynamoMockMailbox(documentClient, tableName);
    const storage = new S3EvidenceStorage(new S3Client({}), bucketName);
    singleton = wire(repository, mailbox, storage, crypto, pdf, approvalBaseUrl, otpTtlSeconds, maxAttempts, evidenceUrlTtlSeconds);
  } else {
    singleton = wire(
      new InMemoryPurchaseRequestRepository(),
      new InMemoryMockMailbox(),
      new InMemoryEvidenceStorage(),
      crypto,
      pdf,
      approvalBaseUrl,
      otpTtlSeconds,
      maxAttempts,
      evidenceUrlTtlSeconds,
    );
  }
  return singleton;
}

function wire(
  repository: ConstructorParameters<typeof CreatePurchaseRequest>[0],
  mailbox: ConstructorParameters<typeof CreatePurchaseRequest>[2],
  storage: ConstructorParameters<typeof DecideApproval>[3],
  crypto: NodeCryptoService,
  pdf: PdfKitEvidenceGenerator,
  approvalBaseUrl: string,
  otpTtlSeconds: number,
  maxAttempts: number,
  evidenceUrlTtlSeconds: number,
): Dependencies {
  return {
    createRequest: new CreatePurchaseRequest(repository, crypto, mailbox, approvalBaseUrl, otpTtlSeconds),
    getRequests: new GetPurchaseRequests(repository),
    getApprovalSession: new GetApprovalSession(repository, crypto),
    validateOtp: new ValidateApprovalOtp(repository, crypto, maxAttempts),
    decideApproval: new DecideApproval(repository, crypto, pdf, storage),
    getEvidenceDownload: new GetEvidenceDownload(repository, storage, evidenceUrlTtlSeconds),
    mailbox,
  };
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be configured when STORAGE_MODE=aws.`);
  return value;
}

export function resetDependenciesForTest(): void {
  singleton = undefined;
}
