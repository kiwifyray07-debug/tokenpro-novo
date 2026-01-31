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

function getHrefFromLocation() {
  return window.location.pathname + window.location.search + window.location.hash;
}

export default function RouterSyncGuard({ onResync }: Props) {
  const location = useLocation();

  // Keep the latest router href available to event listeners even if the router stops re-rendering.
  const routerHrefRef = useRef("");
  routerHrefRef.current = location.pathname + location.search + location.hash;

  // Avoid infinite loops in case something external keeps corrupting state.
  const resyncCountRef = useRef(0);
  const lastResyncHrefRef = useRef<string | null>(null);

  useEffect(() => {
    const maybeResync = (reason: string) => {
      const windowHref = getHrefFromLocation();
      const routerHref = routerHrefRef.current;

      const desynced = windowHref !== routerHref;
      const corrupted = isCorruptedHistoryState(window.history.state);

      if (!desynced && !corrupted) return;
      if (resyncCountRef.current >= 3) return;

      // If we already tried to resync for the current URL and state isn't corrupted anymore, bail.
      if (lastResyncHrefRef.current === windowHref && !corrupted) return;

      resyncCountRef.current += 1;
      lastResyncHrefRef.current = windowHref;

      // Reset state to allow router to rebuild its internal tracking on remount.
      try {
        window.history.replaceState(null, document.title, window.location.href);
      } catch {
        // ignore
      }

      // eslint-disable-next-line no-console
      // console.debug("RouterSyncGuard resync", { reason, windowHref, routerHref, corrupted });
      onResync();
    };

    // React Router won't re-render if its internal history tracking gets corrupted.
    // So we listen to real URL changes (popstate + pushState/replaceState) and resync from there.
    const onExternalNav = () => {
      // Let the current navigation settle before comparing.
      queueMicrotask(() => maybeResync("history"));
    };

    window.addEventListener("popstate", onExternalNav);
    window.addEventListener("lovable:history", onExternalNav);

    // Patch pushState/replaceState to emit an event whenever something changes the URL.
    const historyAny = window.history as unknown as {
      pushState: (...args: any[]) => void;
      replaceState: (...args: any[]) => void;
    };

    const originalPushState = historyAny.pushState.bind(window.history);
    const originalReplaceState = historyAny.replaceState.bind(window.history);

    historyAny.pushState = (...args: any[]) => {
      originalPushState(...args);
      window.dispatchEvent(new Event("lovable:history"));
    };
    historyAny.replaceState = (...args: any[]) => {
      originalReplaceState(...args);
      window.dispatchEvent(new Event("lovable:history"));
    };

    // Initial check (covers the case where we mount already desynced).
    onExternalNav();

    return () => {
      window.removeEventListener("popstate", onExternalNav);
      window.removeEventListener("lovable:history", onExternalNav);
      historyAny.pushState = originalPushState;
      historyAny.replaceState = originalReplaceState;
    };
  }, [onResync]);

  return null;
}
