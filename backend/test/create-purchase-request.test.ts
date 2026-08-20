import { ValidationError } from '../src/domain/errors/application-error';
import { createFixture, validInput } from './helpers';

describe('CreatePurchaseRequest', () => {
  it('persists a pending request and emits one simulated delivery per approver', async () => {
    const fixture = createFixture();
    const result = await fixture.create.execute(validInput());

    expect(result.status).toBe('PENDING');
    expect(result.approvers).toHaveLength(3);
    expect(result.approvers.every((approver) => approver.status === 'PENDING')).toBe(true);
    const stored = await fixture.repository.getById(result.id);
    expect(stored?.approvers[0].tokenHash).not.toMatch(/[A-Za-z0-9_-]{30}/);
    expect(await fixture.mailbox.list()).toHaveLength(3);
  });

  it('requires exactly three distinct valid approvers', async () => {
    const input = validInput();
    input.approvers = input.approvers.slice(0, 2);
    await expect(createFixture().create.execute(input)).rejects.toBeInstanceOf(ValidationError);
  });
});
