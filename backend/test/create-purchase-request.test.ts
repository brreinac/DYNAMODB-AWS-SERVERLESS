import { ValidationError } from '../src/domain/errors/application-error';
import { createFixture, credentialsFromMail, validInput } from './helpers';

describe('CreatePurchaseRequest', () => {
  it('persists a pending request and emits one simulated delivery per approver', async () => {
    const fixture = createFixture();
    const result = await fixture.create.execute(validInput());

    expect(result.status).toBe('PENDING');
    expect(result.approvers).toHaveLength(3);
    expect(result.approvers.every((approver) => approver.status === 'PENDING')).toBe(true);
    const stored = await fixture.repository.getById(result.id);
    const messages = await fixture.mailbox.list();
    const { token } = credentialsFromMail(messages[0].body);
    expect(stored?.approvers[0].tokenHash).not.toBe(token);
    expect(stored?.approvers[0].tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(messages).toHaveLength(3);
  });

  it('requires exactly three distinct valid approvers', async () => {
    const input = validInput();
    input.approvers = input.approvers.slice(0, 2);
    await expect(createFixture().create.execute(input)).rejects.toBeInstanceOf(ValidationError);
  });
});
