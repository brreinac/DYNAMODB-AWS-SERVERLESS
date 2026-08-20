export type RequestStatus = 'PENDING' | 'COMPLETED' | 'REJECTED';
export type ApprovalStatus = 'PENDING' | 'SIGNED' | 'REJECTED';

export interface Person {
  name: string;
  email: string;
}

export interface Approver extends Person {
  id: string;
  status: ApprovalStatus;
  signedAt?: string;
}

export interface PurchaseRequest {
  id: string;
  requester: Person;
  title: string;
  description: string;
  amount: number;
  currency: string;
  status: RequestStatus;
  approvers: Approver[];
  createdAt: string;
  completedAt?: string;
  evidenceAvailable: boolean;
}

export interface ApprovalSession {
  request: Pick<PurchaseRequest, 'id' | 'title' | 'description' | 'amount' | 'currency' | 'status'>;
  approver: Pick<Approver, 'id' | 'name' | 'status' | 'signedAt'>;
  otpExpiresAt: string;
  otpValidated: boolean;
}

export interface ApiErrorPayload {
  error?: { code?: string; message?: string };
}
