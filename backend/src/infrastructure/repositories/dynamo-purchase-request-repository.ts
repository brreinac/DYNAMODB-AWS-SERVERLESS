import {
  DynamoDBDocumentClient,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { PurchaseRequest, Approver } from '../../domain/entities/purchase-request';
import { PurchaseRequestRepository } from '../../application/ports/purchase-request-repository';

type RequestItem = Omit<PurchaseRequest, 'approvers'> & {
  PK: string;
  SK: 'REQUEST';
  entityType: 'REQUEST';
};

type ApproverItem = Approver & {
  PK: string;
  SK: string;
  entityType: 'APPROVER';
  GSI1PK: string;
  GSI1SK: string;
};

const requestKey = (id: string) => `REQUEST#${id}`;

function requestFromItems(requestItem: RequestItem, approverItems: ApproverItem[]): PurchaseRequest {
  const {
    PK,
    SK,
    entityType,
    ...request
  } = requestItem;

  void PK;
  void SK;
  void entityType;

  return {
    ...request,
    approvers: approverItems
      .sort((a, b) => a.SK.localeCompare(b.SK))
      .map(toApprover),
  };
}

function toApprover(item: ApproverItem): Approver {
  const {
    PK,
    SK,
    entityType,
    GSI1PK,
    GSI1SK,
    ...approver
  } = item;

  void PK;
  void SK;
  void entityType;
  void GSI1PK;
  void GSI1SK;

  return approver;
}

export class DynamoPurchaseRequestRepository implements PurchaseRequestRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async create(request: PurchaseRequest): Promise<void> {
    const pk = requestKey(request.id);
    const { approvers, ...requestData } = request;
    const requestItem: RequestItem = { PK: pk, SK: 'REQUEST', entityType: 'REQUEST', ...requestData };
    const approverItems: ApproverItem[] = approvers.map((approver) => ({
      PK: pk,
      SK: `APPROVER#${approver.id}`,
      entityType: 'APPROVER',
      GSI1PK: `TOKEN#${approver.tokenHash}`,
      GSI1SK: `${pk}#APPROVER#${approver.id}`,
      ...approver,
    }));

    await this.client.send(
      new TransactWriteCommand({
        TransactItems: [requestItem, ...approverItems].map((Item) => ({
          Put: {
            TableName: this.tableName,
            Item,
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        })),
      }),
    );
  }

  async list(): Promise<PurchaseRequest[]> {
    const result = await this.client.send(
      new ScanCommand({
        TableName: this.tableName,
        FilterExpression: 'entityType = :type',
        ExpressionAttributeValues: { ':type': 'REQUEST' },
      }),
    );

    const items = (result.Items ?? []) as RequestItem[];

    return Promise.all(items.map((item) => this.getById(item.id).then((request) => request!)));
  }

  async getById(requestId: string): Promise<PurchaseRequest | undefined> {
    const result = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': requestKey(requestId) },
      }),
    );

    const items = result.Items ?? [];
    const request = items.find((item) => item.SK === 'REQUEST') as RequestItem | undefined;

    if (!request) return undefined;

    return requestFromItems(
      request,
      items.filter((item) => item.entityType === 'APPROVER') as ApproverItem[],
    );
  }

  async findByTokenHash(tokenHash: string) {
    const result = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        IndexName: 'TokenLookup',
        KeyConditionExpression: 'GSI1PK = :token',
        ExpressionAttributeValues: { ':token': `TOKEN#${tokenHash}` },
        Limit: 1,
      }),
    );

    const approverItem = result.Items?.[0] as ApproverItem | undefined;

    if (!approverItem) return undefined;

    const request = await this.getById(approverItem.PK.replace('REQUEST#', ''));

    if (!request) return undefined;

    const approver = request.approvers.find((item) => item.id === approverItem.id);

    return approver ? { request, approver } : undefined;
  }

  async updateOtp(
    requestId: string,
    approverId: string,
    patch: { otpAttempts: number; otpValidatedAt?: string },
  ): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          PK: requestKey(requestId),
          SK: `APPROVER#${approverId}`,
        },
        UpdateExpression: 'SET otpAttempts = :attempts, otpValidatedAt = :validatedAt',
        ExpressionAttributeValues: {
          ':attempts': patch.otpAttempts,
          ':validatedAt': patch.otpValidatedAt ?? null,
        },
      }),
    );
  }

  async recordDecision(input: {
    requestId: string;
    approverId: string;
    approvalStatus: 'SIGNED' | 'REJECTED';
    signedAt: string;
    requestStatus: 'PENDING' | 'COMPLETED' | 'REJECTED';
    completedAt?: string;
    expectedVersion: number;
  }): Promise<PurchaseRequest> {
    const pk = requestKey(input.requestId);

    await this.client.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Update: {
              TableName: this.tableName,
              Key: {
                PK: pk,
                SK: `APPROVER#${input.approverId}`,
              },
              UpdateExpression: 'SET #status = :approvalStatus, signedAt = :signedAt',
              ConditionExpression: '#status = :pending',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':approvalStatus': input.approvalStatus,
                ':signedAt': input.signedAt,
                ':pending': 'PENDING',
              },
            },
          },
          {
            Update: {
              TableName: this.tableName,
              Key: {
                PK: pk,
                SK: 'REQUEST',
              },
              UpdateExpression:
                'SET #status = :requestStatus, updatedAt = :updatedAt, completedAt = :completedAt, version = :nextVersion',
              ConditionExpression: '#status = :pending AND version = :expectedVersion',
              ExpressionAttributeNames: { '#status': 'status' },
              ExpressionAttributeValues: {
                ':requestStatus': input.requestStatus,
                ':updatedAt': input.signedAt,
                ':completedAt': input.completedAt ?? null,
                ':nextVersion': input.expectedVersion + 1,
                ':expectedVersion': input.expectedVersion,
                ':pending': 'PENDING',
              },
            },
          },
        ],
      }),
    );

    const updated = await this.getById(input.requestId);

    if (!updated) {
      throw new Error('Request disappeared after decision transaction.');
    }

    return updated;
  }

  async attachEvidence(requestId: string, evidenceKey: string): Promise<void> {
    await this.client.send(
      new UpdateCommand({
        TableName: this.tableName,
        Key: {
          PK: requestKey(requestId),
          SK: 'REQUEST',
        },
        UpdateExpression: 'SET evidenceKey = :key',
        ConditionExpression: 'attribute_not_exists(evidenceKey)',
        ExpressionAttributeValues: {
          ':key': evidenceKey,
        },
      }),
    );
  }
}