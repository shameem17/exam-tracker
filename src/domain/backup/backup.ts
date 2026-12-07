// The backup file: how it is written, how it is checked before anything is stored, and what a
// restore would do. Nothing in here touches the database.
import { BACKUP } from '../../config/backup.ts';
import { examDefaultsSchema, type ExamDefaults } from '../models/examDefaults.ts';
import { examSchema, type Exam } from '../models/exam.ts';
import { goalSchema, type Goal } from '../models/goal.ts';
import { parseSubject, parseTopic, type Subject, type Topic } from '../models/syllabus.ts';

export interface DefaultsRecord { id: string; data: ExamDefaults }

export interface BackupData {
  subjects: Subject[];
  topics: Topic[];
  examDefaults: DefaultsRecord[];
  exams: Exam[];
  goals: Goal[];
}

export const COLLECTIONS = ['subjects', 'topics', 'examDefaults', 'exams', 'goals'] as const;
export type CollectionName = (typeof COLLECTIONS)[number];

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;
const DEFAULTS_ID = /^(bcs|cse)_(daily|combined|full)$/;
const MAX_ERRORS = 20;

export function buildBackup(data: BackupData, now: Date) {
  const byId = <T extends { id: string }>(list: readonly T[]) => [...list].sort((a, b) => a.id.localeCompare(b.id));
  return {
    app: 'exam-tracker' as const,
    kind: 'backup' as const,
    schemaVersion: 1 as const,
    exportedAt: now.toISOString(),
    counts: {
      subjects: data.subjects.length, topics: data.topics.length, examDefaults: data.examDefaults.length,
      exams: data.exams.length, goals: data.goals.length,
    },
    data: {
      subjects: byId(data.subjects),
      topics: byId(data.topics),
      examDefaults: byId(data.examDefaults).map(({ id, data: d }) => ({ id, ...d })),
      exams: byId(data.exams),
      goals: byId(data.goals),
    },
  };
}

export type ParseResult =
  | { ok: true; backup: BackupData; exportedAt: string; kind: 'backup' | 'exams' }
  | { ok: false; errors: string[] };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const firstIssue = (error: { issues: { path: PropertyKey[]; message: string }[] }) => {
  const issue = error.issues[0]!;
  return `${issue.path.length ? `${issue.path.map(String).join('.')}: ` : ''}${issue.message}`;
};

/**
 * Checks a whole file. Either every record is valid and you get them all, or you get a list of
 * what is wrong and nothing at all. A file is never partly accepted.
 */
