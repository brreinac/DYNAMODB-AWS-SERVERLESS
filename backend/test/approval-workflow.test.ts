import {
  ExpiredOtpError,
  InvalidOtpError,
  InvalidStateTransitionError,
  OtpAttemptLimitExceededError,
} from '../src/domain/errors/application-error';
import { createFixture, credentialsFromMail, validInput } from './helpers';

describe('approval workflow', () => {
  it('validates exactly one OTP, records all signatures, and creates evidence', async () => {
    const fixture = createFixture();
    const created = await fixture.create.execute(validInput());
    const mail = await fixture.mailbox.list();
    for (const item of mail) {
      const { token, otp } = credentialsFromMail(item.body);
      await expect(fixture.otp.execute(token, otp)).resolves.toMatchObject({ verifiedAt: expect.any(String) });
      await expect(fixture.otp.execute(token, otp)).rejects.toBeInstanceOf(InvalidStateTransitionError);
      await fixture.decide.execute(token, 'approve');
    }
    const completed = await fixture.requests.byId(created.id);
    expect(completed.status).toBe('COMPLETED');
    expect(completed.evidenceAvailable).toBe(true);
    expect(completed.approvers.every((approver) => approver.status === 'SIGNED')).toBe(true);
    await expect(fixture.evidence.execute(created.id)).resolves.toContain('data:application/pdf;base64,');
    expect(fixture.storage.files.get(`evidence/${created.id}.pdf`)?.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('rejects expired, invalid, and over-limit OTPs', async () => {
    const fixture = createFixture();
    await fixture.create.execute(validInput());
    const first = credentialsFromMail((await fixture.mailbox.list())[0].body);
    fixture.setNow(new Date('2026-01-01T00:03:00.000Z'));
    await expect(fixture.otp.execute(first.token, first.otp)).rejects.toBeInstanceOf(ExpiredOtpError);

    const newFixture = createFixture();
    await newFixture.create.execute(validInput());
    const credentials = credentialsFromMail((await newFixture.mailbox.list())[0].body);
    await expect(newFixture.otp.execute(credentials.token, '000000')).rejects.toBeInstanceOf(InvalidOtpError);
    await expect(newFixture.otp.execute(credentials.token, '000000')).rejects.toBeInstanceOf(InvalidOtpError);
    await expect(newFixture.otp.execute(credentials.token, '000000')).rejects.toBeInstanceOf(OtpAttemptLimitExceededError);
  });

  it('rejects the request permanently when an authorized approver rejects', async () => {
    const fixture = createFixture();
    const created = await fixture.create.execute(validInput());
    const [first, second] = await fixture.mailbox.list();
    const rejected = credentialsFromMail(first.body);
    await fixture.otp.execute(rejected.token, rejected.otp);
    await expect(fixture.decide.execute(rejected.token, 'reject')).resolves.toMatchObject({ status: 'REJECTED' });

    const other = credentialsFromMail(second.body);
    await fixture.otp.execute(other.token, other.otp);
    await expect(fixture.decide.execute(other.token, 'approve')).rejects.toBeInstanceOf(InvalidStateTransitionError);
    expect((await fixture.requests.byId(created.id)).status).toBe('REJECTED');
  });
});
