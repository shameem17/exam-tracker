import { ChevronRight, Menu, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { getBreadcrumbs, NEW_EXAM_PATH } from '@/config/navigation';
import { Sidebar } from './Sidebar';
import { ThemeSwitcher } from './ThemeSwitcher';

export function AppLayout() {
  const { pathname } = useLocation();
  const crumbs = getBreadcrumbs(pathname);
  const title = crumbs[crumbs.length - 1]!.label;
  const drawer = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.title = `${title} · Exam Tracker`;
  }, [title]);

  useEffect(() => setMenuOpen(false), [pathname]);

  // A native modal dialog traps focus and closes on Escape.
  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => desktop.matches && setMenuOpen(false);
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <div className="min-h-dvh">
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border lg:block print:hidden">
        <Sidebar />
      </aside>

      <dialog ref={drawer} aria-label="Menu" onClose={() => setMenuOpen(false)}
        onClick={(event) => event.target === event.currentTarget && setMenuOpen(false)}
        className="m-0 h-dvh max-h-dvh w-72 max-w-[85vw] border-r border-border bg-card p-0 text-foreground backdrop:bg-black/50">
        <div className="relative h-full">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)}
            className="absolute top-2.5 right-3 flex size-9 items-center justify-center rounded-md hover:bg-muted">
            <X className="size-5" aria-hidden />
          </button>
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </div>
      </dialog>

      <div className="lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-border bg-card px-4 sm:px-6 print:hidden">
          <button type="button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}
            className="-ml-2 flex size-9 shrink-0 items-center justify-center rounded-md hover:bg-muted lg:hidden">
            <Menu className="size-5" aria-hidden />
          </button>

          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex items-center gap-1.5 text-sm">
              {crumbs.map((crumb) => crumb.path ? (
                <li key={crumb.label} className="hidden items-center gap-1.5 text-muted-foreground sm:flex">
                  <Link to={crumb.path} className="hover:text-foreground">{crumb.label}</Link>
                  <ChevronRight className="size-3.5" aria-hidden />
                </li>
              ) : (
                <li key={crumb.label} aria-current="page" className="truncate font-medium">{crumb.label}</li>
              ))}
            </ol>
          </nav>

          {pathname !== NEW_EXAM_PATH && (
            <Link to={NEW_EXAM_PATH} aria-label="Record exam"
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              <Plus className="size-4" aria-hidden />
              <span className="hidden sm:inline">Record exam</span>
            </Link>
          )}

          <ThemeSwitcher />
        </header>

        <main id="content" className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8 print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
