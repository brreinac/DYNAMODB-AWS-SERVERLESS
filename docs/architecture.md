# Architecture

## Backend boundaries

The backend uses a pragmatic clean architecture:

| Layer | Responsibility |
| --- | --- |
| `domain` | request/approval state shapes and explicit application errors |
| `application` | validation and use cases; ports describe persistence, crypto, mail, PDF, and object storage |
| `infrastructure` | DynamoDB, S3, PDFKit, Node crypto, and local in-memory adapters |
| `handlers` | API Gateway routing, JSON parsing, CORS, and safe error responses |

This keeps AWS clients out of business rules and lets tests use in-memory adapters. The Lambda container selects adapters through `STORAGE_MODE`; deployment sets it to `aws` and the local SAM environment sets it to `memory`.

## Data model

The DynamoDB table is a single-table design:

| Entity | PK | SK | Purpose |
| --- | --- | --- | --- |
| Request | `REQUEST#<id>` | `REQUEST` | request metadata and optimistic version |
| Approver | `REQUEST#<id>` | `APPROVER#<id>` | hashed credentials, OTP state, status, signature time |
| Mock message | `MOCK_MAIL` | `MESSAGE#<timestamp>#<id>` | assessment-only delivery simulation |

`TokenLookup` uses `GSI1PK = TOKEN#<sha256(token)>`. It resolves an incoming opaque token without scanning. A request is fetched with one partition query, returning its request and three approver records.

## State transitions

```text
request: PENDING -- all three SIGNED --> COMPLETED -- generate once --> evidence attached
                  \-- any REJECTED --> REJECTED

approver: PENDING -- validated OTP + approve --> SIGNED
                   \-- validated OTP + reject --> REJECTED
```

No action is allowed after a request is `COMPLETED` or `REJECTED`, or after an approver is no longer `PENDING`. The DynamoDB implementation conditionally updates both the request version/status and exactly one approver in a transaction. A race or repeat maps to a conflict rather than silently replacing a signature.

## Evidence decision

PDF generation happens synchronously only when the third approval produces `COMPLETED`; an existing evidence key is never overwritten. Step Functions is intentionally not included. There is no long-running process, retry fan-out, callback, or human wait state: the client re-enters through isolated APIs and DynamoDB owns durable state. A state machine would add cost and operational surface without improving this workflow.
