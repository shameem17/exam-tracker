import { doc, onSnapshot, setDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { backupMetaSchema, type BackupMeta } from '@/domain/backup/status';
import type { PlannedWrite } from '@/domain/backup/backup';
import { requireOnline } from './requireOnline';

export function createBackupRepository(db: Firestore) {
  const metaRef = doc(db, 'settings', 'backup');
  return {
    watchMeta(onData: (meta: BackupMeta | null) => void, onError: () => void) {
      return onSnapshot(metaRef, (snapshot) => {
        const parsed = snapshot.exists() ? backupMetaSchema.safeParse(snapshot.data()) : null;
        onData(parsed?.success ? parsed.data : null);
      }, onError);
    },
    async saveMeta(meta: BackupMeta) {
      requireOnline();
      await setDoc(metaRef, backupMetaSchema.parse(meta));
    },
    /**
     * Writes one batch at a time, in the order given. Every batch is all-or-nothing, but the
     * restore as a whole is not, so progress is reported after each batch. Running the same file
     * again finishes the job, because records that are already there are recognised as identical.
     */
    async apply(batches: readonly (readonly PlannedWrite[])[], onProgress: (written: number) => void) {
      requireOnline();
      let written = 0;
      for (const group of batches) {
        const batch = writeBatch(db);
        for (const { collection, id, data } of group) batch.set(doc(db, collection, id), data);
        await batch.commit();
        written += group.length;
        onProgress(written);
      }
    },
  };
}

export type BackupRepository = ReturnType<typeof createBackupRepository>;
