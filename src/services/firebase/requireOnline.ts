// Without a local cache a write never settles while offline, so fail early instead.
export function requireOnline() {
  if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'unavailable' });
}
