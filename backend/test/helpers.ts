import { CreatePurchaseRequest } from '../src/application/use-cases/create-purchase-request';
import { DecideApproval } from '../src/application/use-cases/decide-approval';
import { GetApprovalSession } from '../src/application/use-cases/get-approval-session';
import { GetEvidenceDownload } from '../src/application/use-cases/get-evidence-download';
import { GetPurchaseRequests } from '../src/application/use-cases/get-purchase-requests';
import { ValidateApprovalOtp } from '../src/application/use-cases/validate-approval-otp';
import { NodeCryptoService } from '../src/infrastructure/crypto/node-crypto-service';
import { InMemoryMockMailbox } from '../src/infrastructure/mail/in-memory-mock-mailbox';
import { PdfKitEvidenceGenerator } from '../src/infrastructure/pdf/pdfkit-evidence-generator';
import { InMemoryPurchaseRequestRepository } from '../src/infrastructure/repositories/in-memory-purchase-request-repository';
import { InMemoryEvidenceStorage } from '../src/infrastructure/storage/in-memory-evidence-storage';

export const validInput = () => ({
  requester: { name: 'Ana Solicitante', email: 'ana@example.com' },
  title: 'Laptop for engineering',
  description: 'A secure development laptop.',
  amount: 1800,
  currency: 'usd',
  approvers: [
    { name: 'Ada Approver', email: 'ada@example.com' },
    { name: 'Ben Approver', email: 'ben@example.com' },
    { name: 'Cam Approver', email: 'cam@example.com' },
  ],
});

export function createFixture(now = new Date('2026-01-01T00:00:00.000Z')) {
  const repository = new InMemoryPurchaseRequestRepository();
  const mailbox = new InMemoryMockMailbox();
  const crypto = new NodeCryptoService('test-only-credential-hash-key');
  const storage = new InMemoryEvidenceStorage();
  let current = now;
  const clock = () => current;
  return {
    repository,
    mailbox,
    storage,
    setNow: (value: Date) => {
      current = value;
    },
    create: new CreatePurchaseRequest(repository, crypto, mailbox, 'http://local/approval', 180, clock),
    session: new GetApprovalSession(repository, crypto),
    otp: new ValidateApprovalOtp(repository, crypto, 3, clock),
    decide: new DecideApproval(repository, crypto, new PdfKitEvidenceGenerator(), storage, clock),
    requests: new GetPurchaseRequests(repository),
    evidence: new GetEvidenceDownload(repository, storage, 60),
  };
}

export function credentialsFromMail(body: string): { token: string; otp: string } {
  const token = body.match(/approval\/([^\s]+)/)?.[1];
  const otp = body.match(/code is (\d{6})/)?.[1];
  if (!token || !otp) throw new Error('Expected simulated credentials in mailbox message');
  return { token, otp };
}
