import React from 'react';
import {
  formatLighting, formatOpenStatus, formatOpeningHours, formatSportTypes, formatSurface, isMissingValue,
} from '../../utils/courtFormat';

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

// Spec sheet. canAdd: the verification section is on the page, so missing values can link to it.
export default function CourtStats({ court, canAdd }) {
  const hours = formatOpeningHours(court.opening_hours);
  const openStatus = formatOpenStatus(court.opening_hours);
  const rows = [
    ['Sports', court.sport_types, () => formatSportTypes(court.sport_types)],
    ['Surface', court.surface_type, () => formatSurface(court.surface_type)],
    ['Courts', court.court_count, () => <span className="ryc-num">{Number(court.court_count)}</span>],
    ['Lights', court.lighting, () => formatLighting(court.lighting)],
    ['Hours', hours.length ? hours : null, () => (
      <>
        {openStatus && <span className="ryc-meta">{openStatus}</span>}
        {hours.map((line) => <span key={line} className="court-specs__line">{line}</span>)}
      </>
    )],
    ['Phone', court.phone_number, () => <a className="ryc-num" href={`tel:${court.phone_number}`}>{court.phone_number}</a>],
    ['Website', court.website_url, () => (
      <a href={court.website_url} target="_blank" rel="noopener noreferrer">
        {hostOf(court.website_url)}<span className="visually-hidden"> (opens in a new tab)</span>
      </a>
    )],
  ];
  return (
    <dl className="court-specs">
      {rows.map(([label, raw, render]) => (
        <div key={label} className="court-specs__row">
          <dt className="ryc-label">{label}</dt>
          <dd>
            {isMissingValue(raw)
              ? <span className="ryc-meta">Unknown{canAdd && <> — <a href="#verify">add it</a></>}</span>
              : render()}
          </dd>
        </div>
      ))}
    </dl>
  );
}
