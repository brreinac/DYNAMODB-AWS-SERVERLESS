import PDFDocument from 'pdfkit';
import { EvidenceGenerator } from '../../application/ports/evidence-generator';
import { PurchaseRequest } from '../../domain/entities/purchase-request';

const text = (value: string | number | undefined): string => String(value ?? '-');

export class PdfKitEvidenceGenerator implements EvidenceGenerator {
  async generate(request: PurchaseRequest): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const document = new PDFDocument({ margin: 56, size: 'A4', info: { Title: `Evidence ${request.id}` } });
      const chunks: Buffer[] = [];
      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);

      document.fontSize(20).text('Purchase Approval Evidence', { align: 'center' });
      document.moveDown();
      document.fontSize(10).fillColor('#333333');
      [
        ['Request ID', request.id],
        ['Title', request.title],
        ['Description', request.description],
        ['Amount', `${request.currency} ${request.amount.toFixed(2)}`],
        ['Requester', `${request.requester.name} <${request.requester.email}>`],
        ['Created', request.createdAt],
        ['Completed', request.completedAt],
        ['Status', request.status],
      ].forEach(([label, value]) => {
        document.font('Helvetica-Bold').text(`${label}: `, { continued: true });
        document.font('Helvetica').text(text(value));
      });
      document.moveDown().font('Helvetica-Bold').text('Approval signatures');
      document.moveDown(0.5);
      const columns = [56, 235, 380, 470];
      ['Approver', 'Email', 'Status', 'Signed at'].forEach((header, index) => {
        document.text(header, columns[index], document.y, { width: index === 0 ? 170 : 110, continued: index < 3 });
      });
      document.moveDown(0.5).font('Helvetica');
      request.approvers.forEach((approver) => {
        const y = document.y;
        document.text(approver.name, columns[0], y, { width: 170 });
        document.text(approver.email, columns[1], y, { width: 135 });
        document.text(approver.status, columns[2], y, { width: 85 });
        document.text(text(approver.signedAt), columns[3], y, { width: 85 });
        document.moveDown(1.8);
      });
      document.moveDown();
      document.fontSize(8).fillColor('#666666').text(
        'This document records simulated approvals for a technical assessment. It is not a legally certified cryptographic signature.',
      );
      document.end();
    });
  }
}
