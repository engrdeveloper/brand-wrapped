import { Moon, Sun } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { APP_NAME } from "@shared/brand";

export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme ?? "light");
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("bw-theme", theme);
    } catch {
      /* private mode */
    }
  }, [theme]);
  return [theme, setTheme] as const;
}

export function ThemeToggle() {
  const [theme, setTheme] = useTheme();
  return (
    <button className="icon-btn" aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

export function Logo() {
  return (
    <Link to="/" className="logo">
      <span className="logo-mark" aria-hidden>
        <svg viewBox="0 0 64 64" width="28" height="28">
          <rect width="64" height="64" rx="16" fill="currentColor" />
          <path d="M14 22h36v8H14zM14 34h36v8H14z" fill="var(--accent)" />
          <path d="M32 12v40" stroke="var(--bg)" strokeWidth="5" />
        </svg>
      </span>
      {APP_NAME}
    </Link>
  );
}

export function Layout({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="shell">
      <header className="topbar">
        <Logo />
        <nav className="topnav">
          <NavLink to="/demo" className="nav-demo">Demo</NavLink>
          <NavLink to="/connect">Connect Meta</NavLink>
          <ThemeToggle />
        </nav>
      </header>
      <main className={wide ? "main wide" : "main"}>{children}</main>
      <footer className="footer">
        <span>
          {APP_NAME} · not affiliated with Meta. Facebook and Instagram are trademarks of Meta Platforms, Inc.
        </span>
        <span className="footer-links">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/data-deletion">Data deletion</Link>
        </span>
      </footer>
    </div>
  );
}
