// Pure theme logic. index.html repeats it in a tiny script to avoid a flash on load.
export type ThemePreference = 'light' | 'dark' | 'system';
export const THEME_STORAGE_KEY = 'exam-tracker:theme';

export function parseThemePreference(value: unknown): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): 'light' | 'dark' {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}
