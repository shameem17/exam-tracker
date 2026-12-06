import { collection, doc, getDocs, limit, orderBy, query, setDoc, type Firestore } from 'firebase/firestore';
import { examSchema, type ExamData } from '@/domain/models/exam';
import { requireOnline } from './requireOnline';

export function createExamRepository(db: Firestore) {
  return {
    newId: () => doc(collection(db, 'exams')).id,
    /** Validates again here, so no caller can write an unchecked record. */
    async create(id: string, data: ExamData) {
      requireOnline();
      await setDoc(doc(db, 'exams', id), examSchema.parse(data));
    },
    /** Sources of recent exams, offered as suggestions. */
    async recentSources(): Promise<string[]> {
      const found = await getDocs(query(collection(db, 'exams'), orderBy('createdAt', 'desc'), limit(100)));
      const sources = found.docs.map((d) => d.data().source);
      return [...new Set(sources.filter((s): s is string => typeof s === 'string' && s !== ''))];
    },
  };
}
