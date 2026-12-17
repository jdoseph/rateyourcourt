import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import StatCard from './StatCard';

const MONTH_MS = 30 * 86400000;

export default function StatsTab() {
  const [stats, setStats] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    const get = (path) => apiFetch(path, { signal: controller.signal });
    Promise.allSettled([
      get('/courts/count'),
      get('/discovery/admin/suggestions?status=pending&limit=1'),
      get('/admin/jobs/popular-areas'),
    ]).then(([courts, suggestions, areas]) => {
      if (controller.signal.aborted) return;
      const value = (result, pick) => (result.status === 'fulfilled' ? pick(result.value) : null);
      const since = Date.now() - MONTH_MS;
      setStats({
        totalCourts: value(courts, (d) => d?.total_count ?? null),
        pendingSuggestions: value(suggestions, (d) => d?.pagination?.total ?? null),
        discoveredThisMonth: value(areas, (d) => (d?.areas || []).filter((a) => new Date(a.last_discovered).getTime() > since).length),
      });
    });
    return () => controller.abort();
  }, []);

  return (
    <div>
      <h3 className="admin-tab__title">Statistics</h3>
      <p className="admin-tab__intro">Overview of the court database.</p>
      <dl className="admin-stats" aria-busy={stats.totalCourts === undefined}>
        <StatCard label="Pending suggestions" value={stats.pendingSuggestions} tone="warn" />
        <StatCard label="Total courts" value={stats.totalCourts} />
        <StatCard label="Areas discovered (30 days)" value={stats.discoveredThisMonth} tone="good" />
      </dl>
    </div>
  );
}
