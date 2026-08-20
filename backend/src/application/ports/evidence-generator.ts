import { PurchaseRequest } from '../../domain/entities/purchase-request';

export interface EvidenceGenerator {
  generate(request: PurchaseRequest): Promise<Buffer>;
}
