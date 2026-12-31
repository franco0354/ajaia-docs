"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Database,
  FileText,
  LogOut,
  Users,
} from "lucide-react";
import { getInitials } from "@/lib/format";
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
  storageMode,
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
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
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
    <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-slate-100"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <FileText className="h-4 w-4" />
            </div>
            <div className="hidden sm:block">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                Ajaia Docs
              </span>
            </div>
          </Link>
          {leftSlot}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {rightSlot}

          <span
            title={
              storageMode === "vercel-blob"
                ? "Persisted to private Vercel Blob storage"
                : "Persisted to durable disk storage"
            }
            className="hidden items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 lg:inline-flex"
          >
            <Database className="h-3 w-3 text-slate-400" />
            {storageMode === "vercel-blob" ? "Cloud Storage" : "Persistent Store"}
          </span>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-label="Account menu and demo user switcher"
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-left text-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {getInitials(currentUser.name)}
              </span>
              <span className="hidden max-w-[120px] truncate text-xs font-medium text-slate-800 md:inline">
                {currentUser.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="text-xs font-semibold text-slate-900">
                    {currentUser.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {currentUser.email}
                  </p>
                </div>

                <div className="px-2 pb-1 pt-2">
                  <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <Users className="h-3 w-3" />
                    Quick Switch Demo User
                  </p>
                </div>

                <div className="space-y-0.5 px-1 pb-1.5">
                  {demoUsers.map((demo) => {
                    const isActive = demo.email === currentUser.email;
                    return (
                      <button
                        key={demo.id}
                        type="button"
                        disabled={switchingEmail !== null}
                        onClick={() => handleSwitchDemo(demo.email)}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition ${
                          isActive
                            ? "bg-blue-50 text-blue-900"
                            : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                          style={{ backgroundColor: demo.avatarColor }}
                        >
                          {getInitials(demo.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{demo.name}</p>
                          <p className="truncate text-[11px] text-slate-500">
                            {demo.title} · {demo.email}
                          </p>
                        </div>
                        {isActive && <Check className="h-4 w-4 shrink-0 text-blue-600" />}
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-slate-100 pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
