# Deployment preparation

This repository intentionally does not deploy. It contains no AWS account identifier, region, credential, or automatic deployment workflow.

## Pre-flight review

1. Obtain explicit written approval for the target account, region, cost budget, data retention, and evidence access policy.
2. Replace the local `FrontendOrigin` default using a reviewed domain, configure `APPROVAL_BASE_URL` in the Lambda environment to its reviewed shell URL, and supply `CredentialHashKey` from an approved secret manager or CI secret. Never pass that secret in source control or command history.
3. Run CI and a security/IAM review. Decide whether 365-day S3 retention, DynamoDB PITR, and the mock-mail endpoint meet the target policy.
4. Use a least-privilege deployment identity and an approved CloudFormation change-set workflow.

## Explicitly approved deployment commands only

After that approval, a designated operator can use commands equivalent to:

```bash
pnpm install --frozen-lockfile
pnpm lint
pnpm test:coverage
pnpm build
sam build
sam validate --lint
sam deploy --guided --parameter-overrides FrontendOrigin=https://approved.example ApprovalBaseUrl=https://approved.example/approval CredentialHashKey=<approved-secret>
```

`sam deploy` is intentionally not present in CI and was not run during implementation. Review the generated change set before execution. Configure a custom domain, authentication for requester/dashboard access, API protection, observability retention, and an external mail provider before treating the system as production-ready.
