import {
  collection, deleteDoc, doc, getDocsFromServer, limit, onSnapshot, query,
  setDoc, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore';
import {
  parseSubject, parseTopic, type Subject, type SubjectData, type Topic, type TopicData,
} from '@/domain/models/syllabus';
import type { OrderChange } from '@/domain/syllabus';

export type SyllabusKind = 'subjects' | 'topics';
export type DeleteResult = 'deleted' | 'in-use';
type Listener<T> = (items: T[], unreadable: number) => void;

// Without a local cache a write never settles while offline, so fail early instead.
function requireOnline() {
  if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'unavailable' });
}

export function createSyllabusRepository(db: Firestore) {
  function watch<T>(kind: SyllabusKind, parse: (id: string, data: unknown) => T | null,
    onData: Listener<T>, onError: () => void) {
    return onSnapshot(collection(db, kind), (snapshot) => {
      const items = snapshot.docs.flatMap((d): T[] => {
        const item = parse(d.id, d.data());
        return item ? [item] : [];
      });
      onData(items, snapshot.size - items.length);
    }, onError);
  }

  /** Asks the server, never a cache, before anything is deleted. */
  async function isUsed(field: 'subjectIds' | 'topicIds', id: string) {
    const found = await getDocsFromServer(
      query(collection(db, 'exams'), where(field, 'array-contains', id), limit(1)));
    return !found.empty;
  }

  return {
    watchSubjects: (onData: Listener<Subject>, onError: () => void) =>
      watch('subjects', parseSubject, onData, onError),
    watchTopics: (onData: Listener<Topic>, onError: () => void) =>
      watch('topics', parseTopic, onData, onError),

    async addSubject(data: SubjectData) {
      requireOnline();
      await setDoc(doc(collection(db, 'subjects')), data);
    },
    async addTopic(data: TopicData) {
      requireOnline();
      await setDoc(doc(collection(db, 'topics')), data);
    },
    async addPreset(subjects: Subject[]) {
      requireOnline();
      const batch = writeBatch(db);
      for (const { id, ...data } of subjects) batch.set(doc(db, 'subjects', id), data);
      await batch.commit();
    },
    async update(kind: SyllabusKind, id: string, change: { name?: string; active?: boolean }) {
      requireOnline();
      await updateDoc(doc(db, kind, id), change);
    },
    async reorder(kind: SyllabusKind, changes: OrderChange[]) {
      requireOnline();
      const batch = writeBatch(db);
      for (const { id, order } of changes) batch.update(doc(db, kind, id), { order });
      await batch.commit();
    },
    async deleteSubject(id: string, topicIds: string[]): Promise<DeleteResult> {
      requireOnline();
      if (await isUsed('subjectIds', id)) return 'in-use';
      const batch = writeBatch(db);
      for (const topicId of topicIds) batch.delete(doc(db, 'topics', topicId));
      batch.delete(doc(db, 'subjects', id));
      await batch.commit();
      return 'deleted';
    },
    async deleteTopic(id: string): Promise<DeleteResult> {
      requireOnline();
      if (await isUsed('topicIds', id)) return 'in-use';
      await deleteDoc(doc(db, 'topics', id));
      return 'deleted';
    },
  };
}

export type SyllabusRepository = ReturnType<typeof createSyllabusRepository>;
