import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

type Props = {
  onResync: () => void;
};

function isCorruptedHistoryState(state: unknown) {
  // null/undefined is fine; router will initialize its own shape.
  if (state == null) return false;
  if (typeof state !== "object") return true;

  // React Router stores internal fields (commonly: key, idx, usr).
  // If those are missing (e.g. state was replaced with {}), navigation can desync.
  const s = state as Record<string, unknown>;
  return !("key" in s && "idx" in s);
}

export default function RouterSyncGuard({ onResync }: Props) {
  const location = useLocation();

  // Avoid infinite loops in case something external keeps corrupting state.
  const resyncCountRef = useRef(0);

  useEffect(() => {
    const windowHref =
      window.location.pathname + window.location.search + window.location.hash;
    const routerHref = location.pathname + location.search + location.hash;

    const desynced = windowHref !== routerHref;
    const corrupted = isCorruptedHistoryState(window.history.state);

    if (!desynced && !corrupted) return;
    if (resyncCountRef.current >= 2) return;

    resyncCountRef.current += 1;

    // Reset state to allow router to rebuild its internal tracking on remount.
    try {
      window.history.replaceState(null, document.title, window.location.href);
    } catch {
      // ignore
    }

    onResync();
  }, [location.pathname, location.search, location.hash, onResync]);

  return null;
}