export function parseBackup(text: string): ParseResult {
  if (text.length > BACKUP.maxFileBytes) return { ok: false, errors: ['The file is too large to be one of this app\'s backups.'] };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, errors: ['This is not a JSON file.'] }; }
  if (!isObject(raw) || raw.app !== 'exam-tracker') return { ok: false, errors: ['This file was not made by Exam Tracker.'] };
  if (raw.schemaVersion !== 1) return { ok: false, errors: [`Unsupported backup version: ${String(raw.schemaVersion)}.`] };

  let source: Record<string, unknown>;
  if (raw.kind === 'backup' && isObject(raw.data)) source = raw.data;
  else if (raw.kind === 'exams') source = { exams: raw.exams };       // the exam-only export from Exam History
  else return { ok: false, errors: ['This file is not a backup or an exam export.'] };

  const errors: string[] = [];
  const fail = (message: string) => { errors.push(message); };
  const list = (name: CollectionName): unknown[] => {
    const value = source[name];
    if (value === undefined && raw.kind === 'exams' && name !== 'exams') return [];
    if (!Array.isArray(value)) { fail(`"${name}" is missing or is not a list.`); return []; }
    return value;
  };
  const lists = Object.fromEntries(COLLECTIONS.map((name) => [name, list(name)])) as Record<CollectionName, unknown[]>;
  const total = COLLECTIONS.reduce((n, name) => n + lists[name].length, 0);
  if (total > BACKUP.maxRecords) fail(`The file holds ${total} records; the limit is ${BACKUP.maxRecords}.`);
  if (errors.length) return { ok: false, errors };

  const seen = new Set<string>();
  const backup: BackupData = { subjects: [], topics: [], examDefaults: [], exams: [], goals: [] };

  function each<T>(name: CollectionName, check: (id: string, record: Record<string, unknown>) => T | string, keep: (item: T) => void,
    idRule: RegExp = ID) {
    lists[name].forEach((entry, index) => {
      const label = `${name} #${index + 1}`;
      if (!isObject(entry) || typeof entry.id !== 'string' || !idRule.test(entry.id)) return fail(`${label}: missing or invalid id.`);
      const key = `${name}/${entry.id}`;
      if (seen.has(key)) return fail(`${label}: the id "${entry.id}" appears twice.`);
      seen.add(key);
      const { id, ...rest } = entry;
      const result = check(id, rest);
      if (typeof result === 'string') fail(`${label} (${id}): ${result}`);
      else keep(result);
    });
  }

  each('subjects', (id, r) => parseSubject(id, r) ?? 'not a valid subject.', (s) => backup.subjects.push(s));
  each('topics', (id, r) => parseTopic(id, r) ?? 'not a valid topic.', (t) => backup.topics.push(t));
  each('examDefaults', (id, r) => {
    const parsed = examDefaultsSchema.safeParse(r);
    return parsed.success ? { id, data: parsed.data } : firstIssue(parsed.error);
  }, (d) => backup.examDefaults.push(d), DEFAULTS_ID);
  each('exams', (id, r) => {
    const parsed = examSchema.safeParse(r);
    return parsed.success ? { ...parsed.data, id } : firstIssue(parsed.error);
  }, (e) => backup.exams.push(e));
  each('goals', (id, r) => {
    const parsed = goalSchema.safeParse(r);
    return parsed.success ? { ...parsed.data, id } : firstIssue(parsed.error);
  }, (g) => backup.goals.push(g));

  if (errors.length) {
    const more = errors.length - MAX_ERRORS;
    return { ok: false, errors: more > 0 ? [...errors.slice(0, MAX_ERRORS), `…and ${more} more.`] : errors };
  }
  return { ok: true, backup, exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '', kind: raw.kind as 'backup' | 'exams' };
}

// ---------------------------------------------------------------- restore plan

export type RestoreMode = 'add' | 'replace';

export interface PlannedWrite {
  collection: CollectionName;
  id: string;
  /** Exactly what will be stored. Already validated. */
  data: Record<string, unknown>;
}

export interface CollectionPlan {
  /** Not in the database yet. */
  added: number;
  /** Already there and identical. */
  same: number;
  /** Already there with different content. */
  differs: number;
  /** Different, and the database refuses changing it (track or parent). Never written. */
  locked: number;
  /** Different, and the database copy is newer than the backup copy. */
  newerInDatabase: number;
}

export interface RestorePlan {
  mode: RestoreMode;
  collections: Record<CollectionName, CollectionPlan>;
  writes: PlannedWrite[];
  /** Problems that stop the restore. */
  blockers: string[];
  warnings: string[];
}

/** Same content regardless of key order; undefined fields count as absent. */
export function sameContent(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown => Array.isArray(v) ? v.map(norm)
    : isObject(v) ? Object.fromEntries(Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => [k, norm(v[k])]))
      : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

const strip = <T extends { id: string }>({ id: _id, ...rest }: T) => rest as Record<string, unknown>;

