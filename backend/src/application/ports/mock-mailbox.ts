export interface MockMailMessage {
  id: string;
  to: string;
  subject: string;
  body: string;
  createdAt: string;
}

export interface MockMailbox {
  send(message: Omit<MockMailMessage, 'id' | 'createdAt'>): Promise<void>;
  list(): Promise<MockMailMessage[]>;
}
