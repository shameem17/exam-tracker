import { collection, deleteDoc, doc, onSnapshot, setDoc, type Firestore } from 'firebase/firestore';
import { goalSchema, type Goal, type GoalData } from '@/domain/models/goal';
import { requireOnline } from './requireOnline';

export function createGoalRepository(db: Firestore) {
  return {
    newId: () => doc(collection(db, 'goals')).id,
    /** Validates again here, so no caller can write an unchecked goal. */
    async save(id: string, data: GoalData) {
      requireOnline();
      await setDoc(doc(db, 'goals', id), goalSchema.parse(data));
    },
    async remove(id: string) {
      requireOnline();
      await deleteDoc(doc(db, 'goals', id));
    },
    watch(onData: (goals: Goal[], unreadable: number) => void, onError: () => void) {
      return onSnapshot(collection(db, 'goals'), (snapshot) => {
        const goals: Goal[] = [];
        let unreadable = 0;
        for (const d of snapshot.docs) {
          const parsed = goalSchema.safeParse(d.data());
          if (parsed.success) goals.push({ ...parsed.data, id: d.id });
          else unreadable += 1;
        }
        onData(goals.sort((a, b) => a.createdAt - b.createdAt), unreadable);
      }, onError);
    },
  };
}
