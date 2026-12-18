import { Link, useLocation } from "@tanstack/react-router";
import {
  BookOpen,
  Feather,
  PenLine,
  Settings,
  Home,
} from "lucide-react";
import type { Register } from "@tanstack/react-router";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  search?: Record<string, string | undefined>;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/write/new", label: "Write", icon: PenLine, search: { type: undefined, prompt: undefined, mood: undefined } },
  { to: "/read", label: "Read", icon: BookOpen },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function MobileNav() {
  const location = useLocation();

  function isActive(to: string): boolean {
    const p = location.pathname;
    if (to === "/") return p === "/" || p === "/poems" || p === "/journal" || p.startsWith("/entry");
    if (to === "/write/new") return p.startsWith("/write");
    return p === to;
  }

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex justify-around border-t border-border/60 bg-background/80 backdrop-blur-md px-4 py-2.5 sm:hidden pb-[env(safe-area-inset-bottom)]">
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.to);
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            search={item.search as never}
            className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors"
          >
            <Icon
              className={`h-4 w-4 ${active ? "text-primary" : "text-muted-foreground"}`}
            />
            <span
              className={`leading-none ${active ? "text-primary" : "text-muted-foreground"}`}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}