/* eslint-disable testing-library/no-container, testing-library/no-node-access -- the SVG's parts have no roles, so the drawing is checked through the DOM. */
import React from 'react';
import { render, screen } from '@testing-library/react';
import Fuzz, { FUZZ_MOODS } from './Fuzz';

test.each(FUZZ_MOODS)('renders the %s mood decoratively', (mood) => {
  const { container } = render(<Fuzz mood={mood} />);
  const svg = container.querySelector('svg');
  expect(svg).toHaveAttribute('aria-hidden', 'true');
  expect(svg).toHaveAttribute('data-mood', mood);
  expect(svg).toHaveClass('fz-anim');
});

test('mood details: sad has a tear, sleepy has z, wink closes one eye', () => {
  const count = (props, sel) => render(<Fuzz {...props} />).container.querySelectorAll(sel).length;
  expect(count({ mood: 'sad' }, '.fz-tear')).toBe(1);
  expect(count({ mood: 'sleepy' }, '.fz-z')).toBe(2);
  expect(count({ mood: 'wink' }, '.fz-eye')).toBe(1);
  expect(count({ mood: 'happy' }, '.fz-eye')).toBe(2);
});

test('mark is head only, square, static, and labelled when titled', () => {
  const { container } = render(<Fuzz variant="mark" size={30} title="Fuzz" />);
  const svg = screen.getByRole('img', { name: 'Fuzz' });
  expect(svg).toHaveAttribute('viewBox', '10 12 180 180');
  expect(svg).toHaveAttribute('height', '30');
  expect(svg).not.toHaveClass('fz-anim');
  expect(container.querySelector('.fz-wave')).toBeNull();
});

test('gradient ids are unique per instance', () => {
  const { container } = render(<><Fuzz /><Fuzz /></>);
  const ids = [...container.querySelectorAll('radialGradient')].map((g) => g.id);
  expect(new Set(ids).size).toBe(ids.length);
});
