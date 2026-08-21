import { APIGatewayProxyHandler } from 'aws-lambda';
import { CreatePurchaseRequestInput } from '../domain/entities/purchase-request';
import { dependencies } from './dependencies';
import { errorResponse, json, parseBody } from './http';

export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    if (event.httpMethod === 'OPTIONS') return json(204, {});

    const method = event.httpMethod;
    const path = event.path.replace(/\/$/, '') || '/';
    const container = dependencies();

    if (method === 'POST' && path === '/api/solicitudes') {
      return json(
        201,
        await container.createRequest.execute(
          parseBody<CreatePurchaseRequestInput>(event.body),
        ),
      );
    }

    if (method === 'GET' && path === '/api/solicitudes') {
      return json(200, await container.getRequests.list());
    }

    if (method === 'GET' && path === '/mock-mail') {
      return json(200, await container.mailbox.list());
    }

    const evidence = path.match(
      /^\/api\/solicitudes\/([^/]+)\/evidencia\.pdf$/,
    );

    if (method === 'GET' && evidence) {
      const url = await container.getEvidenceDownload.execute(
        decodeURIComponent(evidence[1]),
      );

      return {
        statusCode: 302,
        headers: {
          ...{
            'content-type': 'application/json; charset=utf-8',
            'access-control-allow-origin':
              process.env.FRONTEND_ORIGIN ?? 'http://localhost:3000',
            'access-control-allow-headers': 'content-type',
            'access-control-allow-methods': 'GET,POST,OPTIONS',
          },
          location: url,
        },
        body: '',
      };
    }

    const request = path.match(/^\/api\/solicitudes\/([^/]+)$/);

    if (method === 'GET' && request) {
      return json(
        200,
        await container.getRequests.byId(
          decodeURIComponent(request[1]),
        ),
      );
    }

    const approval = path.match(
      /^\/api\/approvals\/([^/]+)(?:\/(otp|approve|reject))?$/,
    );

    if (approval) {
      const [, encodedToken, action] = approval;
      const token = decodeURIComponent(encodedToken);

      if (method === 'GET' && !action) {
        return json(
          200,
          await container.getApprovalSession.execute(token),
        );
      }

      if (method === 'POST' && action === 'otp') {
        const body = parseBody<{ otp: string }>(event.body);

        return json(
          200,
          await container.validateOtp.execute(token, body.otp),
        );
      }

      if (
        method === 'POST' &&
        (action === 'approve' || action === 'reject')
      ) {
        return json(
          200,
          await container.decideApproval.execute(token, action),
        );
      }
    }

    return json(404, {
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
};