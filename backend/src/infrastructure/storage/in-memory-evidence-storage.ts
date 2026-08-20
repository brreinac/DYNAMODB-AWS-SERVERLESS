import { EvidenceStorage } from '../../application/ports/evidence-storage';

export class InMemoryEvidenceStorage implements EvidenceStorage {
  readonly files = new Map<string, Buffer>();

  async put(key: string, content: Buffer): Promise<void> {
    this.files.set(key, Buffer.from(content));
  }

  async getDownloadUrl(key: string): Promise<string> {
    const content = this.files.get(key);
    if (!content) throw new Error('Evidence file is missing.');
    // A data URL keeps the local adapter self-contained while the deployed adapter returns S3 pre-signed URLs.
    return `data:application/pdf;base64,${content.toString('base64')}`;
  }
}
