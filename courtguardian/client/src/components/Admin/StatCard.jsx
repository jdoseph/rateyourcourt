import React from 'react';

// tone: 'neutral' | 'warn' | 'good' | 'bad'. value null renders a dash (stat failed to load).
export default function StatCard({ label, value, tone = 'neutral' }) {
  return (
    <div className={`admin-stat admin-stat--${tone}`}>
      <dt className="admin-stat__label">{label}</dt>
      <dd className="admin-stat__value">{value ?? '—'}</dd>
    </div>
  );
}
