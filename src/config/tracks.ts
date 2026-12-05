// Preparation tracks. Adding one also means adding its ID to firestore.rules.template.
export const TRACK_IDS = ['bcs', 'cse'] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const TRACKS: readonly { id: TrackId; label: string }[] = [
  { id: 'bcs', label: 'BCS' },
  { id: 'cse', label: 'CSE' },
];

export function parseTrackId(value: unknown): TrackId {
  return TRACK_IDS.find((id) => id === value) ?? 'bcs';
}
