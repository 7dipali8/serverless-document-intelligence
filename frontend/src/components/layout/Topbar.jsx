import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Moon,
  Sun,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { SearchInput } from "../common/SearchInput";
import { Button } from "../common/Button";

export function Topbar({ title, breadcrumbs = [], onOpenMobileMenu }) {
  const { username, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(
      trimmed
        ? `/documents?q=${encodeURIComponent(trimmed)}`
        : "/documents"
    );
  };

  const initials = (username || "U").slice(0, 2).toUpperCase();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <div className="topbar-title-group">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">DocIntel Cloud</Link>
            {breadcrumbs.map((crumb, index) => (
              <span
                key={`${crumb.label}-${index}`}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <ChevronRight size={12} />
                {crumb.to ? (
                  <Link to={crumb.to}>{crumb.label}</Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-right">
        <form onSubmit={handleSearchSubmit} className="topbar-search">
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search my documents..."
            ariaLabel="Search my documents by filename"
          />
        </form>

        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate("/notifications")}
          aria-label="View notifications"
          title="Notifications"
        >
          <Bell size={17} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <button
          type="button"
          className="user-chip"
          onClick={() => navigate("/profile")}
          title="View user profile"
          style={{ cursor: "pointer" }}
        >
          <span className="user-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="user-chip-name">{username}</span>
        </button>

        <Button
          variant="secondary"
          size="sm"
          onClick={logout}
          aria-label="Log out"
        >
          <LogOut size={14} />
          <span className="user-chip-name">Sign out</span>
        </Button>
      </div>
    </header>
  );
}
