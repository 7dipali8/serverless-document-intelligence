import { useEffect, useRef } from "react";

export function usePolling(callback, intervalMs, enabled = true) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled || !intervalMs || intervalMs <= 0) {
      return undefined;
    }

    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        savedCallback.current();
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [intervalMs, enabled]);
}
