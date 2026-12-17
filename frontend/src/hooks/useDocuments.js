import { useCallback, useEffect, useRef, useState } from "react";
import { listDocuments } from "../api/documents";
import { useAuth } from "./useAuth";

export function useDocuments({ autoFetch = true } = {}) {
  const { authHeader, isAuthenticated } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const controllerRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!isAuthenticated || !authHeader) {
      setDocuments([]);
      setCount(0);
      return null;
    }

    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const data = await listDocuments(authHeader, controller.signal);
      const items = Array.isArray(data?.documents) ? data.documents : [];
      setDocuments(items);
      setCount(typeof data?.count === "number" ? data.count : items.length);
      setLastUpdated(new Date().toISOString());
      return items;
    } catch (err) {
      if (err.name === "AbortError") {
        return null;
      }
      setError(err);
      return null;
    } finally {
      if (controllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [authHeader, isAuthenticated]);

  useEffect(() => {
    if (autoFetch && isAuthenticated) {
      refresh();
    }
    return () => {
      if (controllerRef.current) {
        controllerRef.current.abort();
      }
    };
  }, [autoFetch, isAuthenticated, refresh]);

  return {
    documents,
    count,
    loading,
    error,
    lastUpdated,
    refresh,
  };
}
