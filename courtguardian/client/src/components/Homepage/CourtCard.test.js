import React from 'react';
import { render, screen } from '@testing-library/react';
import CourtCard from '../Court/CourtCard';

// CRA's Jest cannot resolve react-router v7's package exports; a plain anchor stands in for Link.
jest.mock('react-router-dom', () => ({
  // eslint-disable-next-line jsx-a11y/anchor-has-content
  Link: ({ to, ...props }) => <a href={to} {...props} />,
}), { virtual: true });

test('court text is rendered as text, never as HTML', () => {
  const name = '<img src=x onerror="window.pwned=1"> Tennis';
  render(<CourtCard court={{ id: 1, name, sport_types: '{Tennis}' }} query="tennis" />);
  expect(screen.getByRole('heading').textContent).toBe(name);
  expect(screen.queryByRole('img', { name: '' })).toBeNull();
  expect(screen.getAllByText(/tennis/i, { selector: 'mark' }).length).toBe(2);
});

test('unreviewed court shows New, distance in miles', () => {
  render(<CourtCard court={{ id: 2, name: 'Park', review_count: 0, average_rating: 0, distance: 1609.34 }} />);
  expect(screen.getByRole('img', { name: 'No reviews yet' }).textContent).toBe('New');
  expect(screen.getByText((_, el) => el.textContent === '1.0 mi away' && el.classList.contains('ryc-meta'))).toBeTruthy();
});
