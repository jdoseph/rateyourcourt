import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import HelpfulButton from './HelpfulButton';
import { apiFetch } from '../../api';
import { useAuth } from '../../context/AuthContext';

jest.mock('../../api', () => ({ apiFetch: jest.fn() }));
jest.mock('../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../context/ToastContext', () => ({ useToast: () => ({ showError: jest.fn() }) }));

const review = { id: 'r1', helpful_count: 3, voted_by_me: false, is_own_review: false };

afterEach(() => jest.clearAllMocks());

test('logged-out click opens the login modal and sends nothing', () => {
  useAuth.mockReturnValue({ user: null });
  const onOpen = jest.fn();
  window.addEventListener('auth:open', onOpen);
  render(<HelpfulButton courtId="c1" review={review} />);
  fireEvent.click(screen.getByRole('button', { name: 'Helpful · 3' }));
  window.removeEventListener('auth:open', onOpen);
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(apiFetch).not.toHaveBeenCalled();
});

test('logged-in click votes and then unvotes', async () => {
  useAuth.mockReturnValue({ user: { id: 'u1' } });
  apiFetch.mockResolvedValueOnce({ helpful_count: 4, voted_by_me: true });
  render(<HelpfulButton courtId="c1" review={review} />);
  const button = screen.getByRole('button');
  expect(button).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'true'));
  expect(button).toHaveTextContent('Helpful · 4');
  expect(apiFetch).toHaveBeenLastCalledWith('/courts/c1/reviews/r1/helpful', { method: 'POST' });

  apiFetch.mockResolvedValueOnce({ helpful_count: 3, voted_by_me: false });
  fireEvent.click(button);
  await waitFor(() => expect(button).toHaveAttribute('aria-pressed', 'false'));
  expect(apiFetch).toHaveBeenLastCalledWith('/courts/c1/reviews/r1/helpful', { method: 'DELETE' });
});

test('own review shows the count as text, not a button', () => {
  useAuth.mockReturnValue({ user: { id: 'u1' } });
  render(<HelpfulButton courtId="c1" review={{ ...review, is_own_review: true }} />);
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.getByText(/Helpful/)).toHaveTextContent('Helpful · 3');
});
