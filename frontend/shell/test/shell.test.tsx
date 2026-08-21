import { act, screen } from '@testing-library/react';

jest.mock('purchaseRequest/CreateRequestApp', () => () => <div>Create remote</div>, { virtual: true });
jest.mock('requestDashboard/DashboardApp', () => () => <div>Dashboard remote</div>, { virtual: true });
jest.mock('approval/ApprovalApp', () => () => <div>Approval remote</div>, { virtual: true });

test('loads the shell header', async () => {
  document.body.innerHTML = '<div id="root"></div>';
  await act(async () => {
    await import('../src/bootstrap');
  });
  expect(await screen.findByText('Purchase approvals')).toBeInTheDocument();
});
