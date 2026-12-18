import { mapPoints } from './mapPoints';

test('keeps only courts with valid coordinates and parses numeric strings', () => {
  const courts = [
    { id: 1, latitude: '33.75', longitude: '-84.39' },
    { id: 2, latitude: null, longitude: -84 },
    { id: 3, latitude: 'x', longitude: 1 },
    { id: 4, latitude: 91, longitude: 0 },
    { id: 5, latitude: 0, longitude: 0 },
  ];
  expect(mapPoints(courts)).toEqual([
    { court: courts[0], lat: 33.75, lng: -84.39 },
    { court: courts[4], lat: 0, lng: 0 },
  ]);
  expect(mapPoints(undefined)).toEqual([]);
});
