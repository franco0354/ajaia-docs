"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  FileText,
  LogOut,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getAvatarToneClass, getInitials } from "@/lib/format";
import type { PublicUser } from "@/types/domain";

interface AppHeaderProps {
  currentUser: PublicUser;
  demoUsers: PublicUser[];
  storageMode: "vercel-blob" | "local-fs";
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

export function AppHeader({
  currentUser,
  demoUsers,
  leftSlot,
  rightSlot,
}: AppHeaderProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [switchingEmail, setSwitchingEmail] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  async function handleSwitchDemo(email: string) {
    if (email === currentUser.email) {
      setMenuOpen(false);
      return;
    }
    setSwitchingEmail(email);
    try {
      const res = await fetch("/api/auth/switch-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        setMenuOpen(false);
        router.refresh();
        window.location.reload();
      }
    } finally {
      setSwitchingEmail(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMenuOpen(false);
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
      <nav
        aria-label="Primary navigation"
        className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href="/"
            aria-label="Ajaia Docs home"
            className="ui-transition ui-press flex h-8 shrink-0 items-center gap-2 rounded-lg px-1.5 text-text hover:bg-surface-subtle"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-border-strong bg-surface-subtle text-text">
              <FileText className="h-3.5 w-3.5" />
            </span>
            <span className="hidden font-serif text-base font-semibold tracking-tight sm:inline">
              Ajaia
            </span>
          </Link>
          {leftSlot}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {rightSlot}

          <ThemeToggle />

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Account menu"
              className="ui-transition ui-press flex h-8 items-center gap-2 rounded-lg border border-border bg-surface pl-1.5 pr-2 text-left text-xs text-text hover:border-border-strong hover:bg-surface-subtle"
            >
              <span
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold text-accent-fg ${getAvatarToneClass(currentUser.id)}`}
              >
                {getInitials(currentUser.name)}
              </span>
              <span className="hidden max-w-28 truncate font-medium md:inline">
                {currentUser.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-text-subtle" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="panel-elevated animate-modal-enter absolute right-0 mt-1.5 w-64 p-1.5"
              >
                <div className="border-b border-border px-2.5 py-2">
                  <p className="text-xs font-medium text-text">{currentUser.name}</p>
                  <p className="truncate font-mono text-[11px] text-text-subtle">
                    {currentUser.email}
                  </p>
                </div>

                <div className="px-2 pb-1 pt-2">
                  <p className="text-[11px] font-medium text-text-subtle">
                    Switch demo account
                  </p>
                </div>

                <div className="space-y-0.5">
                  {demoUsers.map((demo) => {
                    const isActive = demo.email === currentUser.email;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        role="menuitem"
                        disabled={switchingEmail !== null}
                        onClick={() => handleSwitchDemo(demo.email)}
                        className={`ui-transition ui-press flex min-h-8 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left ${
                          isActive
                            ? "bg-surface-subtle text-text"
                            : "text-text-muted hover:bg-surface-subtle hover:text-text"
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-accent-fg ${getAvatarToneClass(demo.id)}`}
                        >
                          {getInitials(demo.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-text">
                            {demo.name}
                          </p>
                          <p className="truncate text-[11px] text-text-subtle">
                            {demo.title}
                          </p>
                        </div>
                        {isActive && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-accent" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-1 border-t border-border pt-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="ui-transition ui-press flex min-h-8 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-text-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
