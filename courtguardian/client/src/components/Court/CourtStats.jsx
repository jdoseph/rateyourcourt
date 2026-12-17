import React from 'react';
import {
  formatCourtCount, formatLighting, formatSportTypes, formatSurface, isMissingValue, pluralize,
} from '../../utils/courtFormat';

export default function CourtStats({ court }) {
  const stats = [
    ['Sport', formatSportTypes(court.sport_types)],
    ['Surface', formatSurface(court.surface_type)],
    ['Lighting', formatLighting(court.lighting)],
    ['Courts', isMissingValue(court.court_count) ? 'Unknown' : formatCourtCount(court.court_count)],
    ['Reviews', pluralize(Number(court.review_count) || 0, 'review')],
  ];
  return (
    <dl className="court-stats">
      {stats.map(([label, value]) => (
        <div key={label} className="court-stats__item">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
