import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import CourtConditions, { formatConditions } from './CourtConditions';

jest.mock('../../context/ToastContext', () => ({ useToast: () => ({ showSuccess: jest.fn(), showError: jest.fn() }) }));

const reports = [{ id: 'a', conditions: ['busy', 'nets_down'], note: 'queue', relative_time: '20 min ago', username: 'maria_g' }];

beforeEach(() => {
  global.fetch = jest.fn(async () => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => reports }));
});

test('formatConditions', () => {
  expect(formatConditions(['busy', 'nets_down'])).toBe('Busy · nets down');
  expect(formatConditions(['lights_out'])).toBe('Lights out');
});

test('lists reports and toggles exclusive conditions', async () => {
  render(<CourtConditions courtId="c1" loggedIn />);
  expect(await screen.findByText('Busy · nets down')).toBeTruthy();
  expect(screen.getByText(/20 min ago/).closest('li').textContent).toContain('maria_g');

  const busy = screen.getByRole('button', { name: 'Busy' });
  const quiet = screen.getByRole('button', { name: 'Quiet' });
  const send = screen.getByRole('button', { name: 'Report' });
  expect(send.disabled).toBe(true);
  fireEvent.click(busy);
  expect(busy.getAttribute('aria-pressed')).toBe('true');
  expect(send.disabled).toBe(false);
  fireEvent.click(quiet);
  expect(quiet.getAttribute('aria-pressed')).toBe('true');
  expect(busy.getAttribute('aria-pressed')).toBe('false');
});

test('logged out sees no form', async () => {
  render(<CourtConditions courtId="c1" loggedIn={false} />);
  await screen.findByText('Busy · nets down');
  expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
});
