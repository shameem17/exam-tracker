import {
  collection, deleteDoc, doc, getDocs, limit, onSnapshot, orderBy, query, runTransaction, setDoc,
  type Firestore,
} from 'firebase/firestore';
import { examSchema, type Exam, type ExamData } from '@/domain/models/exam';
import { requireOnline } from './requireOnline';

const failure = (code: string) => Object.assign(new Error(code), { code });

export function createExamRepository(db: Firestore) {
  return {
    newId: () => doc(collection(db, 'exams')).id,
    /** Validates again here, so no caller can write an unchecked record. */
    async create(id: string, data: ExamData) {
      requireOnline();
      await setDoc(doc(db, 'exams', id), examSchema.parse(data));
    },
    /** Replaces the whole record, but only if it is still the version you started editing. */
    async update(id: string, data: ExamData, baseUpdatedAt: number) {
      requireOnline();
      const next = examSchema.parse(data);
      const ref = doc(db, 'exams', id);
      await runTransaction(db, async (transaction) => {
        const current = await transaction.get(ref);
        if (!current.exists()) throw failure('exam/missing');
        if (current.data().updatedAt !== baseUpdatedAt) throw failure('exam/changed');
        transaction.set(ref, next);
      });
    },
    async remove(id: string) {
      requireOnline();
      await deleteDoc(doc(db, 'exams', id));
    },
    /** Every exam. Records that fail validation are reported, never silently dropped. */
    watch(onData: (exams: Exam[], unreadable: string[]) => void, onError: () => void) {
      let synced = false;
      return onSnapshot(collection(db, 'exams'), { includeMetadataChanges: true }, (snapshot) => {
        // Wait for the server once, so a partial cached list is never shown as your history.
        if (!snapshot.metadata.fromCache) synced = true;
        if (!synced) return;
        const exams: Exam[] = [];
        const unreadable: string[] = [];
        for (const d of snapshot.docs) {
          const parsed = examSchema.safeParse(d.data());
          if (parsed.success) exams.push({ ...parsed.data, id: d.id });
          else unreadable.push(d.id);
        }
        onData(exams, unreadable);
      }, onError);
    },
    /** Sources of recent exams, offered as suggestions. */
    async recentSources(): Promise<string[]> {
      const found = await getDocs(query(collection(db, 'exams'), orderBy('createdAt', 'desc'), limit(100)));
      const sources = found.docs.map((d) => d.data().source);
      return [...new Set(sources.filter((s): s is string => typeof s === 'string' && s !== ''))];
    },
  };
}

export type ExamRepository = ReturnType<typeof createExamRepository>;
