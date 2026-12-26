import { normalizeSeoPath } from '../seo/metadata';

/**
 * Clean, shareable URL paths for every non-admin page in the app.
 * Admin views are intentionally excluded so no admin link or URL is ever exposed.
 */
export const VIEW_TO_PATH: Record<string, string> = {
  dashboard: '/dashboard',
  students: '/students',
  classes: '/classes',
  'seat-map': '/seat-map',
  promotion: '/promotion',
  attendance: '/attendance',
  notes: '/notes',
  doubts: '/doubts',
  community: '/community',
  gallery: '/gallery',
  leaderboard: '/leaderboard',
  classmates: '/classmates',
  assignments: '/assignments',
  tests: '/tests',
  marks: '/marks',
  'study-planner': '/study-planner',
  announcements: '/announcements',
  reports: '/reports',
  'leave-ptm': '/leave-ptm',
  'parent-report': '/parent-report',
  'school-profile': '/school-profile',
  staff: '/staff',
  profile: '/profile',
};

const PATH_TO_VIEW: Record<string, string> = {
  '/': 'dashboard',
  '/teachers': 'dashboard',
  ...Object.fromEntries(
    Object.entries(VIEW_TO_PATH).map(([view, routePath]) => [routePath, view])
  ),
};

const BLOCKED_ADMIN_PATHS = new Set([
  '/admin',
  '/platform-admin',
  '/super-admin',
  '/superadmin',
  '/admin-panel',
  '/admin-console',
]);

/**
 * Returns the public URL path for a non-admin view, or null for hidden/admin views.
 */
export function getPathForView(view: string): string | null {
  if (!view || view === 'platform-admin') return null;
  return VIEW_TO_PATH[view] || null;
}

/**
 * Returns the view ID matching a pathname (for direct links and browser Back/Forward).
 * Returns null for unknown or admin paths.
 */
export function getViewForPath(pathname: string): string | null {
  const normalized = normalizeSeoPath(pathname);
  if (BLOCKED_ADMIN_PATHS.has(normalized)) return null;
  return PATH_TO_VIEW[normalized] || null;
}

export function isAppViewPath(pathname: string): boolean {
  const normalized = normalizeSeoPath(pathname);
  if (BLOCKED_ADMIN_PATHS.has(normalized)) return false;
  return Object.prototype.hasOwnProperty.call(PATH_TO_VIEW, normalized);
}
