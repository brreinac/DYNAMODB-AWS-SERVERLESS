import { randomUUID } from 'node:crypto';
import { MockMailbox, MockMailMessage } from '../../application/ports/mock-mailbox';

export class InMemoryMockMailbox implements MockMailbox {
  private readonly messages: MockMailMessage[] = [];

  async send(message: Omit<MockMailMessage, 'id' | 'createdAt'>): Promise<void> {
    this.messages.push({ ...message, id: randomUUID(), createdAt: new Date().toISOString() });
  }

  async list(): Promise<MockMailMessage[]> {
    return this.messages.map((message) => ({ ...message }));
  }
}
