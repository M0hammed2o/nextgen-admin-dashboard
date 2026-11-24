import { NavLink, useLocation } from "react-router-dom";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";

/**
 * One primary nav entry, plus its sub-links (NavItem.children) while that
 * section is open. Shared by the desktop sidebar and the mobile drawer so the
 * two cannot drift apart.
 */
export function NavItemLinks({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const location = useLocation();
  const isActive = item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path);

  return (
    <>
      <NavLink
        to={item.path}
        onClick={onNavigate}
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
          isActive
            ? "bg-sidebar-accent text-sidebar-primary"
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <item.icon className="w-4 h-4" />
        {item.title}
      </NavLink>
      {isActive && item.children && (
        <div className="ml-7 mt-0.5 mb-1 space-y-0.5 border-l border-sidebar-border pl-2" data-testid="nav-group-children">
          {item.children.map((child) => (
            <NavLink
              key={child.path}
              to={child.path}
              end={child.end}
              onClick={onNavigate}
              className={({ isActive: childActive }) =>
                cn(
                  "block px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors",
                  childActive
                    ? "text-sidebar-primary bg-sidebar-accent/60"
                    : "text-sidebar-muted hover:text-sidebar-accent-foreground hover:bg-sidebar-accent/40",
                )
              }
            >
              {child.title}
            </NavLink>
          ))}
        </div>
      )}
    </>
  );
}
