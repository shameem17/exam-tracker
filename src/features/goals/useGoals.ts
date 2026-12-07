import { useEffect, useMemo, useState } from 'react';
import type { Goal } from '@/domain/models/goal';
import { useAuth } from '@/features/auth/AuthContext';
import { createGoalRepository } from '@/services/firebase/goalRepository';

export function useGoals() {
  const { services } = useAuth();
  const repository = useMemo(() => createGoalRepository(services.db), [services.db]);
  const [loaded, setLoaded] = useState<{ goals: Goal[]; unreadable: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    return repository.watch((goals, unreadable) => setLoaded({ goals, unreadable }), () => setFailed(true));
  }, [repository, attempt]);

  return {
    repository,
    status: failed ? ('error' as const) : loaded ? ('ready' as const) : ('loading' as const),
    goals: loaded?.goals ?? [],
    unreadable: loaded?.unreadable ?? 0,
    retry: () => setAttempt((n) => n + 1),
  };
}
