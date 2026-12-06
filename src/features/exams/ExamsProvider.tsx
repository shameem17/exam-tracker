import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Exam } from '@/domain/models/exam';
import { useAuth } from '@/features/auth/AuthContext';
import { createExamRepository } from '@/services/firebase/examRepository';

function useExamStore() {
  const { services } = useAuth();
  const repository = useMemo(() => createExamRepository(services.db), [services.db]);
  const [wanted, setWanted] = useState(false);
  const [loaded, setLoaded] = useState<{ exams: Exam[]; unreadable: string[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!wanted) return;
    setFailed(false);
    return repository.watch(
      (exams, unreadable) => setLoaded({ exams, unreadable }),
      () => setFailed(true),
    );
  }, [repository, wanted, attempt]);

  return {
    repository,
    status: failed ? ('error' as const) : loaded ? ('ready' as const) : ('loading' as const),
    exams: loaded?.exams ?? [],
    unreadable: loaded?.unreadable ?? [],
    start: useCallback(() => setWanted(true), []),
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

const ExamsContext = createContext<ReturnType<typeof useExamStore> | null>(null);

/**
 * One listener shared by history, report and edit, opened on first use and kept while you
 * are signed in, so moving between pages does not read every exam again.
 */
export function ExamsProvider({ children }: { children: ReactNode }) {
  return <ExamsContext.Provider value={useExamStore()}>{children}</ExamsContext.Provider>;
}

export function useExams() {
  const context = useContext(ExamsContext);
  if (!context) throw new Error('useExams must be used inside ExamsProvider');
  const { start } = context;
  useEffect(start, [start]);
  return context;
}
