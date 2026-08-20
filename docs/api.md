# API guide

The machine-readable specification is [../openapi.yaml](../openapi.yaml). All JSON errors have this shape:

```json
{ "error": { "code": "INVALID_OTP", "message": "The one-time code is invalid." } }
```

| Endpoint | Description |
| --- | --- |
| `POST /api/solicitudes` | Create a `PENDING` request with requester, title, description, amount, and exactly three approvers. |
| `GET /api/solicitudes` | List public request details. |
| `GET /api/solicitudes/{id}` | Fetch one request and all approval statuses. |
| `GET /api/approvals/{token}` | Read the limited approval view attached to an opaque approval link. |
| `POST /api/approvals/{token}/otp` | Submit `{ "otp": "123456" }`; valid for 180 seconds and one use. |
| `POST /api/approvals/{token}/approve` | Record a simulated signature after server-side OTP authorization. |
| `POST /api/approvals/{token}/reject` | Reject after server-side OTP authorization. |
| `GET /api/solicitudes/{id}/evidencia.pdf` | Redirect to a temporary private PDF URL once completed. |
| `GET /mock-mail` | Assessment-only simulated outgoing messages. |

The approval token is an authorization secret. Do not put it in analytics, application logs, screenshots, or support tickets. API Gateway request logging should be configured to avoid raw URL query/path capture if production observability includes sensitive paths.
