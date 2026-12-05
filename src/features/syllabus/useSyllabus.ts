import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/features/auth/AuthContext';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { createSyllabusRepository } from '@/services/firebase/syllabusRepository';

interface Loaded<T> {
  items: T[];
  unreadable: number;
}

export function useSyllabus() {
  const { services } = useAuth();
  const repository = useMemo(() => createSyllabusRepository(services.db), [services.db]);
  const [subjects, setSubjects] = useState<Loaded<Subject> | null>(null);
  const [topics, setTopics] = useState<Loaded<Topic> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setFailed(false);
    const fail = () => setFailed(true);
    const stopSubjects = repository.watchSubjects(
      (items, unreadable) => setSubjects({ items, unreadable }), fail);
    const stopTopics = repository.watchTopics(
      (items, unreadable) => setTopics({ items, unreadable }), fail);
    return () => {
      stopSubjects();
      stopTopics();
    };
  }, [repository, attempt]);

  return {
    repository,
    status: failed ? ('error' as const) : subjects && topics ? ('ready' as const) : ('loading' as const),
    subjects: subjects?.items ?? [],
    topics: topics?.items ?? [],
    unreadable: (subjects?.unreadable ?? 0) + (topics?.unreadable ?? 0),
    retry: () => setAttempt((n) => n + 1),
  };
}
