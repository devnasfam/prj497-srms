import {
  BookOpen, Building2, ChartColumn, ClipboardCheck, FilePenLine, FileText, GraduationCap, History, LayoutDashboard,
  LibraryBig, ListChecks, UserPlus, ScrollText, Send, Settings, TrendingUp, UserCog, type LucideIcon,
} from 'lucide-react';
import type { Role } from '@shared/models';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  /** True for a section root, which is active only on its exact path. */
  end?: boolean;
}

export interface NavGroup {
  /** Omitted for the first, unlabelled group. */
  label?: string;
  items: NavItem[];
}

/** The navigation model. The sidebar renders it; the routes are declared in pages/<role>/routes.tsx. */
export const NAV: Record<Role, NavGroup[]> = {
  admin: [
    { items: [{ label: 'Overview', path: '/admin', icon: LayoutDashboard, end: true }] },
    {
      label: 'Records',
      items: [
        { label: 'Students', path: '/admin/students', icon: GraduationCap },
        { label: 'Registration requests', path: '/admin/signups', icon: UserPlus },
        { label: 'Lecturers and staff', path: '/admin/staff', icon: UserCog },
        { label: 'Academic structure', path: '/admin/academic', icon: Building2 },
        { label: 'Course offerings', path: '/admin/offerings', icon: LibraryBig },
      ],
    },
    {
      label: 'Results',
      items: [
        { label: 'Publication', path: '/admin/results', icon: Send },
        { label: 'Analytics', path: '/admin/analytics', icon: ChartColumn },
        { label: 'Reports', path: '/admin/reports', icon: FileText },
      ],
    },
    {
      label: 'System',
      items: [
        { label: 'Settings', path: '/admin/settings', icon: Settings },
        { label: 'Audit log', path: '/admin/audit', icon: ScrollText },
      ],
    },
  ],
  lecturer: [
    { items: [{ label: 'Overview', path: '/lecturer', icon: LayoutDashboard, end: true }] },
    {
      label: 'Results',
      items: [
        { label: 'My courses', path: '/lecturer/courses', icon: BookOpen },
        { label: 'Submissions', path: '/lecturer/submissions', icon: Send },
        { label: 'Corrections', path: '/lecturer/corrections', icon: FilePenLine },
      ],
    },
    { label: 'Insight', items: [{ label: 'Analytics', path: '/lecturer/analytics', icon: ChartColumn }] },
  ],
  exam_officer: [
    { items: [{ label: 'Overview', path: '/officer', icon: LayoutDashboard, end: true }] },
    {
      label: 'Results',
      items: [
        { label: 'Reviews', path: '/officer/reviews', icon: ClipboardCheck },
        { label: 'Corrections', path: '/officer/corrections', icon: FilePenLine },
      ],
    },
    {
      label: 'Insight',
      items: [
        { label: 'Analytics', path: '/officer/analytics', icon: ChartColumn },
        { label: 'Reports', path: '/officer/reports', icon: FileText },
      ],
    },
  ],
  student: [
    { items: [{ label: 'Overview', path: '/student', icon: LayoutDashboard, end: true }] },
    {
      label: 'Academic record',
      items: [
        { label: 'My courses', path: '/student/courses', icon: ListChecks },
        { label: 'Results', path: '/student/results', icon: ScrollText },
        { label: 'Performance', path: '/student/performance', icon: TrendingUp },
        { label: 'History', path: '/student/history', icon: History },
      ],
    },
  ],
};
