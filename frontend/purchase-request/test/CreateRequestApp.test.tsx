import { fireEvent, render, screen } from '@testing-library/react';
import CreateRequestApp from '../src/CreateRequestApp';

test('shows a validation error when submitting incomplete request data', () => {
  render(<CreateRequestApp />);
  fireEvent.click(screen.getByRole('button', { name: 'Create request' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Complete the requester');
});
