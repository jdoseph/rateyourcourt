import { useCallback, useRef, useState } from 'react';

/** Tracks which row ids have a request in flight, so double clicks never send a second request. */
export default function useProcessing() {
  const inFlight = useRef(new Set()); // synchronous guard; state below only drives rendering
  const [ids, setIds] = useState(() => new Set());

  const run = useCallback(async (id, task) => {
    if (inFlight.current.has(id)) return;
    inFlight.current.add(id);
    setIds(new Set(inFlight.current));
    try {
      await task();
    } finally {
      inFlight.current.delete(id);
      setIds(new Set(inFlight.current));
    }
  }, []);

  return { isProcessing: (id) => ids.has(id), run };
}
