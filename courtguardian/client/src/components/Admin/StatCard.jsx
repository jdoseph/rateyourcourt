import React from 'react';

// value null renders a dash (stat failed to load). Render inside a <dl className="admin-stats">.
export default function StatCard({ label, value }) {
  return (
    <div className="admin-stat">
      <dt className="ryc-label">{label}</dt>
      <dd className="ryc-num admin-stat__value">{value ?? '—'}</dd>
    </div>
  );
}
