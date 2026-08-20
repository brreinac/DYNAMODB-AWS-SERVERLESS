import { PutCommand, QueryCommand, DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'node:crypto';
import { MockMailbox, MockMailMessage } from '../../application/ports/mock-mailbox';

export class DynamoMockMailbox implements MockMailbox {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async send(message: Omit<MockMailMessage, 'id' | 'createdAt'>): Promise<void> {
    const createdAt = new Date().toISOString();
    const id = randomUUID();
    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { PK: 'MOCK_MAIL', SK: `MESSAGE#${createdAt}#${id}`, entityType: 'MOCK_MAIL', ...message, id, createdAt },
      }),
    );
  }

  async list(): Promise<MockMailMessage[]> {
    const response = await this.client.send(
      new QueryCommand({
        TableName: this.tableName,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: { ':pk': 'MOCK_MAIL' },
        ScanIndexForward: false,
      }),
    );
    return (response.Items ?? []).map(({ id, to, subject, body, createdAt }) => ({ id, to, subject, body, createdAt }));
  }
}
