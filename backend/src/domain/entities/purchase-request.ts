export type RequestStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';
export type ApprovalStatus = 'PENDING' | 'SIGNED' | 'REJECTED';

export interface Requester {
  name: string;
  email: string;
}

export interface Approver {
  id: string;
  name: string;
  email: string;
  status: ApprovalStatus;
  tokenHash: string;
  otpHash: string;
  otpExpiresAt: string;
  otpValidatedAt?: string;
  otpAttempts: number;
  signedAt?: string;
}

export interface PurchaseRequest {
  id: string;
  requester: Requester;
  title: string;
  description: string;
  amount: number;
  currency: string;
  status: RequestStatus;
  approvers: Approver[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  evidenceKey?: string;
  version: number;
}

export interface CreatePurchaseRequestInput {
  requester: Requester;
  title: string;
  description: string;
  amount: number;
  currency?: string;
  approvers: Array<Pick<Approver, 'name' | 'email'>>;
}

export interface PublicApprover {
  id: string;
  name: string;
  email: string;
  status: ApprovalStatus;
  signedAt?: string;
}

export interface PublicPurchaseRequest
  extends Omit<PurchaseRequest, 'approvers' | 'version' | 'evidenceKey'> {
  approvers: PublicApprover[];
  evidenceAvailable: boolean;
}

export const toPublicPurchaseRequest = (request: PurchaseRequest): PublicPurchaseRequest => ({
  id: request.id,
  requester: request.requester,
  title: request.title,
  description: request.description,
  amount: request.amount,
  currency: request.currency,
  status: request.status,
  approvers: request.approvers.map(({ id, name, email, status, signedAt }) => ({
    id,
    name,
    email,
    status,
    ...(signedAt ? { signedAt } : {}),
  })),
  createdAt: request.createdAt,
  updatedAt: request.updatedAt,
  ...(request.completedAt ? { completedAt: request.completedAt } : {}),
  evidenceAvailable: Boolean(request.evidenceKey),
});
