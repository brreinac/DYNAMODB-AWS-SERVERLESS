# Purchase approval workflow

Serverless-ready technical assessment for a purchase request that needs three independent approvals. It is intentionally **not deployed** and does not contain AWS credentials or a deployment profile.

## What is included

- A TypeScript Lambda REST API with clean domain, application ports/use cases, infrastructure adapters, and HTTP handlers.
- DynamoDB single-table persistence for deployment and safe in-memory persistence for local work.
- Cryptographically random approval links; only SHA-256 token and OTP hashes are persisted.
- Six-digit OTPs valid for exactly three minutes, one use, with a five-attempt limit.
- Independent approval/rejection state transitions. Three signatures complete the request; any rejection closes it.
- PDF evidence generated after completion, saved to a private S3 bucket, and retrieved using a short-lived pre-signed URL.
- Simulated email via `GET /mock-mail`; no email provider, SMTP credentials, OTPs, or tokens are logged.
- React/TypeScript Webpack 5 Module Federation shell and three remotes: creation, dashboard, and approval.
- Jest/React Testing Library configuration with 60% coverage thresholds, ESLint, Prettier, OpenAPI, AWS SAM, and CI.

## Architecture

```text
React shell (3000) -- Module Federation --> creation (3001), dashboard (3002), approval (3003)
       |                                                     |
       +-------------------- REST API -----------------------+
                                      |
                              API Gateway + Lambda
                           /           |           \
                       DynamoDB      private S3   CloudWatch
                    requests/tokens    PDFs        logs/tracing
```

The Lambda is stateless. Business rules depend on repository, crypto, mail, evidence, and storage ports rather than AWS SDK calls. `STORAGE_MODE=memory` selects local adapters; `STORAGE_MODE=aws` selects DynamoDB/S3 adapters configured only by Lambda environment variables.

## Repository layout

```text
backend/src/domain/           entities, errors, state model
backend/src/application/      use cases and dependency-inverted ports
backend/src/infrastructure/   DynamoDB, S3, PDF, crypto, simulated mail
backend/src/handlers/         API Gateway handler and HTTP mapping
frontend/shell/               route host
frontend/purchase-request/    request creation remote
frontend/request-dashboard/   dashboard remote
frontend/approval/            approval / OTP remote
docs/                         architecture, security, API, deployment detail
template.yaml                 AWS SAM infrastructure (not deployed)
openapi.yaml                  API contract
```

## Local setup

Prerequisites: Node.js 20+, npm, Docker and AWS SAM CLI only if you want to run Lambda locally. No AWS account access is required.

```bash
pnpm install --frozen-lockfile
npx sam build
sam local start-api --port 3004 --env-vars env.local.json --parameter-overrides CredentialHashKey=local-development-only-not-a-production-secret
```

In separate terminals, start all four frontends:

```bash
pnpm --filter @purchase-approval/purchase-request start
pnpm --filter @purchase-approval/request-dashboard start
pnpm --filter @purchase-approval/approval start
pnpm --filter @purchase-approval/shell start
```

Open `http://localhost:3000`. Create a request, call `http://localhost:3004/mock-mail`, and use a displayed simulated link/OTP to complete the approval screen. In-memory data resets when the local Lambda container restarts. Copy `.env.example` only if invoking the handler with another local runtime; do not store secrets in `.env`.

## API and workflow

The definitive endpoint contract is [openapi.yaml](openapi.yaml); a readable guide is in [docs/api.md](docs/api.md).

1. `POST /api/solicitudes` validates a requester, request, and exactly three distinct approvers, then stores a `PENDING` request.
2. A unique opaque token and OTP are generated per approver. Only their hashes are stored. The controlled assessment mailbox receives the link and OTP.
3. `POST /api/approvals/{token}/otp` validates the one-time, six-digit OTP.
4. Only a token with a validated unexpired OTP can approve or reject. Server-side logic checks the request/approver state and uses conditional persistence to protect duplicate or concurrent actions.
5. On all three signatures, a PDF is generated once, stored as `evidence/<requestId>.pdf`, and a `GET /api/solicitudes/{id}/evidencia.pdf` response redirects to a 5-minute pre-signed URL. A rejection locks the request permanently.

The approval action is an assessment simulation, not a certified digital or cryptographic signature.

## Quality commands

These are configured but deliberately were not run as part of the one-pass implementation requested for this assessment:

```bash
pnpm lint
pnpm test
pnpm test:coverage
pnpm build
npx sam validate --lint
```

Tests cover creation validation, simulated delivery, secure credentials, OTP validation/expiry/reuse/attempt limits, approval/rejection transitions, final PDF evidence, repository behavior, HTTP errors, React form validation, dashboard loading, and expired-OTP UI. Coverage thresholds are 60% globally in each Jest configuration.

## AWS deployment preparation

`template.yaml` specifies API Gateway, one Node.js Lambda, a DynamoDB single table with a hash-token lookup GSI, a private/encrypted S3 evidence bucket, scoped function policies, and a 30-day Lambda log group. It deliberately does not provision a Step Functions state machine: three short interactive, stateful updates need no orchestration service; DynamoDB conditional writes make the immediate workflow simpler, cheaper, and easier to reason about.

Do **not** run a deployment without explicit approval and a separately reviewed AWS account/region/budget. The post-approval commands are documented in [docs/deployment.md](docs/deployment.md). This repository has never executed them.

## Assumptions and limitations

- Exactly three approvers approve independently and in any order.
- Completion requires all three signatures; the first rejection causes `REJECTED`.
- OTP lifetime is 180 seconds, is single-use, and locks after five failed attempts. There is no OTP resend endpoint; create a new approval flow for expired links in this assessment.
- The mock mailbox is intentionally inspectable for evaluation. Do not expose it in a production boundary without authorization.
- Local storage is ephemeral. Deployed evidence uses private S3 and pre-signed URLs.
- PDFs represent simulated approval evidence, not legally binding signatures.
- AWS SAM is infrastructure-as-code only. It was not validated/deployed against an AWS account and no remote resource was created.

See [docs/architecture.md](docs/architecture.md), [docs/security.md](docs/security.md), and [docs/deployment.md](docs/deployment.md) for the detailed rationale and operating notes.
