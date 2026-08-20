export class ApplicationError extends Error {
  constructor(
    public readonly code: string,
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApplicationError';
  }
}

export class ValidationError extends ApplicationError {
  constructor(message: string) {
    super('VALIDATION_ERROR', 400, message);
  }
}

export class RequestNotFoundError extends ApplicationError {
  constructor() {
    super('REQUEST_NOT_FOUND', 404, 'Purchase request was not found.');
  }
}

export class InvalidApprovalTokenError extends ApplicationError {
  constructor() {
    super('INVALID_APPROVAL_TOKEN', 401, 'The approval link is invalid or no longer available.');
  }
}

export class InvalidOtpError extends ApplicationError {
  constructor() {
    super('INVALID_OTP', 401, 'The one-time code is invalid.');
  }
}

export class ExpiredOtpError extends ApplicationError {
  constructor() {
    super('EXPIRED_OTP', 401, 'The one-time code has expired. Request a new approval link.');
  }
}

export class OtpAttemptLimitExceededError extends ApplicationError {
  constructor() {
    super('OTP_ATTEMPT_LIMIT_EXCEEDED', 429, 'Too many invalid OTP attempts for this approval.');
  }
}

export class InvalidStateTransitionError extends ApplicationError {
  constructor(message = 'This approval cannot be changed in its current state.') {
    super('INVALID_STATE_TRANSITION', 409, message);
  }
}

export class EvidenceNotAvailableError extends ApplicationError {
  constructor() {
    super('EVIDENCE_NOT_AVAILABLE', 404, 'Evidence is not available until all approvals are signed.');
  }
}
