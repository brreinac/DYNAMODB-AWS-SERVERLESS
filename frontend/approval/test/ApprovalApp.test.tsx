import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ApprovalApp from '../src/ApprovalApp';

jest.mock('@shared/api', () => ({ api: { approvalSession: jest.fn() }, ApiError: class ApiError extends Error {} }));
const { api } = jest.requireMock('@shared/api') as { api: { approvalSession: jest.Mock } };

test('communicates an expired OTP window', async () => {
  api.approvalSession.mockResolvedValueOnce({ request: { id: 'r1', title: 'Laptop', description: 'Secure build machine', amount: 10, currency: 'USD', status: 'PENDING' }, approver: { id: 'a1', name: 'Ada', status: 'PENDING' }, otpExpiresAt: '2020-01-01T00:00:00.000Z', otpValidated: false });
  render(<MemoryRouter initialEntries={['/approval/secret']}><Routes><Route path="/approval/:token" element={<ApprovalApp />} /></Routes></MemoryRouter>);
  expect(await screen.findByText('This OTP has expired. Ask the requester to create a new approval flow.')).toBeInTheDocument();
});
