import { useEffect, useMemo, useState } from 'react';
import type { ExamDefaults } from '@/domain/models/examDefaults';
import { useAuth } from '@/features/auth/AuthContext';
import { createDefaultsRepository } from '@/services/firebase/defaultsRepository';

export function useExamDefaults() {
  const { services } = useAuth();
  const repository = useMemo(() => createDefaultsRepository(services.db), [services.db]);
  const [loaded, setLoaded] = useState<{ saved: Record<string, ExamDefaults>; unreadable: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    return repository.watch(
      (saved, unreadable) => setLoaded({ saved, unreadable }),
      () => setFailed(true),
    );
  }, [repository, attempt]);

  return {
    repository,
    status: failed ? ('error' as const) : loaded ? ('ready' as const) : ('loading' as const),
    saved: loaded?.saved ?? {},
    unreadable: loaded?.unreadable ?? 0,
    retry: () => setAttempt((n) => n + 1),
  };
}
