import { PublicPurchaseRequest, toPublicPurchaseRequest } from '../../domain/entities/purchase-request';
import { RequestNotFoundError } from '../../domain/errors/application-error';
import { PurchaseRequestRepository } from '../ports/purchase-request-repository';

export class GetPurchaseRequests {
  constructor(private readonly repository: PurchaseRequestRepository) {}

  async list(): Promise<PublicPurchaseRequest[]> {
    return (await this.repository.list()).map(toPublicPurchaseRequest);
  }

  async byId(id: string): Promise<PublicPurchaseRequest> {
    const request = await this.repository.getById(id);
    if (!request) throw new RequestNotFoundError();
    return toPublicPurchaseRequest(request);
  }
}
