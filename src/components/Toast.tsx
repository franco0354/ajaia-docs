"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";

export interface ToastOptions {
  message: string;
  tone?: "default" | "error";
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => undefined,
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idRef = useRef(0);

  const dismiss = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (options: ToastOptions) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      const nextId = ++idRef.current;
      setToast({ ...options, id: nextId });
      timerRef.current = setTimeout(() => {
        setToast((current) => (current?.id === nextId ? null : current));
      }, options.durationMs ?? 3800);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
        >
          <div className="animate-toast-enter pointer-events-auto flex max-w-full items-center gap-3 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-text shadow-lg">
            <span
              className={
                toast.tone === "error" ? "text-danger" : "text-text"
              }
            >
              {toast.message}
            </span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  dismiss();
                }}
                className="ui-transition ui-press min-h-8 rounded-md px-2 text-xs font-semibold text-accent hover:bg-accent-soft"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification"
              className="ui-transition ui-press flex h-8 w-8 items-center justify-center rounded-md text-text-subtle hover:bg-surface-subtle hover:text-text"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
