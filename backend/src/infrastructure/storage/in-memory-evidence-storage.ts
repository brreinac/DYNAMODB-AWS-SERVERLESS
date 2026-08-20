import { EvidenceStorage } from '../../application/ports/evidence-storage';

export class InMemoryEvidenceStorage implements EvidenceStorage {
  readonly files = new Map<string, Buffer>();

  async put(key: string, content: Buffer): Promise<void> {
    this.files.set(key, Buffer.from(content));
  }

  async getDownloadUrl(key: string): Promise<string> {
    if (!this.files.has(key)) throw new Error('Evidence file is missing.');
    return `memory://evidence/${encodeURIComponent(key)}`;
  }
}
