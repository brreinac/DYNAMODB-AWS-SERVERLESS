import { EvidenceNotAvailableError, RequestNotFoundError } from '../../domain/errors/application-error';
import { EvidenceStorage } from '../ports/evidence-storage';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';

export class GetEvidenceDownload {
  constructor(
    private readonly repository: PurchaseRequestRepository,
    private readonly storage: EvidenceStorage,
    private readonly urlTtlSeconds: number,
  ) {}

  async execute(requestId: string): Promise<string> {
    const request = await this.repository.getById(requestId);
    if (!request) throw new RequestNotFoundError();
    if (!request.evidenceKey) throw new EvidenceNotAvailableError();
    return this.storage.getDownloadUrl(request.evidenceKey, this.urlTtlSeconds);
  }
}
