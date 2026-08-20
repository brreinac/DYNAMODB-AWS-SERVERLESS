import { ApprovalSession, ApiErrorPayload, PurchaseRequest } from './types';

declare const process: { env: Record<string, string | undefined> };

const baseUrl = process.env.API_BASE_URL ?? 'http://localhost:3004';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorPayload;
    throw new ApiError(response.status, body.error?.code ?? 'API_ERROR', body.error?.message ?? 'The service is unavailable.');
  }
  return response.json() as Promise<T>;
}

export const api = {
  createRequest: (input: unknown) => request<PurchaseRequest>('/api/solicitudes', { method: 'POST', body: JSON.stringify(input) }),
  listRequests: () => request<PurchaseRequest[]>('/api/solicitudes'),
  getRequest: (id: string) => request<PurchaseRequest>(`/api/solicitudes/${encodeURIComponent(id)}`),
  approvalSession: (token: string) => request<ApprovalSession>(`/api/approvals/${encodeURIComponent(token)}`),
  validateOtp: (token: string, otp: string) => request<{ verifiedAt: string }>(`/api/approvals/${encodeURIComponent(token)}/otp`, { method: 'POST', body: JSON.stringify({ otp }) }),
  decide: (token: string, decision: 'approve' | 'reject') => request<{ status: string; evidenceAvailable: boolean }>(`/api/approvals/${encodeURIComponent(token)}/${decision}`, { method: 'POST', body: '{}' }),
  evidenceUrl: (id: string) => `${baseUrl}/api/solicitudes/${encodeURIComponent(id)}/evidencia.pdf`,
};
