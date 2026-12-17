import addedLabel from './addedLabel';

const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();

test('addedLabel counts whole days since creation', () => {
  expect(addedLabel(hoursAgo(1))).toBe('Added today');
  expect(addedLabel(hoursAgo(25))).toBe('Added 1d ago');
  expect(addedLabel(hoursAgo(24 * 30 + 1))).toBe('Added 30d ago');
});

test('addedLabel hides old, future and missing dates', () => {
  expect(addedLabel(hoursAgo(24 * 32))).toBeNull();
  expect(addedLabel(hoursAgo(-48))).toBeNull();
  expect(addedLabel(null)).toBeNull();
  expect(addedLabel('not a date')).toBeNull();
});
