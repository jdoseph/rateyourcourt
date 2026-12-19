import { courtSports, refineCourts, searchPath, sportCounts } from './searchFilters';

const courts = [
  { id: 1, name: 'Garden Park', address: '1 Main St, Atlanta, GA 30301', sport_types: '{tennis,Pickleball}', average_rating: 3, review_count: 9 },
  { id: 2, name: 'Gamble Courts', address: '5 Elm, Austin, TX', sport_types: ['Tennis'], average_rating: 4.5, review_count: 2 },
  { id: 3, name: 'C++ Club', address: 'Nowhere', sport_type: 'Padel', average_rating: 0, review_count: 0 },
];

test('courtSports reads Postgres literals, arrays and the legacy column', () => {
  expect(courtSports(courts[0])).toEqual(['Pickleball', 'Tennis']);
  expect(courtSports(courts[2])).toEqual(['Padel']);
});

test('sportCounts counts and orders', () => {
  expect(sportCounts(courts)).toEqual([
    { sport: 'Tennis', count: 2 },
    { sport: 'Pickleball', count: 1 },
    { sport: 'Padel', count: 1 },
  ]);
  // Server totals win over the loaded rows, and sports with no courts drop out.
  expect(sportCounts(courts, { Tennis: 200, Basketball: 40, Padel: 0 })).toEqual([
    { sport: 'Tennis', count: 200 },
    { sport: 'Basketball', count: 40 },
  ]);
});

test('short queries match whole words only and never throw on regex characters', () => {
  expect(refineCourts(courts, { q: 'GA' }).map((c) => c.id)).toEqual([1]);
  expect(() => refineCourts(courts, { q: 'c++' })).not.toThrow();
  expect(() => refineCourts(courts, { q: '[(' })).not.toThrow();
  expect(refineCourts(courts, { q: 'tennis park' })).toHaveLength(3);
});

test('sort orders a copy', () => {
  expect(refineCourts(courts, { sort: 'rating' }).map((c) => c.id)).toEqual([2, 1, 3]);
  expect(refineCourts(courts, { sort: 'reviews' }).map((c) => c.id)).toEqual([1, 2, 3]);
  expect(courts[0].id).toBe(1);
});

test('searchPath builds params and falls back to show=all', () => {
  expect(searchPath({})).toBe('/search?show=all');
  expect(searchPath({ q: ' tennis ', sport: 'Tennis' })).toBe('/search?q=tennis&sport=Tennis');
  expect(searchPath({ sport: 'All Sports' })).toBe('/search?show=all');
  expect(searchPath({ lat: 33.7490001, lng: -84.388 })).toBe('/search?lat=33.74900&lng=-84.38800');
  expect(searchPath({ sort: 'rating' })).toBe('/search?sort=rating');
});
