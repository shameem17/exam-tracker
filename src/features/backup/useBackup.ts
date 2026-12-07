import { useEffect, useMemo, useState } from 'react';
import type { BackupData } from '@/domain/backup/backup';
import type { BackupMeta } from '@/domain/backup/status';
import { useAuth } from '@/features/auth/AuthContext';
import { useExams } from '@/features/exams/ExamsProvider';
import { useGoals } from '@/features/goals/useGoals';
import { useExamDefaults } from '@/features/defaults/useExamDefaults';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { createBackupRepository } from '@/services/firebase/backupRepository';

/** When the last backup file was made. `undefined` while loading. */
export function useBackupMeta() {
  const { services } = useAuth();
  const repository = useMemo(() => createBackupRepository(services.db), [services.db]);
  const [meta, setMeta] = useState<BackupMeta | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => repository.watchMeta((value) => { setFailed(false); setMeta(value); }, () => setFailed(true)), [repository]);
  return { repository, meta, failed };
}

/** Everything the app stores, read from the live listeners, plus how much could not be read. */
export function useAllData() {
  const exams = useExams();
  const syllabus = useSyllabus();
  const defaults = useExamDefaults();
  const goals = useGoals();
  const parts = [exams.status, syllabus.status, defaults.status, goals.status];
  const status = parts.includes('error') ? ('error' as const) : parts.includes('loading') ? ('loading' as const) : ('ready' as const);
  const data: BackupData = useMemo(() => ({
    subjects: syllabus.subjects,
    topics: syllabus.topics,
    examDefaults: Object.entries(defaults.saved).map(([id, saved]) => ({ id, data: saved })),
    exams: exams.exams,
    goals: goals.goals,
  }), [syllabus.subjects, syllabus.topics, defaults.saved, exams.exams, goals.goals]);
  return {
    status, data,
    /** Stored records that fail validation. They cannot be put in a backup. */
    unreadable: exams.unreadable.length + syllabus.unreadable + defaults.unreadable + goals.unreadable,
    retry: () => { exams.retry(); syllabus.retry(); defaults.retry(); goals.retry(); },
  };
}
