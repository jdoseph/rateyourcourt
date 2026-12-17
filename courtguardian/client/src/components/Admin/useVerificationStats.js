import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../api';

/** Verification counts, loaded once; onReviewed decrements pending locally after a review. */
export default function useVerificationStats() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch('/verifications/stats', { auth: false, signal: controller.signal })
      .then((d) => setStats({
        pending: Number(d?.pending_count) || 0,
        total: Number(d?.total_verifications) || 0,
        courtsNeedingData: Number(d?.courts_needing_verification) || 0,
      }))
      .catch(() => {}); // StatCard shows a dash when stats are missing
    return () => controller.abort();
  }, []);

  const onReviewed = useCallback(() => {
    setStats((s) => (s ? { ...s, pending: Math.max(0, s.pending - 1) } : s));
  }, []);

  return { stats, onReviewed };
}
