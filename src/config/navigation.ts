// Single source for sidebar items, page titles and breadcrumbs.
export type NavKey =
  | 'dashboard' | 'bcs' | 'cse' | 'exams' | 'analytics'
  | 'weakness' | 'subjects' | 'goals' | 'settings' | 'backup';

export interface PageInfo {
  key: NavKey;
  path: string;
  label: string;
  description: string;
  /** Roadmap phase that delivers the page's content. */
  phase: number;
}

export const PAGES: readonly PageInfo[] = [
  { key: 'dashboard', path: '/', label: 'Dashboard', phase: 7,
    description: 'Your exam performance at a glance.' },
  { key: 'bcs', path: '/track/bcs', label: 'BCS Preparation', phase: 7,
    description: 'BCS results only. CSE data is never included.' },
  { key: 'cse', path: '/track/cse', label: 'CSE Preparation', phase: 7,
    description: 'CSE job exam results only. BCS data is never included.' },
  { key: 'exams', path: '/exams', label: 'Exam History', phase: 6,
    description: 'Every exam you have recorded.' },
  { key: 'analytics', path: '/analytics', label: 'Analytics', phase: 7,
    description: 'Daily, Combined and Full Model Test performance, kept separate.' },
  { key: 'weakness', path: '/weakness', label: 'Weakness', phase: 9,
    description: 'Subjects and topics that need work, with the reason for each.' },
  { key: 'subjects', path: '/subjects', label: 'Subjects & Topics', phase: 3,
    description: 'Manage the subjects and topics of each preparation track.' },
  { key: 'goals', path: '/goals', label: 'Goals & Targets', phase: 10,
    description: 'Weekly, monthly, subject and topic targets.' },
  { key: 'settings', path: '/settings', label: 'Settings', phase: 2,
    description: 'Exam defaults, appearance and account.' },
  { key: 'backup', path: '/backup', label: 'Data Backup', phase: 11,
    description: 'Export and restore your data.' },
];

export const NEW_EXAM_PATH = '/exams/new';
export const SUBJECT_ANALYTICS = '/analytics/subject';
export const examPath = (id: string) => `/exams/${id}`;

export function getPage(key: NavKey): PageInfo {
  return PAGES.find((page) => page.key === key)!;
}

export function findPage(pathname: string): PageInfo | undefined {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PAGES.find((page) => page.path === clean);
}

export interface Crumb {
  label: string;
  path?: string;
}

export function getBreadcrumbs(pathname: string): Crumb[] {
  const history = getPage('exams');
  const underHistory = (...rest: Crumb[]): Crumb[] =>
    [{ label: 'Dashboard', path: '/' }, { label: history.label, path: history.path }, ...rest];
  const clean = pathname.replace(/\/+$/, '');
  if (clean === NEW_EXAM_PATH) return underHistory({ label: 'Record exam' });
  const exam = /^\/exams\/([^/]+)(\/edit)?$/.exec(clean);
  if (exam) {
    return exam[2]
      ? underHistory({ label: 'Exam report', path: examPath(exam[1]!) }, { label: 'Edit exam' })
      : underHistory({ label: 'Exam report' });
  }
  if (clean.startsWith(`${SUBJECT_ANALYTICS}/`)) {
    return [{ label: 'Dashboard', path: '/' }, { label: getPage('analytics').label, path: '/analytics' }, { label: 'Subject' }];
  }
  const page = findPage(pathname);
  if (page?.key === 'dashboard') return [{ label: page.label }];
  return [{ label: 'Dashboard', path: '/' }, { label: page?.label ?? 'Page not found' }];
}
