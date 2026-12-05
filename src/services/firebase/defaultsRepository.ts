import { collection, deleteDoc, doc, onSnapshot, setDoc, type Firestore } from 'firebase/firestore';
import { parseExamDefaults, type ExamDefaults } from '@/domain/models/examDefaults';
import { requireOnline } from './requireOnline';

export function createDefaultsRepository(db: Firestore) {
  return {
    watch(onData: (saved: Record<string, ExamDefaults>, unreadable: number) => void, onError: () => void) {
      return onSnapshot(collection(db, 'examDefaults'), (snapshot) => {
        const saved: Record<string, ExamDefaults> = {};
        let unreadable = 0;
        for (const d of snapshot.docs) {
          const parsed = parseExamDefaults(d.data());
          if (parsed) saved[d.id] = parsed;
          else unreadable += 1;
        }
        onData(saved, unreadable);
      }, onError);
    },
    /** Replaces the whole record so cleared fields are really removed. */
    async save(id: string, data: ExamDefaults) {
      requireOnline();
      await setDoc(doc(db, 'examDefaults', id), data);
    },
    async reset(id: string) {
      requireOnline();
      await deleteDoc(doc(db, 'examDefaults', id));
    },
  };
}
