export interface EvidenceStorage {
  put(key: string, content: Buffer): Promise<void>;
  getDownloadUrl(key: string, expiresInSeconds: number): Promise<string>;
}
