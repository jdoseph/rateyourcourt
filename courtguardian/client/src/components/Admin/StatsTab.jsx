import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api';
import { StateBlock } from '../ui';
import StatCard from './StatCard';

const MONTH_MS = 30 * 86400000;

export default function StatsTab() {
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const get = (path) => apiFetch(path, { signal: controller.signal });
    setStatus('loading');
    Promise.allSettled([
      get('/courts/count'),
      get('/discovery/admin/suggestions?status=pending&limit=1'),
      get('/admin/jobs/popular-areas'),
    ]).then((results) => {
      if (controller.signal.aborted) return;
      if (results.every((r) => r.status === 'rejected')) {
        setStatus('error');
        return;
      }
      const [courts, suggestions, areas] = results;
      const value = (result, pick) => (result.status === 'fulfilled' ? pick(result.value) : null);
      const since = Date.now() - MONTH_MS;
      setStats({
        totalCourts: value(courts, (d) => d?.total_count ?? null),
        pendingSuggestions: value(suggestions, (d) => d?.pagination?.total ?? null),
        discoveredThisMonth: value(areas, (d) => (d?.areas || []).filter((a) => new Date(a.last_discovered).getTime() > since).length),
      });
      setStatus('ready');
    });
    return () => controller.abort();
  }, [reloadKey]);

  return (
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Statistics</h3>
        <p className="ryc-meta">Overview of the court database.</p>
      </div>
      {status === 'loading' && <StateBlock variant="loading" message="Loading statistics…" />}
      {status === 'error' && (
        <StateBlock
          variant="error"
          headingLevel={4}
          title="Could not load statistics"
          action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={() => setReloadKey((k) => k + 1)}>Try again</button>}
        />
      )}
      {status === 'ready' && (
        <dl className="admin-stats">
          <StatCard label="Total courts" value={stats.totalCourts} />
          <StatCard label="Pending suggestions" value={stats.pendingSuggestions} />
          <StatCard label="Areas discovered, 30 days" value={stats.discoveredThisMonth} />
        </dl>
      )}
    </div>
  );
}
