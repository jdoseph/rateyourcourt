import { formatOpenStatus, isOpenNow, nextChange } from './courtFormat';

// Local times in the week of Sun 13 Dec 2026 (Mon = 14, Sat = 19).
const at = (day, hour, minute = 0) => new Date(2026, 11, 13 + day, hour, minute, 30);
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const week = (body) => ({ weekday_text: DAYS.map((d) => `${d}: ${typeof body === 'function' ? body(d) : body}`) });

const daily = week('7:00 AM – 10:00 PM');

describe('isOpenNow', () => {
  test.each([
    [null], [undefined], [''], ['?'], [{}], [{ weekday_text: [] }],
    ['Call for hours'], [{ weekday_text: ['Monday: sometimes'] }], [{ weekday_text: ['Someday: 7:00 AM – 9:00 PM'] }],
  ])('unknown hours %j → null', (hours) => {
    expect(isOpenNow(hours, at(1, 12))).toBeNull();
    expect(nextChange(hours, at(1, 12))).toBeNull();
    expect(formatOpenStatus(hours, at(1, 12))).toBe('');
  });

  test('simple daily range, end exclusive', () => {
    expect(isOpenNow(daily, at(1, 6, 59))).toBe(false);
    expect(isOpenNow(daily, at(1, 7))).toBe(true);
    expect(isOpenNow(daily, at(1, 21, 59))).toBe(true);
    expect(isOpenNow(daily, at(1, 22))).toBe(false);
  });

  test('accepts JSON strings, plain arrays, hyphens and Google narrow spaces', () => {
    expect(isOpenNow(JSON.stringify(daily), at(2, 12))).toBe(true);
    expect(isOpenNow(daily.weekday_text, at(2, 12))).toBe(true);
    expect(isOpenNow(week('7:00 AM – 10:00 PM'), at(2, 23))).toBe(false);
    expect(isOpenNow(week('7 am - 10 pm'), at(2, 21))).toBe(true);
    expect(isOpenNow(week('07:00–22:00'), at(2, 21))).toBe(true);
    expect(isOpenNow(week('07:00–22:00'), at(2, 22))).toBe(false);
  });

  test('Open 24 hours and Closed', () => {
    expect(isOpenNow(week('Open 24 hours'), at(3, 3))).toBe(true);
    expect(isOpenNow(week('Closed'), at(3, 12))).toBe(false);
  });

  test('12 AM and 12 PM', () => {
    const noon = week('12:00 PM – 12:30 PM');
    expect(isOpenNow(noon, at(1, 12, 15))).toBe(true);
    expect(isOpenNow(noon, at(1, 0, 15))).toBe(false);
    expect(isOpenNow(week('12:00 AM – 6:00 AM'), at(1, 0, 15))).toBe(true);
  });

  test('split ranges with the first meridiem left off', () => {
    const split = week('6:00 – 10:00 AM, 4:00 – 9:00 PM');
    expect(isOpenNow(split, at(1, 6))).toBe(true);
    expect(isOpenNow(split, at(1, 12))).toBe(false);
    expect(isOpenNow(split, at(1, 16, 30))).toBe(true);
    expect(isOpenNow(split, at(1, 21, 30))).toBe(false);
  });

  test('ranges past midnight carry into the next day, including Saturday into Sunday', () => {
    const late = week((d) => (d === 'Saturday' ? '6:00 PM – 2:00 AM' : 'Closed'));
    expect(isOpenNow(late, at(6, 23))).toBe(true);
    expect(isOpenNow(late, at(0, 1, 30))).toBe(true); // Sunday 1:30 AM, from Saturday's range
    expect(isOpenNow(late, at(0, 2))).toBe(false);
    expect(isOpenNow(late, at(1, 1))).toBe(false); // Monday: Sunday is closed
  });
});

describe('nextChange', () => {
  test('closes later today when open', () => {
    expect(nextChange(daily, at(1, 12))).toEqual(new Date(2026, 11, 14, 22, 0, 0));
  });

  test('opens later today, or the next open day', () => {
    expect(nextChange(daily, at(1, 5))).toEqual(new Date(2026, 11, 14, 7, 0, 0));
    expect(nextChange(daily, at(1, 23))).toEqual(new Date(2026, 11, 15, 7, 0, 0));
    const weekdays = week((d) => (['Saturday', 'Sunday'].includes(d) ? 'Closed' : '9:00 AM – 5:00 PM'));
    expect(nextChange(weekdays, at(5, 18))).toEqual(new Date(2026, 11, 21, 9, 0, 0)); // Fri evening → Mon
  });

  test('after midnight closing time', () => {
    const late = week('6:00 PM – 2:00 AM');
    expect(nextChange(late, at(1, 23))).toEqual(new Date(2026, 11, 15, 2, 0, 0));
  });

  test('joins touching ranges into one closing time, and null when never closing or never opening', () => {
    const touching = week((d) => (d === 'Monday' ? '8:00 PM – 12:00 AM' : d === 'Tuesday' ? '12:00 AM – 3:00 AM' : 'Closed'));
    expect(nextChange(touching, at(1, 21))).toEqual(new Date(2026, 11, 15, 3, 0, 0));
    expect(nextChange(week('Open 24 hours'), at(3, 3))).toBeNull();
    expect(nextChange(week('Closed'), at(3, 3))).toBeNull();
  });
});

describe('formatOpenStatus', () => {
  test.each([
    [daily, at(1, 12), 'Open now'],
    [daily, at(1, 5), 'Closed · opens 7 AM'],
    [daily, at(1, 23), 'Closed · opens Tue 7 AM'],
    [week('7:30 AM – 10:00 PM'), at(1, 5), 'Closed · opens 7:30 AM'],
    [week('12:00 PM – 1:00 PM'), at(1, 5), 'Closed · opens 12 PM'],
    [week('Closed'), at(1, 5), 'Closed'],
    [week('Open 24 hours'), at(1, 5), 'Open now'],
  ])('%#', (hours, date, expected) => {
    expect(formatOpenStatus(hours, date)).toBe(expected);
  });
});
