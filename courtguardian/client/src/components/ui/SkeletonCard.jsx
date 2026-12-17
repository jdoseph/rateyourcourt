import React from 'react';

// One flat placeholder row for loading lists; render several.
export default function SkeletonCard() {
  return (
    <div className="ryc-skeleton-row" aria-hidden="true">
      <div className="ryc-skeleton ryc-skeleton--title" />
      <div className="ryc-skeleton ryc-skeleton--line ryc-skeleton--short" />
    </div>
  );
}
