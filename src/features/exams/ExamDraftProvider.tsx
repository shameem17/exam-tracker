import {
  createContext, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction,
} from 'react';
import type { ExamForm } from '@/domain/examForm';

export interface ExamDraft {
  /** Chosen once, so pressing Save again cannot create a second copy. */
  id: string;
  step: number;
  form: ExamForm;
}

const DraftContext = createContext<[ExamDraft | null, Dispatch<SetStateAction<ExamDraft | null>>] | null>(null);

/** Keeps an unsaved exam while you visit other pages. Memory only: logout or reload clears it. */
export function ExamDraftProvider({ children }: { children: ReactNode }) {
  const state = useState<ExamDraft | null>(null);
  const unsaved = state[0] !== null;

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  return <DraftContext.Provider value={state}>{children}</DraftContext.Provider>;
}

export function useExamDraft() {
  const context = useContext(DraftContext);
  if (!context) throw new Error('useExamDraft must be used inside ExamDraftProvider');
  return context;
}
