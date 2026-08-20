import { render, screen } from '@testing-library/react';
import DashboardApp from '../src/DashboardApp';

jest.mock('@shared/api', () => ({ api: { listRequests: jest.fn() }, ApiError: class ApiError extends Error {} }));
const { api } = jest.requireMock('@shared/api') as { api: { listRequests: jest.Mock } };

test('renders a loading state then request data', async () => {
  api.listRequests.mockResolvedValueOnce([{ id: '1', title: 'Laptop', amount: 100, currency: 'USD', status: 'PENDING', createdAt: '2026-01-01T00:00:00Z', approvers: [], evidenceAvailable: false }]);
  render(<DashboardApp />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading requests');
  expect(await screen.findByText('Laptop')).toBeInTheDocument();
});
