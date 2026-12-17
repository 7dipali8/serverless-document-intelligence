import { useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

const ROUTE_META = [
  { match: /^\/$/, title: "Dashboard", crumbs: [{ label: "Dashboard" }] },
  { match: /^\/upload$/, title: "Upload Documents", crumbs: [{ label: "Upload Documents" }] },
  { match: /^\/documents$/, title: "My Documents", crumbs: [{ label: "My Documents" }] },
  {
    match: /^\/documents\/.+$/,
    title: "Document Details",
    crumbs: [{ label: "My Documents", to: "/documents" }, { label: "Details" }],
  },
  { match: /^\/shared$/, title: "Shared Documents", crumbs: [{ label: "Shared Documents" }] },
  { match: /^\/monitor$/, title: "Processing Activity", crumbs: [{ label: "Processing Activity" }] },
  { match: /^\/extracted$/, title: "Extracted Text", crumbs: [{ label: "Extracted Text" }] },
  { match: /^\/notifications$/, title: "Notifications", crumbs: [{ label: "Notifications" }] },
  { match: /^\/profile$/, title: "User Profile", crumbs: [{ label: "Profile" }] },
  { match: /^\/settings$/, title: "Settings", crumbs: [{ label: "Settings" }] },
  { match: /^\/help$/, title: "Help & Support", crumbs: [{ label: "Help & Support" }] },
];

export function MainLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();

  const meta = useMemo(() => {
    return (
      ROUTE_META.find((entry) => entry.match.test(pathname)) || {
        title: "DocIntel Cloud",
        crumbs: [{ label: "Workspace" }],
      }
    );
  }, [pathname]);

  return (
    <div className="app-shell">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="main-area">
        <Topbar
          title={meta.title}
          breadcrumbs={meta.crumbs}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
