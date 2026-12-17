import { NavLink } from "react-router-dom";
import {
  Activity,
  Bell,
  ChevronLeft,
  ChevronRight,
  Cloud,
  FileSearch,
  Files,
  HelpCircle,
  LayoutDashboard,
  Settings,
  Share2,
  UploadCloud,
  UserCircle2,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    label: "Workspace",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/upload", label: "Upload Documents", icon: UploadCloud },
      { to: "/documents", label: "My Documents", icon: Files },
      { to: "/shared", label: "Shared Documents", icon: Share2 },
      { to: "/monitor", label: "Processing Activity", icon: Activity },
      { to: "/extracted", label: "Extracted Text", icon: FileSearch },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/profile", label: "Profile", icon: UserCircle2 },
      { to: "/settings", label: "Settings", icon: Settings },
      { to: "/help", label: "Help & Support", icon: HelpCircle },
    ],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? "open" : ""}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`sidebar ${collapsed ? "collapsed" : ""} ${
          mobileOpen ? "mobile-open" : ""
        }`.trim()}
        aria-label="Primary navigation"
      >
        <div className="sidebar-header">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <Cloud size={18} />
            </span>
            <div className="brand-text">
              <span className="brand-title">DocIntel Cloud</span>
              <span className="brand-subtitle">Document Workspace</span>
            </div>
          </div>

          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label}>
              <div className="sidebar-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      `nav-item ${isActive ? "active" : ""}`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} style={{ flexShrink: 0 }} />
                    <span className="nav-label">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span className="region-pill">Cloud</span>
          <span className="sidebar-footer-text">Personal Workspace</span>
        </div>
      </aside>
    </>
  );
}
