import { CreatePurchaseRequestInput } from '../domain/entities/purchase-request';
import { ValidationError } from '../domain/errors/application-error';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCreateRequest(input: CreatePurchaseRequestInput): void {
  if (!input || typeof input !== 'object') throw new ValidationError('A request body is required.');
  if (!input.title?.trim()) throw new ValidationError('Title is required.');
  if (!input.description?.trim()) throw new ValidationError('Description is required.');
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new ValidationError('Amount must be a positive number.');
  }
  if (!input.requester?.name?.trim() || !emailPattern.test(input.requester.email ?? '')) {
    throw new ValidationError('Requester name and a valid email are required.');
  }
  if (!Array.isArray(input.approvers) || input.approvers.length !== 3) {
    throw new ValidationError('Exactly three approvers are required.');
  }
  const emails = new Set<string>();
  for (const approver of input.approvers) {
    if (!approver?.name?.trim() || !emailPattern.test(approver.email ?? '')) {
      throw new ValidationError('Each approver requires a name and a valid email.');
    }
    if (emails.has(approver.email.toLowerCase())) {
      throw new ValidationError('Approver email addresses must be distinct.');
    }
    emails.add(approver.email.toLowerCase());
  }
}
