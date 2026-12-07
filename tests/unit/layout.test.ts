import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { findPage, getBreadcrumbs, PAGES } from '../../src/config/navigation.ts';
import { parseThemePreference, resolveTheme, THEME_STORAGE_KEY } from '../../src/features/theme/theme.ts';

describe('navigation', () => {
  it('lists the ten sections in order', () => {
    assert.deepEqual(PAGES.map((p) => p.label), [
      'Dashboard', 'BCS Preparation', 'CSE Preparation', 'Exam History', 'Analytics',
      'Weakness', 'Subjects & Topics', 'Goals & Targets', 'Settings', 'Data Backup',
    ]);
    assert.equal(new Set(PAGES.map((p) => p.path)).size, PAGES.length);
  });
  it('builds breadcrumbs, with or without a trailing slash', () => {
    assert.deepEqual(getBreadcrumbs('/'), [{ label: 'Dashboard' }]);
    assert.deepEqual(getBreadcrumbs('/exams/'), [{ label: 'Dashboard', path: '/' }, { label: 'Exam History' }]);
  });
  it('places the entry form under Exam History', () => {
    assert.deepEqual(getBreadcrumbs('/exams/new').map((c) => c.label), ['Dashboard', 'Exam History', 'Record exam']);
  });
  it('builds report and edit breadcrumbs', () => {
    assert.deepEqual(getBreadcrumbs('/exams/abc').map((c) => c.label), ['Dashboard', 'Exam History', 'Exam report']);
    assert.equal(getBreadcrumbs('/exams/abc/edit').at(-2)?.path, '/exams/abc');
  });
  it('treats unknown paths and tracks as not found', () => {
    assert.equal(findPage('/track/other'), undefined);
    assert.equal(getBreadcrumbs('/nope').at(-1)?.label, 'Page not found');
  });
});

describe('theme', () => {
  it('falls back to the system theme for missing or unexpected values', () => {
    for (const value of [null, undefined, 'blue', 1]) assert.equal(parseThemePreference(value), 'system');
    assert.equal(parseThemePreference('dark'), 'dark');
  });
  it('follows the system only when asked to', () => {
    assert.equal(resolveTheme('system', true), 'dark');
    assert.equal(resolveTheme('system', false), 'light');
    assert.equal(resolveTheme('light', true), 'light');
  });
  it('uses the same storage key in the pre-paint script', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    assert.ok(html.includes(`'${THEME_STORAGE_KEY}'`));
  });
});
