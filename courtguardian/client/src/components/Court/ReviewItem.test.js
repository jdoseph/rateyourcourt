import React from 'react';
import { render, screen } from '@testing-library/react';
import ReviewItem from './ReviewItem';

// CRA's Jest cannot resolve react-router v7's package exports; a plain anchor stands in for Link.
jest.mock('react-router-dom', () => ({
  // eslint-disable-next-line jsx-a11y/anchor-has-content
  Link: ({ to, ...props }) => <a href={to} {...props} />,
}), { virtual: true });
jest.mock('../../api', () => ({ apiFetch: jest.fn() }));
jest.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('../../context/ToastContext', () => ({ useToast: () => ({ showError: jest.fn() }) }));

const base = { id: 1, rating: 4, comment: 'ok', created_at: '2026-01-01T00:00:00Z', photos: [] };

test('visible username links to the public profile', () => {
  render(<ReviewItem review={{ ...base, show_avatar: true, username: 'ann b' }} />);
  expect(screen.getByRole('link', { name: 'ann b' })).toHaveAttribute('href', '/players/ann%20b');
});

test('hidden or deleted author is plain text', () => {
  const { rerender } = render(<ReviewItem review={{ ...base, show_avatar: false, username: null }} />);
  expect(screen.getByText('Anonymous')).toBeInTheDocument();
  rerender(<ReviewItem review={{ ...base, show_avatar: true, username: null }} />);
  expect(screen.getByText('Former member')).toBeInTheDocument();
  expect(screen.queryByRole('link')).toBeNull();
});
