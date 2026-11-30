import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/axios';
import type { CallEntry } from '@/types/chat';

export function useCalls(myId: number, connected: boolean, callPhase: string | undefined) {
  const [calls, setCalls] = useState<CallEntry[]>([]);

  const load = useCallback(() => {
    void api.get<CallEntry[]>('/calls').then(({ data }) => setCalls(data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!myId) return;
    const timer = window.setTimeout(load, 600);
    return () => window.clearTimeout(timer);
  }, [myId, connected, callPhase, load]);

  return { calls, reload: load };
}
