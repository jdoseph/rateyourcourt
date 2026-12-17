import React from 'react';

export default function SkeletonCard() {
  return (
    <div className="ryc-card ryc-skeleton-card" aria-hidden="true">
      <div className="ryc-skeleton ryc-skeleton--title" />
      <div className="ryc-skeleton ryc-skeleton--line" />
      <div className="ryc-skeleton ryc-skeleton--line ryc-skeleton--short" />
    </div>
  );
}
