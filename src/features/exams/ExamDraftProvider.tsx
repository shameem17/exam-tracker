import { createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { ExamForm } from '@/domain/examForm';

export interface ExamDraft {
  /** Chosen once, so pressing Save again cannot create a second copy. */
  id: string;
  step: number;
  form: ExamForm;
  /** Editing only: the version of the exam these changes started from. */
  baseUpdatedAt?: number;
}

type Drafts = Record<string, ExamDraft>;
const DraftContext = createContext<[Drafts, Dispatch<SetStateAction<Drafts>>] | null>(null);

/** Keeps unsaved work while you visit other pages. Memory only: logout or reload clears it. */
export function ExamDraftProvider({ children }: { children: ReactNode }) {
  const state = useState<Drafts>({});
  const unsaved = Object.keys(state[0]).length > 0;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  return <DraftContext.Provider value={state}>{children}</DraftContext.Provider>;
}

/** `key` is 'new' or the id of the exam being edited. Setting null discards the draft. */
export function useExamDraft(key: string) {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useExamDraft must be used inside ExamDraftProvider');
  const [drafts, setDrafts] = context;
  const set = (draft: ExamDraft | null) => setDrafts((all) => {
    const { [key]: _removed, ...rest } = all;
    return draft ? { ...rest, [key]: draft } : rest;
  });
  return [drafts[key] ?? null, set] as const;
}
