import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

const PREF_EVENT = "estruturadigitalFree:sales-notif-pref-changed";
const keyFor = (userId?: string) => `estruturadigitalFree_sales_notifications_enabled:${userId || "default"}`;

/**
 * Per-admin preference (per device) for the real-time sales notification.
 * Defaults to ON. Reactive across components in the same tab and across tabs.
 * Available to every tenant/admin since it is keyed by the logged-in user id.
 */
export function useSalesNotificationsEnabled() {
  const { user } = useAuth();
  const storageKey = keyFor(user?.id);

  const read = useCallback(() => {
    if (typeof window === "undefined") return true;
    const v = localStorage.getItem(storageKey);
    return v === null ? true : v === "true"; // default ON
  }, [storageKey]);

  const [enabled, setEnabledState] = useState<boolean>(read);

  useEffect(() => {
    setEnabledState(read());
  }, [read]);

  useEffect(() => {
    const onChange = () => setEnabledState(read());
    window.addEventListener(PREF_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(PREF_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [read]);

  const setEnabled = useCallback(
    (value: boolean) => {
      localStorage.setItem(storageKey, String(value));
      setEnabledState(value);
      window.dispatchEvent(new Event(PREF_EVENT));
    },
    [storageKey]
  );

  return { enabled, setEnabled };
}