export function planRestore(file: BackupData, existing: BackupData, mode: RestoreMode): RestorePlan {
  const collections = Object.fromEntries(COLLECTIONS.map((name) => [name,
    { added: 0, same: 0, differs: 0, locked: 0, newerInDatabase: 0 }])) as Record<CollectionName, CollectionPlan>;
  const writes: PlannedWrite[] = [];

  function plan<T extends { id: string }>(
    name: CollectionName, incoming: readonly T[], current: readonly T[],
    options: { locked?: (a: T, b: T) => boolean; keep?: (a: T, b: T) => T; updatedAt?: (item: T) => number } = {},
  ) {
    const have = new Map(current.map((c) => [c.id, c]));
    const summary = collections[name];
    for (const item of incoming) {
      const found = have.get(item.id);
      if (!found) { summary.added += 1; writes.push({ collection: name, id: item.id, data: strip(item) }); continue; }
      if (sameContent(item, found)) { summary.same += 1; continue; }
      summary.differs += 1;
      if (options.updatedAt && options.updatedAt(found) > options.updatedAt(item)) summary.newerInDatabase += 1;
      if (options.locked?.(item, found)) { summary.locked += 1; continue; }
      if (mode === 'replace') writes.push({ collection: name, id: item.id, data: strip(options.keep ? options.keep(item, found) : item) });
    }
  }

  const keepCreated = <T extends { createdAt: number }>(a: T, b: T): T => ({ ...a, createdAt: b.createdAt });
  plan('subjects', file.subjects, existing.subjects, { locked: (a, b) => a.trackId !== b.trackId });
  plan('topics', file.topics, existing.topics, { locked: (a, b) => a.trackId !== b.trackId || a.subjectId !== b.subjectId });
  plan('examDefaults', file.examDefaults.map((d) => ({ id: d.id, ...d.data })), existing.examDefaults.map((d) => ({ id: d.id, ...d.data })));
  plan('exams', file.exams, existing.exams, { keep: keepCreated, updatedAt: (e) => e.updatedAt });
  plan('goals', file.goals, existing.goals, { keep: keepCreated, updatedAt: (g) => g.updatedAt });

  // What will exist afterwards, to check references.
  const subjectIds = new Set([...existing.subjects, ...file.subjects].map((s) => s.id));
  const topicIds = new Set([...existing.topics, ...file.topics].map((t) => t.id));
  const trackOfSubject = new Map([...existing.subjects, ...file.subjects].map((s) => [s.id, s.trackId]));
  const blockers: string[] = [];
  const warnings: string[] = [];

  const orphanTopics = file.topics.filter((t) => !subjectIds.has(t.subjectId));
  if (orphanTopics.length) blockers.push(`${orphanTopics.length} topic(s) belong to a subject that is in neither the file nor your database (for example "${orphanTopics[0]!.name}").`);
  const wrongTrack = file.topics.filter((t) => subjectIds.has(t.subjectId) && trackOfSubject.get(t.subjectId) !== t.trackId);
  if (wrongTrack.length) blockers.push(`${wrongTrack.length} topic(s) are filed under a different track than their subject (for example "${wrongTrack[0]!.name}").`);

  const missingInExams = file.exams.filter((e) => e.subjectIds.some((id) => !subjectIds.has(id)) || e.topicIds.some((id) => !topicIds.has(id)));
  if (missingInExams.length) warnings.push(`${missingInExams.length} exam(s) mention subjects or topics that do not exist in your syllabus. They are restored with the names stored inside them, but you may want to add those subjects again.`);
  const missingInGoals = file.goals.filter((g) => (g.subjectId && !subjectIds.has(g.subjectId)) || (g.topicId && !topicIds.has(g.topicId)));
  if (missingInGoals.length) warnings.push(`${missingInGoals.length} goal(s) point to a subject or topic that does not exist.`);
  if (mode === 'add') {
    const skipped = COLLECTIONS.reduce((n, c) => n + collections[c].differs, 0);
    if (skipped) warnings.push(`${skipped} record(s) already exist with different content. "Add missing only" leaves them as they are.`);
  }
  const locked = COLLECTIONS.reduce((n, c) => n + collections[c].locked, 0);
  if (locked) warnings.push(`${locked} record(s) differ in a field the database does not allow changing (track or parent subject). They are left as they are.`);
  const newer = COLLECTIONS.reduce((n, c) => n + collections[c].newerInDatabase, 0);
  if (mode === 'replace' && newer) warnings.push(`${newer} record(s) in your database were edited after this backup was made. Replacing them goes back to the older version.`);

  return { mode, collections, writes, blockers, warnings };
}

/** Writes in groups that fit Firestore's batch limit, in an order that keeps parents first. */
export function inBatches(writes: readonly PlannedWrite[], size: number = BACKUP.batchSize): PlannedWrite[][] {
  const order = new Map(COLLECTIONS.map((c, i) => [c, i]));
  const sorted = [...writes].sort((a, b) => order.get(a.collection)! - order.get(b.collection)!);
  const groups: PlannedWrite[][] = [];
  for (let i = 0; i < sorted.length; i += size) groups.push(sorted.slice(i, i + size));
  return groups;
}
