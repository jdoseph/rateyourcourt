import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../api';
import { ALLOWED_SPORTS } from '../../constants';
import { useToast } from '../../context/ToastContext';
import { StateBlock } from '../ui';
import ConfirmDialog from './ConfirmDialog';
import StatCard from './StatCard';
import '../Discovery/Discovery.css';

const POLL_MS = 30000;
const REQUEST_TIMEOUT_MS = 10000;
const EMPTY_JOB = { latitude: '', longitude: '', radius: 10000, sportType: ALLOWED_SPORTS[0] };
const QUEUE_STATS = [['waiting', 'Waiting'], ['active', 'Active'], ['completed', 'Completed'], ['failed', 'Failed']];

export default function JobMonitor() {
  const id = useId();
  const { showSuccess, showError } = useToast();
  const [jobStatus, setJobStatus] = useState(null);
  const [recentJobs, setRecentJobs] = useState([]);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [manualJob, setManualJob] = useState(EMPTY_JOB);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const mounted = useRef(true);

  const load = useCallback(async () => {
    const signal = AbortSignal.timeout?.(REQUEST_TIMEOUT_MS); // missing before Safari 16: run without a timeout
    const [status] = await Promise.allSettled([apiFetch('/admin/jobs/status', { signal })]);
    // With the queue (Redis) off, /recent only answers 503 on every poll; the status card already says so.
    const recent = status.status === 'fulfilled' && status.value?.queue?.enabled === false
      ? null
      : await apiFetch('/admin/jobs/recent', { signal }).catch(() => null);
    if (!mounted.current) return;
    if (status.status === 'fulfilled') {
      setJobStatus(status.value);
      setState('ready');
    } else {
      setState((s) => (s === 'ready' ? s : 'error')); // keep showing the last good data during a failed poll
    }
    setRecentJobs(recent?.jobs || []);
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    const interval = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => {
      mounted.current = false;
      clearInterval(interval);
    };
  }, [load]);

  const queueEnabled = jobStatus?.queue?.enabled !== false;
  const running = Boolean(jobStatus?.scheduler?.running);
  const coordsValid = manualJob.latitude !== '' && manualJob.longitude !== '';

  const triggerJob = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const data = await apiFetch('/admin/jobs/trigger-discovery', {
        method: 'POST',
        body: { ...manualJob, latitude: Number(manualJob.latitude), longitude: Number(manualJob.longitude) },
      });
      showSuccess(`Discovery job queued (job #${data?.jobId}).`);
      setManualJob(EMPTY_JOB);
      load();
    } catch (err) {
      showError(err instanceof ApiError && err.status === 503 ? 'Job queue is unavailable.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const controlScheduler = async (action) => {
    setBusy(true);
    try {
      const data = await apiFetch(`/admin/jobs/scheduler/${action}`, { method: 'POST' });
      showSuccess(data?.message || `Scheduler ${action === 'stop' ? 'stopped' : 'started'}.`);
      setConfirmStop(false);
      load();
    } catch (err) {
      showError(err.message || `Failed to ${action} scheduler`);
    } finally {
      setBusy(false);
    }
  };

  if (state === 'loading') return <StateBlock variant="loading" message="Loading job monitor…" />;
  if (state === 'error') {
    return (
      <StateBlock
        variant="error"
        headingLevel={4}
        title="Could not load job status"
        action={<button type="button" className="ryc-btn ryc-btn--ghost" onClick={load}>Try again</button>}
      />
    );
  }

  const setField = (key, parse = (v) => v) => (e) => setManualJob((j) => ({ ...j, [key]: parse(e.target.value) }));

  return (
    <div className="admin-tab">
      <div className="admin-tab__head">
        <h3>Background jobs</h3>
        {!queueEnabled && (
          <p className="disc-note" role="note">The job queue is unavailable (Redis is not configured or not reachable). Jobs cannot run.</p>
        )}
      </div>

      <section className="admin-section" aria-labelledby={`${id}-queue`}>
        <h4 id={`${id}-queue`}>Queue</h4>
        <dl className="admin-stats">
          {QUEUE_STATS.map(([key, label]) => (
            <StatCard key={key} label={label} value={jobStatus?.queue?.[key] ?? 0} />
          ))}
        </dl>
      </section>

      <section className="admin-section" aria-labelledby={`${id}-sched`}>
        <h4 id={`${id}-sched`}>Scheduler</h4>
        <div className="jobs-sched">
          <span className="ryc-dot jobs-state" data-status={running ? 'active' : 'stopped'}>{running ? 'Running' : 'Stopped'}</span>
          {running ? (
            <button type="button" className="ryc-btn ryc-btn--danger" disabled={busy} onClick={() => setConfirmStop(true)}>
              Stop scheduler
            </button>
          ) : (
            <button type="button" className="ryc-btn ryc-btn--ghost" disabled={busy || !queueEnabled} onClick={() => controlScheduler('start')}>
              Start scheduler
            </button>
          )}
        </div>
      </section>

      <section className="admin-section" aria-labelledby={`${id}-manual`}>
        <h4 id={`${id}-manual`}>Manual discovery job</h4>
        <form className="disc-form" onSubmit={triggerJob}>
          <div className="disc-grid">
            <div className="ryc-field">
              <label className="ryc-label" htmlFor={`${id}-lat`}>Latitude</label>
              <input id={`${id}-lat`} type="number" step="any" min={-90} max={90} required className="ryc-input"
                placeholder="33.7490" value={manualJob.latitude} onChange={setField('latitude')} />
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor={`${id}-lng`}>Longitude</label>
              <input id={`${id}-lng`} type="number" step="any" min={-180} max={180} required className="ryc-input"
                placeholder="-84.3880" value={manualJob.longitude} onChange={setField('longitude')} />
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor={`${id}-radius`}>Radius (m)</label>
              <input id={`${id}-radius`} type="number" min={100} max={50000} className="ryc-input"
                value={manualJob.radius} onChange={setField('radius', (v) => parseInt(v, 10) || EMPTY_JOB.radius)} />
            </div>
            <div className="ryc-field">
              <label className="ryc-label" htmlFor={`${id}-sport`}>Sport</label>
              <select id={`${id}-sport`} className="ryc-input" value={manualJob.sportType} onChange={setField('sportType')}>
                {ALLOWED_SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <button type="submit" className="ryc-btn" disabled={busy || !coordsValid || !queueEnabled}>
            Queue discovery job
          </button>
        </form>
      </section>

      <section className="admin-section" aria-labelledby={`${id}-recent`}>
        <h4 id={`${id}-recent`}>Recent jobs</h4>
        {recentJobs.length === 0 ? (
          <p className="ryc-meta">No recent jobs.</p>
        ) : (
          <div className="admin-scroll">
            <table className="ryc-table admin-table">
              <thead>
                <tr>
                  <th scope="col">Job</th>
                  <th scope="col">Status</th>
                  <th scope="col">Search</th>
                  <th scope="col">Result</th>
                  <th scope="col">Time</th>
                </tr>
              </thead>
              <tbody>
                {recentJobs.map((job) => (
                  <tr key={job.id}>
                    <td data-label="Job" className="ryc-num">#{job.id}</td>
                    <td data-label="Status"><span className="ryc-dot jobs-state" data-status={job.status}>{job.status}</span></td>
                    <td data-label="Search">
                      {job.data?.sportType || 'Unknown sport'}
                      <span className="ryc-meta ryc-num">{job.data?.latitude}, {job.data?.longitude} · {job.data?.radius} m</span>
                    </td>
                    <td data-label="Result">
                      {job.returnvalue && (
                        <span className="ryc-num">{job.returnvalue.courts_processed} found · {job.returnvalue.new_courts} new · {job.returnvalue.duplicates} dup</span>
                      )}
                      {job.status === 'failed' && job.failedReason && <span className="jobs-error">{job.failedReason}</span>}
                    </td>
                    <td data-label="Time" className="ryc-num">{job.timestamp ? new Date(job.timestamp).toLocaleString() : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        show={confirmStop}
        title="Stop the scheduler?"
        confirmLabel="Stop scheduler"
        danger
        busy={busy}
        onConfirm={() => controlScheduler('stop')}
        onCancel={() => setConfirmStop(false)}
      >
        <p className="mb-0">Scheduled discovery jobs will not run until the scheduler is started again.</p>
      </ConfirmDialog>
    </div>
  );
}
