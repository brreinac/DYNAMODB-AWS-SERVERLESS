# Security model

## Credentials and authorization

- Approval tokens are 32 random bytes encoded with Base64URL. The raw value is delivered only through the simulated mail body and is never persisted, returned in request views, or logged.
- A deployment-supplied HMAC-SHA-256 key derives the stored token/OTP representations. OTPs are therefore not vulnerable to offline plain-SHA enumeration; constant-time comparison is used.
- OTPs expire at exactly 180 seconds, can be successfully validated once, and reject after five invalid attempts. The decision endpoint independently verifies a previously validated, unexpired OTP; the frontend has no authorization authority.
- The token is intentionally opaque. Production deployments should additionally consider WAF/rate limiting, an authenticated requester dashboard, and a resend/revocation strategy.

## State and data protection

- Valid state transitions are enforced server-side. Conditional DynamoDB writes prevent duplicate signatures and protect concurrent decisions.
- API errors use stable public codes/messages only. Handlers do not return implementation exceptions or stacks.
- The Lambda error logger emits only the error name; it does not log request bodies, OTPs, or tokens.
- The evidence bucket blocks all public access, has bucket-owner-enforced ownership and AES-256 encryption, and accepts only narrowly scoped `evidence/*` access from the Lambda role. Evidence is retrieved by an expiring pre-signed URL.
- DynamoDB has server-side encryption and point-in-time recovery. The table and bucket are retained on stack deletion to avoid accidental data loss.

## Operational practices

No real secrets belong in the repository. `.env.example` contains names and non-sensitive defaults only; `.env` is ignored. AWS credentials are supplied by an approved runtime role, never hard-coded. `GET /mock-mail` exists solely for the technical assessment and should be removed, protected, or isolated before a production launch.
