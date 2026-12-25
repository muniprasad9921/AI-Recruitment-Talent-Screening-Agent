import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BarChart3,
  BotMessageSquare,
  Briefcase,
  CalendarDays,
  FileSearch,
  GitBranch,
  LayoutDashboard,
  Settings,
  Sparkles,
  Target,
  UserCog,
  Users,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  isAi?: boolean;
  phaseBadge?: string;
}

export interface NavGroup {
  heading: string;
  items: NavItem[];
}

/**
 * Exact 13 required workspace navigation items, all wired to working routes.
 */
export const WORKSPACE_NAV_GROUPS: NavGroup[] = [
  {
    heading: "Overview",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Jobs", href: "/jobs", icon: Briefcase },
      { label: "Candidates", href: "/candidates", icon: Users },
    ],
  },
  {
    heading: "Screening & AI",
    items: [
      {
        label: "Resume Intelligence",
        href: "/resume-intelligence",
        icon: FileSearch,
        isAi: true,
      },
      {
        label: "AI Matching",
        href: "/ai-matching",
        icon: Target,
        isAi: true,
      },
      {
        label: "Recruitment Pipeline",
        href: "/pipeline",
        icon: GitBranch,
      },
      {
        label: "Screening Assistant",
        href: "/screening",
        icon: BotMessageSquare,
        isAi: true,
      },
      {
        label: "Interviews",
        href: "/interviews",
        icon: CalendarDays,
      },
      {
        label: "AI Copilot",
        href: "/copilot",
        icon: Sparkles,
        isAi: true,
      },
    ],
  },
  {
    heading: "Insights & Admin",
    items: [
      { label: "Analytics", href: "/analytics", icon: BarChart3 },
      { label: "Team Management", href: "/team", icon: UserCog },
      {
        label: "AI Monitoring",
        href: "/ai-monitoring",
        icon: Activity,
        isAi: true,
      },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];
