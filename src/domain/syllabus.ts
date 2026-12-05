// Pure subject and topic rules. No React or Firebase.
import { BCS_PRESET } from '../config/presets.ts';
import { NAME_MAX, type Subject } from './models/syllabus.ts';

interface Ordered {
  id: string;
  name: string;
  order: number;
}

export function cleanName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

const nameKey = (raw: string) => cleanName(raw).toLocaleLowerCase();

/** `siblings` are the other items in the same track (subjects) or subject (topics). */
export function nameError(raw: string, siblings: readonly Ordered[], selfId?: string): string | null {
  const name = cleanName(raw);
  if (!name) return 'Enter a name.';
  if (name.length > NAME_MAX) return `Use ${NAME_MAX} characters or fewer.`;
  if (siblings.some((item) => item.id !== selfId && nameKey(item.name) === nameKey(name))) {
    return 'That name already exists.';
  }
  return null;
}

export function sortByOrder<T extends Ordered>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function nextOrder(items: readonly Ordered[]): number {
  return items.reduce((max, item) => Math.max(max, item.order + 1), 0);
}

export interface OrderChange {
  id: string;
  order: number;
}

/** Moves one place and renumbers; returns only the documents that must be rewritten. */
export function moveItem(items: readonly Ordered[], id: string, direction: -1 | 1): OrderChange[] {
  const list = sortByOrder(items);
  const from = list.findIndex((item) => item.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= list.length) return [];
  [list[from], list[to]] = [list[to]!, list[from]!];
  return list.flatMap((item, order) => (item.order === order ? [] : [{ id: item.id, order }]));
}

/** Fixed IDs mean applying the preset twice cannot create duplicates. */
export function presetSubjects(): Subject[] {
  return BCS_PRESET.map(({ slug, name }, order) => ({
    id: `bcs-${slug}`, trackId: 'bcs', name, order, active: true,
  }));
}
